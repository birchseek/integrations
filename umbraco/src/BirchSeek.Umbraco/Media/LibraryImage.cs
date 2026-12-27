using Umbraco.Cms.Core;

namespace BirchSeek.Receiver.Media;

/// <summary>An image in the media library.</summary>
internal sealed record LibraryImage(Guid Key, string Url, int Width, int Height)
{
    public string Udi => new GuidUdi(Constants.UdiEntityType.Media, Key).ToString();
}
