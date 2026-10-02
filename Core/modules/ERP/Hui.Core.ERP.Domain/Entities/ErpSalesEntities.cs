using SqlSugar;

namespace Hui.Core.ERP.Entities;

[SugarTable("erp_sales_order")]
public class ErpSalesOrder
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "order_no")] public string OrderNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "customer_id")] public Guid CustomerId { get; set; }
    [SugarColumn(ColumnName = "project_id", IsNullable = true)] public Guid? ProjectId { get; set; }
    [SugarColumn(ColumnName = "order_date")] public DateTime OrderDate { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "OPEN";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("erp_sales_order_item")]
public class ErpSalesOrderItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "order_id")] public Guid OrderId { get; set; }
    [SugarColumn(ColumnName = "line_no")] public int LineNo { get; set; }
    [SugarColumn(ColumnName = "material_id")] public Guid MaterialId { get; set; }
    [SugarColumn(ColumnName = "uom_id")] public Guid UomId { get; set; }
    [SugarColumn(ColumnName = "quantity")] public decimal Quantity { get; set; }
    [SugarColumn(ColumnName = "delivered_quantity")] public decimal DeliveredQuantity { get; set; }
    [SugarColumn(ColumnName = "unit_price")] public decimal UnitPrice { get; set; }
}

[SugarTable("erp_delivery")]
public class ErpDelivery
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "delivery_no")] public string DeliveryNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "sales_order_id")] public Guid SalesOrderId { get; set; }
    [SugarColumn(ColumnName = "warehouse_id")] public Guid WarehouseId { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "command_id", IsNullable = true)] public Guid? CommandId { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "posted_by", IsNullable = true)] public Guid? PostedBy { get; set; }
    [SugarColumn(ColumnName = "posted_at", IsNullable = true)] public DateTime? PostedAt { get; set; }
}

[SugarTable("erp_delivery_item")]
public class ErpDeliveryItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "delivery_id")] public Guid DeliveryId { get; set; }
    [SugarColumn(ColumnName = "line_no")] public int LineNo { get; set; }
    [SugarColumn(ColumnName = "sales_order_item_id")] public Guid SalesOrderItemId { get; set; }
    [SugarColumn(ColumnName = "material_id")] public Guid MaterialId { get; set; }
    [SugarColumn(ColumnName = "quantity")] public decimal Quantity { get; set; }
}
