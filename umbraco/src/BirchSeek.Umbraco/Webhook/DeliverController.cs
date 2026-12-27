using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;

namespace BirchSeek.Receiver.Webhook;

/// <summary>The public address that BirchSeek posts to: https://example.com/birchseek/deliver</summary>
[ApiExplorerSettings(IgnoreApi = true)]
[Route(Path)]
public sealed class DeliverController(IServiceProvider services) : Controller
{
    internal const string Path = "birchseek/deliver";

    private const int MaxBodyBytes = 10 * 1024 * 1024;

    // No antiforgery token: the signature proves the sender.
    [IgnoreAntiforgeryToken]
    [AcceptVerbs("GET", "HEAD", "POST", "PUT", "PATCH", "DELETE")]
    [RequestSizeLimit(MaxBodyBytes)]
    public async Task<IActionResult> Deliver(CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";
        if (!HttpMethods.IsPost(Request.Method))
        {
            Response.Headers.Allow = "POST";
            return Send(Answer.Failed(StatusCodes.Status405MethodNotAllowed, "Use POST."));
        }

        using var body = new MemoryStream();
        await Request.Body.CopyToAsync(body, cancellationToken);
        var receiver = services.GetRequiredService<ArticleReceiver>();
        return Send(await receiver.HandleAsync(
            Request.Headers["X-BirchSeek-Signature"].ToString(),
            Request.Headers["X-BirchSeek-Delivery-Id"].ToString(),
            body.ToArray()));
    }

    private static JsonResult Send(Answer answer) => new(answer, AnswerJson.Options) { StatusCode = answer.StatusCode };
}
