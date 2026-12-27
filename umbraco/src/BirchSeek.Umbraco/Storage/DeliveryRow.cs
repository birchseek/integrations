using NPoco;
using Umbraco.Cms.Infrastructure.Persistence.DatabaseAnnotations;

namespace BirchSeek.Receiver.Storage;

[TableName(Table)]
[PrimaryKey("id", AutoIncrement = true)]
[ExplicitColumns]
internal sealed class DeliveryRow
{
    public const string Table = "birchseekDelivery";

    [Column("id")]
    [PrimaryKeyColumn(AutoIncrement = true)]
    public int Id { get; set; }

    [Column("deliveryId")]
    [Length(64)]
    [Index(IndexTypes.NonClustered, Name = "IX_birchseekDelivery_deliveryId")]
    public string DeliveryId { get; set; } = string.Empty;

    [Column("received")]
    public DateTime Received { get; set; }

    [Column("title")]
    [Length(255)]
    public string Title { get; set; } = string.Empty;

    [Column("accepted")]
    public bool Accepted { get; set; }

    /// <summary>The saved article as JSON, or the error.</summary>
    [Column("result")]
    [Length(2000)]
    public string Result { get; set; } = string.Empty;
}
