using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.MES.Entities;

[SugarTable("mes_work_order")]
public class MesWorkOrder : Entity<Guid>
{
    public MesWorkOrder() { }
    public MesWorkOrder(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "order_no", Length = 50)] public string OrderNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "material_id")] public Guid MaterialId { get; set; }
    [SugarColumn(ColumnName = "material_code", Length = 50)] public string MaterialCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "material_name", Length = 200)] public string MaterialName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "specification", Length = 300, IsNullable = true)] public string? Specification { get; set; }
    [SugarColumn(ColumnName = "base_uom_id")] public Guid BaseUomId { get; set; }
    [SugarColumn(ColumnName = "planned_qty", DecimalDigits = 4)] public decimal PlannedQty { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; } = 1;
    [SugarColumn(ColumnName = "status", Length = 20)] public string Status { get; set; } = MesStatuses.Draft;
    [SugarColumn(ColumnName = "note", Length = 500, IsNullable = true)] public string? Note { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
