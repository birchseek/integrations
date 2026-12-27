namespace BirchSeek.Receiver.Pages;

/// <summary>What the head of an article page needs.</summary>
/// <param name="JsonLd">An empty string when the article has no structured data.</param>
internal sealed record PageData(string Title, string Description, string JsonLd, Guid? ImageKey);
