using SqlSugar;

namespace Hui.Core.OA.Entities;

[SugarTable("oa_project")]
public class OaProject
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "owner_user_id")] public Guid OwnerUserId { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "ACTIVE";
    [SugarColumn(ColumnName = "start_date", IsNullable = true)] public DateTime? StartDate { get; set; }
    [SugarColumn(ColumnName = "end_date", IsNullable = true)] public DateTime? EndDate { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("oa_project_member")]
public class OaProjectMember
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "project_id")] public Guid ProjectId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "role")] public string Role { get; set; } = "MEMBER";
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("oa_task")]
public class OaTask
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "project_id")] public Guid ProjectId { get; set; }
    [SugarColumn(ColumnName = "parent_id", IsNullable = true)] public Guid? ParentId { get; set; }
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "assignee_user_id", IsNullable = true)] public Guid? AssigneeUserId { get; set; }
    [SugarColumn(ColumnName = "due_at", IsNullable = true)] public DateTime? DueAt { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "TODO";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "complete_command_id", IsNullable = true)] public Guid? CompleteCommandId { get; set; }
    [SugarColumn(ColumnName = "completed_by", IsNullable = true)] public Guid? CompletedBy { get; set; }
    [SugarColumn(ColumnName = "completed_at", IsNullable = true)] public DateTime? CompletedAt { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
