using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_user_organization")]
public class SUserOrg
{
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "organization_id", IsPrimaryKey = true)] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "is_primary")] public bool IsPrimary { get; set; }
    [SugarColumn(ColumnName = "created_by", IsNullable = true)] public Guid? CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
