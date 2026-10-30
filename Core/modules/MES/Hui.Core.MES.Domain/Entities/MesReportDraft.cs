using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.MES.Entities;

[SugarTable("mes_report_draft")]
public class MesReportDraft : Entity<Guid>
{
    public MesReportDraft() { }
    public MesReportDraft(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "task_id")] public Guid TaskId { get; set; }
    [SugarColumn(ColumnName = "good_qty", DecimalDigits = 4)] public decimal GoodQty { get; set; }
    [SugarColumn(ColumnName = "scrap_qty", DecimalDigits = 4)] public decimal ScrapQty { get; set; }
    [SugarColumn(ColumnName = "rework_qty", DecimalDigits = 4)] public decimal ReworkQty { get; set; }
    [SugarColumn(ColumnName = "note", Length = 500, IsNullable = true)] public string? Note { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; } = 1;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
