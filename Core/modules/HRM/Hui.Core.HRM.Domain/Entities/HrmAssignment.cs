using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.HRM.Entities;

[SugarTable("hrm_assignment")]
public class HrmAssignment : Entity<Guid>
{
    public HrmAssignment() { }
    public HrmAssignment(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "employee_id")] public Guid EmployeeId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "dept_id")] public Guid DeptId { get; set; }
    [SugarColumn(ColumnName = "dept_name", Length = 200)] public string DeptName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "job_title", Length = 100, IsNullable = true)] public string? JobTitle { get; set; }
    [SugarColumn(ColumnName = "effective_from")] public DateTime EffectiveFrom { get; set; }
    [SugarColumn(ColumnName = "effective_to", IsNullable = true)] public DateTime? EffectiveTo { get; set; }
    [SugarColumn(ColumnName = "change_reason", Length = 500, IsNullable = true)] public string? ChangeReason { get; set; }
    [SugarColumn(ColumnName = "status", Length = 20)] public string Status { get; set; } = HrmAssignmentStatuses.Draft;
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; } = 1;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
