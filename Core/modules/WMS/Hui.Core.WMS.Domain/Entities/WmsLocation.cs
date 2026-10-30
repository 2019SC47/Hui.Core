using SqlSugar;

namespace Hui.Core.WMS.Entities;

[SugarTable("wms_location")]
public class WmsLocation
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "warehouse_id")] public Guid WarehouseId { get; set; }
    [SugarColumn(ColumnName = "zone_code", Length = 30)] public string ZoneCode { get; set; } = "";
    [SugarColumn(ColumnName = "code", Length = 50)] public string Code { get; set; } = "";
    [SugarColumn(ColumnName = "name", Length = 100)] public string Name { get; set; } = "";
    [SugarColumn(ColumnName = "capacity", IsNullable = true)] public decimal? Capacity { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
