using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_employee")]
public class SEmployee
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "top_dept_id")] public Guid TopDeptId { get; set; }
    [SugarColumn(ColumnName = "dept_id")] public Guid DeptId { get; set; }
    [SugarColumn(ColumnName = "employee_no")] public string EmployeeNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "job_title", IsNullable = true)] public string? JobTitle { get; set; }
    [SugarColumn(ColumnName = "mobile", IsNullable = true)] public string? Mobile { get; set; }
    [SugarColumn(ColumnName = "email", IsNullable = true)] public string? Email { get; set; }
    [SugarColumn(ColumnName = "state")] public short State { get; set; } = 1;
    [SugarColumn(ColumnName = "joined_at", IsNullable = true)] public DateTime? JoinedAt { get; set; }
    [SugarColumn(ColumnName = "left_at", IsNullable = true)] public DateTime? LeftAt { get; set; }
    [SugarColumn(ColumnName = "created_by", IsNullable = true)] public Guid? CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
