using SqlSugar;

namespace Hui.Core.OA.Entities;

[SugarTable("oa_asset")]
public class OaAsset
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "asset_no")] public string AssetNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "specification", IsNullable = true)] public string? Specification { get; set; }
    [SugarColumn(ColumnName = "custodian_employee_id")] public Guid CustodianEmployeeId { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("oa_asset_loan")]
public class OaAssetLoan
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "request_no")] public string RequestNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "applicant_user_id")] public Guid ApplicantUserId { get; set; }
    [SugarColumn(ColumnName = "employee_id")] public Guid EmployeeId { get; set; }
    [SugarColumn(ColumnName = "department_id")] public Guid DepartmentId { get; set; }
    [SugarColumn(ColumnName = "asset_id")] public Guid AssetId { get; set; }
    [SugarColumn(ColumnName = "purpose")] public string Purpose { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "expected_return_at")] public DateTime ExpectedReturnAt { get; set; }
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "execution_status")] public string ExecutionStatus { get; set; } = OaAssetLoanExecutionStatuses.Pending;
    [SugarColumn(ColumnName = "workflow_instance_id", IsNullable = true)] public Guid? WorkflowInstanceId { get; set; }
    [SugarColumn(ColumnName = "submitted_at", IsNullable = true)] public DateTime? SubmittedAt { get; set; }
    [SugarColumn(ColumnName = "approved_at", IsNullable = true)] public DateTime? ApprovedAt { get; set; }
    [SugarColumn(ColumnName = "canceled_at", IsNullable = true)] public DateTime? CanceledAt { get; set; }
    [SugarColumn(ColumnName = "borrowed_at", IsNullable = true)] public DateTime? BorrowedAt { get; set; }
    [SugarColumn(ColumnName = "borrowed_by_user_id", IsNullable = true)] public Guid? BorrowedByUserId { get; set; }
    [SugarColumn(ColumnName = "returned_at", IsNullable = true)] public DateTime? ReturnedAt { get; set; }
    [SugarColumn(ColumnName = "returned_by_user_id", IsNullable = true)] public Guid? ReturnedByUserId { get; set; }
    [SugarColumn(ColumnName = "borrow_command_id", IsNullable = true)] public Guid? BorrowCommandId { get; set; }
    [SugarColumn(ColumnName = "return_command_id", IsNullable = true)] public Guid? ReturnCommandId { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
