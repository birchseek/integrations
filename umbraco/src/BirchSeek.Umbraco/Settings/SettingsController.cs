using Asp.Versioning;
using BirchSeek.Receiver.Webhook;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using Umbraco.Cms.Api.Management.Controllers;
using Umbraco.Cms.Api.Management.Routing;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Web.Common.Authorization;

namespace BirchSeek.Receiver.Settings;

/// <summary>The API of the dashboard. It never sends the saved secret.</summary>
[ApiVersion("1.0")]
[VersionedApiBackOfficeRoute("birchseek/settings")]
[ApiExplorerSettings(GroupName = "BirchSeek")]
[Authorize(Policy = AuthorizationPolicies.SectionAccessSettings)]
public sealed class SettingsController(IServiceProvider services, IContentTypeService contentTypes) : ManagementApiControllerBase
{
    private readonly SettingsStore _store = services.GetRequiredService<SettingsStore>();

    [HttpGet]
    [ProducesResponseType<SettingsView>(StatusCodes.Status200OK)]
    public ActionResult<SettingsView> Get()
    {
        var delivery = services.GetRequiredService<DeliveryLog>().Latest();
        return new SettingsView(
            $"https://{Request.Host}{Request.PathBase}/{DeliverController.Path}",
            _store.LoadSecret().Length > 0,
            _store.Load(),
            [.. contentTypes.GetAll()
                .Where(type => !type.IsElement)
                .OrderBy(type => type.Name, StringComparer.CurrentCulture)
                .Select(type => new DocumentTypeView(type.Alias, type.Name ?? type.Alias, [.. type.CompositionPropertyTypes
                    .Select(property => new PropertyView(property.Alias, property.Name, property.PropertyEditorAlias))]))],
            delivery is null ? null : new DeliveryView(
                DateTime.SpecifyKind(delivery.Received, DateTimeKind.Utc),
                delivery.Title,
                delivery.Accepted,
                delivery.Result));
    }

    [HttpPut]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public IActionResult Put(SettingsUpdate update)
    {
        if (contentTypes.Get(update.Settings.DocumentType) is null)
        {
            return BadRequest(new ProblemDetails { Title = "Select a document type.", Status = StatusCodes.Status400BadRequest });
        }

        _store.Save(update.Settings, update.Secret);
        return NoContent();
    }
}

public sealed record SettingsUpdate(ReceiverSettings Settings, string? Secret);

public sealed record SettingsView(
    string Endpoint,
    bool HasSecret,
    ReceiverSettings Settings,
    IReadOnlyList<DocumentTypeView> DocumentTypes,
    DeliveryView? LastDelivery);

public sealed record DocumentTypeView(string Alias, string Name, IReadOnlyList<PropertyView> Properties);

public sealed record PropertyView(string Alias, string Name, string Editor);

public sealed record DeliveryView(DateTime Received, string Title, bool Accepted, string Result);
