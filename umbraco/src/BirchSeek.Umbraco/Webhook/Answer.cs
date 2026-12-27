using System.Text.Json.Serialization;

namespace BirchSeek.Receiver.Webhook;

internal sealed record Answer([property: JsonIgnore] int StatusCode, bool Ok)
{
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Receiver { get; init; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    public bool Test { get; init; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Id { get; init; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Status { get; init; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Url { get; init; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Error { get; init; }

    public static Answer Saved(SavedArticle article) =>
        new(200, true) { Id = article.Id, Status = article.Status, Url = article.Url };

    public static Answer Failed(int statusCode, string error) => new(statusCode, false) { Error = error };
}
