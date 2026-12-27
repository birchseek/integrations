namespace BirchSeek.Receiver.Settings;

/// <summary>
/// What the admin saved on the dashboard. A property alias is empty when that part of an article is not saved.
/// </summary>
public sealed record ReceiverSettings
{
    public string DocumentType { get; init; } = string.Empty;

    /// <summary>The page above new articles. Null puts them at the root.</summary>
    public Guid? ParentKey { get; init; }

    public bool Publish { get; init; }

    /// <summary>Adds the meta tags that a page does not have.</summary>
    public bool AddMetaTags { get; init; } = true;

    /// <summary>The author of new articles. Empty: the author that BirchSeek sends.</summary>
    public string Author { get; init; } = string.Empty;

    public PropertyAliases Properties { get; init; } = new();
}

public sealed record PropertyAliases
{
    public string Body { get; init; } = string.Empty;

    public string Title { get; init; } = string.Empty;

    public string Excerpt { get; init; } = string.Empty;

    public string Image { get; init; } = string.Empty;

    public string Tags { get; init; } = string.Empty;

    public string Author { get; init; } = string.Empty;

    public string PublishDate { get; init; } = string.Empty;

    public string SeoTitle { get; init; } = string.Empty;

    public string SeoDescription { get; init; } = string.Empty;
}
