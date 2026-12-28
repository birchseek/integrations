using System.Text.Json;
using BirchSeek.Receiver.Articles;
using BirchSeek.Receiver.Settings;
using Microsoft.Extensions.Logging;

namespace BirchSeek.Receiver.Webhook;

/// <summary>Checks a delivery and gives the answer for it. The rules are at https://birchseek.com/docs/webhook/</summary>
internal sealed partial class ArticleReceiver(
    SettingsStore settingsStore,
    ArticleWriter writer,
    DeliveryLog log,
    TimeProvider clock,
    ILogger<ArticleReceiver> logger) : IDisposable
{
    private const string Name = "umbraco/1.0.1";

    // One delivery at a time: BirchSeek can send a delivery again while the first request still copies images.
    private readonly SemaphoreSlim _oneDelivery = new(1, 1);

    public async Task<Answer> HandleAsync(string signature, string deliveryId, byte[] body)
    {
        var settings = settingsStore.Load();
        if (!Signature.IsValid(signature, body, settingsStore.LoadSecret(), clock.GetUtcNow().ToUnixTimeSeconds()))
        {
            return Answer.Failed(401, "The signature is not valid.");
        }

        try
        {
            using var payload = JsonDocument.Parse(body);
            var root = payload.RootElement;
            return Article.Text(root, "event") switch
            {
                "ping" => new Answer(200, true) { Receiver = Name },
                "article.published" => await ReceiveAsync(root, settings, deliveryId),
                _ => Answer.Failed(400, "The event is not known."),
            };
        }
        catch (JsonException)
        {
            return Answer.Failed(400, "The body is not valid JSON.");
        }
        catch (InvalidPayloadException e)
        {
            return Answer.Failed(400, e.Message);
        }
    }

    public void Dispose() => _oneDelivery.Dispose();

    private async Task<Answer> ReceiveAsync(JsonElement payload, ReceiverSettings settings, string deliveryId)
    {
        var article = Article.FromPayload(payload);
        if (payload.TryGetProperty("test", out var test) && test.ValueKind == JsonValueKind.True)
        {
            try
            {
                writer.Check(settings);
                return new Answer(200, true) { Test = true };
            }
            catch (SetupException e)
            {
                return Answer.Failed(500, e.Message);
            }
        }

        await _oneDelivery.WaitAsync();
        try
        {
            if (log.FindResult(deliveryId) is { } earlier)
            {
                return Answer.Saved(earlier);
            }

            var saved = await writer.WriteAsync(article, settings);
            log.AddSuccess(deliveryId, article.Title, saved);
            return Answer.Saved(saved);
        }
        catch (Exception e)
        {
            LogFailure(logger, article.Id, e);
            log.AddFailure(deliveryId, article.Title, e.Message);
            return Answer.Failed(500, e is SetupException ? e.Message : "Umbraco could not save the article.");
        }
        finally
        {
            _oneDelivery.Release();
        }
    }

    [LoggerMessage(LogLevel.Error, "BirchSeek could not save the article {ArticleId}")]
    private static partial void LogFailure(ILogger logger, Guid articleId, Exception exception);
}
