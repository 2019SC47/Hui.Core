using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.TMS.Entities;

[SugarTable("tms_track_event")]
public class TmsTrackEvent : Entity<Guid>
{
    public TmsTrackEvent() { }
    public TmsTrackEvent(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "consignment_id")] public Guid ConsignmentId { get; set; }
    [SugarColumn(ColumnName = "occurred_at")] public DateTime OccurredAt { get; set; }
    [SugarColumn(ColumnName = "place", Length = 200)] public string Place { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "event_code", Length = 20)] public string EventCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "note", Length = 500, IsNullable = true)] public string? Note { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
