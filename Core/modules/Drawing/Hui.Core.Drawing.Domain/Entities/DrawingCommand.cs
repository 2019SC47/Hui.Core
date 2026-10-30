using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.Drawing.Entities;

[SugarTable("draw_command")]
public class DrawingCommand : Entity<Guid>
{
    public DrawingCommand() { }
    public DrawingCommand(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "sheet_id")] public Guid SheetId { get; set; }
    [SugarColumn(ColumnName = "action", Length = 20)] public string Action { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "sheet_revision")] public int SheetRevision { get; set; }
    [SugarColumn(ColumnName = "revision_no")] public int RevisionNo { get; set; }
    [SugarColumn(ColumnName = "content_hash", Length = 64)] public string ContentHash { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
