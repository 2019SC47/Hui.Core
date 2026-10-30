using SqlSugar;

namespace Hui.Core.EAM.Entities;

[SugarTable("eam_equipment")]
public class EamEquipment
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "code", Length = 50)] public string Code { get; set; } = "";
    [SugarColumn(ColumnName = "name", Length = 200)] public string Name { get; set; } = "";
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "remark", Length = 500, IsNullable = true)] public string? Remark { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "content_hash", Length = 64)] public string ContentHash { get; set; } = "";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
