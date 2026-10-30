using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.TMS.Entities;

[SugarTable("tms_command")]
public class TmsCommand : Entity<Guid>
{
    public TmsCommand() { }
    public TmsCommand(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "consignment_id")] public Guid ConsignmentId { get; set; }
    [SugarColumn(ColumnName = "action", Length = 20)] public string Action { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "consignment_revision")] public int ConsignmentRevision { get; set; }
    [SugarColumn(ColumnName = "track_guard", IsNullable = true)] public int? TrackGuard { get; set; }
    [SugarColumn(ColumnName = "event_id", IsNullable = true)] public Guid? EventId { get; set; }
    [SugarColumn(ColumnName = "content_hash", Length = 64)] public string ContentHash { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
