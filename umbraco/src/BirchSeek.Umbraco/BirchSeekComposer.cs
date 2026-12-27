using BirchSeek.Receiver.Articles;
using BirchSeek.Receiver.Media;
using BirchSeek.Receiver.Pages;
using BirchSeek.Receiver.Settings;
using BirchSeek.Receiver.Webhook;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Web.Common.ApplicationBuilder;

namespace BirchSeek.Receiver;

public sealed class BirchSeekComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        builder.Services.TryAddSingleton(TimeProvider.System);
        builder.Services
            .AddSingleton<SettingsStore>()
            .AddSingleton<DeliveryLog>()
            .AddSingleton<PageStore>()
            .AddSingleton<ImageLibrary>()
            .AddSingleton<ArticleWriter>()
            .AddSingleton<ArticleReceiver>()
            .AddHttpClient(ImageLibrary.ClientName, client =>
            {
                client.Timeout = ImageLibrary.Timeout;
                client.MaxResponseContentBufferSize = ImageLibrary.MaxBytes;
            })
            .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { AllowAutoRedirect = false });
        builder.Services.Configure<UmbracoPipelineOptions>(options => options.AddFilter(
            new UmbracoPipelineFilter("BirchSeek") { PostPipeline = app => app.UseMiddleware<HeadTagsMiddleware>() }));
    }
}
