using SqlSugar;

namespace Hui.Core.EAM.Entities;

[SugarTable("eam_inspection")]
public class EamInspection
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "equipment_id")] public Guid EquipmentId { get; set; }
    [SugarColumn(ColumnName = "equipment_code", Length = 50)] public string EquipmentCode { get; set; } = "";
    [SugarColumn(ColumnName = "equipment_name", Length = 200)] public string EquipmentName { get; set; } = "";
    [SugarColumn(ColumnName = "inspected_at")] public DateTime InspectedAt { get; set; }
    [SugarColumn(ColumnName = "result", Length = 20)] public string Result { get; set; } = "";
    [SugarColumn(ColumnName = "abnormal_remark", Length = 500, IsNullable = true)] public string? AbnormalRemark { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
