using System.Net;
using System.Text.RegularExpressions;

namespace BirchSeek.Receiver.Pages;

/// <summary>Adds the structured data to the head of a page, and the meta tags that the page does not have.</summary>
internal static class HeadTags
{
    /// <param name="Url">The public address of the page.</param>
    /// <param name="ImageUrl">Null when the article has no image.</param>
    public sealed record Meta(string Title, string Description, string Url, string? ImageUrl, string? ImageAlt);

    /// <param name="html">The page.</param>
    /// <param name="jsonLd">An empty string when the article has no structured data.</param>
    /// <param name="meta">Null adds no meta tags.</param>
    public static string Add(string html, string jsonLd, Meta? meta)
    {
        var end = html.IndexOf("</head>", StringComparison.OrdinalIgnoreCase);
        if (end < 0)
        {
            return html;
        }

        var tags = meta is null ? [] : MissingTags(html[..end], meta).ToList();
        if (jsonLd.Length > 0)
        {
            tags.Add($"<script type=\"application/ld+json\">{jsonLd.Replace("<", "\\u003c", StringComparison.Ordinal)}</script>");
        }

        return html.Insert(end, string.Concat(tags.Select(tag => tag + "\n")));
    }

    private static IEnumerable<string> MissingTags(string head, Meta meta)
    {
        if (!Regex.IsMatch(head, """<link[^>]+rel=["']?canonical\b""", RegexOptions.IgnoreCase))
        {
            yield return $"<link rel=\"canonical\" href=\"{WebUtility.HtmlEncode(meta.Url)}\">";
        }

        (string Attribute, string Name, string? Content)[] all =
        [
            ("name", "description", meta.Description),
            ("property", "og:type", "article"),
            ("property", "og:title", meta.Title),
            ("property", "og:description", meta.Description),
            ("property", "og:url", meta.Url),
            ("property", "og:image", meta.ImageUrl),
            ("property", "og:image:alt", meta.ImageUrl is null ? null : meta.ImageAlt),
            ("name", "twitter:card", meta.ImageUrl is null ? null : "summary_large_image"),
        ];
        foreach (var (attribute, name, content) in all)
        {
            if (!string.IsNullOrEmpty(content)
                && !Regex.IsMatch(head, $"""<meta[^>]+{attribute}=["']?{name}["'\s>]""", RegexOptions.IgnoreCase))
            {
                yield return $"<meta {attribute}=\"{name}\" content=\"{WebUtility.HtmlEncode(content)}\">";
            }
        }
    }
}
