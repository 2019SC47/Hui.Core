using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.TMS.Entities;

[SugarTable("tms_consignment")]
public class TmsConsignment : Entity<Guid>
{
    public TmsConsignment() { }
    public TmsConsignment(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "consignment_no", Length = 50)] public string ConsignmentNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "delivery_id")] public Guid DeliveryId { get; set; }
    [SugarColumn(ColumnName = "delivery_no", Length = 50)] public string DeliveryNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "delivery_status", Length = 30)] public string DeliveryStatus { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "carrier_name", Length = 100, IsNullable = true)] public string? CarrierName { get; set; }
    [SugarColumn(ColumnName = "note", Length = 500, IsNullable = true)] public string? Note { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; } = 1;
    [SugarColumn(ColumnName = "track_guard")] public int TrackGuard { get; set; }
    [SugarColumn(ColumnName = "status", Length = 20)] public string Status { get; set; } = TmsStatuses.Draft;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
