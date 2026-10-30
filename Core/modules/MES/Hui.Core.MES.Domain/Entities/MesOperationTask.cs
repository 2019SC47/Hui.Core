using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.MES.Entities;

[SugarTable("mes_operation_task")]
public class MesOperationTask : Entity<Guid>
{
    public MesOperationTask() { }
    public MesOperationTask(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "work_order_id")] public Guid WorkOrderId { get; set; }
    [SugarColumn(ColumnName = "operation_no", Length = 50)] public string OperationNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "operation_name", Length = 100)] public string OperationName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "sequence")] public int Sequence { get; set; } = 10;
    [SugarColumn(ColumnName = "assignee_user_id")] public Guid AssigneeUserId { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; } = 1;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
