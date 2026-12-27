using BirchSeek.Receiver.Articles;
using BirchSeek.Receiver.Media;
using Xunit;

namespace BirchSeek.Receiver.Tests;

public class ArticleBodyTests
{
    private static readonly LibraryImage Copy = new(Guid.Parse("0197f9c8-1a2b-7d4e-8f3c-5b6a7c8d9e0f"), "/media/a/b.webp", 800, 450);

    [Fact]
    public async Task Rich_text_uses_the_media_item()
    {
        (string Url, string Alt)? asked = null;
        var html = await ArticleBody.ToRichTextAsync(
            "<p><img src=\"https://api.birchseek.com/m/a.webp?x=1&amp;y=2\" alt=\"A &quot;b&quot;\" /></p>",
            (url, alt) =>
            {
                asked = (url, alt);
                return Task.FromResult<LibraryImage?>(Copy);
            });

        Assert.Equal(("https://api.birchseek.com/m/a.webp?x=1&y=2", "A \"b\""), asked);
        Assert.Contains("src=\"/media/a/b.webp\"", html, StringComparison.Ordinal);
        Assert.Contains("alt=\"A &quot;b&quot;\"", html, StringComparison.Ordinal);
        Assert.Contains("data-udi=\"umb://media/0197f9c81a2b7d4e8f3c5b6a7c8d9e0f\"", html, StringComparison.Ordinal);
        Assert.Contains("width=\"800\" height=\"450\"", html, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Rich_text_keeps_the_youtube_player_only()
    {
        var html = await RichText(
            "<iframe src=\"https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ\" title=\"A &amp; B\" onload=\"x()\"></iframe>"
            + "<iframe src=\"https://example.com/embed/x\"></iframe>"
            + "<iframe src=\"https://www.youtube-nocookie.com.example.com/embed/x\"></iframe>");

        Assert.Equal(2, html.Split("<iframe").Length);
        Assert.Contains("title=\"A &amp; B\"", html, StringComparison.Ordinal);
        Assert.Contains("data-embed-url=\"https://www.youtube.com/watch?v=dQw4w9WgXcQ\"", html, StringComparison.Ordinal);
        Assert.DoesNotContain("onload", html, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Rich_text_has_no_scripts()
    {
        var html = await RichText(
            "<p onclick=\"x()\">Text <a href=\"java&#10;script:x()\">a</a> <a href=\"https://example.com\">b</a></p><script>alert(1)</script><style>p{}</style>");

        Assert.Equal("<p>Text <a>a</a> <a href=\"https://example.com\">b</a></p>", html);
    }

    [Fact]
    public async Task Rich_text_keeps_tables_and_code()
    {
        const string Html = "<table><thead><tr><th>Ä</th></tr></thead><tbody><tr><td>日本</td></tr></tbody></table><pre><code>&lt;b&gt; &amp;&amp;</code></pre>";
        Assert.Equal(Html, await RichText(Html));
    }

    [Fact]
    public async Task Markdown_uses_the_media_item()
    {
        var markdown = await ArticleBody.ToMarkdownAsync(
            "![A \\[b\\]](https://api.birchseek.com/m/a.webp) x ![c](https://example.com/c.png) [d](https://example.com)",
            (url, _) => Task.FromResult(ImageLibrary.IsAllowed(url) ? Copy : null));

        Assert.Equal("![A \\[b\\]](/media/a/b.webp) x ![c](https://example.com/c.png) [d](https://example.com)", markdown);
    }

    private static Task<string> RichText(string html) =>
        ArticleBody.ToRichTextAsync(html, (_, _) => Task.FromResult<LibraryImage?>(null));
}
