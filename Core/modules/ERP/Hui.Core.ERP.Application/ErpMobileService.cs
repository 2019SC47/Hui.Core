using Hui.Core.ERP.Entities;
using Hui.Core.Paging;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP;

public sealed class ErpMobileService(ISqlSugarClient db) : ITransientDependency
{
    public Task<List<ErpMobileWarehouseDto>> GetWarehousesAsync(Guid orgId, Guid userId) =>
        db.Queryable<ErpWarehouse>()
            .Where(x => x.OrgId == orgId && x.ManagerUserId == userId && x.Enabled)
            .OrderBy(x => x.Code)
            .Select(x => new ErpMobileWarehouseDto
            {
                Id = x.Id,
                Code = x.Code,
                Name = x.Name,
                Address = x.Address
            }).ToListAsync();

    public async Task<PageResult<ErpMobileInventoryDto>> GetInventoryAsync(Guid orgId, Guid userId, ErpMobileInventoryQuery input)
    {
        var warehouse = await EnsureManagedWarehouseAsync(orgId, userId, input.WarehouseId);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpInventory, ErpMaterial, ErpUom>((inventory, material, uom) =>
                new object[]
                {
                    JoinType.Inner, inventory.MaterialId == material.Id,
                    JoinType.Inner, material.BaseUomId == uom.Id
                })
            .Where((inventory, material, uom) => inventory.OrgId == orgId && inventory.WarehouseId == warehouse.Id)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword),
                (inventory, material, uom) => material.Code.Contains(keyword!) || material.Name.Contains(keyword!))
            .OrderBy((inventory, material, uom) => material.Code)
            .Select((inventory, material, uom) => new ErpMobileInventoryDto
            {
                WarehouseId = inventory.WarehouseId,
                MaterialId = material.Id,
                MaterialCode = material.Code,
                MaterialName = material.Name,
                Specification = material.Specification,
                UomCode = uom.Code,
                UomName = uom.Name,
                OnHandQty = inventory.OnHandQty,
                ReservedQty = inventory.ReservedQty,
                AvailableQty = inventory.OnHandQty - inventory.ReservedQty,
                InventoryAmount = inventory.InventoryAmount,
                UpdatedAt = inventory.UpdatedAt
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        foreach (var row in rows)
        {
            row.WarehouseCode = warehouse.Code;
            row.WarehouseName = warehouse.Name;
        }
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpMobileMaterialDto?> GetMaterialByCodeAsync(Guid orgId, Guid userId, string code)
    {
        if (!await db.Queryable<ErpWarehouse>()
                .AnyAsync(x => x.OrgId == orgId && x.ManagerUserId == userId && x.Enabled))
            throw new UserFriendlyException("当前用户没有可操作的 ERP 仓库。");

        var materialCode = code.Trim();
        if (materialCode.Length == 0) throw new UserFriendlyException("物料编码不能为空。");
        return await db.Queryable<ErpMaterial, ErpUom>((material, uom) =>
                new object[] { JoinType.Inner, material.BaseUomId == uom.Id })
            .Where((material, uom) => material.OrgId == orgId && material.Enabled && material.Code == materialCode)
            .Select((material, uom) => new ErpMobileMaterialDto
            {
                Id = material.Id,
                Code = material.Code,
                Name = material.Name,
                Specification = material.Specification,
                Model = material.Model,
                UomCode = uom.Code,
                UomName = uom.Name,
                StockManaged = material.StockManaged
            }).FirstAsync();
    }

    public async Task<PageResult<ErpMobileGoodsReceiptDto>> GetGoodsReceiptsAsync(
        Guid orgId, Guid userId, ErpMobileGoodsReceiptQuery input)
    {
        var warehouseIds = await GetManagedWarehouseIdsAsync(orgId, userId);
        if (warehouseIds.Count == 0)
            return new([], 0, input.PageIndex, input.PageSize);

        if (input.WarehouseId.HasValue && !warehouseIds.Contains(input.WarehouseId.Value))
            throw new UserFriendlyException("当前用户无权访问该仓库。");

        var status = input.Status?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpGoodsReceipt, ErpPurchaseOrder, ErpWarehouse>((receipt, order, warehouse) =>
                new object[]
                {
                    JoinType.Inner, receipt.PurchaseOrderId == order.Id,
                    JoinType.Inner, receipt.WarehouseId == warehouse.Id
                })
            .Where((receipt, order, warehouse) => receipt.OrgId == orgId && warehouseIds.Contains(receipt.WarehouseId))
            .WhereIF(input.WarehouseId.HasValue,
                (receipt, order, warehouse) => receipt.WarehouseId == input.WarehouseId.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(status),
                (receipt, order, warehouse) => receipt.Status == status)
            .OrderBy((receipt, order, warehouse) => receipt.CreatedAt, OrderByType.Desc)
            .OrderBy((receipt, order, warehouse) => receipt.Id, OrderByType.Desc)
            .Select((receipt, order, warehouse) => new ErpMobileGoodsReceiptDto
            {
                Id = receipt.Id,
                ReceiptNo = receipt.ReceiptNo,
                PurchaseOrderId = receipt.PurchaseOrderId,
                OrderNo = order.OrderNo,
                WarehouseId = receipt.WarehouseId,
                WarehouseCode = warehouse.Code,
                WarehouseName = warehouse.Name,
                ReceiptDate = receipt.ReceiptDate,
                Status = receipt.Status,
                Revision = receipt.Revision,
                CreatedAt = receipt.CreatedAt
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpMobileGoodsReceiptDto?> GetGoodsReceiptAsync(Guid orgId, Guid userId, Guid id)
    {
        var result = await db.Queryable<ErpGoodsReceipt, ErpPurchaseOrder, ErpWarehouse>((receipt, order, warehouse) =>
                new object[]
                {
                    JoinType.Inner, receipt.PurchaseOrderId == order.Id,
                    JoinType.Inner, receipt.WarehouseId == warehouse.Id
                })
            .Where((receipt, order, warehouse) =>
                receipt.Id == id && receipt.OrgId == orgId && warehouse.Enabled && warehouse.ManagerUserId == userId)
            .Select((receipt, order, warehouse) => new ErpMobileGoodsReceiptDto
            {
                Id = receipt.Id,
                ReceiptNo = receipt.ReceiptNo,
                PurchaseOrderId = receipt.PurchaseOrderId,
                OrderNo = order.OrderNo,
                WarehouseId = receipt.WarehouseId,
                WarehouseCode = warehouse.Code,
                WarehouseName = warehouse.Name,
                ReceiptDate = receipt.ReceiptDate,
                Status = receipt.Status,
                Revision = receipt.Revision,
                CreatedAt = receipt.CreatedAt
            }).FirstAsync();
        if (result == null) return null;

        result.Items = await db.Queryable<ErpGoodsReceiptItem, ErpMaterial>((item, material) =>
                new object[] { JoinType.Inner, item.MaterialId == material.Id })
            .Where((item, material) => item.ReceiptId == id)
            .OrderBy((item, material) => item.LineNo)
            .Select((item, material) => new ErpMobileGoodsReceiptLineDto
            {
                Id = item.Id,
                LineNo = item.LineNo,
                OrderItemId = item.OrderItemId,
                MaterialId = item.MaterialId,
                MaterialCode = material.Code,
                MaterialName = material.Name,
                Specification = material.Specification,
                ArrivedQty = item.ArrivedQty,
                AcceptedQty = item.AcceptedQty,
                RejectedQty = item.RejectedQty,
                StockedQty = item.StockedQty
            }).ToListAsync();
        return result;
    }

    private Task<List<Guid>> GetManagedWarehouseIdsAsync(Guid orgId, Guid userId) =>
        db.Queryable<ErpWarehouse>()
            .Where(x => x.OrgId == orgId && x.ManagerUserId == userId && x.Enabled)
            .Select(x => x.Id)
            .ToListAsync();

    private async Task<ErpWarehouse> EnsureManagedWarehouseAsync(Guid orgId, Guid userId, Guid warehouseId)
    {
        var warehouse = await db.Queryable<ErpWarehouse>()
            .Where(x => x.Id == warehouseId && x.OrgId == orgId && x.ManagerUserId == userId && x.Enabled)
            .FirstAsync();
        return warehouse ?? throw new UserFriendlyException("当前用户无权访问该仓库。");
    }
}
