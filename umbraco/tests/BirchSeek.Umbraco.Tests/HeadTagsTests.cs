using BirchSeek.Receiver.Pages;
using Xunit;

namespace BirchSeek.Receiver.Tests;

public class HeadTagsTests
{
    private static readonly HeadTags.Meta Meta = new("SEO", "A \"b\" <c>", "https://example.com/a", null, null);

    [Fact]
    public void Prints_the_structured_data_without_an_open_tag()
    {
        var html = HeadTags.Add("<head></head><body></body>", "{\"name\":\"</script><b>\"}", null);
        Assert.Equal("<head><script type=\"application/ld+json\">{\"name\":\"\\u003c/script>\\u003cb>\"}</script>\n</head><body></body>", html);
    }

    [Fact]
    public void Adds_only_the_missing_tags()
    {
        var html = HeadTags.Add("<head><meta name=\"description\" content=\"Own\"><meta property='og:title' content='Own'></head>", string.Empty, Meta);

        Assert.Equal(2, html.Split("name=\"description\"").Length);
        Assert.DoesNotContain("content=\"SEO\"", html, StringComparison.Ordinal);
        Assert.Contains("<meta property=\"og:description\" content=\"A &quot;b&quot; &lt;c&gt;\">", html, StringComparison.Ordinal);
        Assert.Contains("<link rel=\"canonical\" href=\"https://example.com/a\">", html, StringComparison.Ordinal);
        Assert.DoesNotContain("og:image", html, StringComparison.Ordinal);
    }

    [Fact]
    public void Leaves_a_page_without_a_head_alone() => Assert.Equal("<p>x</p>", HeadTags.Add("<p>x</p>", "{}", Meta));
}
