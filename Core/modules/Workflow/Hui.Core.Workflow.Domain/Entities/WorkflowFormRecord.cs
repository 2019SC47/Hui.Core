using SqlSugar;

namespace Hui.Core.Workflow.Entities;

[SugarTable("wf_form_record")]
public class WorkflowFormRecord
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "application_id")] public Guid ApplicationId { get; set; }
    [SugarColumn(ColumnName = "application_version_id")] public Guid ApplicationVersionId { get; set; }
    [SugarColumn(ColumnName = "owner_user_id")] public Guid OwnerUserId { get; set; }
    [SugarColumn(ColumnName = "organization_id", IsNullable = true)] public Guid? OrganizationId { get; set; }
    [SugarColumn(ColumnName = "department_id", IsNullable = true)] public Guid? DepartmentId { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = WorkflowFormRecordStatuses.Draft;
    [SugarColumn(ColumnName = "data", ColumnDataType = "jsonb")] public string Data { get; set; } = "{}";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "workflow_instance_id", IsNullable = true)] public Guid? WorkflowInstanceId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

