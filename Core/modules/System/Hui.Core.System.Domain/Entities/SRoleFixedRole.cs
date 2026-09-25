using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_role_fixed_role")]
public class SRoleFixedRole
{
    [SugarColumn(ColumnName = "role_id", IsPrimaryKey = true)]
    public Guid RoleId { get; set; }

    [SugarColumn(ColumnName = "fixed_role_id", IsPrimaryKey = true)]
    public Guid FixedRoleId { get; set; }

    [SugarColumn(ColumnName = "created_by", IsNullable = true)]
    public Guid? CreatedBy { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}

