using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_user_role")]
public class SUserRole
{
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "role_id", IsPrimaryKey = true)]
    public Guid RoleId { get; set; }

    [SugarColumn(ColumnName = "created_by", IsNullable = true)]
    public Guid? CreatedBy { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}

