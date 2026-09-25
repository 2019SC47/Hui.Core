using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_role_permission")]
public class SRolePermission
{
    [SugarColumn(ColumnName = "role_id", IsPrimaryKey = true)]
    public Guid RoleId { get; set; }

    [SugarColumn(ColumnName = "permission_code", IsPrimaryKey = true)]
    public string PermissionCode { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "created_by", IsNullable = true)]
    public Guid? CreatedBy { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}

