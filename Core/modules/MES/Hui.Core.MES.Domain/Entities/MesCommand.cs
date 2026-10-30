using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.MES.Entities;

[SugarTable("mes_command")]
public class MesCommand : Entity<Guid>
{
    public MesCommand() { }
    public MesCommand(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "work_order_id")] public Guid WorkOrderId { get; set; }
    [SugarColumn(ColumnName = "task_id", IsNullable = true)] public Guid? TaskId { get; set; }
    [SugarColumn(ColumnName = "action", Length = 20)] public string Action { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "order_revision")] public int OrderRevision { get; set; }
    [SugarColumn(ColumnName = "report_revision", IsNullable = true)] public int? ReportRevision { get; set; }
    [SugarColumn(ColumnName = "content_hash", Length = 64)] public string ContentHash { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
