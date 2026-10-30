using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.Drawing.Entities;

[SugarTable("draw_attachment")]
public class DrawingAttachment : Entity<Guid>
{
    public DrawingAttachment() { }
    public DrawingAttachment(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "revision_id")] public Guid RevisionId { get; set; }
    [SugarColumn(ColumnName = "file_id")] public Guid FileId { get; set; }
    [SugarColumn(ColumnName = "file_name", Length = 500)] public string FileName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "file_size")] public long FileSize { get; set; }
    [SugarColumn(ColumnName = "sort_order")] public int SortOrder { get; set; }
}
