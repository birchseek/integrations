using NPoco;
using Umbraco.Cms.Infrastructure.Persistence.DatabaseAnnotations;

namespace BirchSeek.Receiver.Storage;

/// <summary>What the page of an article needs in its head.</summary>
[TableName(Table)]
[PrimaryKey("contentKey", AutoIncrement = false)]
[ExplicitColumns]
internal sealed class PageRow
{
    public const string Table = "birchseekPage";

    [Column("contentKey")]
    [PrimaryKeyColumn(AutoIncrement = false)]
    public Guid ContentKey { get; set; }

    /// <summary><see cref="Pages.PageData"/> as JSON.</summary>
    [Column("data")]
    [SpecialDbType(SpecialDbTypes.NVARCHARMAX)]
    public string Data { get; set; } = "{}";
}
