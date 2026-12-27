using System.Text;
using BirchSeek.Receiver.Settings;
using Microsoft.AspNetCore.Http;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.Routing;
using Umbraco.Cms.Core.Web;
using Umbraco.Cms.Web.Common.Routing;
using Umbraco.Extensions;

namespace BirchSeek.Receiver.Pages;

/// <summary>Changes only the public page of a BirchSeek article. Each other response passes without a copy.</summary>
internal sealed class HeadTagsMiddleware(
    RequestDelegate next,
    PageStore pages,
    SettingsStore settings,
    IUmbracoContextAccessor umbracoContexts,
    IPublishedUrlProvider urls)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var content = context.Features.Get<UmbracoRouteValues>()?.PublishedRequest.PublishedContent;
        var page = content is null || !HttpMethods.IsGet(context.Request.Method) ? null : pages.Find(content.Key);
        if (content is null || page is null)
        {
            await next(context);
            return;
        }

        var body = context.Response.Body;
        using var copy = new MemoryStream();
        context.Response.Body = copy;
        try
        {
            await next(context);
        }
        finally
        {
            context.Response.Body = body;
        }

        var bytes = copy.ToArray();
        var isPage = context.Response.StatusCode == StatusCodes.Status200OK
            && context.Response.ContentType?.StartsWith("text/html", StringComparison.OrdinalIgnoreCase) == true;
        if (isPage)
        {
            bytes = Encoding.UTF8.GetBytes(HeadTags.Add(Encoding.UTF8.GetString(bytes), page.JsonLd, Meta(content, page)));
            context.Response.ContentLength = bytes.Length;
        }

        await body.WriteAsync(bytes, context.RequestAborted);
    }

    private HeadTags.Meta? Meta(IPublishedContent content, PageData page)
    {
        if (!settings.Load().AddMetaTags)
        {
            return null;
        }

        var image = page.ImageKey is { } key && umbracoContexts.TryGetUmbracoContext(out var umbraco)
            ? umbraco.Media?.GetById(key)
            : null;
        return new HeadTags.Meta(
            page.Title.Length > 0 ? page.Title : content.Name,
            page.Description,
            content.Url(urls, mode: UrlMode.Absolute),
            image?.MediaUrl(urls, mode: UrlMode.Absolute),
            image?.Name);
    }
}
