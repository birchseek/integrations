using System.Security.Cryptography;
using System.Text.Json;
using BirchSeek.Receiver.Storage;
using Microsoft.AspNetCore.DataProtection;
using Umbraco.Cms.Infrastructure.Scoping;

namespace BirchSeek.Receiver.Settings;

internal sealed class SettingsStore(IScopeProvider scopes, IDataProtectionProvider protection)
{
    private readonly IDataProtector _protector = protection.CreateProtector("BirchSeek.SigningSecret");

    public ReceiverSettings Load() => JsonSerializer.Deserialize<ReceiverSettings>(Row().Settings) ?? new ReceiverSettings();

    /// <returns>An empty string when no secret is saved or the data protection keys of the site changed.</returns>
    public string LoadSecret()
    {
        var sealedSecret = Row().Secret;
        try
        {
            return sealedSecret.Length == 0 ? string.Empty : _protector.Unprotect(sealedSecret);
        }
        catch (CryptographicException)
        {
            return string.Empty;
        }
    }

    /// <param name="newSecret">Null or empty keeps the saved secret.</param>
    public void Save(ReceiverSettings settings, string? newSecret)
    {
        var row = Row();
        row.Settings = JsonSerializer.Serialize(settings);
        if (!string.IsNullOrWhiteSpace(newSecret))
        {
            row.Secret = _protector.Protect(newSecret.Trim());
        }

        using var scope = scopes.CreateScope();
        if (scope.Database.Update(row) == 0)
        {
            scope.Database.Insert(row);
        }

        scope.Complete();
    }

    private SettingsRow Row()
    {
        using var scope = scopes.CreateScope(autoComplete: true);
        return scope.Database.SingleOrDefaultById<SettingsRow>(SettingsRow.OnlyId) ?? new SettingsRow();
    }
}
