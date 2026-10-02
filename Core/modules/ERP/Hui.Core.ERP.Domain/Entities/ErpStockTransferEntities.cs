using SqlSugar;

namespace Hui.Core.ERP.Entities;

[SugarTable("erp_stock_transfer")]
public class ErpStockTransfer
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "transfer_no")] public string TransferNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "from_warehouse_id")] public Guid FromWarehouseId { get; set; }
    [SugarColumn(ColumnName = "to_warehouse_id")] public Guid ToWarehouseId { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "command_id", IsNullable = true)] public Guid? CommandId { get; set; }
    [SugarColumn(ColumnName = "remark", IsNullable = true)] public string? Remark { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
    [SugarColumn(ColumnName = "posted_by", IsNullable = true)] public Guid? PostedBy { get; set; }
    [SugarColumn(ColumnName = "posted_at", IsNullable = true)] public DateTime? PostedAt { get; set; }
}

[SugarTable("erp_stock_transfer_item")]
public class ErpStockTransferItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "transfer_id")] public Guid TransferId { get; set; }
    [SugarColumn(ColumnName = "line_no")] public int LineNo { get; set; }
    [SugarColumn(ColumnName = "material_id")] public Guid MaterialId { get; set; }
    [SugarColumn(ColumnName = "quantity")] public decimal Quantity { get; set; }
}
