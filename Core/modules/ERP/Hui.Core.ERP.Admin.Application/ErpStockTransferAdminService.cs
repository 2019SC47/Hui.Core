using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpStockTransferAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<ErpStockTransferDto>> GetListAsync(Guid orgId, ErpStockTransferQuery input)
    {
        var status = input.Status?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var items = await db.Queryable<ErpStockTransfer>().Where(x => x.OrgId == orgId)
            .WhereIF(input.FromWarehouseId.HasValue, x => x.FromWarehouseId == input.FromWarehouseId)
            .WhereIF(input.ToWarehouseId.HasValue, x => x.ToWarehouseId == input.ToWarehouseId)
            .WhereIF(!string.IsNullOrEmpty(status), x => x.Status == status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc).OrderBy(x => x.Id)
            .Select(x => new ErpStockTransferDto
            {
                Id = x.Id, TransferNo = x.TransferNo, FromWarehouseId = x.FromWarehouseId,
                ToWarehouseId = x.ToWarehouseId, Status = x.Status, Revision = x.Revision,
                Remark = x.Remark, CreatedAt = x.CreatedAt, PostedAt = x.PostedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillLabelsAsync(orgId, items);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpStockTransferDto?> GetAsync(Guid orgId, Guid id)
    {
        var result = await db.Queryable<ErpStockTransfer>().Where(x => x.OrgId == orgId && x.Id == id)
            .Select(x => new ErpStockTransferDto
            {
                Id = x.Id, TransferNo = x.TransferNo, FromWarehouseId = x.FromWarehouseId,
                ToWarehouseId = x.ToWarehouseId, Status = x.Status, Revision = x.Revision,
                Remark = x.Remark, CreatedAt = x.CreatedAt, PostedAt = x.PostedAt
            }).FirstAsync();
        if (result == null) return null;
        result.Items = await db.Queryable<ErpStockTransferItem>().Where(x => x.TransferId == id).OrderBy(x => x.LineNo)
            .Select(x => new ErpStockTransferLineDto
            {
                Id = x.Id, LineNo = x.LineNo, MaterialId = x.MaterialId, Quantity = x.Quantity
            }).ToListAsync();
        return result;
        await FillLabelsAsync(orgId, [result]);
    }


    private async Task FillLabelsAsync(Guid orgId, List<ErpStockTransferDto> items)
    {
        if (items.Count == 0) return;
        var warehouseIds = items.SelectMany(x => new[] { x.FromWarehouseId, x.ToWarehouseId }).Distinct().ToList();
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
            if (warehouseMap.TryGetValue(item.FromWarehouseId, out var from))
            {
                item.FromWarehouseCode = from.Code;
                item.FromWarehouseName = from.Name;
            }
            if (warehouseMap.TryGetValue(item.ToWarehouseId, out var to))
            {
                item.ToWarehouseCode = to.Code;
                item.ToWarehouseName = to.Name;
            }
            foreach (var line in item.Items)
            {
                if (!materialMap.TryGetValue(line.MaterialId, out var material)) continue;
                line.MaterialCode = material.Code;
                line.MaterialName = material.Name;
            }
        }
    }
    public async Task<Guid> CreateAsync(Guid orgId, Guid userId, CreateErpStockTransferInput input)
    {
        if (input.FromWarehouseId == input.ToWarehouseId)
            throw new UserFriendlyException("调出仓库和调入仓库不能相同。");
        if (input.Items.Count is 0 or > 500 ||
            input.Items.Select(x => x.MaterialId).Distinct().Count() != input.Items.Count ||
            input.Items.Any(x => x.Quantity <= 0 || !ValidQuantity(x.Quantity)))
            throw new UserFriendlyException("调拨物料不能重复，数量必须大于零且最多四位小数。");

        var warehouseIds = new[] { input.FromWarehouseId, input.ToWarehouseId };
        if (await db.Queryable<ErpWarehouse>()
                .Where(x => x.OrgId == orgId && x.Enabled && warehouseIds.Contains(x.Id)).CountAsync() != 2)
            throw new UserFriendlyException("调拨仓库不在当前组织或已停用。");
        var materialIds = input.Items.Select(x => x.MaterialId).ToList();
        if (await db.Queryable<ErpMaterial>()
                .Where(x => x.OrgId == orgId && x.Enabled && x.StockManaged && materialIds.Contains(x.Id)).CountAsync() != materialIds.Count)
            throw new UserFriendlyException("调拨物料必须属于当前组织且启用库存管理。");

        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        var items = input.Items.Select((line, index) => new ErpStockTransferItem
        {
            Id = IdGenerator.New(), TransferId = id, LineNo = index + 1,
            MaterialId = line.MaterialId, Quantity = line.Quantity
        }).ToList();

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new ErpStockTransfer
            {
                Id = id, OrgId = orgId, TransferNo = $"TR{now:yyyyMMdd}{id.ToString("N")[16..]}",
                FromWarehouseId = input.FromWarehouseId, ToWarehouseId = input.ToWarehouseId,
                Remark = string.IsNullOrWhiteSpace(input.Remark) ? null : input.Remark.Trim(),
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

    public async Task CancelAsync(Guid orgId, Guid id, CancelErpStockTransferInput input)
    {
        var changed = await db.Updateable<ErpStockTransfer>()
            .SetColumns(x => new ErpStockTransfer
            {
                Status = "CANCELED", Revision = x.Revision + 1, UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
            .ExecuteCommandAsync();
        if (changed == 0) throw new UserFriendlyException("调拨单不存在、版本冲突或当前状态不能取消。");
    }

    public async Task PostAsync(Guid orgId, Guid userId, Guid id, PostErpStockTransferInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("过账命令ID不能为空。");
        await unitOfWork.BeginAsync();
        try
        {
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<ErpStockTransfer>()
                .SetColumns(x => new ErpStockTransfer
                {
                    Status = "POSTED", Revision = x.Revision + 1, CommandId = input.CommandId,
                    UpdatedAt = now, PostedBy = userId, PostedAt = now
                })
                .Where(x => x.Id == id && x.OrgId == orgId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            var transfer = await db.Queryable<ErpStockTransfer>().Where(x => x.Id == id && x.OrgId == orgId).FirstAsync();
            if (changed == 0)
            {
                if (transfer?.Status == "POSTED" && transfer.CommandId == input.CommandId && transfer.PostedBy == userId)
                {
                    await unitOfWork.CommitAsync();
                    return;
                }
                throw new UserFriendlyException("调拨单不存在、版本冲突或已过账。");
            }

            var warehouseIds = new[] { transfer.FromWarehouseId, transfer.ToWarehouseId };
            if (await db.Updateable<ErpWarehouse>().SetColumns(x => x.UpdatedAt == now)
                    .Where(x => x.OrgId == orgId && x.Enabled && warehouseIds.Contains(x.Id)).ExecuteCommandAsync() != 2)
                throw new UserFriendlyException("调拨仓库已停用或不属于当前组织。");

            var items = await db.Queryable<ErpStockTransferItem>().Where(x => x.TransferId == id).OrderBy(x => x.LineNo).ToListAsync();
            var materialIds = items.Select(x => x.MaterialId).ToList();
            var balances = await db.Queryable<ErpInventory>()
                .Where(x => x.OrgId == orgId && warehouseIds.Contains(x.WarehouseId) && materialIds.Contains(x.MaterialId))
                .ToListAsync();
            var balanceMap = balances.ToDictionary(x => (x.WarehouseId, x.MaterialId));
            if (items.Any(item => !balanceMap.TryGetValue((transfer.FromWarehouseId, item.MaterialId), out var source) ||
                    source.OnHandQty - source.ReservedQty < item.Quantity))
                throw new UserFriendlyException("调出仓可用库存不足。");

            var created = new List<ErpInventory>();
            var flows = new List<ErpInventoryFlow>();
            foreach (var item in items)
            {
                var source = balanceMap[(transfer.FromWarehouseId, item.MaterialId)];
                var averageCost = source.OnHandQty == 0 ? 0 : source.InventoryAmount / source.OnHandQty;
                var amount = item.Quantity == source.OnHandQty
                    ? source.InventoryAmount
                    : decimal.Round(item.Quantity * averageCost, 2, MidpointRounding.AwayFromZero);
                source.OnHandQty -= item.Quantity;
                source.InventoryAmount -= amount;
                source.Revision++;
                source.UpdatedAt = now;

                if (!balanceMap.TryGetValue((transfer.ToWarehouseId, item.MaterialId), out var target))
                {
                    target = new ErpInventory
                    {
                        Id = IdGenerator.New(), OrgId = orgId, WarehouseId = transfer.ToWarehouseId,
                        MaterialId = item.MaterialId, UpdatedAt = now
                    };
                    balanceMap.Add((transfer.ToWarehouseId, item.MaterialId), target);
                    created.Add(target);
                }
                target.OnHandQty += item.Quantity;
                target.InventoryAmount += amount;
                target.Revision++;
                target.UpdatedAt = now;

                flows.Add(new ErpInventoryFlow
                {
                    Id = IdGenerator.New(), OrgId = orgId, WarehouseId = transfer.FromWarehouseId,
                    MaterialId = item.MaterialId, FlowType = "TRANSFER_OUT", SourceId = transfer.Id,
                    SourceItemId = item.Id, Quantity = -item.Quantity, Amount = -amount,
                    QtyAfter = source.OnHandQty, AmountAfter = source.InventoryAmount,
                    CommandId = input.CommandId, PostedBy = userId, PostedAt = now
                });
                flows.Add(new ErpInventoryFlow
                {
                    Id = IdGenerator.New(), OrgId = orgId, WarehouseId = transfer.ToWarehouseId,
                    MaterialId = item.MaterialId, FlowType = "TRANSFER_IN", SourceId = transfer.Id,
                    SourceItemId = item.Id, Quantity = item.Quantity, Amount = amount,
                    QtyAfter = target.OnHandQty, AmountAfter = target.InventoryAmount,
                    CommandId = input.CommandId, PostedBy = userId, PostedAt = now
                });
            }

            await db.Updateable(balances)
                .UpdateColumns(x => new { x.OnHandQty, x.InventoryAmount, x.Revision, x.UpdatedAt }).ExecuteCommandAsync();
            if (created.Count > 0) await db.Insertable(created).ExecuteCommandAsync();
            await db.Insertable(flows).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private static bool ValidQuantity(decimal value) => decimal.Round(value, 4) == value;
}
