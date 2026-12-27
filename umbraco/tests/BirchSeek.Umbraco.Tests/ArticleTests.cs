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

    private static Article Read(string article)
    {
        using var payload = JsonDocument.Parse($$"""{"article":{{article}}}""");
        return Article.FromPayload(payload.RootElement);
    }
}
