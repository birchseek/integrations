using System.Text.Json;
using BirchSeek.Receiver.Articles;
using BirchSeek.Receiver.Webhook;
using Xunit;

namespace BirchSeek.Receiver.Tests;

public class ArticleTests
{
    private const string Id = "0197f9c8-1a2b-7d4e-8f3c-5b6a7c8d9e0f";

    [Fact]
    public void Reads_the_fields()
    {
        var hash = new string('a', 64);
        var article = Read($$"""
            {"id":"{{Id}}","title":" Title ","slug":"title","html":"<p>x</p>","markdown":"x","tags":["a"," a ","",3,"b"],
             "meta":{"title":"SEO"},"featured_image":{"url":"https://api.birchseek.com/m/a.webp","sha256":"{{hash}}"},
             "images":[{"url":"https://api.birchseek.com/m/b.webp","sha256":"../x"},"broken"],
             "published_at":"2026-01-02T00:00:00.000Z","schema":{"@type":"Article"} }
            """);

        Assert.Equal(Guid.Parse(Id), article.Id);
        Assert.Equal("Title", article.Title);
        Assert.Equal(["a", "b"], article.Tags);
        Assert.Equal("SEO", article.SeoTitle);
        Assert.Equal(string.Empty, article.SeoDescription);
        Assert.Equal(new Dictionary<string, string> { ["https://api.birchseek.com/m/a.webp"] = hash }, article.ImageHashes);
        Assert.Equal(new DateTime(2026, 1, 2, 0, 0, 0, DateTimeKind.Utc), article.PublishedAt);
        Assert.Equal("""{"@type":"Article"}""", article.JsonLd);
    }

    [Fact]
    public void A_date_in_the_future_becomes_now()
    {
        var article = Read($$"""{"id":"{{Id}}","title":"T","slug":"t","html":"h","markdown":"m","published_at":"2999-01-01"}""");
        Assert.True(article.PublishedAt <= DateTime.UtcNow);
    }

    [Theory]
    [InlineData("null")]
    [InlineData("""{"id":"1","title":"T","slug":"t","html":"h","markdown":"m"}""")]
    [InlineData("""{"id":"0197f9c8-1a2b-7d4e-8f3c-5b6a7c8d9e0f","title":" ","slug":"t","html":"h","markdown":"m"}""")]
    [InlineData("""{"id":"0197f9c8-1a2b-7d4e-8f3c-5b6a7c8d9e0f","title":"T","slug":"t","html":[],"markdown":"m"}""")]
    public void Refuses_a_bad_article(string article) => Assert.Throws<InvalidPayloadException>(() => Read(article));

    [Theory]
    [InlineData("Tom & Jerry's", "<h1>tom &amp; Jerry's</h1><p>x</p>", "<p>x</p>")]
    [InlineData("Title", "<h1>Other</h1><p>x</p>", "<h1>Other</h1><p>x</p>")]
    [InlineData("Title", "<p>x</p><h1>Title</h1>", "<p>x</p><h1>Title</h1>")]
    public void Takes_out_an_opening_h1_that_repeats_the_title(string title, string html, string expected) =>
        Assert.Equal(expected, OpeningHeading.RemoveFromHtml(html, title));

    [Theory]
    [InlineData("Learn C#", "# learn C# ##\n\nx", "x")]
    [InlineData("Use <b> & co", "# Use &lt;b> & co\n\nx", "x")]
    [InlineData("Title", "# Other\n\nx", "# Other\n\nx")]
    [InlineData("Title", "## Title\n\nx", "## Title\n\nx")]
    public void Takes_out_an_opening_Markdown_h1_that_repeats_the_title(string title, string markdown, string expected) =>
        Assert.Equal(expected, OpeningHeading.RemoveFromMarkdown(markdown, title));

    [Fact]
    public void The_text_of_an_article_has_no_opening_title()
    {
        var article = Read($$"""{"id":"{{Id}}","title":"T","slug":"t","html":"<h1>T</h1>\n<p>x</p>","markdown":"# T\n\nx"}""");
        Assert.Equal(("<p>x</p>", "x"), (article.Html, article.Markdown));
    }

    private static Article Read(string article)
    {
        using var payload = JsonDocument.Parse($$"""{"article":{{article}}}""");
        return Article.FromPayload(payload.RootElement);
    }
}
