using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_user")]
public class SUser
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "account")]
    public string Account { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "login_name")]
    public string LoginName { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "password_hash")]
    public string PasswordHash { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "state")]
    public short State { get; set; }

    [SugarColumn(ColumnName = "last_login_at", IsNullable = true)]
    public DateTime? LastLoginAt { get; set; }

    [SugarColumn(ColumnName = "remark", IsNullable = true)]
    public string? Remark { get; set; }

    [SugarColumn(ColumnName = "created_by", IsNullable = true)]
    public Guid? CreatedBy { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_by", IsNullable = true)]
    public Guid? UpdatedBy { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}

