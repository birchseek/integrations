using System.Text.Encodings.Web;
using System.Text.Json;

namespace BirchSeek.Receiver.Webhook;

internal static class AnswerJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };
}
