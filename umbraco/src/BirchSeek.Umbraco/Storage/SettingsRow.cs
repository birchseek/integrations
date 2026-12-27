using NPoco;
using Umbraco.Cms.Infrastructure.Persistence.DatabaseAnnotations;

namespace BirchSeek.Receiver.Storage;

/// <summary>The table has one row.</summary>
[TableName(Table)]
[PrimaryKey("id", AutoIncrement = false)]
[ExplicitColumns]
internal sealed class SettingsRow
{
    public const string Table = "birchseekSettings";

    public const int OnlyId = 1;

    [Column("id")]
    [PrimaryKeyColumn(AutoIncrement = false)]
    public int Id { get; set; } = OnlyId;

    [Column("settings")]
    [SpecialDbType(SpecialDbTypes.NVARCHARMAX)]
    public string Settings { get; set; } = "{}";

    /// <summary>Encrypted with the data protection keys of the site.</summary>
    [Column("secret")]
    [SpecialDbType(SpecialDbTypes.NVARCHARMAX)]
    public string Secret { get; set; } = string.Empty;
}
