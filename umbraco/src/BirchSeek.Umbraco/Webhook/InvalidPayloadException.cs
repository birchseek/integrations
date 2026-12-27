namespace BirchSeek.Receiver.Webhook;

/// <summary>The body is signed but is not an article. The message is safe to send back.</summary>
internal sealed class InvalidPayloadException(string message) : Exception(message);
