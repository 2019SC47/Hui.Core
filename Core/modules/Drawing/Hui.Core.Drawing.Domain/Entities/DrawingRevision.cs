using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.Drawing.Entities;

[SugarTable("draw_revision")]
public class DrawingRevision : Entity<Guid>
{
    public DrawingRevision() { }
    public DrawingRevision(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "sheet_id")] public Guid SheetId { get; set; }
    [SugarColumn(ColumnName = "revision_no")] public int RevisionNo { get; set; }
    [SugarColumn(ColumnName = "status", Length = 20)] public string Status { get; set; } = DrawingStatuses.Draft;
    [SugarColumn(ColumnName = "note", Length = 500, IsNullable = true)] public string? Note { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
