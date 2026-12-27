using System.Net;
using System.Text.RegularExpressions;
using BirchSeek.Receiver.Media;
using HtmlAgilityPack;

namespace BirchSeek.Receiver.Articles;

/// <summary>Makes the text ready for a Rich Text or a Markdown property.</summary>
internal static partial class ArticleBody
{
    /// <summary>Gives the copy of an image for its URL and alt text, or null to keep the URL.</summary>
    public delegate Task<LibraryImage?> CopyImage(string url, string alt);

    public static async Task<string> ToRichTextAsync(string html, CopyImage copyImage)
    {
        var document = new HtmlDocument();
        document.LoadHtml(html);
        foreach (var node in document.DocumentNode.Descendants().ToList())
        {
            switch (node.Name)
            {
                case "script" or "style" or "object" or "embed" or "form":
                    node.Remove();
                    break;
                case "iframe":
                    ReplaceFrame(document, node);
                    break;
                case "img":
                    await UseCopyAsync(node, copyImage);
                    break;
            }

            RemoveScriptAttributes(node);
        }

        return document.DocumentNode.OuterHtml.Trim();
    }

    public static async Task<string> ToMarkdownAsync(string markdown, CopyImage copyImage)
    {
        foreach (var match in MarkdownImage().Matches(markdown).Reverse())
        {
            var url = match.Groups["url"];
            if (await copyImage(url.Value, match.Groups["alt"].Value) is { } copy)
            {
                markdown = markdown[..url.Index] + copy.Url + markdown[(url.Index + url.Length)..];
            }
        }

        return markdown;
    }

    private static async Task UseCopyAsync(HtmlNode image, CopyImage copyImage)
    {
        var url = WebUtility.HtmlDecode(image.GetAttributeValue("src", string.Empty));
        if (await copyImage(url, WebUtility.HtmlDecode(image.GetAttributeValue("alt", string.Empty))) is not { } copy)
        {
            return;
        }

        // Umbraco reads the address of the media item from data-udi each time it renders the text.
        image.SetAttributeValue("src", copy.Url);
        image.SetAttributeValue("data-udi", copy.Udi);
        if (copy.Width > 0)
        {
            image.SetAttributeValue("width", $"{copy.Width}");
            image.SetAttributeValue("height", $"{copy.Height}");
        }
    }

    /// <summary>Keeps a YouTube player in the markup of Umbraco's own embed tool, so that the editor keeps it too.</summary>
    private static void ReplaceFrame(HtmlDocument document, HtmlNode frame)
    {
        var url = WebUtility.HtmlDecode(frame.GetAttributeValue("src", string.Empty));
        var video = VideoUrl().Match(url);
        if (!video.Success)
        {
            frame.Remove();
            return;
        }

        var title = WebUtility.HtmlEncode(WebUtility.HtmlDecode(frame.GetAttributeValue("title", string.Empty)));
        var holder = HtmlNode.CreateNode(
            $"""<div class="umb-embed-holder" data-embed-url="https://www.youtube.com/watch?v={video.Groups["id"].Value}" data-embed-width="560" data-embed-height="315" data-embed-constrain="true"><iframe src="{url}" title="{title}" width="560" height="315" style="width:100%;height:auto;aspect-ratio:16/9;border:0" loading="lazy" allowfullscreen></iframe></div>""");
        frame.ParentNode!.ReplaceChild(holder, frame);
    }

    private static void RemoveScriptAttributes(HtmlNode node)
    {
        foreach (var attribute in node.Attributes.ToList())
        {
            var isHandler = attribute.Name.StartsWith("on", StringComparison.OrdinalIgnoreCase);
            var isScriptUrl = attribute.Name is "href" or "src" or "action" or "formaction"
                && !SafeUrl().IsMatch(WebUtility.HtmlDecode(attribute.Value ?? string.Empty));
            if (isHandler || isScriptUrl)
            {
                attribute.Remove();
            }
        }
    }

    [GeneratedRegex(@"^https://www\.youtube-nocookie\.com/embed/(?<id>[\w-]+)$")]
    private static partial Regex VideoUrl();

    [GeneratedRegex(@"^(https?://|mailto:|tel:|/|#|\?)", RegexOptions.IgnoreCase)]
    private static partial Regex SafeUrl();

    [GeneratedRegex(@"!\[(?<alt>(?:\\.|[^\]\\])*)\]\((?<url>https://[^\s)]+)")]
    private static partial Regex MarkdownImage();
}
