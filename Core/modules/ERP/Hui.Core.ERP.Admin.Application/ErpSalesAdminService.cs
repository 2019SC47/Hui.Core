using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Dashboard;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpSalesAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IDashboardChangeNotifier dashboardNotifier) : ITransientDependency
{
    public async Task<PageResult<ErpSalesOrderDto>> GetSalesOrdersAsync(Guid orgId, ErpSalesQuery input)
    {
        var status = input.Status?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var items = await db.Queryable<ErpSalesOrder>().Where(x => x.OrgId == orgId)
            .WhereIF(input.CustomerId.HasValue, x => x.CustomerId == input.CustomerId)
            .WhereIF(!string.IsNullOrEmpty(status), x => x.Status == status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc).OrderBy(x => x.Id)
            .Select(x => new ErpSalesOrderDto
            {
                Id = x.Id, OrderNo = x.OrderNo, CustomerId = x.CustomerId, ProjectId = x.ProjectId,
                OrderDate = x.OrderDate, Status = x.Status, Revision = x.Revision, CreatedAt = x.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillSalesOrderLabelsAsync(orgId, items);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpSalesOrderDto?> GetSalesOrderAsync(Guid orgId, Guid id)
    {
        var result = await db.Queryable<ErpSalesOrder>().Where(x => x.OrgId == orgId && x.Id == id)
            .Select(x => new ErpSalesOrderDto
            {
                Id = x.Id, OrderNo = x.OrderNo, CustomerId = x.CustomerId, ProjectId = x.ProjectId,
                OrderDate = x.OrderDate, Status = x.Status, Revision = x.Revision, CreatedAt = x.CreatedAt
            }).FirstAsync();
        if (result == null) return null;
        await FillSalesOrderLabelsAsync(orgId, [result]);
        result.Items = await db.Queryable<ErpSalesOrderItem>().Where(x => x.OrderId == id).OrderBy(x => x.LineNo)
            .Select(x => new ErpSalesOrderLineDto
            {
                Id = x.Id, LineNo = x.LineNo, MaterialId = x.MaterialId, UomId = x.UomId,
                Quantity = x.Quantity, DeliveredQty = x.DeliveredQuantity, UnitPrice = x.UnitPrice
            }).ToListAsync();
        if (result.Items.Count > 0)
        {
            var materialIds = result.Items.Select(x => x.MaterialId).Distinct().ToList();
            var uomIds = result.Items.Select(x => x.UomId).Distinct().ToList();
            var materials = await db.Queryable<ErpMaterial>().Where(x => materialIds.Contains(x.Id)).ToListAsync();
            var uoms = await db.Queryable<ErpUom>().Where(x => uomIds.Contains(x.Id)).ToListAsync();
            var materialMap = materials.ToDictionary(x => x.Id);
            var uomMap = uoms.ToDictionary(x => x.Id);
            foreach (var item in result.Items)
            {
                if (materialMap.TryGetValue(item.MaterialId, out var material))
                {
                    item.MaterialCode = material.Code;
                    item.MaterialName = material.Name;
                }
                if (uomMap.TryGetValue(item.UomId, out var uom))
                {
                    item.UomCode = uom.Code;
                    item.UomName = uom.Name;
                }
            }
        }
        return result;
    }

    private async Task FillSalesOrderLabelsAsync(Guid orgId, List<ErpSalesOrderDto> items)
    {
        if (items.Count == 0) return;
        var customerIds = items.Select(x => x.CustomerId).Distinct().ToList();
        var projectIds = items.Where(x => x.ProjectId.HasValue).Select(x => x.ProjectId!.Value).Distinct().ToList();
        var customers = await db.Queryable<ErpCustomer>()
            .Where(x => x.OrgId == orgId && customerIds.Contains(x.Id)).ToListAsync();
        var projects = projectIds.Count == 0
            ? []
            : await db.Queryable<ErpProject>().Where(x => x.OrgId == orgId && projectIds.Contains(x.Id)).ToListAsync();
        var customerMap = customers.ToDictionary(x => x.Id);
        var projectMap = projects.ToDictionary(x => x.Id);
        foreach (var item in items)
        {
            if (customerMap.TryGetValue(item.CustomerId, out var customer))
            {
                item.CustomerCode = customer.Code;
                item.CustomerName = customer.Name;
            }
            if (item.ProjectId.HasValue && projectMap.TryGetValue(item.ProjectId.Value, out var project))
            {
                item.ProjectNo = project.ProjectNo;
                item.ProjectName = project.Name;
            }
        }
    }

    public async Task<PageResult<ErpDeliveryDto>> GetDeliveriesAsync(Guid orgId, ErpSalesQuery input)
    {
        var status = input.Status?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var items = await db.Queryable<ErpDelivery>().Where(x => x.OrgId == orgId)
            .WhereIF(input.WarehouseId.HasValue, x => x.WarehouseId == input.WarehouseId)
            .WhereIF(!string.IsNullOrEmpty(status), x => x.Status == status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc).OrderBy(x => x.Id)
            .Select(x => new ErpDeliveryDto
            {
                Id = x.Id, DeliveryNo = x.DeliveryNo, SalesOrderId = x.SalesOrderId,
                WarehouseId = x.WarehouseId, Status = x.Status, Revision = x.Revision,
                CreatedAt = x.CreatedAt, PostedAt = x.PostedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillDeliveryLabelsAsync(orgId, items);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpDeliveryDto?> GetDeliveryAsync(Guid orgId, Guid id)
    {
        var result = await db.Queryable<ErpDelivery>().Where(x => x.OrgId == orgId && x.Id == id)
            .Select(x => new ErpDeliveryDto
            {
                Id = x.Id, DeliveryNo = x.DeliveryNo, SalesOrderId = x.SalesOrderId,
                WarehouseId = x.WarehouseId, Status = x.Status, Revision = x.Revision,
                CreatedAt = x.CreatedAt, PostedAt = x.PostedAt
            }).FirstAsync();
        if (result == null) return null;
        result.Items = await db.Queryable<ErpDeliveryItem>().Where(x => x.DeliveryId == id).OrderBy(x => x.LineNo)
            .Select(x => new ErpDeliveryLineDto
            {
                Id = x.Id, LineNo = x.LineNo, SalesOrderItemId = x.SalesOrderItemId,
                MaterialId = x.MaterialId, Quantity = x.Quantity
            }).ToListAsync();
        await FillDeliveryLabelsAsync(orgId, [result]);
        return result;
    }

    private async Task FillDeliveryLabelsAsync(Guid orgId, List<ErpDeliveryDto> items)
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

    public async Task<Guid> CreateSalesOrderAsync(Guid orgId, Guid userId, CreateErpSalesOrderInput input)
    {
        if (input.OrderDate == default || input.Items.Count is 0 or > 500 ||
            input.Items.Any(x => x.Quantity <= 0 || x.UnitPrice < 0 || !ValidFourDecimals(x.Quantity) || !ValidFourDecimals(x.UnitPrice)))
            throw new UserFriendlyException("销售订单日期、数量或价格不合法，数量与价格最多四位小数。");
        if (!await db.Queryable<ErpCustomer>().AnyAsync(x => x.OrgId == orgId && x.Id == input.CustomerId && x.Enabled))
            throw new UserFriendlyException("客户不在当前组织或已停用。");
        if (input.ProjectId.HasValue && !await db.Queryable<ErpProject>()
                .AnyAsync(x => x.OrgId == orgId && x.Id == input.ProjectId.Value && x.Enabled))
            throw new UserFriendlyException("项目不在当前组织或已停用。");

        var materialIds = input.Items.Select(x => x.MaterialId).Distinct().ToList();
        var materials = await db.Queryable<ErpMaterial>()
            .Where(x => x.OrgId == orgId && x.Enabled && materialIds.Contains(x.Id)).ToListAsync();
        if (materials.Count != materialIds.Count) throw new UserFriendlyException("销售物料不在当前组织或已停用。");
        var materialMap = materials.ToDictionary(x => x.Id);
        if (input.Items.Any(x => materialMap[x.MaterialId].BaseUomId != x.UomId))
            throw new UserFriendlyException("销售订单当前仅支持物料基础计量单位。");

        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        var items = input.Items.Select((line, index) => new ErpSalesOrderItem
        {
            Id = IdGenerator.New(), OrderId = id, LineNo = index + 1, MaterialId = line.MaterialId,
            UomId = line.UomId, Quantity = line.Quantity, UnitPrice = line.UnitPrice
        }).ToList();

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new ErpSalesOrder
            {
                Id = id, OrgId = orgId, OrderNo = $"SO{now:yyyyMMdd}{id.ToString("N")[16..]}",
                CustomerId = input.CustomerId, ProjectId = input.ProjectId, OrderDate = input.OrderDate.Date,
                Status = "OPEN", CreatedBy = userId, CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(items).ExecuteCommandAsync();
            unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
                orgId, DashboardScreenCodes.Executive, "erp.sales-order.created", cancellationToken));
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<Guid> CreateDeliveryAsync(Guid orgId, Guid userId, CreateErpDeliveryInput input)
    {
        if (input.Items.Count is 0 or > 500 ||
            input.Items.Select(x => x.SalesOrderItemId).Distinct().Count() != input.Items.Count ||
            input.Items.Any(x => x.Quantity <= 0 || !ValidFourDecimals(x.Quantity)))
            throw new UserFriendlyException("发货来源行不能重复，数量必须大于零且最多四位小数。");
        var order = await db.Queryable<ErpSalesOrder>()
            .Where(x => x.OrgId == orgId && x.Id == input.SalesOrderId && (x.Status == "OPEN" || x.Status == "DELIVERING"))
            .FirstAsync();
        if (order == null) throw new UserFriendlyException("销售订单不存在或当前状态不能发货。");
        if (!await db.Queryable<ErpWarehouse>().AnyAsync(x => x.Id == input.WarehouseId && x.OrgId == orgId && x.Enabled))
            throw new UserFriendlyException("仓库不在当前组织或已停用。");

        var sourceIds = input.Items.Select(x => x.SalesOrderItemId).ToList();
        var sources = await db.Queryable<ErpSalesOrderItem>()
            .Where(x => x.OrderId == order.Id && sourceIds.Contains(x.Id)).ToListAsync();
        if (sources.Count != sourceIds.Count) throw new UserFriendlyException("发货来源行不属于该销售订单。");
        var sourceMap = sources.ToDictionary(x => x.Id);
        if (input.Items.Any(x => sourceMap[x.SalesOrderItemId].DeliveredQuantity + x.Quantity > sourceMap[x.SalesOrderItemId].Quantity))
            throw new UserFriendlyException("发货数量超过订单剩余数量。");
        var materialIds = sources.Select(x => x.MaterialId).Distinct().ToList();
        if (await db.Queryable<ErpMaterial>()
                .Where(x => x.OrgId == orgId && x.Enabled && x.StockManaged && materialIds.Contains(x.Id)).CountAsync() != materialIds.Count)
            throw new UserFriendlyException("发货物料必须属于当前组织且启用库存管理。");

        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        var items = input.Items.Select((line, index) => new ErpDeliveryItem
        {
            Id = IdGenerator.New(), DeliveryId = id, LineNo = index + 1,
            SalesOrderItemId = line.SalesOrderItemId, MaterialId = sourceMap[line.SalesOrderItemId].MaterialId,
            Quantity = line.Quantity
        }).ToList();

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new ErpDelivery
            {
                Id = id, OrgId = orgId, DeliveryNo = $"DL{now:yyyyMMdd}{id.ToString("N")[16..]}",
                SalesOrderId = order.Id, WarehouseId = input.WarehouseId,
                CreatedBy = userId, CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(items).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task PostDeliveryAsync(Guid orgId, Guid userId, Guid id, PostErpDeliveryInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("过账命令ID不能为空。");
        await unitOfWork.BeginAsync();
        try
        {
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<ErpDelivery>()
                .SetColumns(x => new ErpDelivery
                {
                    Status = "POSTED", Revision = x.Revision + 1, CommandId = input.CommandId,
                    PostedBy = userId, PostedAt = now
                })
                .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            var delivery = await db.Queryable<ErpDelivery>().Where(x => x.Id == id && x.OrgId == orgId).FirstAsync();
            if (changed == 0)
            {
                if (delivery?.Status == "POSTED" && delivery.CommandId == input.CommandId && delivery.PostedBy == userId)
                {
                    await unitOfWork.CommitAsync();
                    return;
                }
                throw new UserFriendlyException("发货单不存在、版本冲突或已过账。");
            }

            if (await db.Updateable<ErpSalesOrder>()
                    .SetColumns(x => new ErpSalesOrder { Revision = x.Revision + 1, UpdatedAt = now })
                    .Where(x => x.Id == delivery.SalesOrderId && x.OrgId == orgId &&
                        (x.Status == "OPEN" || x.Status == "DELIVERING")).ExecuteCommandAsync() == 0)
                throw new UserFriendlyException("销售订单状态已变化，不能发货。");
            if (await db.Updateable<ErpWarehouse>().SetColumns(x => x.UpdatedAt == now)
                    .Where(x => x.Id == delivery.WarehouseId && x.OrgId == orgId && x.Enabled).ExecuteCommandAsync() == 0)
                throw new UserFriendlyException("仓库已停用或不属于当前组织。");

            var deliveryItems = await db.Queryable<ErpDeliveryItem>().Where(x => x.DeliveryId == id).OrderBy(x => x.LineNo).ToListAsync();
            var orderItems = await db.Queryable<ErpSalesOrderItem>().Where(x => x.OrderId == delivery.SalesOrderId).ToListAsync();
            var orderItemMap = orderItems.ToDictionary(x => x.Id);
            if (deliveryItems.Any(x => !orderItemMap.ContainsKey(x.SalesOrderItemId)))
                throw new UserFriendlyException("发货来源行已失效。");
            foreach (var item in deliveryItems)
            {
                var source = orderItemMap[item.SalesOrderItemId];
                if (source.DeliveredQuantity + item.Quantity > source.Quantity)
                    throw new UserFriendlyException("累计发货数量超过销售订单数量。");
                source.DeliveredQuantity += item.Quantity;
            }

            var materialIds = deliveryItems.Select(x => x.MaterialId).Distinct().ToList();
            var balances = await db.Queryable<ErpInventory>()
                .Where(x => x.OrgId == orgId && x.WarehouseId == delivery.WarehouseId && materialIds.Contains(x.MaterialId))
                .ToListAsync();
            var balanceMap = balances.ToDictionary(x => x.MaterialId);
            var outgoingByMaterial = deliveryItems.GroupBy(x => x.MaterialId)
                .ToDictionary(x => x.Key, x => x.Sum(item => item.Quantity));
            if (materialIds.Any(materialId => !balanceMap.TryGetValue(materialId, out var balance) ||
                    balance.OnHandQty - balance.ReservedQty < outgoingByMaterial[materialId]))
                throw new UserFriendlyException("可用库存不足。");

            var flows = new List<ErpInventoryFlow>();
            foreach (var group in deliveryItems.GroupBy(x => x.MaterialId))
            {
                var balance = balanceMap[group.Key];
                var lines = group.OrderBy(x => x.LineNo).ToList();
                var totalQty = lines.Sum(x => x.Quantity);
                var averageCost = balance.OnHandQty == 0 ? 0 : balance.InventoryAmount / balance.OnHandQty;
                var totalCost = totalQty == balance.OnHandQty
                    ? balance.InventoryAmount
                    : decimal.Round(totalQty * averageCost, 2, MidpointRounding.AwayFromZero);
                var allocatedCost = 0m;
                var runningQty = balance.OnHandQty;
                var runningAmount = balance.InventoryAmount;
                for (var index = 0; index < lines.Count; index++)
                {
                    var item = lines[index];
                    var itemCost = index == lines.Count - 1
                        ? totalCost - allocatedCost
                        : decimal.Round(item.Quantity * averageCost, 2, MidpointRounding.AwayFromZero);
                    allocatedCost += itemCost;
                    runningQty -= item.Quantity;
                    runningAmount -= itemCost;
                    flows.Add(new ErpInventoryFlow
                    {
                        Id = IdGenerator.New(), OrgId = orgId, WarehouseId = delivery.WarehouseId,
                        MaterialId = item.MaterialId, FlowType = "SALE_OUT", SourceId = delivery.Id,
                        SourceItemId = item.Id, Quantity = -item.Quantity, Amount = -itemCost,
                        QtyAfter = runningQty, AmountAfter = runningAmount,
                        CommandId = input.CommandId, PostedBy = userId, PostedAt = now
                    });
                }
                balance.OnHandQty = runningQty;
                balance.InventoryAmount = runningAmount;
                balance.Revision++;
                balance.UpdatedAt = now;
            }

            await db.Updateable(orderItems).UpdateColumns(x => x.DeliveredQuantity).ExecuteCommandAsync();
            await db.Updateable(balances)
                .UpdateColumns(x => new { x.OnHandQty, x.InventoryAmount, x.Revision, x.UpdatedAt }).ExecuteCommandAsync();
            await db.Insertable(flows).ExecuteCommandAsync();

            var orderStatus = orderItems.All(x => x.DeliveredQuantity >= x.Quantity) ? "COMPLETED" : "DELIVERING";
            await db.Updateable<ErpSalesOrder>().SetColumns(x => new ErpSalesOrder { Status = orderStatus, UpdatedAt = now })
                .Where(x => x.Id == delivery.SalesOrderId && x.OrgId == orgId).ExecuteCommandAsync();
            unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
                orgId, DashboardScreenCodes.Executive, "erp.delivery.posted", cancellationToken));
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private static bool ValidFourDecimals(decimal value) => decimal.Round(value, 4) == value;
}
