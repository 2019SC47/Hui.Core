using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.Drawing.Entities;

[SugarTable("draw_sheet")]
public class DrawingSheet : Entity<Guid>
{
    public DrawingSheet() { }
    public DrawingSheet(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "material_id")] public Guid MaterialId { get; set; }
    [SugarColumn(ColumnName = "drawing_no", Length = 50)] public string DrawingNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "material_code", Length = 50)] public string MaterialCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "material_name", Length = 200)] public string MaterialName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "specification", Length = 300, IsNullable = true)] public string? Specification { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; } = 1;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
