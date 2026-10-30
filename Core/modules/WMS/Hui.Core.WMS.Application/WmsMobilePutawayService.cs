using System.ComponentModel.DataAnnotations;
using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.WMS.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.WMS;

public sealed class WmsMobilePutawayService(ISqlSugarClient db) : IWmsMobilePutawayService, ITransientDependency
{
    public async Task<PageResult<WmsMobilePutawayTaskDto>> GetTasksAsync(Guid orgId, WmsMobilePutawayQuery input)
    {
        RequireOrg(orgId);
        ValidateInput(input);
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
            .Select((item, receipt, material) => new WmsMobilePutawayTaskDto
            {
                Id = item.Id, ReceiptId = receipt.Id, ReceiptNo = receipt.ReceiptNo, ReceiptDate = receipt.ReceiptDate,
                WarehouseId = receipt.WarehouseId, LineNo = item.LineNo, MaterialId = material.Id,
                MaterialCode = material.Code, MaterialName = material.Name, MaterialSpecification = material.Specification,
                AcceptedQty = item.AcceptedQty, StockedQty = item.StockedQty,
                PendingQty = item.AcceptedQty - item.StockedQty, Status = WmsPutawayStatuses.Pending
            })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillWarehouseLabelsAsync(orgId, rows);
        await FillDraftSummariesAsync(orgId, rows);
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<WmsMobilePutawayTaskDetailDto?> GetTaskAsync(Guid orgId, Guid id)
    {
        RequireOrg(orgId);
        var detail = await FindTaskAsync(orgId, id);
        if (detail == null) return null;
        await FillWarehouseLabelsAsync(orgId, [detail]);
        detail.SuggestedLocations = await db.Queryable<WmsLocation>()
            .Where(x => x.OrgId == orgId && x.WarehouseId == detail.WarehouseId && x.Enabled)
            .OrderBy(x => x.ZoneCode).OrderBy(x => x.Code).OrderBy(x => x.Id)
            .Take(100)
            .Select(x => new WmsMobileLocationOptionDto
            {
                Id = x.Id, ZoneCode = x.ZoneCode, Code = x.Code, Name = x.Name, Capacity = x.Capacity
            }).ToListAsync();
        var draft = await db.Queryable<WmsPutawayDraft>()
            .Where(x => x.OrgId == orgId && x.SourceItemId == id).FirstAsync();
        if (draft != null)
        {
            var location = await db.Queryable<WmsLocation>()
                .Where(x => x.OrgId == orgId && x.Id == draft.TargetLocationId).FirstAsync();
            detail.HasDraft = true;
            detail.DraftQuantity = draft.Quantity;
            detail.Draft = new WmsMobilePutawayDraftDto
            {
                Id = draft.Id, TargetLocationId = draft.TargetLocationId,
                TargetLocationCode = location?.Code ?? "", TargetLocationName = location?.Name ?? "",
                Quantity = draft.Quantity, Note = draft.Note, Revision = draft.Revision, UpdatedAt = draft.UpdatedAt
            };
        }
        return detail;
    }

    public async Task<WmsPutawayDraftSavedDto> SaveDraftAsync(Guid orgId, Guid userId, Guid id, SaveWmsPutawayDraftInput input)
    {
        RequireOrg(orgId);
        if (userId == Guid.Empty) throw new UnauthorizedAccessException();
        ValidateInput(input);
        var task = await FindTaskAsync(orgId, id);
        if (task == null) throw new UserFriendlyException("待上架任务不存在、收货未确认或已无待上架数量。");
        if (input.Quantity > task.PendingQty) throw new UserFriendlyException("上架数量不能超过待上架数量。");
        if (!await db.Queryable<WmsLocation>().AnyAsync(x => x.OrgId == orgId && x.Id == input.TargetLocationId &&
                x.WarehouseId == task.WarehouseId && x.Enabled))
            throw new UserFriendlyException("目标库位不存在、已停用或不属于该收货仓库。");
        var note = string.IsNullOrWhiteSpace(input.Note) ? null : input.Note.Trim();
        var existing = await db.Queryable<WmsPutawayDraft>()
            .Where(x => x.OrgId == orgId && x.SourceItemId == id).FirstAsync();
        if (existing != null)
        {
            if (existing.CommandId == input.CommandId)
            {
                if (Matches(existing, input, note))
                    return new()
                    {
                        Id = existing.Id, SourceItemId = id, TargetLocationId = existing.TargetLocationId,
                        Quantity = existing.Quantity, Revision = existing.Revision, Replayed = true
                    };
                throw new UserFriendlyException("同一命令ID不能重复提交不同的草稿内容。");
            }
            var affected = await db.Updateable<WmsPutawayDraft>().SetColumns(x => new WmsPutawayDraft
                {
                    TargetLocationId = input.TargetLocationId, Quantity = input.Quantity, Note = note,
                    Revision = x.Revision + 1, CommandId = input.CommandId, UpdatedBy = userId, UpdatedAt = DateTime.UtcNow
                })
                .Where(x => x.OrgId == orgId && x.SourceItemId == id && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (affected != 1) throw new UserFriendlyException("上架草稿已被更新，请刷新后重试。");
            return new()
            {
                Id = existing.Id, SourceItemId = id, TargetLocationId = input.TargetLocationId,
                Quantity = input.Quantity, Revision = input.ExpectedRevision + 1, Replayed = false
            };
        }

        if (input.ExpectedRevision != 0) throw new UserFriendlyException("上架草稿不存在或已被删除，请刷新后重试。");
        var draftId = IdGenerator.New();
        try
        {
            await db.Insertable(new WmsPutawayDraft
            {
                Id = draftId, OrgId = orgId, SourceItemId = id, ReceiptId = task.ReceiptId,
                TargetLocationId = input.TargetLocationId, Quantity = input.Quantity, Note = note, Revision = 0,
                CommandId = input.CommandId, CreatedBy = userId, CreatedAt = DateTime.UtcNow
            }).ExecuteCommandAsync();
        }
        catch (Exception exception) when (IsUniqueViolation(exception))
        {
            var concurrent = await db.Queryable<WmsPutawayDraft>()
                .Where(x => x.OrgId == orgId && x.SourceItemId == id).FirstAsync();
            if (concurrent != null && concurrent.CommandId == input.CommandId && Matches(concurrent, input, note))
                return new()
                {
                    Id = concurrent.Id, SourceItemId = id, TargetLocationId = concurrent.TargetLocationId,
                    Quantity = concurrent.Quantity, Revision = concurrent.Revision, Replayed = true
                };
            throw new UserFriendlyException("上架草稿已被并发创建，请刷新后重试。");
        }
        return new()
        {
            Id = draftId, SourceItemId = id, TargetLocationId = input.TargetLocationId,
            Quantity = input.Quantity, Revision = 0, Replayed = false
        };
    }

    private async Task<WmsMobilePutawayTaskDetailDto?> FindTaskAsync(Guid orgId, Guid id)
    {
        var detail = await db.Queryable<ErpGoodsReceiptItem, ErpGoodsReceipt, ErpMaterial>((item, receipt, material) => new object[]
            {
                JoinType.Inner, item.ReceiptId == receipt.Id && receipt.OrgId == orgId,
                JoinType.Inner, item.MaterialId == material.Id && material.OrgId == orgId
            })
            .Where((item, receipt, material) => item.Id == id && receipt.OrgId == orgId &&
                                                receipt.Status == WmsReceiptStatuses.Confirmed &&
                                                item.AcceptedQty > item.StockedQty)
            .Select((item, receipt, material) => new WmsMobilePutawayTaskDetailDto
            {
                Id = item.Id, ReceiptId = receipt.Id, ReceiptNo = receipt.ReceiptNo, ReceiptDate = receipt.ReceiptDate,
                WarehouseId = receipt.WarehouseId, LineNo = item.LineNo, MaterialId = material.Id,
                MaterialCode = material.Code, MaterialName = material.Name, MaterialSpecification = material.Specification,
                AcceptedQty = item.AcceptedQty, StockedQty = item.StockedQty,
                PendingQty = item.AcceptedQty - item.StockedQty, Status = WmsPutawayStatuses.Pending
            }).FirstAsync();
        return detail;
    }

    private async Task FillWarehouseLabelsAsync(Guid orgId, IReadOnlyCollection<WmsMobilePutawayTaskDto> rows)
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

    private async Task FillDraftSummariesAsync(Guid orgId, IReadOnlyCollection<WmsMobilePutawayTaskDto> rows)
    {
        var taskIds = rows.Select(x => x.Id).ToList();
        if (taskIds.Count == 0) return;
        var drafts = await db.Queryable<WmsPutawayDraft>()
            .Where(x => x.OrgId == orgId && taskIds.Contains(x.SourceItemId)).ToListAsync();
        var map = drafts.ToDictionary(x => x.SourceItemId);
        foreach (var row in rows)
        {
            if (!map.TryGetValue(row.Id, out var draft)) continue;
            row.HasDraft = true;
            row.DraftQuantity = draft.Quantity;
        }
    }

    private static bool Matches(WmsPutawayDraft draft, SaveWmsPutawayDraftInput input, string? note) =>
        draft.TargetLocationId == input.TargetLocationId && draft.Quantity == input.Quantity && draft.Note == note;

    private static bool IsUniqueViolation(Exception exception)
    {
        for (var current = exception; current != null; current = current.InnerException)
        {
            var message = current.Message;
            if (message.Contains("unique", StringComparison.OrdinalIgnoreCase) ||
                message.Contains("duplicate key", StringComparison.OrdinalIgnoreCase)) return true;
        }
        return false;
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
