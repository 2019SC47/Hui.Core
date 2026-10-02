using SqlSugar;

namespace Hui.Core.OA.Entities;

[SugarTable("oa_supply")]
public class OaSupply
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "unit")] public string Unit { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "balance_qty")] public decimal BalanceQty { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("oa_supply_request")]
public class OaSupplyRequest
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "request_no")] public string RequestNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "applicant_user_id")] public Guid ApplicantUserId { get; set; }
    [SugarColumn(ColumnName = "employee_id")] public Guid EmployeeId { get; set; }
    [SugarColumn(ColumnName = "department_id")] public Guid DepartmentId { get; set; }
    [SugarColumn(ColumnName = "purpose")] public string Purpose { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "execution_status")] public string ExecutionStatus { get; set; } = "PENDING";
    [SugarColumn(ColumnName = "workflow_instance_id", IsNullable = true)] public Guid? WorkflowInstanceId { get; set; }
    [SugarColumn(ColumnName = "submitted_at", IsNullable = true)] public DateTime? SubmittedAt { get; set; }
    [SugarColumn(ColumnName = "approved_at", IsNullable = true)] public DateTime? ApprovedAt { get; set; }
    [SugarColumn(ColumnName = "canceled_at", IsNullable = true)] public DateTime? CanceledAt { get; set; }
    [SugarColumn(ColumnName = "issued_by", IsNullable = true)] public Guid? IssuedBy { get; set; }
    [SugarColumn(ColumnName = "issued_at", IsNullable = true)] public DateTime? IssuedAt { get; set; }
    [SugarColumn(ColumnName = "issue_command_id", IsNullable = true)] public Guid? IssueCommandId { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("oa_supply_request_item")]
public class OaSupplyRequestItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "request_id")] public Guid RequestId { get; set; }
    [SugarColumn(ColumnName = "line_no")] public int LineNo { get; set; }
    [SugarColumn(ColumnName = "supply_id")] public Guid SupplyId { get; set; }
    [SugarColumn(ColumnName = "quantity")] public decimal Quantity { get; set; }
    [SugarColumn(ColumnName = "issued_quantity")] public decimal IssuedQuantity { get; set; }
}

[SugarTable("oa_supply_flow")]
public class OaSupplyFlow
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "supply_id")] public Guid SupplyId { get; set; }
    [SugarColumn(ColumnName = "request_item_id", IsNullable = true)] public Guid? RequestItemId { get; set; }
    [SugarColumn(ColumnName = "direction")] public string Direction { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "quantity")] public decimal Quantity { get; set; }
    [SugarColumn(ColumnName = "balance_after")] public decimal BalanceAfter { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "operator_user_id")] public Guid OperatorUserId { get; set; }
    [SugarColumn(ColumnName = "occurred_at")] public DateTime OccurredAt { get; set; }
}
