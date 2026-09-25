using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_refresh_token")]
public class SRefreshToken
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "user_id")]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "platform", IsNullable = true)]
    public string? Platform { get; set; }

    [SugarColumn(ColumnName = "employee_id", IsNullable = true)]
    public Guid? EmployeeId { get; set; }

    [SugarColumn(ColumnName = "org_id", IsNullable = true)]
    public Guid? OrgId { get; set; }

    [SugarColumn(ColumnName = "top_dept_id", IsNullable = true)]
    public Guid? TopDeptId { get; set; }

    [SugarColumn(ColumnName = "dept_id", IsNullable = true)]
    public Guid? DeptId { get; set; }

    [SugarColumn(ColumnName = "token_hash")]
    public string TokenHash { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "expires_at")]
    public DateTime ExpiresAt { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}

