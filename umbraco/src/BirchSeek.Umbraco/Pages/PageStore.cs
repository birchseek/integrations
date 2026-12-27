using System.Text.Json;
using BirchSeek.Receiver.Storage;
using Umbraco.Cms.Core.Cache;
using Umbraco.Cms.Infrastructure.Scoping;
using Umbraco.Extensions;

namespace BirchSeek.Receiver.Pages;

internal sealed class PageStore(IScopeProvider scopes, AppCaches caches)
{
    // Another server of the same site sees a new delivery after this time.
    private static readonly TimeSpan CacheTime = TimeSpan.FromMinutes(1);

    private static readonly PageData None = new(string.Empty, string.Empty, string.Empty, null);

    /// <returns>Null when the document is not a BirchSeek article.</returns>
    public PageData? Find(Guid contentKey)
    {
        var page = caches.RuntimeCache.GetCacheItem(CacheKey(contentKey), () => Read(contentKey), CacheTime);
        return page == None ? null : page;
    }

    public void Save(Guid contentKey, PageData page)
    {
        var row = new PageRow { ContentKey = contentKey, Data = JsonSerializer.Serialize(page) };
        using (var scope = scopes.CreateScope())
        {
            if (scope.Database.Update(row) == 0)
            {
                scope.Database.Insert(row);
            }

            scope.Complete();
        }

        caches.RuntimeCache.ClearByKey(CacheKey(contentKey));
    }

    private static string CacheKey(Guid contentKey) => $"birchseek-page-{contentKey}";

    private PageData Read(Guid contentKey)
    {
        using var scope = scopes.CreateScope(autoComplete: true);
        var row = scope.Database.SingleOrDefaultById<PageRow>(contentKey);
        return (row is null ? null : JsonSerializer.Deserialize<PageData>(row.Data)) ?? None;
    }
}
