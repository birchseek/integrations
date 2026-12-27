using System.Security.Cryptography;
using Microsoft.Extensions.Logging;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.IO;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Strings;
using Umbraco.Extensions;

namespace BirchSeek.Receiver.Media;

/// <summary>Copies images from BirchSeek into the media folder "BirchSeek". The key of each item comes from its hash.</summary>
internal sealed partial class ImageLibrary(
    IHttpClientFactory clients,
    IMediaService media,
    MediaFileManager files,
    MediaUrlGeneratorCollection urlGenerators,
    IShortStringHelper shortStrings,
    IContentTypeBaseServiceProvider contentTypes,
    ILogger<ImageLibrary> logger)
{
    public const string ClientName = "BirchSeek";

    public const long MaxBytes = 10 * 1024 * 1024;

    public static readonly TimeSpan Timeout = TimeSpan.FromSeconds(10);

    private const string Host = "api.birchseek.com";

    private static readonly Guid FolderKey = new("6f0b7a52-3a0c-4a86-9d7b-0b1c5eec0001");

    private static readonly (string Extension, byte[] Start, int Offset)[] Types =
    [
        ("png", [0x89, 0x50, 0x4E, 0x47], 0),
        ("jpg", [0xFF, 0xD8, 0xFF], 0),
        ("gif", "GIF8"u8.ToArray(), 0),
        ("webp", "WEBP"u8.ToArray(), 8),
        ("avif", "ftypavif"u8.ToArray(), 4),
    ];

    /// <param name="url">The address in the article.</param>
    /// <param name="sha256">The hash of the file, when it is known.</param>
    /// <param name="alt">The alt text, which becomes the name of the media item.</param>
    /// <returns>Null when the URL is not a BirchSeek image or the copy failed.</returns>
    public async Task<LibraryImage?> CopyAsync(string url, string? sha256, string alt)
    {
        if (!IsAllowed(url))
        {
            return null;
        }

        try
        {
            return (sha256 is null ? null : Find(sha256)) ?? Store(await DownloadAsync(url), alt);
        }
        catch (Exception e)
        {
            LogFailure(logger, url, e);
            return null;
        }
    }

    internal static bool IsAllowed(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri)
        && uri.Scheme == Uri.UriSchemeHttps
        && uri.Host == Host
        && uri.IsDefaultPort
        && uri.UserInfo.Length == 0;

    internal static string? ExtensionOf(ReadOnlySpan<byte> bytes)
    {
        foreach (var (extension, start, offset) in Types)
        {
            if (bytes.Length >= offset + start.Length && bytes.Slice(offset, start.Length).SequenceEqual(start))
            {
                return extension;
            }
        }

        return null;
    }

    internal static Guid KeyOf(string sha256) => new(Convert.FromHexString(sha256).AsSpan(0, 16));

    private LibraryImage? Find(string sha256) =>
        media.GetById(KeyOf(sha256)) is { Trashed: false } item ? Describe(item) : null;

    private LibraryImage Describe(IMedia item) => new(
        item.Key,
        item.GetUrl(Constants.Conventions.Media.File, urlGenerators) ?? throw new InvalidOperationException("The media item has no file."),
        item.GetValue<int>(Constants.Conventions.Media.Width),
        item.GetValue<int>(Constants.Conventions.Media.Height));

    private async Task<byte[]> DownloadAsync(string url)
    {
        using var client = clients.CreateClient(ClientName);
        using var response = await client.GetAsync(url);
        if (response.StatusCode != System.Net.HttpStatusCode.OK)
        {
            throw new HttpRequestException($"HTTP status {(int)response.StatusCode}");
        }

        return await response.Content.ReadAsByteArrayAsync();
    }

    private LibraryImage Store(byte[] bytes, string alt)
    {
        var extension = ExtensionOf(bytes) ?? throw new InvalidOperationException("The file is not an allowed image type.");
        var sha256 = Convert.ToHexStringLower(SHA256.HashData(bytes));
        if (Find(sha256) is { } existing)
        {
            return existing;
        }

        // Someone can have the item in the recycle bin. Then a new item gets a key of its own.
        var key = media.GetById(KeyOf(sha256)) is null ? KeyOf(sha256) : Guid.NewGuid();
        var item = media.CreateMedia(alt.Length > 0 ? alt : sha256, Folder(), Constants.Conventions.MediaTypes.Image);
        item.Key = key;
        using var stream = new MemoryStream(bytes);
        item.SetValue(files, urlGenerators, shortStrings, contentTypes, Constants.Conventions.Media.File, $"{sha256}.{extension}", stream);
        Save(item);
        return Describe(item);
    }

    private IMedia Folder()
    {
        if (media.GetById(FolderKey) is { Trashed: false } folder)
        {
            return folder;
        }

        folder = media.CreateMedia("BirchSeek", Constants.System.Root, Constants.Conventions.MediaTypes.Folder);
        folder.Key = media.GetById(FolderKey) is null ? FolderKey : Guid.NewGuid();
        Save(folder);
        return folder;
    }

    private void Save(IMedia item)
    {
        var result = media.Save(item);
        if (!result.Success)
        {
            throw new InvalidOperationException("Umbraco refused the media item.");
        }
    }

    [LoggerMessage(LogLevel.Warning, "BirchSeek could not copy the image {Url}")]
    private static partial void LogFailure(ILogger logger, string url, Exception exception);
}
