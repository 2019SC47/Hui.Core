using System.ComponentModel.DataAnnotations;
using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.WMS.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.WMS.Admin;

public sealed class WmsAdminService(ISqlSugarClient db) : IWmsAdminService, ITransientDependency
{
    public async Task<List<WmsWarehouseOptionDto>> GetWarehouseOptionsAsync(Guid orgId, WmsWarehouseOptionQuery input)
    {
        RequireOrg(orgId);
        ValidateInput(input);
        var keyword = input.Keyword?.Trim();
        return await db.Queryable<ErpWarehouse>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(!string.IsNullOrEmpty(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.Code).OrderBy(x => x.Id)
            .Take(200)
            .Select(x => new WmsWarehouseOptionDto { Id = x.Id, Code = x.Code, Name = x.Name, Enabled = x.Enabled })
            .ToListAsync();
    }

    public async Task<List<WmsLocationZoneDto>> GetLocationZonesAsync(Guid orgId, WmsLocationZoneQuery input)
    {
        RequireOrg(orgId);
        if (input.WarehouseId == Guid.Empty) throw new UserFriendlyException("必须选择仓库。");
        if (!await db.Queryable<ErpWarehouse>().AnyAsync(x => x.OrgId == orgId && x.Id == input.WarehouseId))
            throw new UserFriendlyException("仓库不存在或不属于当前组织。");
        return await db.Queryable<WmsLocation>()
            .Where(x => x.OrgId == orgId && x.WarehouseId == input.WarehouseId)
            .GroupBy(x => x.ZoneCode)
            .OrderBy(x => x.ZoneCode)
            .Select(x => new WmsLocationZoneDto
            {
                ZoneCode = x.ZoneCode,
                LocationCount = SqlFunc.AggregateCount(x.Id)
            })
            .ToListAsync();
    }

    public async Task<PageResult<WmsLocationDto>> GetLocationsAsync(Guid orgId, WmsLocationQuery input)
    {
        RequireOrg(orgId);
        ValidateInput(input);
        var keyword = input.Keyword?.Trim();
        var zoneCode = input.ZoneCode?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<WmsLocation>()
            .Where(x => x.OrgId == orgId)
            .WhereIF(input.WarehouseId.HasValue, x => x.WarehouseId == input.WarehouseId!.Value)
            .WhereIF(!string.IsNullOrEmpty(zoneCode), x => x.ZoneCode == zoneCode!)
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled!.Value)
            .WhereIF(!string.IsNullOrEmpty(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.WarehouseId).OrderBy(x => x.ZoneCode).OrderBy(x => x.Code).OrderBy(x => x.Id)
            .Select(x => new WmsLocationDto
            {
                Id = x.Id, WarehouseId = x.WarehouseId, ZoneCode = x.ZoneCode, Code = x.Code, Name = x.Name,
                Capacity = x.Capacity, Enabled = x.Enabled, Revision = x.Revision, UpdatedAt = x.UpdatedAt
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillWarehouseLabelsAsync(orgId, rows);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<WmsLocationDto?> GetLocationAsync(Guid orgId, Guid id)
    {
        RequireOrg(orgId);
        var row = await db.Queryable<WmsLocation>().Where(x => x.OrgId == orgId && x.Id == id)
            .Select(x => new WmsLocationDto
            {
                Id = x.Id, WarehouseId = x.WarehouseId, ZoneCode = x.ZoneCode, Code = x.Code, Name = x.Name,
                Capacity = x.Capacity, Enabled = x.Enabled, Revision = x.Revision, UpdatedAt = x.UpdatedAt
            }).FirstAsync();
        if (row == null) return null;
        await FillWarehouseLabelsAsync(orgId, [row]);
        return row;
    }

    public async Task<WmsLocationDto> SaveLocationAsync(Guid orgId, Guid userId, SaveWmsLocationInput input)
    {
        RequireOrg(orgId);
        if (userId == Guid.Empty) throw new UnauthorizedAccessException();
        ValidateInput(input);
        if (!await db.Queryable<ErpWarehouse>().AnyAsync(x => x.OrgId == orgId && x.Id == input.WarehouseId))
            throw new UserFriendlyException("仓库不存在或不属于当前组织。");
        var zoneCode = input.ZoneCode.Trim();
        var code = input.Code.Trim();
        var name = input.Name.Trim();
        var id = input.Id ?? IdGenerator.New();
        if (await db.Queryable<WmsLocation>().AnyAsync(x =>
                x.OrgId == orgId && x.WarehouseId == input.WarehouseId && x.Code == code && x.Id != id))
            throw new UserFriendlyException("同一仓库下库位编码已存在。");
        var now = DateTime.UtcNow;
        var revision = 0;
        if (input.Id.HasValue)
        {
            var existing = await db.Queryable<WmsLocation>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
            if (existing == null) throw new UserFriendlyException("库位不存在或不属于当前组织。");
            if (existing.WarehouseId != input.WarehouseId) throw new UserFriendlyException("库位所属仓库不能修改。");
            var affected = await db.Updateable<WmsLocation>().SetColumns(x => new WmsLocation
                {
                    ZoneCode = zoneCode, Code = code, Name = name, Capacity = input.Capacity,
                    Enabled = input.Enabled, Revision = x.Revision + 1, UpdatedBy = userId, UpdatedAt = now
                })
                .Where(x => x.OrgId == orgId && x.Id == id && x.Revision == input.ExpectedRevision!.Value)
                .ExecuteCommandAsync();
            if (affected != 1) throw new UserFriendlyException("库位不存在、不属于当前组织或已被更新，请刷新后重试。");
            revision = input.ExpectedRevision!.Value + 1;
        }
        else
        {
            await db.Insertable(new WmsLocation
            {
                Id = id, OrgId = orgId, WarehouseId = input.WarehouseId, ZoneCode = zoneCode, Code = code,
                Name = name, Capacity = input.Capacity, Enabled = input.Enabled, Revision = 0,
                CreatedBy = userId, CreatedAt = now
            }).ExecuteCommandAsync();
        }
        var saved = new WmsLocationDto
        {
            Id = id, WarehouseId = input.WarehouseId, ZoneCode = zoneCode, Code = code, Name = name,
            Capacity = input.Capacity, Enabled = input.Enabled, Revision = revision, UpdatedAt = now
        };
        await FillWarehouseLabelsAsync(orgId, [saved]);
        return saved;
    }

    public async Task<PageResult<WmsLocationDto>> GetAvailableLocationsAsync(Guid orgId, WmsAvailableLocationQuery input)
    {
        RequireOrg(orgId);
        ValidateInput(input);
        if (!await db.Queryable<ErpWarehouse>().AnyAsync(x => x.OrgId == orgId && x.Id == input.WarehouseId && x.Enabled))
            throw new UserFriendlyException("仓库不存在、不属于当前组织或已停用。");
        var keyword = input.Keyword?.Trim();
        var zoneCode = input.ZoneCode?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<WmsLocation>()
            .Where(x => x.OrgId == orgId && x.WarehouseId == input.WarehouseId && x.Enabled)
            .WhereIF(!string.IsNullOrEmpty(zoneCode), x => x.ZoneCode == zoneCode!)
            .WhereIF(!string.IsNullOrEmpty(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.ZoneCode).OrderBy(x => x.Code).OrderBy(x => x.Id)
            .Select(x => new WmsLocationDto
            {
                Id = x.Id, WarehouseId = x.WarehouseId, ZoneCode = x.ZoneCode, Code = x.Code, Name = x.Name,
                Capacity = x.Capacity, Enabled = x.Enabled, Revision = x.Revision, UpdatedAt = x.UpdatedAt
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillWarehouseLabelsAsync(orgId, rows);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<WmsPutawayTaskDto>> GetPutawayTasksAsync(Guid orgId, WmsPutawayTaskQuery input)
    {
        RequireOrg(orgId);
        ValidateInput(input);
        var status = input.Status?.Trim().ToUpperInvariant();
        if (!string.IsNullOrEmpty(status) && status != WmsPutawayStatuses.Pending)
            throw new UserFriendlyException("待上架任务状态只支持 PENDING。");
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpGoodsReceiptItem, ErpGoodsReceipt, ErpMaterial>((item, receipt, material) => new object[]
            {
                JoinType.Inner, item.ReceiptId == receipt.Id && receipt.OrgId == orgId,
                JoinType.Inner, item.MaterialId == material.Id && material.OrgId == orgId
            })
            .Where((item, receipt, material) => receipt.OrgId == orgId &&
                                                receipt.Status == WmsReceiptStatuses.Confirmed &&
                                                item.AcceptedQty > item.StockedQty)
            .WhereIF(input.WarehouseId.HasValue, (item, receipt, material) => receipt.WarehouseId == input.WarehouseId!.Value)
            .WhereIF(!string.IsNullOrEmpty(keyword), (item, receipt, material) =>
                receipt.ReceiptNo.Contains(keyword!) || material.Code.Contains(keyword!) || material.Name.Contains(keyword!))
            .OrderBy((item, receipt, material) => receipt.ReceiptDate, OrderByType.Desc)
            .OrderBy((item, receipt, material) => item.LineNo)
            .OrderBy((item, receipt, material) => item.Id)
            .Select((item, receipt, material) => new WmsPutawayTaskDto
            {
                Id = item.Id, ReceiptId = receipt.Id, ReceiptNo = receipt.ReceiptNo, ReceiptDate = receipt.ReceiptDate,
                WarehouseId = receipt.WarehouseId, LineNo = item.LineNo, MaterialId = material.Id,
                MaterialCode = material.Code, MaterialName = material.Name, MaterialSpecification = material.Specification,
                AcceptedQty = item.AcceptedQty, StockedQty = item.StockedQty,
                PendingQty = item.AcceptedQty - item.StockedQty, Status = WmsPutawayStatuses.Pending
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillWarehouseLabelsAsync(orgId, rows);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<WmsPutawayTaskDetailDto?> GetPutawayTaskAsync(Guid orgId, Guid id)
    {
        RequireOrg(orgId);
        var detail = await db.Queryable<ErpGoodsReceiptItem, ErpGoodsReceipt, ErpMaterial>((item, receipt, material) => new object[]
            {
                JoinType.Inner, item.ReceiptId == receipt.Id && receipt.OrgId == orgId,
                JoinType.Inner, item.MaterialId == material.Id && material.OrgId == orgId
            })
            .Where((item, receipt, material) => item.Id == id && receipt.OrgId == orgId &&
                                                receipt.Status == WmsReceiptStatuses.Confirmed &&
                                                item.AcceptedQty > item.StockedQty)
            .Select((item, receipt, material) => new WmsPutawayTaskDetailDto
            {
                Id = item.Id, ReceiptId = receipt.Id, ReceiptNo = receipt.ReceiptNo, ReceiptDate = receipt.ReceiptDate,
                WarehouseId = receipt.WarehouseId, LineNo = item.LineNo, MaterialId = material.Id,
                MaterialCode = material.Code, MaterialName = material.Name, MaterialSpecification = material.Specification,
                AcceptedQty = item.AcceptedQty, StockedQty = item.StockedQty,
                PendingQty = item.AcceptedQty - item.StockedQty, Status = WmsPutawayStatuses.Pending
            }).FirstAsync();
        if (detail == null) return null;
        await FillWarehouseLabelsAsync(orgId, [detail]);
        detail.SuggestedLocations = await db.Queryable<WmsLocation>()
            .Where(x => x.OrgId == orgId && x.WarehouseId == detail.WarehouseId && x.Enabled)
            .OrderBy(x => x.ZoneCode).OrderBy(x => x.Code).OrderBy(x => x.Id)
            .Take(100)
            .Select(x => new WmsLocationOptionDto
            {
                Id = x.Id, ZoneCode = x.ZoneCode, Code = x.Code, Name = x.Name, Capacity = x.Capacity
            }).ToListAsync();
        var draft = await db.Queryable<WmsPutawayDraft>()
            .Where(x => x.OrgId == orgId && x.SourceItemId == id).FirstAsync();
        if (draft != null)
        {
            var location = await db.Queryable<WmsLocation>()
                .Where(x => x.OrgId == orgId && x.Id == draft.TargetLocationId).FirstAsync();
            detail.Draft = new WmsPutawayDraftDto
            {
                Id = draft.Id, TargetLocationId = draft.TargetLocationId,
                TargetLocationCode = location?.Code ?? "", TargetLocationName = location?.Name ?? "",
                Quantity = draft.Quantity, Note = draft.Note, Revision = draft.Revision, UpdatedAt = draft.UpdatedAt
            };
        }
        return detail;
    }

    private async Task FillWarehouseLabelsAsync(Guid orgId, IReadOnlyCollection<WmsLocationDto> rows)
    {
        var warehouseIds = rows.Select(x => x.WarehouseId).Distinct().ToList();
        if (warehouseIds.Count == 0) return;
        var warehouses = await db.Queryable<ErpWarehouse>()
            .Where(x => x.OrgId == orgId && warehouseIds.Contains(x.Id)).ToListAsync();
        var map = warehouses.ToDictionary(x => x.Id);
        foreach (var row in rows)
        {
            if (!map.TryGetValue(row.WarehouseId, out var warehouse)) continue;
            row.WarehouseCode = warehouse.Code;
            row.WarehouseName = warehouse.Name;
        }
    }

    private async Task FillWarehouseLabelsAsync(Guid orgId, IReadOnlyCollection<WmsPutawayTaskDto> rows)
    {
        var warehouseIds = rows.Select(x => x.WarehouseId).Distinct().ToList();
        if (warehouseIds.Count == 0) return;
        var warehouses = await db.Queryable<ErpWarehouse>()
            .Where(x => x.OrgId == orgId && warehouseIds.Contains(x.Id)).ToListAsync();
        var map = warehouses.ToDictionary(x => x.Id);
        foreach (var row in rows)
        {
            if (!map.TryGetValue(row.WarehouseId, out var warehouse)) continue;
            row.WarehouseCode = warehouse.Code;
            row.WarehouseName = warehouse.Name;
        }
    }

    private static void RequireOrg(Guid orgId)
    {
        if (orgId == Guid.Empty) throw new UnauthorizedAccessException();
    }

    private static void ValidateInput(object input)
    {
        var results = new List<ValidationResult>();
        if (!Validator.TryValidateObject(input, new ValidationContext(input), results, true))
            throw new UserFriendlyException(results[0].ErrorMessage!);
    }
}
