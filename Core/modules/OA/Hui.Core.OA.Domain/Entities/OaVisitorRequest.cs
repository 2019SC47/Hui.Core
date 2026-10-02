using SqlSugar;

namespace Hui.Core.OA.Entities;

[SugarTable("oa_visitor_request")]
public class OaVisitorRequest
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "request_no")] public string RequestNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "applicant_user_id")] public Guid ApplicantUserId { get; set; }
    [SugarColumn(ColumnName = "employee_id")] public Guid EmployeeId { get; set; }
    [SugarColumn(ColumnName = "department_id")] public Guid DepartmentId { get; set; }
    [SugarColumn(ColumnName = "visitor_name")] public string VisitorName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "contact", IsNullable = true)] public string? Contact { get; set; }
    [SugarColumn(ColumnName = "host_employee_id")] public Guid HostEmployeeId { get; set; }
    [SugarColumn(ColumnName = "start_at")] public DateTime StartAt { get; set; }
    [SugarColumn(ColumnName = "end_at")] public DateTime EndAt { get; set; }
    [SugarColumn(ColumnName = "purpose")] public string Purpose { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "execution_status")] public string ExecutionStatus { get; set; } = OaVisitorExecutionStatuses.Pending;
    [SugarColumn(ColumnName = "workflow_instance_id", IsNullable = true)] public Guid? WorkflowInstanceId { get; set; }
    [SugarColumn(ColumnName = "submitted_at", IsNullable = true)] public DateTime? SubmittedAt { get; set; }
    [SugarColumn(ColumnName = "approved_at", IsNullable = true)] public DateTime? ApprovedAt { get; set; }
    [SugarColumn(ColumnName = "canceled_at", IsNullable = true)] public DateTime? CanceledAt { get; set; }
    [SugarColumn(ColumnName = "arrived_at", IsNullable = true)] public DateTime? ArrivedAt { get; set; }
    [SugarColumn(ColumnName = "arrived_by_user_id", IsNullable = true)] public Guid? ArrivedByUserId { get; set; }
    [SugarColumn(ColumnName = "arrive_command_id", IsNullable = true)] public Guid? ArriveCommandId { get; set; }
    [SugarColumn(ColumnName = "left_at", IsNullable = true)] public DateTime? LeftAt { get; set; }
    [SugarColumn(ColumnName = "left_by_user_id", IsNullable = true)] public Guid? LeftByUserId { get; set; }
    [SugarColumn(ColumnName = "leave_command_id", IsNullable = true)] public Guid? LeaveCommandId { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
