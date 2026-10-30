using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.CRM.Entities;

[SugarTable("crm_activity")]
public class CrmActivity : Entity<Guid>
{
    public CrmActivity() { }
    public CrmActivity(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "lead_id")] public Guid LeadId { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "content", Length = 2000)] public string Content { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "occurred_at")] public DateTime OccurredAt { get; set; }
    [SugarColumn(ColumnName = "lead_revision")] public int LeadRevision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
