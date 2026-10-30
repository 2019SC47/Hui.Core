using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.ServiceDesk.Entities;

[SugarTable("sd_note")]
public class ServiceDeskNote : Entity<Guid>
{
    public ServiceDeskNote() { }
    public ServiceDeskNote(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "request_id")] public Guid RequestId { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "kind", Length = 20)] public string Kind { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "content", Length = 2000)] public string Content { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "assignee_user_id", IsNullable = true)] public Guid? AssigneeUserId { get; set; }
    [SugarColumn(ColumnName = "request_revision")] public int RequestRevision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
