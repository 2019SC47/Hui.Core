using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Dashboard;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpStockAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IDashboardChangeNotifier dashboardNotifier) : ITransientDependency
{
    public async Task<PageResult<ErpStockDocumentDto>> GetGoodsReceiptsAsync(Guid orgId, ErpStockQuery input)
    {
        var status = input.Status?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var items = await db.Queryable<ErpGoodsReceipt>().Where(x => x.OrgId == orgId)
            .WhereIF(input.WarehouseId.HasValue, x => x.WarehouseId == input.WarehouseId)
            .WhereIF(!string.IsNullOrEmpty(status), x => x.Status == status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc).OrderBy(x => x.Id)
            .Select(x => new ErpStockDocumentDto { Id = x.Id, DocumentNo = x.ReceiptNo, SourceId = x.PurchaseOrderId,
                WarehouseId = x.WarehouseId, Status = x.Status, Revision = x.Revision, CreatedAt = x.CreatedAt })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillDocumentLabelsAsync(orgId, items);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpStockDocumentDto?> GetGoodsReceiptAsync(Guid orgId, Guid id)
    {
        var result = await db.Queryable<ErpGoodsReceipt>().Where(x => x.OrgId == orgId && x.Id == id)
            .Select(x => new ErpStockDocumentDto { Id = x.Id, DocumentNo = x.ReceiptNo, SourceId = x.PurchaseOrderId,
                WarehouseId = x.WarehouseId, Status = x.Status, Revision = x.Revision, CreatedAt = x.CreatedAt }).FirstAsync();
        if (result == null) return null;
        result.Items = await db.Queryable<ErpGoodsReceiptItem>().Where(x => x.ReceiptId == id).OrderBy(x => x.LineNo)
            .Select(x => new ErpStockLineDto { Id = x.Id, LineNo = x.LineNo, SourceItemId = x.OrderItemId,
                MaterialId = x.MaterialId, ArrivedQty = x.ArrivedQty, AcceptedQty = x.AcceptedQty,
                RejectedQty = x.RejectedQty, StockedQty = x.StockedQty, UnitCost = x.UnitCost }).ToListAsync();
        await FillDocumentLabelsAsync(orgId, [result]);
        return result;
    }

    public async Task<Guid> CreateGoodsReceiptAsync(Guid orgId, Guid userId, CreateErpGoodsReceiptInput input)
    {
        if (input.ReceiptDate == default || input.Items.Count is 0 or > 500 ||
            input.Items.Select(x => x.OrderItemId).Distinct().Count() != input.Items.Count ||
            input.Items.Any(x => x.ArrivedQty <= 0 || x.AcceptedQty < 0 || x.RejectedQty < 0 ||
                x.AcceptedQty + x.RejectedQty != x.ArrivedQty || !ValidQuantity(x.ArrivedQty) ||
                !ValidQuantity(x.AcceptedQty) || !ValidQuantity(x.RejectedQty)))
            throw new UserFriendlyException("收货数量必须合法、最多四位小数，合格与拒收之和必须等于到货量，来源行不能重复。");
        var order = await db.Queryable<ErpPurchaseOrder>()
            .Where(x => x.OrgId == orgId && x.Id == input.PurchaseOrderId &&
                        (x.Status == "OPEN" || x.Status == "PARTIALLY_RECEIVED")).FirstAsync();
        if (order == null) throw new UserFriendlyException("采购订单不在当前组织或尚未批准。");
        if (!await db.Queryable<ErpWarehouse>().AnyAsync(x => x.Id == input.WarehouseId && x.OrgId == orgId && x.Enabled))
            throw new UserFriendlyException("仓库不在当前组织或已停用。");
        var sourceIds = input.Items.Select(x => x.OrderItemId).ToList();
        var sources = await db.Queryable<ErpPurchaseOrderItem>().Where(x => x.OrderId == order.Id && sourceIds.Contains(x.Id)).ToListAsync();
        if (sources.Count != sourceIds.Count) throw new UserFriendlyException("收货来源行不属于该采购订单。");
        var sourceMap = sources.ToDictionary(x => x.Id);
        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        var items = input.Items.Select((line, index) => new ErpGoodsReceiptItem
        {
            Id = IdGenerator.New(), ReceiptId = id, LineNo = index + 1, OrderItemId = line.OrderItemId,
            MaterialId = sourceMap[line.OrderItemId].MaterialId, ArrivedQty = line.ArrivedQty,
            AcceptedQty = line.AcceptedQty, RejectedQty = line.RejectedQty, UnitCost = sourceMap[line.OrderItemId].UnitPrice
        }).ToList();
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new ErpGoodsReceipt { Id = id, OrgId = orgId, ReceiptNo = $"GR{id:N}",
                PurchaseOrderId = order.Id, WarehouseId = input.WarehouseId, ReceiptDate = input.ReceiptDate.Date,
                CreatedBy = userId, CreatedAt = now }).ExecuteCommandAsync();
            await db.Insertable(items).ExecuteCommandAsync();
            unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
                orgId, DashboardScreenCodes.Executive, "erp.goods-receipt.created", cancellationToken));
            await unitOfWork.CommitAsync();
            return id;
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public async Task ConfirmGoodsReceiptAsync(Guid orgId, Guid userId, Guid id, PostErpStockDocumentInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("确认命令ID不能为空。");
        await unitOfWork.BeginAsync();
        try
        {
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<ErpGoodsReceipt>()
                .SetColumns(x => new ErpGoodsReceipt { Status = "CONFIRMED", Revision = x.Revision + 1,
                    CommandId = input.CommandId, ConfirmedBy = userId, ConfirmedAt = now })
                .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            var receipt = await db.Queryable<ErpGoodsReceipt>().Where(x => x.Id == id && x.OrgId == orgId).FirstAsync();
            if (changed == 0)
            {
                if (receipt?.Status == "CONFIRMED" && receipt.CommandId == input.CommandId && receipt.ConfirmedBy == userId)
                { await unitOfWork.CommitAsync(); return; }
                throw new UserFriendlyException("收货单不存在、版本冲突或已确认。");
            }
            // 先更新订单头持有行锁，再批量读取/更新来源行，防止不同收货单同时超收。
            var locked = await db.Updateable<ErpPurchaseOrder>().SetColumns(x => x.Revision == x.Revision + 1)
                .Where(x => x.Id == receipt.PurchaseOrderId && x.OrgId == orgId &&
                            (x.Status == "OPEN" || x.Status == "PARTIALLY_RECEIVED")).ExecuteCommandAsync();
            if (locked == 0) throw new UserFriendlyException("采购订单状态已变化，不能收货。");
            var items = await db.Queryable<ErpGoodsReceiptItem>().Where(x => x.ReceiptId == id).ToListAsync();
            var sourceIds = items.Select(x => x.OrderItemId).ToList();
            var sources = await db.Queryable<ErpPurchaseOrderItem>()
                .Where(x => x.OrderId == receipt.PurchaseOrderId && sourceIds.Contains(x.Id)).ToListAsync();
            var sourceMap = sources.ToDictionary(x => x.Id);
            if (sources.Count != sourceIds.Count) throw new UserFriendlyException("收货来源行已失效。");
            foreach (var item in items)
            {
                var source = sourceMap[item.OrderItemId];
                if (source.ReceivedQty + item.AcceptedQty > source.OrderedQty) throw new UserFriendlyException("合格收货量超过订单剩余数量。");
                source.ReceivedQty += item.AcceptedQty;
            }
            await db.Updateable(sources).UpdateColumns(x => x.ReceivedQty).ExecuteCommandAsync();
            var remainingLineCount = await db.Queryable<ErpPurchaseOrderItem>()
                .CountAsync(x => x.OrderId == receipt.PurchaseOrderId && x.ReceivedQty < x.OrderedQty);
            var orderStatus = remainingLineCount == 0 ? "RECEIVED" : "PARTIALLY_RECEIVED";
            await db.Updateable<ErpPurchaseOrder>()
                .SetColumns(x => new ErpPurchaseOrder { Status = orderStatus, UpdatedAt = now })
                .Where(x => x.Id == receipt.PurchaseOrderId && x.OrgId == orgId &&
                            (x.Status == "OPEN" || x.Status == "PARTIALLY_RECEIVED"))
                .ExecuteCommandAsync();
            NotifyBothAfterCommit(orgId, "erp.goods-receipt.confirmed");
            await unitOfWork.CommitAsync();
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public async Task<PageResult<ErpStockDocumentDto>> GetStockReceiptsAsync(Guid orgId, ErpStockQuery input)
    {
        var status = input.Status?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var items = await db.Queryable<ErpStockReceipt>().Where(x => x.OrgId == orgId)
            .WhereIF(input.WarehouseId.HasValue, x => x.WarehouseId == input.WarehouseId)
            .WhereIF(!string.IsNullOrEmpty(status), x => x.Status == status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc).OrderBy(x => x.Id)
            .Select(x => new ErpStockDocumentDto { Id = x.Id, DocumentNo = x.ReceiptNo, SourceId = x.GoodsReceiptId,
                WarehouseId = x.WarehouseId, Status = x.Status, Revision = x.Revision, CreatedAt = x.CreatedAt })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillDocumentLabelsAsync(orgId, items);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpStockDocumentDto?> GetStockReceiptAsync(Guid orgId, Guid id)
    {
        var result = await db.Queryable<ErpStockReceipt>().Where(x => x.OrgId == orgId && x.Id == id)
            .Select(x => new ErpStockDocumentDto { Id = x.Id, DocumentNo = x.ReceiptNo, SourceId = x.GoodsReceiptId,
                WarehouseId = x.WarehouseId, Status = x.Status, Revision = x.Revision, CreatedAt = x.CreatedAt }).FirstAsync();
        if (result == null) return null;
        result.Items = await db.Queryable<ErpStockReceiptItem>().Where(x => x.ReceiptId == id).OrderBy(x => x.LineNo)
            .Select(x => new ErpStockLineDto { Id = x.Id, LineNo = x.LineNo, SourceItemId = x.SourceItemId,
                MaterialId = x.MaterialId, Quantity = x.Quantity, UnitCost = x.UnitCost, Amount = x.Amount }).ToListAsync();
        await FillDocumentLabelsAsync(orgId, [result]);
        return result;
    }

    public async Task<Guid> CreateStockReceiptAsync(Guid orgId, Guid userId, CreateErpStockReceiptInput input)
    {
        if (input.Items.Count is 0 or > 500 || input.Items.Any(x => x.Quantity <= 0 || !ValidQuantity(x.Quantity)) ||
            input.Items.Select(x => x.SourceItemId).Distinct().Count() != input.Items.Count)
            throw new UserFriendlyException("入库来源不能重复，数量必须大于零且最多四位小数。");
        var source = await db.Queryable<ErpGoodsReceipt>().Where(x => x.Id == input.GoodsReceiptId && x.OrgId == orgId && x.Status == "CONFIRMED").FirstAsync();
        if (source == null) throw new UserFriendlyException("收货单不在当前组织或尚未确认。");
        var ids = input.Items.Select(x => x.SourceItemId).ToList();
        var sources = await db.Queryable<ErpGoodsReceiptItem>().Where(x => x.ReceiptId == source.Id && ids.Contains(x.Id)).ToListAsync();
        if (sources.Count != ids.Count) throw new UserFriendlyException("入库来源行不属于该收货单。");
        var materialIds = sources.Select(x => x.MaterialId).Distinct().ToList();
        if (await db.Queryable<ErpMaterial>().Where(x => x.OrgId == orgId && materialIds.Contains(x.Id) && x.StockManaged).CountAsync() != materialIds.Count)
            throw new UserFriendlyException("入库物料必须属于当前组织且启用库存管理。");
        var sourceMap = sources.ToDictionary(x => x.Id);
        var id = IdGenerator.New();
        var items = input.Items.Select((line, index) => new ErpStockReceiptItem { Id = IdGenerator.New(), ReceiptId = id,
            LineNo = index + 1, SourceItemId = line.SourceItemId, MaterialId = sourceMap[line.SourceItemId].MaterialId,
            Quantity = line.Quantity, UnitCost = sourceMap[line.SourceItemId].UnitCost,
            Amount = decimal.Round(line.Quantity * sourceMap[line.SourceItemId].UnitCost, 2, MidpointRounding.AwayFromZero) }).ToList();
        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new ErpStockReceipt { Id = id, OrgId = orgId, ReceiptNo = $"SR{id:N}", GoodsReceiptId = source.Id,
                WarehouseId = source.WarehouseId, CreatedBy = userId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
            await db.Insertable(items).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public async Task PostStockReceiptAsync(Guid orgId, Guid userId, Guid id, PostErpStockDocumentInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("过账命令ID不能为空。");
        await unitOfWork.BeginAsync();
        try
        {
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<ErpStockReceipt>()
                .SetColumns(x => new ErpStockReceipt { Status = "POSTED", Revision = x.Revision + 1,
                    CommandId = input.CommandId, PostedBy = userId, PostedAt = now })
                .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision).ExecuteCommandAsync();
            var receipt = await db.Queryable<ErpStockReceipt>().Where(x => x.Id == id && x.OrgId == orgId).FirstAsync();
            if (changed == 0)
            {
                if (receipt?.Status == "POSTED" && receipt.CommandId == input.CommandId && receipt.PostedBy == userId)
                { await unitOfWork.CommitAsync(); return; }
                throw new UserFriendlyException("入库单不存在、版本冲突或已过账。");
            }
            if (await db.Updateable<ErpGoodsReceipt>().SetColumns(x => x.Revision == x.Revision + 1)
                .Where(x => x.Id == receipt.GoodsReceiptId && x.OrgId == orgId && x.Status == "CONFIRMED").ExecuteCommandAsync() == 0)
                throw new UserFriendlyException("收货来源状态已变化。");
            // 首批在仓库行上串行过账，覆盖余额首次创建的竞态；后续出库必须沿用同一锁顺序。
            if (await db.Updateable<ErpWarehouse>().SetColumns(x => x.UpdatedAt == now)
                .Where(x => x.Id == receipt.WarehouseId && x.OrgId == orgId && x.Enabled).ExecuteCommandAsync() == 0)
                throw new UserFriendlyException("仓库已停用或不属于当前组织。");
            var items = await db.Queryable<ErpStockReceiptItem>().Where(x => x.ReceiptId == id).OrderBy(x => x.LineNo).ToListAsync();
            var sourceIds = items.Select(x => x.SourceItemId).ToList();
            var sources = await db.Queryable<ErpGoodsReceiptItem>().Where(x => x.ReceiptId == receipt.GoodsReceiptId && sourceIds.Contains(x.Id)).ToListAsync();
            if (sources.Count != sourceIds.Count) throw new UserFriendlyException("入库来源行已失效。");
            var sourceMap = sources.ToDictionary(x => x.Id);
            var materialIds = items.Select(x => x.MaterialId).Distinct().ToList();
            var balances = await db.Queryable<ErpInventory>().Where(x => x.OrgId == orgId && x.WarehouseId == receipt.WarehouseId && materialIds.Contains(x.MaterialId)).ToListAsync();
            var balanceMap = balances.ToDictionary(x => x.MaterialId);
            var created = new List<ErpInventory>();
            var flows = new List<ErpInventoryFlow>();
            foreach (var item in items)
            {
                var source = sourceMap[item.SourceItemId];
                if (source.StockedQty + item.Quantity > source.AcceptedQty) throw new UserFriendlyException("累计入库超过收货合格数量。");
                source.StockedQty += item.Quantity;
                if (!balanceMap.TryGetValue(item.MaterialId, out var balance))
                {
                    balance = new ErpInventory { Id = IdGenerator.New(), OrgId = orgId, WarehouseId = receipt.WarehouseId, MaterialId = item.MaterialId };
                    balanceMap.Add(item.MaterialId, balance);
                    created.Add(balance);
                }
                balance.OnHandQty += item.Quantity;
                balance.InventoryAmount += item.Amount;
                balance.Revision++;
                balance.UpdatedAt = now;
                flows.Add(new ErpInventoryFlow { Id = IdGenerator.New(), OrgId = orgId, WarehouseId = receipt.WarehouseId,
                    MaterialId = item.MaterialId, SourceId = id, SourceItemId = item.Id, Quantity = item.Quantity,
                    Amount = item.Amount, QtyAfter = balance.OnHandQty, AmountAfter = balance.InventoryAmount,
                    CommandId = input.CommandId, PostedBy = userId, PostedAt = now });
            }
            await db.Updateable(sources).UpdateColumns(x => x.StockedQty).ExecuteCommandAsync();
            if (balances.Count > 0) await db.Updateable(balances).UpdateColumns(x => new { x.OnHandQty, x.InventoryAmount, x.Revision, x.UpdatedAt }).ExecuteCommandAsync();
            if (created.Count > 0) await db.Insertable(created).ExecuteCommandAsync();
            await db.Insertable(flows).ExecuteCommandAsync();
            unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
                orgId, DashboardScreenCodes.Executive, "erp.stock-receipt.posted", cancellationToken));
            await unitOfWork.CommitAsync();
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public async Task<PageResult<ErpInventoryDto>> GetInventoryAsync(Guid orgId, ErpStockQuery input)
    {
        RefAsync<int> total = 0;
        var items = await db.Queryable<ErpInventory>().Where(x => x.OrgId == orgId)
            .WhereIF(input.WarehouseId.HasValue, x => x.WarehouseId == input.WarehouseId)
            .WhereIF(input.MaterialId.HasValue, x => x.MaterialId == input.MaterialId)
            .OrderBy(x => x.WarehouseId).OrderBy(x => x.MaterialId)
            .Select(x => new ErpInventoryDto { WarehouseId = x.WarehouseId, MaterialId = x.MaterialId,
                OnHandQty = x.OnHandQty, ReservedQty = x.ReservedQty, AvailableQty = x.OnHandQty - x.ReservedQty,
                InventoryAmount = x.InventoryAmount, Revision = x.Revision }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillInventoryLabelsAsync(orgId, items);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<ErpInventoryFlowDto>> GetInventoryFlowsAsync(Guid orgId, ErpStockQuery input)
    {
        RefAsync<int> total = 0;
        var items = await db.Queryable<ErpInventoryFlow>().Where(x => x.OrgId == orgId)
            .WhereIF(input.WarehouseId.HasValue, x => x.WarehouseId == input.WarehouseId)
            .WhereIF(input.MaterialId.HasValue, x => x.MaterialId == input.MaterialId)
            .OrderBy(x => x.PostedAt, OrderByType.Desc).OrderBy(x => x.Id)
            .Select(x => new ErpInventoryFlowDto { Id = x.Id, WarehouseId = x.WarehouseId, MaterialId = x.MaterialId,
                FlowType = x.FlowType, SourceId = x.SourceId, SourceItemId = x.SourceItemId,
                Quantity = x.Quantity, Amount = x.Amount, QtyAfter = x.QtyAfter,
                AmountAfter = x.AmountAfter, PostedAt = x.PostedAt }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillInventoryFlowLabelsAsync(orgId, items);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    private async Task FillDocumentLabelsAsync(Guid orgId, List<ErpStockDocumentDto> items)
    {
        if (items.Count == 0) return;
        var warehouseIds = items.Select(x => x.WarehouseId).Distinct().ToList();
        var materialIds = items.SelectMany(x => x.Items).Select(x => x.MaterialId).Distinct().ToList();
        var warehouses = await db.Queryable<ErpWarehouse>()
            .Where(x => x.OrgId == orgId && warehouseIds.Contains(x.Id)).ToListAsync();
        var materials = materialIds.Count == 0
            ? []
            : await db.Queryable<ErpMaterial>().Where(x => x.OrgId == orgId && materialIds.Contains(x.Id)).ToListAsync();
        var warehouseMap = warehouses.ToDictionary(x => x.Id);
        var materialMap = materials.ToDictionary(x => x.Id);
        foreach (var item in items)
        {
            if (warehouseMap.TryGetValue(item.WarehouseId, out var warehouse))
            {
                item.WarehouseCode = warehouse.Code;
                item.WarehouseName = warehouse.Name;
            }
            foreach (var line in item.Items)
            {
                if (!materialMap.TryGetValue(line.MaterialId, out var material)) continue;
                line.MaterialCode = material.Code;
                line.MaterialName = material.Name;
            }
        }
    }

    private async Task FillInventoryLabelsAsync(Guid orgId, List<ErpInventoryDto> items)
    {
        if (items.Count == 0) return;
        var warehouseIds = items.Select(x => x.WarehouseId).Distinct().ToList();
        var materialIds = items.Select(x => x.MaterialId).Distinct().ToList();
        var warehouses = await db.Queryable<ErpWarehouse>().Where(x => x.OrgId == orgId && warehouseIds.Contains(x.Id)).ToListAsync();
        var materials = await db.Queryable<ErpMaterial>().Where(x => x.OrgId == orgId && materialIds.Contains(x.Id)).ToListAsync();
        var warehouseMap = warehouses.ToDictionary(x => x.Id);
        var materialMap = materials.ToDictionary(x => x.Id);
        foreach (var item in items)
        {
            if (warehouseMap.TryGetValue(item.WarehouseId, out var warehouse))
            {
                item.WarehouseCode = warehouse.Code;
                item.WarehouseName = warehouse.Name;
            }
            if (!materialMap.TryGetValue(item.MaterialId, out var material)) continue;
            item.MaterialCode = material.Code;
            item.MaterialName = material.Name;
        }
    }

    private async Task FillInventoryFlowLabelsAsync(Guid orgId, List<ErpInventoryFlowDto> items)
    {
        if (items.Count == 0) return;
        var warehouseIds = items.Select(x => x.WarehouseId).Distinct().ToList();
        var materialIds = items.Select(x => x.MaterialId).Distinct().ToList();
        var warehouses = await db.Queryable<ErpWarehouse>().Where(x => x.OrgId == orgId && warehouseIds.Contains(x.Id)).ToListAsync();
        var materials = await db.Queryable<ErpMaterial>().Where(x => x.OrgId == orgId && materialIds.Contains(x.Id)).ToListAsync();
        var warehouseMap = warehouses.ToDictionary(x => x.Id);
        var materialMap = materials.ToDictionary(x => x.Id);
        foreach (var item in items)
        {
            if (warehouseMap.TryGetValue(item.WarehouseId, out var warehouse))
            {
                item.WarehouseCode = warehouse.Code;
                item.WarehouseName = warehouse.Name;
            }
            if (!materialMap.TryGetValue(item.MaterialId, out var material)) continue;
            item.MaterialCode = material.Code;
            item.MaterialName = material.Name;
        }
    }

    private static bool ValidQuantity(decimal value) => decimal.Round(value, 4) == value;

    private void NotifyBothAfterCommit(Guid orgId, string topic)
    {
        unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
            orgId, DashboardScreenCodes.Executive, topic, cancellationToken));
        unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
            orgId, DashboardScreenCodes.SupplyChain, topic, cancellationToken));
    }
}
