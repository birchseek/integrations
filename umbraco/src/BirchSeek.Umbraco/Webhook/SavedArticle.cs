namespace BirchSeek.Receiver.Webhook;

/// <param name="Status">"draft" or "published".</param>
/// <param name="Url">Null when the document has no public address.</param>
internal sealed record SavedArticle(string Id, string Status, string? Url);
