using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpSalesAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<Guid> CreateSalesOrderAsync(Guid orgId, Guid userId, CreateErpSalesOrderInput input)
    {
        if (input.Items.Count == 0 || input.Items.Count > 500 || input.Items.Any(x => x.Quantity <= 0))
            throw new UserFriendlyException("销售订单明细不能为空且数量必须大于零。");

        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        var items = input.Items.Select((x, index) => new ErpSalesOrderItem
        {
            Id = IdGenerator.New(),
            OrderId = id,
            LineNo = index + 1,
            MaterialId = x.MaterialId,
            UomId = x.UomId,
            Quantity = x.Quantity,
            UnitPrice = x.UnitPrice
        }).ToList();

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new ErpSalesOrder
            {
                Id = id,
                OrgId = orgId,
                OrderNo = $"SO{id:N}",
                CustomerId = input.CustomerId,
                ProjectId = input.ProjectId,
                OrderDate = input.OrderDate,
                CreatedBy = userId,
                CreatedAt = now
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

    public async Task<Guid> CreateDeliveryAsync(Guid orgId, Guid userId, CreateErpDeliveryInput input)
    {
        if (input.Items.Count == 0 || input.Items.Count > 500 || input.Items.Any(x => x.Quantity <= 0))
            throw new UserFriendlyException("发货明细不能为空且数量必须大于零。");

        var order = await db.Queryable<ErpSalesOrder>()
            .Where(x => x.OrgId == orgId && x.Id == input.SalesOrderId)
            .FirstAsync();
        if (order == null) throw new UserFriendlyException("销售订单不存在。");

        var orderItems = await db.Queryable<ErpSalesOrderItem>()
            .Where(x => x.OrderId == order.Id && input.Items.Select(i => i.SalesOrderItemId).Contains(x.Id))
            .ToListAsync();
        if (orderItems.Count != input.Items.Count) throw new UserFriendlyException("发货来源行无效。");

        var id = IdGenerator.New();
        var items = input.Items.Select((x, index) => new ErpDeliveryItem
        {
            Id = IdGenerator.New(),
            DeliveryId = id,
            LineNo = index + 1,
            SalesOrderItemId = x.SalesOrderItemId,
            MaterialId = orderItems.First(o => o.Id == x.SalesOrderItemId).MaterialId,
            Quantity = x.Quantity
        }).ToList();

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new ErpDelivery
            {
                Id = id,
                OrgId = orgId,
                DeliveryNo = $"DL{id:N}",
                SalesOrderId = order.Id,
                WarehouseId = input.WarehouseId,
                CreatedBy = userId,
                CreatedAt = DateTime.UtcNow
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

    public async Task PostDeliveryAsync(Guid orgId, Guid userId, Guid deliveryId)
    {
        var delivery = await db.Queryable<ErpDelivery>()
            .Where(x => x.OrgId == orgId && x.Id == deliveryId)
            .FirstAsync();
        if (delivery == null) throw new UserFriendlyException("销售发货不存在。");
        if (delivery.Status != "DRAFT") throw new UserFriendlyException("当前发货状态不可过账。");

        var items = await db.Queryable<ErpDeliveryItem>()
            .Where(x => x.DeliveryId == deliveryId)
            .ToListAsync();
        if (items.Count == 0) throw new UserFriendlyException("发货明细为空。");

        var materialIds = items.Select(x => x.MaterialId).Distinct().ToList();
        var inventories = await db.Queryable<ErpInventory>()
            .Where(x => x.OrgId == orgId && x.WarehouseId == delivery.WarehouseId && materialIds.Contains(x.MaterialId))
            .ToListAsync();

        foreach (var item in items)
        {
            var inventory = inventories.FirstOrDefault(x => x.MaterialId == item.MaterialId);
            if (inventory == null || inventory.Quantity - inventory.LockedQuantity < item.Quantity)
                throw new UserFriendlyException("库存不足。");
        }

        await unitOfWork.BeginAsync();
        try
        {
            foreach (var item in items)
            {
                var inventory = inventories.First(x => x.MaterialId == item.MaterialId);
                inventory.Quantity -= item.Quantity;
                await db.Updateable(inventory).ExecuteCommandAsync();

                await db.Insertable(new ErpInventoryTransaction
                {
                    Id = IdGenerator.New(),
                    OrgId = orgId,
                    WarehouseId = delivery.WarehouseId,
                    MaterialId = item.MaterialId,
                    TransactionType = "SALE_OUT",
                    Quantity = -item.Quantity,
                    SourceType = "DELIVERY",
                    SourceId = delivery.Id,
                    CreatedBy = userId,
                    CreatedAt = DateTime.UtcNow
                }).ExecuteCommandAsync();

                await db.Updateable<ErpSalesOrderItem>()
                    .SetColumns(x => new ErpSalesOrderItem { DeliveredQuantity = x.DeliveredQuantity + item.Quantity })
                    .Where(x => x.Id == item.SalesOrderItemId)
                    .ExecuteCommandAsync();
            }

            await db.Updateable<ErpDelivery>()
                .SetColumns(x => new ErpDelivery { Status = "POSTED" })
                .Where(x => x.Id == deliveryId)
                .ExecuteCommandAsync();

            var orderItemIds = items.Select(x => x.SalesOrderItemId).Distinct().ToList();
            var salesOrderItems = await db.Queryable<ErpSalesOrderItem>()
                .Where(x => orderItemIds.Contains(x.Id))
                .ToListAsync();

            var orderIds = salesOrderItems.Select(x => x.OrderId).Distinct().ToList();
            foreach (var orderId in orderIds)
            {
                var allItems = await db.Queryable<ErpSalesOrderItem>()
                    .Where(x => x.OrderId == orderId)
                    .ToListAsync();
                var status = allItems.All(x => x.DeliveredQuantity >= x.Quantity)
                    ? "COMPLETED"
                    : "DELIVERING";

                await db.Updateable<ErpSalesOrder>()
                    .SetColumns(x => new ErpSalesOrder { Status = status })
                    .Where(x => x.Id == orderId)
                    .ExecuteCommandAsync();
            }

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
