using System.Text.Json;
using Umbraco.Cms.Core;

namespace BirchSeek.Receiver.Articles;

/// <summary>The stored form of a value for each property editor.</summary>
internal static class PropertyValues
{
    private static readonly string[] TextEditors =
        [Constants.PropertyEditors.Aliases.TextBox, Constants.PropertyEditors.Aliases.TextArea];

    public static readonly IReadOnlyDictionary<string, string[]> EditorsByRole = new Dictionary<string, string[]>
    {
        ["text"] = [Constants.PropertyEditors.Aliases.RichText, Constants.PropertyEditors.Aliases.MarkdownEditor],
        ["title"] = TextEditors,
        ["excerpt"] = TextEditors,
        ["featured image"] = [Constants.PropertyEditors.Aliases.MediaPicker3],
        ["tags"] = [Constants.PropertyEditors.Aliases.Tags],
        ["author"] = TextEditors,
        ["publish date"] =
        [
            Constants.PropertyEditors.Aliases.DateTime,
            Constants.PropertyEditors.Aliases.DateTimeUnspecified,
            Constants.PropertyEditors.Aliases.DateTimeWithTimeZone,
            Constants.PropertyEditors.Aliases.DateOnly,
        ],
        ["SEO title"] = TextEditors,
        ["SEO description"] = TextEditors,
    };

    public static string RichText(string markup) => JsonSerializer.Serialize(new
    {
        markup,
        blocks = new { layout = new { }, contentData = Array.Empty<object>(), settingsData = Array.Empty<object>(), expose = Array.Empty<object>() },
    });

    public static string Media(Guid mediaKey) =>
        JsonSerializer.Serialize(new[] { new { key = Guid.NewGuid(), mediaKey } });

    public static object Date(string editorAlias, DateTime utc) => editorAlias == Constants.PropertyEditors.Aliases.DateTime
        ? utc
        : JsonSerializer.Serialize(new { date = new DateTimeOffset(utc), timeZone = (string?)null });
}
