using System.Text.Json;
using BirchSeek.Receiver.Storage;
using Umbraco.Cms.Infrastructure.Persistence;
using Umbraco.Cms.Infrastructure.Scoping;
using Umbraco.Extensions;

namespace BirchSeek.Receiver.Webhook;

/// <summary>
/// The last deliveries: to answer a repeated one with the same result, and to show the last one on the dashboard.
/// </summary>
internal sealed class DeliveryLog(IScopeProvider scopes, TimeProvider clock)
{
    private const int Keep = 100;

    public SavedArticle? FindResult(string deliveryId)
    {
        if (deliveryId.Length == 0)
        {
            return null;
        }

        using var scope = scopes.CreateScope(autoComplete: true);
        var row = scope.Database.FirstOrDefault<DeliveryRow>(scope.SqlContext.Sql()
            .SelectAll().From<DeliveryRow>().Where<DeliveryRow>(r => r.DeliveryId == deliveryId && r.Accepted));
        return row is null ? null : JsonSerializer.Deserialize<SavedArticle>(row.Result);
    }

    public DeliveryRow? Latest()
    {
        using var scope = scopes.CreateScope(autoComplete: true);
        return Newest(scope, 1).FirstOrDefault();
    }

    public void AddSuccess(string deliveryId, string title, SavedArticle saved) =>
        Add(deliveryId, title, true, JsonSerializer.Serialize(saved));

    public void AddFailure(string deliveryId, string title, string error) => Add(deliveryId, title, false, error);

    private void Add(string deliveryId, string title, bool accepted, string result)
    {
        using var scope = scopes.CreateScope();
        scope.Database.Insert(new DeliveryRow
        {
            DeliveryId = Cut(deliveryId, 64),
            Received = clock.GetUtcNow().UtcDateTime,
            Title = Cut(title, 255),
            Accepted = accepted,
            Result = Cut(result, 2000),
        });
        var oldestKept = Newest(scope, Keep)[^1].Id;
        scope.Database.Execute(scope.SqlContext.Sql().Delete<DeliveryRow>().Where<DeliveryRow>(r => r.Id < oldestKept));
        scope.Complete();
    }

    private static List<DeliveryRow> Newest(IScope scope, int count) => scope.Database.SkipTake<DeliveryRow>(
        0, count, scope.SqlContext.Sql().SelectAll().From<DeliveryRow>().OrderByDescending<DeliveryRow>(r => r.Id));

    private static string Cut(string text, int length) => text.Length <= length ? text : text[..length];
}
