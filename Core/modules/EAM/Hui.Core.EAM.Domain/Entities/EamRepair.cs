using SqlSugar;

namespace Hui.Core.EAM.Entities;

[SugarTable("eam_repair")]
public class EamRepair
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "equipment_id")] public Guid EquipmentId { get; set; }
    [SugarColumn(ColumnName = "equipment_code", Length = 50)] public string EquipmentCode { get; set; } = "";
    [SugarColumn(ColumnName = "equipment_name", Length = 200)] public string EquipmentName { get; set; } = "";
    [SugarColumn(ColumnName = "fault_desc", Length = 2000)] public string FaultDesc { get; set; } = "";
    [SugarColumn(ColumnName = "repaired_at", IsNullable = true)] public DateTime? RepairedAt { get; set; }
    [SugarColumn(ColumnName = "result", Length = 500, IsNullable = true)] public string? Result { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
