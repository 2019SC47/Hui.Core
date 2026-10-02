using SqlSugar;

namespace Hui.Core.ERP.Entities;

[SugarTable("erp_goods_receipt")]
public class ErpGoodsReceipt
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "receipt_no")] public string ReceiptNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "purchase_order_id")] public Guid PurchaseOrderId { get; set; }
    [SugarColumn(ColumnName = "warehouse_id")] public Guid WarehouseId { get; set; }
    [SugarColumn(ColumnName = "receipt_date")] public DateTime ReceiptDate { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "command_id", IsNullable = true)] public Guid? CommandId { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "confirmed_by", IsNullable = true)] public Guid? ConfirmedBy { get; set; }
    [SugarColumn(ColumnName = "confirmed_at", IsNullable = true)] public DateTime? ConfirmedAt { get; set; }
}

[SugarTable("erp_goods_receipt_item")]
public class ErpGoodsReceiptItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "receipt_id")] public Guid ReceiptId { get; set; }
    [SugarColumn(ColumnName = "line_no")] public int LineNo { get; set; }
    [SugarColumn(ColumnName = "order_item_id")] public Guid OrderItemId { get; set; }
    [SugarColumn(ColumnName = "material_id")] public Guid MaterialId { get; set; }
    [SugarColumn(ColumnName = "arrived_qty")] public decimal ArrivedQty { get; set; }
    [SugarColumn(ColumnName = "accepted_qty")] public decimal AcceptedQty { get; set; }
    [SugarColumn(ColumnName = "rejected_qty")] public decimal RejectedQty { get; set; }
    [SugarColumn(ColumnName = "stocked_qty")] public decimal StockedQty { get; set; }
    [SugarColumn(ColumnName = "unit_cost")] public decimal UnitCost { get; set; }
}

[SugarTable("erp_stock_receipt")]
public class ErpStockReceipt
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "receipt_no")] public string ReceiptNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "goods_receipt_id")] public Guid GoodsReceiptId { get; set; }
    [SugarColumn(ColumnName = "warehouse_id")] public Guid WarehouseId { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "command_id", IsNullable = true)] public Guid? CommandId { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "posted_by", IsNullable = true)] public Guid? PostedBy { get; set; }
    [SugarColumn(ColumnName = "posted_at", IsNullable = true)] public DateTime? PostedAt { get; set; }
}

[SugarTable("erp_stock_receipt_item")]
public class ErpStockReceiptItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "receipt_id")] public Guid ReceiptId { get; set; }
    [SugarColumn(ColumnName = "line_no")] public int LineNo { get; set; }
    [SugarColumn(ColumnName = "source_item_id")] public Guid SourceItemId { get; set; }
    [SugarColumn(ColumnName = "material_id")] public Guid MaterialId { get; set; }
    [SugarColumn(ColumnName = "quantity")] public decimal Quantity { get; set; }
    [SugarColumn(ColumnName = "unit_cost")] public decimal UnitCost { get; set; }
    [SugarColumn(ColumnName = "amount")] public decimal Amount { get; set; }
}

[SugarTable("erp_inventory")]
public class ErpInventory
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "warehouse_id")] public Guid WarehouseId { get; set; }
    [SugarColumn(ColumnName = "material_id")] public Guid MaterialId { get; set; }
    [SugarColumn(ColumnName = "on_hand_qty")] public decimal OnHandQty { get; set; }
    [SugarColumn(ColumnName = "reserved_qty")] public decimal ReservedQty { get; set; }
    [SugarColumn(ColumnName = "inventory_amount")] public decimal InventoryAmount { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
}

[SugarTable("erp_inventory_flow")]
public class ErpInventoryFlow
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "warehouse_id")] public Guid WarehouseId { get; set; }
    [SugarColumn(ColumnName = "material_id")] public Guid MaterialId { get; set; }
    [SugarColumn(ColumnName = "flow_type")] public string FlowType { get; set; } = "PURCHASE_IN";

    [SugarColumn(ColumnName = "source_id")] public Guid SourceId { get; set; }
    [SugarColumn(ColumnName = "source_item_id")] public Guid SourceItemId { get; set; }
    [SugarColumn(ColumnName = "quantity")] public decimal Quantity { get; set; }
    [SugarColumn(ColumnName = "amount")] public decimal Amount { get; set; }
    [SugarColumn(ColumnName = "qty_after")] public decimal QtyAfter { get; set; }
    [SugarColumn(ColumnName = "amount_after")] public decimal AmountAfter { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "posted_by")] public Guid PostedBy { get; set; }
    [SugarColumn(ColumnName = "posted_at")] public DateTime PostedAt { get; set; }
}
