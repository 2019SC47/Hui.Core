using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.HRM.Entities;

[SugarTable("hrm_contract")]
public class HrmContract : Entity<Guid>
{
    public HrmContract() { }
    public HrmContract(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "employee_id")] public Guid EmployeeId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "contract_no", Length = 50)] public string ContractNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "contract_type", Length = 30)] public string ContractType { get; set; } = HrmContractTypes.FixedTerm;
    [SugarColumn(ColumnName = "start_date")] public DateTime StartDate { get; set; }
    [SugarColumn(ColumnName = "end_date", IsNullable = true)] public DateTime? EndDate { get; set; }
    [SugarColumn(ColumnName = "signed_date", IsNullable = true)] public DateTime? SignedDate { get; set; }
    [SugarColumn(ColumnName = "status", Length = 20)] public string Status { get; set; } = HrmContractStatuses.Draft;
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; } = 1;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
