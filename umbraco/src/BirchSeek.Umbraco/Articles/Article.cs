using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using BirchSeek.Receiver.Webhook;

namespace BirchSeek.Receiver.Articles;

/// <summary>The part of the article.published payload that the package uses.</summary>
/// <param name="ImageHashes">SHA-256 by image URL.</param>
/// <param name="JsonLd">An empty string when the article has no structured data.</param>
internal sealed partial record Article(
    Guid Id,
    string Title,
    string Slug,
    string Html,
    string Markdown,
    string Excerpt,
    string SeoTitle,
    string SeoDescription,
    IReadOnlyList<string> Tags,
    string Locale,
    string Author,
    DateTime PublishedAt,
    string ImageUrl,
    string ImageAlt,
    IReadOnlyDictionary<string, string> ImageHashes,
    string JsonLd)
{
    public static Article FromPayload(JsonElement payload)
    {
        var data = Child(payload, "article");
        if (data.ValueKind != JsonValueKind.Object)
        {
            throw new InvalidPayloadException("The article is missing.");
        }

        if (!Guid.TryParseExact(Text(data, "id"), "D", out var id))
        {
            throw new InvalidPayloadException("article.id is not a UUID.");
        }

        foreach (var field in (string[])["title", "slug", "html", "markdown"])
        {
            if (Text(data, field).Length == 0)
            {
                throw new InvalidPayloadException($"article.{field} is missing.");
            }
        }

        var meta = Child(data, "meta");
        var featured = Child(data, "featured_image");
        var schema = Child(data, "schema");
        return new Article(
            id,
            Text(data, "title"),
            Text(data, "slug"),
            OpeningHeading.RemoveFromHtml(Text(data, "html"), Text(data, "title")),
            OpeningHeading.RemoveFromMarkdown(Text(data, "markdown"), Text(data, "title")),
            Text(data, "excerpt"),
            Text(meta, "title"),
            Text(meta, "description"),
            [.. Items(data, "tags").Select(AsText).Where(tag => tag.Length > 0).Distinct()],
            Text(data, "locale"),
            Text(data, "author"),
            PublishTime(Text(data, "published_at")),
            Text(featured, "url"),
            Text(featured, "alt"),
            Hashes(Items(data, "images").Append(featured)),
            schema.ValueKind == JsonValueKind.Object ? schema.GetRawText() : string.Empty);
    }

    /// <returns>An empty string when the field is missing or is not a string.</returns>
    public static string Text(JsonElement parent, string name) => AsText(Child(parent, name));

    private static string AsText(JsonElement value) =>
        value.ValueKind == JsonValueKind.String ? value.GetString()!.Trim() : string.Empty;

    private static JsonElement Child(JsonElement parent, string name) =>
        parent.ValueKind == JsonValueKind.Object && parent.TryGetProperty(name, out var value) ? value : default;

    private static JsonElement[] Items(JsonElement parent, string name) =>
        Child(parent, name) is { ValueKind: JsonValueKind.Array } list ? [.. list.EnumerateArray()] : [];

    private static DateTime PublishTime(string text)
    {
        var now = DateTime.UtcNow;
        var isDate = DateTime.TryParse(
            text, CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out var time);
        return isDate && time < now ? time : now;
    }

    private static Dictionary<string, string> Hashes(IEnumerable<JsonElement> images)
    {
        var hashes = new Dictionary<string, string>();
        foreach (var image in images)
        {
            if (Sha256().IsMatch(Text(image, "sha256")))
            {
                hashes[Text(image, "url")] = Text(image, "sha256");
            }
        }

        return hashes;
    }

    [GeneratedRegex("^[0-9a-f]{64}$")]
    private static partial Regex Sha256();
}
