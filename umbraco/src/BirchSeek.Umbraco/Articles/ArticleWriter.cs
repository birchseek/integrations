using System.Text.Json;
using BirchSeek.Receiver.Media;
using BirchSeek.Receiver.Pages;
using BirchSeek.Receiver.Settings;
using BirchSeek.Receiver.Webhook;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.Routing;
using Umbraco.Cms.Core.Security;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Web;
using Umbraco.Extensions;

namespace BirchSeek.Receiver.Articles;

/// <summary>Creates and updates the document of an article. The key of the document is the ID of the article.</summary>
internal sealed class ArticleWriter(
    IContentService contents,
    IContentTypeService contentTypes,
    ILanguageService languages,
    IHtmlSanitizer sanitizer,
    IUmbracoContextFactory umbracoContexts,
    IPublishedUrlProvider urls,
    ImageLibrary images,
    PageStore pages)
{
    private const string UrlNameAlias = "umbracoUrlName";

    /// <exception cref="SetupException">The settings do not fit the site.</exception>
    public void Check(ReceiverSettings settings)
    {
        var type = DocumentType(settings);
        if (settings.ParentKey is { } parentKey && contents.GetById(parentKey) is not { Trashed: false })
        {
            throw new SetupException("The parent page in the BirchSeek settings does not exist.");
        }

        if (settings.Properties.Body.Length == 0)
        {
            throw new SetupException("Select the property for the article text in the BirchSeek settings.");
        }

        foreach (var (role, alias) in Roles(settings.Properties).Where(role => role.Alias.Length > 0))
        {
            var property = type.CompositionPropertyTypes.FirstOrDefault(property => property.Alias == alias);
            if (property is null || !PropertyValues.EditorsByRole[role].Contains(property.PropertyEditorAlias))
            {
                throw new SetupException($"The property \"{alias}\" for the {role} is not in the document type or has another editor.");
            }
        }
    }

    public async Task<SavedArticle> WriteAsync(Article article, ReceiverSettings settings)
    {
        Check(settings);
        var content = contents.GetById(article.Id);
        var isNew = content is null;
        content ??= Create(article, settings);
        var culture = content.ContentType.VariesByCulture() ? await CultureAsync(article.Locale) : null;
        var values = new Values(content, culture);
        var image = await images.CopyAsync(article.ImageUrl, article.ImageHashes.GetValueOrDefault(article.ImageUrl), article.ImageAlt);

        await SetContentAsync(values, article, settings.Properties, image);
        if (isNew)
        {
            SetDefaults(values, article, settings);
        }

        var isPublished = isNew ? settings.Publish : IsPublished(content, culture);
        Save(content, isPublished, culture);
        pages.Save(content.Key, new PageData(article.SeoTitle, article.SeoDescription, article.JsonLd, image?.Key));

        return new SavedArticle(content.Key.ToString(), isPublished ? "published" : "draft", Url(content.Key, culture));
    }

    private static IEnumerable<(string Role, string Alias)> Roles(PropertyAliases aliases) =>
    [
        ("text", aliases.Body),
        ("title", aliases.Title),
        ("excerpt", aliases.Excerpt),
        ("featured image", aliases.Image),
        ("tags", aliases.Tags),
        ("author", aliases.Author),
        ("publish date", aliases.PublishDate),
        ("SEO title", aliases.SeoTitle),
        ("SEO description", aliases.SeoDescription),
    ];

    /// <summary>Umbraco keeps the published flag on a document in the recycle bin.</summary>
    private static bool IsPublished(IContent content, string? culture) =>
        !content.Trashed && (culture is null ? content.Published : content.IsCulturePublished(culture));

    private IContentType DocumentType(ReceiverSettings settings) => contentTypes.Get(settings.DocumentType)
        ?? throw new SetupException("Select a document type in the BirchSeek settings.");

    private Content Create(Article article, ReceiverSettings settings)
    {
        var parent = settings.ParentKey is { } parentKey ? contents.GetById(parentKey) : null;
        var type = DocumentType(settings);
        return parent is null
            ? new Content(article.Title, Constants.System.Root, type) { Key = article.Id }
            : new Content(article.Title, parent, type) { Key = article.Id };
    }

    /// <summary>What each delivery replaces.</summary>
    private async Task SetContentAsync(Values values, Article article, PropertyAliases aliases, LibraryImage? image)
    {
        values.SetName(article.Title);
        values.Set(aliases.Title, article.Title);
        values.Set(aliases.Excerpt, article.Excerpt);
        values.Set(aliases.SeoTitle, article.SeoTitle);
        values.Set(aliases.SeoDescription, article.SeoDescription);
        values.Set(aliases.Body, await BodyAsync(article, values.EditorOf(aliases.Body)));
        if (image is not null)
        {
            values.Set(aliases.Image, PropertyValues.Media(image.Key));
        }
    }

    private static void SetDefaults(Values values, Article article, ReceiverSettings settings)
    {
        var aliases = settings.Properties;
        values.Set(UrlNameAlias, article.Slug);
        values.Set(aliases.Author, settings.Author.Length > 0 ? settings.Author : article.Author);
        values.Set(aliases.Tags, JsonSerializer.Serialize(article.Tags));
        values.Set(aliases.PublishDate, PropertyValues.Date(values.EditorOf(aliases.PublishDate), article.PublishedAt));
    }

    private async Task<string> BodyAsync(Article article, string editorAlias)
    {
        ArticleBody.CopyImage copyImage = (url, alt) => images.CopyAsync(url, article.ImageHashes.GetValueOrDefault(url), alt);
        if (editorAlias == Constants.PropertyEditors.Aliases.MarkdownEditor)
        {
            return await ArticleBody.ToMarkdownAsync(article.Markdown, copyImage);
        }

        return PropertyValues.RichText(sanitizer.Sanitize(await ArticleBody.ToRichTextAsync(article.Html, copyImage)));
    }

    /// <summary>The language of the site for a locale such as "en-US", or the default language.</summary>
    private async Task<string> CultureAsync(string locale)
    {
        var all = (await languages.GetAllAsync()).ToList();
        var code = locale.Split('-')[0];
        var match = all.Find(language => language.IsoCode.Equals(locale, StringComparison.OrdinalIgnoreCase))
            ?? all.Find(language => language.IsoCode.Split('-')[0].Equals(code, StringComparison.OrdinalIgnoreCase));
        return match?.IsoCode ?? await languages.GetDefaultIsoCodeAsync();
    }

    private void Save(IContent content, bool publish, string? culture)
    {
        var saved = contents.Save(content);
        if (!saved.Success)
        {
            throw new InvalidOperationException($"Umbraco refused the save: {saved.Result}.");
        }

        if (!publish)
        {
            return;
        }

        var published = contents.Publish(content, [culture ?? "*"]);
        if (!published.Success)
        {
            var invalid = string.Join(", ", published.InvalidProperties?.Select(property => property.Alias) ?? []);
            throw new InvalidOperationException($"Umbraco refused to publish: {published.Result} {invalid}".TrimEnd());
        }
    }

    private string? Url(Guid key, string? culture)
    {
        using var context = umbracoContexts.EnsureUmbracoContext();
        var url = urls.GetUrl(key, UrlMode.Absolute, culture);
        return Uri.TryCreate(url, UriKind.Absolute, out var absolute) && absolute.Scheme.StartsWith("http", StringComparison.Ordinal)
            ? url
            : null;
    }

    /// <summary>Sets the values of one document, in one culture when the property has cultures.</summary>
    private sealed class Values(IContent content, string? culture)
    {
        public void SetName(string name)
        {
            if (culture is null)
            {
                content.Name = name;
            }
            else
            {
                content.SetCultureName(name, culture);
            }
        }

        /// <summary>Skips a property that the document type does not have.</summary>
        public void Set(string alias, object value)
        {
            if (content.Properties.TryGetValue(alias, out var property))
            {
                content.SetValue(alias, value, property.PropertyType.VariesByCulture() ? culture : null);
            }
        }

        public string EditorOf(string alias) =>
            content.Properties.TryGetValue(alias, out var property) ? property.PropertyType.PropertyEditorAlias : string.Empty;
    }
}
