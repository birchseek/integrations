using System.Net;
using System.Text.RegularExpressions;

namespace BirchSeek.Receiver.Articles;

/// <summary>The body of an article starts with its title as an h1. The site prints the title itself.</summary>
internal static partial class OpeningHeading
{
    public static string RemoveFromHtml(string html, string title)
    {
        var match = HtmlHeading().Match(html);
        return match.Success && IsSame(Tag().Replace(match.Groups[1].Value, string.Empty), title) ? html[match.Length..] : html;
    }

    public static string RemoveFromMarkdown(string markdown, string title)
    {
        var match = MarkdownHeading().Match(markdown);
        return match.Success && IsSame(match.Groups[1].Value, title) ? markdown[match.Length..] : markdown;
    }

    private static bool IsSame(string heading, string title) =>
        string.Equals(Normalize(heading), Normalize(title), StringComparison.OrdinalIgnoreCase);

    private static string Normalize(string text) => WebUtility.HtmlDecode(text).Trim();

    [GeneratedRegex(@"^\s*<h1\b[^>]*>(.*?)</h1>\s*", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex HtmlHeading();

    [GeneratedRegex(@"^\s*#[ \t]+(\S[^\r\n]*?)(?:[ \t]+#+)?[ \t]*(?:[\r\n]+|\z)")]
    private static partial Regex MarkdownHeading();

    [GeneratedRegex("<[^>]*>")]
    private static partial Regex Tag();
}
