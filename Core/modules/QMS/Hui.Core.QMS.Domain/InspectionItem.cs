using SqlSugar;

namespace Hui.Core.QMS.Entities;

[SugarTable("qms_inspection_item")]
public class InspectionItem
{
    [SugarColumn(IsPrimaryKey = true)]
    public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")]
    public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "code", Length = 50)]
    public string Code { get; set; } = "";
    [SugarColumn(ColumnName = "name", Length = 200)]
    public string Name { get; set; } = "";
    [SugarColumn(ColumnName = "measurement_type", Length = 20)]
    public string MeasurementType { get; set; } = "qualitative";
    [SugarColumn(ColumnName = "unit", Length = 30, IsNullable = true)]
    public string? Unit { get; set; }
    [SugarColumn(ColumnName = "enabled")]
    public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "revision")]
    public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")]
    public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)]
    public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}
