using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Dashboard;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpInquiryAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IDashboardChangeNotifier dashboardNotifier) : ITransientDependency
{
    public async Task<PageResult<ErpDocumentListDto>> GetListAsync(Guid orgId, ErpDocumentQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var status = input.Status?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpInquiry>().Where(x => x.OrgId == orgId)
            .WhereIF(!string.IsNullOrEmpty(keyword), x => x.InquiryNo.Contains(keyword!) || x.Title.Contains(keyword!))
            .WhereIF(!string.IsNullOrEmpty(status), x => x.Status == status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ErpDocumentListDto { Id = x.Id, DocumentNo = x.InquiryNo,
                Status = x.Status, ProjectId = x.ProjectId, CreatedAt = x.CreatedAt })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ErpDocumentListDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpInquiryDetailDto?> GetAsync(Guid orgId, Guid id)
    {
        var header = await db.Queryable<ErpInquiry>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (header == null) return null;
        var entities = await db.Queryable<ErpInquiryItem>().Where(x => x.InquiryId == id)
            .OrderBy(x => x.LineNo).ToListAsync();
        var itemIds = entities.Select(x => x.Id).ToList();
        var links = itemIds.Count == 0 ? [] : await db.Queryable<ErpInquiryItemLink>()
            .Where(x => itemIds.Contains(x.TargetItemId)).ToListAsync();
        var linkMap = links.GroupBy(x => x.TargetItemId).ToDictionary(x => x.Key, x => x.ToList());
        var items = entities.Select(x =>
        {
            var dto = new ErpInquiryItemDto
            {
                Id = x.Id,
                LineNo = x.LineNo,
                MaterialId = x.MaterialId,
                UomId = x.UomId,
                Quantity = x.Quantity,
                RequiredDate = x.RequiredDate,
                Remark = x.Remark
            };
            if (x.SourceRequestItemId.HasValue)
            {
                dto.RequestAllocations.Add(new ErpRequestAllocationInput
                {
                    RequestItemId = x.SourceRequestItemId.Value,
                    Quantity = x.Quantity
                });
            }
            else if (linkMap.TryGetValue(x.Id, out var itemLinks))
            {
                dto.RequestAllocations = itemLinks.Select(link => new ErpRequestAllocationInput
                {
                    RequestItemId = link.SourceRequestItemId,
                    Quantity = link.RelatedQty
                }).ToList();
            }
            return dto;
        }).ToList();
        return new ErpInquiryDetailDto { Id = id, InquiryNo = header.InquiryNo,
            ProjectId = header.ProjectId, Title = header.Title, QuoteDeadlineAt = header.QuoteDeadlineAt,
            Status = header.Status, Items = items };
    }

    public async Task<Guid> SaveAsync(Guid orgId, Guid userId, SaveErpInquiryInput input)
    {
        if (input.Items.Count == 0 || input.Items.Any(x => x.Quantity <= 0))
            throw new UserFriendlyException("询价明细必须填写正数数量。");
        if (string.IsNullOrWhiteSpace(input.Title)) throw new UserFriendlyException("询价标题不能为空。");
        if (input.ProjectId.HasValue && !await db.Queryable<ErpProject>()
                .AnyAsync(x => x.OrgId == orgId && x.Id == input.ProjectId.Value && x.Enabled))
            throw new UserFriendlyException("项目不在当前组织或已停用。");
        if (input.Items.Any(x => x.RequestAllocations.Count > 0 &&
                (x.RequestAllocations.Any(a => a.Quantity <= 0 || a.RequestItemId == Guid.Empty) ||
                 x.RequestAllocations.Sum(a => a.Quantity) != x.Quantity ||
                 x.RequestAllocations.Select(a => a.RequestItemId).Distinct().Count() != x.RequestAllocations.Count)))
            throw new UserFriendlyException("询价来源数量必须等于该行数量，且来源不能重复。");
        var materialIds = input.Items.Select(x => x.MaterialId).Distinct().ToList();
        var materials = await db.Queryable<ErpMaterial>()
            .Where(x => x.OrgId == orgId && x.Enabled && materialIds.Contains(x.Id)).ToListAsync();
        if (materials.Count != materialIds.Count) throw new UserFriendlyException("询价物料不在当前组织或已停用。");
        var materialMap = materials.ToDictionary(x => x.Id);
        var sourceIds = input.Items.SelectMany(x => x.RequestAllocations.Select(a => a.RequestItemId)).Distinct().ToList();
        List<ErpPurchaseRequestItem> requestItems = sourceIds.Count == 0 ? [] : await db.Queryable<ErpPurchaseRequestItem>()
            .Where(x => sourceIds.Contains(x.Id)).ToListAsync();
        if (requestItems.Count != sourceIds.Count) throw new UserFriendlyException("请购来源明细不存在。");
        var requestIds = requestItems.Select(x => x.RequestId).Distinct().ToList();
        List<ErpPurchaseRequest> requests = requestIds.Count == 0 ? [] : await db.Queryable<ErpPurchaseRequest>()
            .Where(x => x.OrgId == orgId && requestIds.Contains(x.Id) && x.Status == "APPROVED")
            .ToListAsync();
        if (requests.Count != requestIds.Count) throw new UserFriendlyException("请购来源不在当前组织或已失效。");
        var sourceMap = requestItems.ToDictionary(x => x.Id);
        foreach (var item in input.Items)
            foreach (var allocation in item.RequestAllocations)
            {
                var source = sourceMap[allocation.RequestItemId];
                if (source.MaterialId != item.MaterialId || source.UomId != materialMap[item.MaterialId].BaseUomId)
                    throw new UserFriendlyException("询价来源物料或单位不一致。");
            }

        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        var inquiryNo = $"IQ{now:yyyyMMdd}{id.ToString("N")[16..]}";
        var items = input.Items.Select((item, index) => new ErpInquiryItem
        {
            Id = IdGenerator.New(),
            InquiryId = id,
            LineNo = index + 1,
            MaterialId = item.MaterialId,
            UomId = materialMap[item.MaterialId].BaseUomId,
            Quantity = item.Quantity,
            SourceRequestItemId = item.RequestAllocations.Count == 1 ? item.RequestAllocations[0].RequestItemId : null,
            RequiredDate = item.RequiredDate?.Date,
            Remark = string.IsNullOrWhiteSpace(item.Remark) ? null : item.Remark.Trim()
        }).ToList();
        var links = new List<ErpInquiryItemLink>();
        for (var index = 0; index < input.Items.Count; index++)
        {
            if (input.Items[index].RequestAllocations.Count <= 1) continue;
            links.AddRange(input.Items[index].RequestAllocations.Select(allocation => new ErpInquiryItemLink
            {
                TargetItemId = items[index].Id,
                SourceRequestItemId = allocation.RequestItemId,
                RelatedQty = allocation.Quantity,
                CreatedBy = userId,
                CreatedAt = now
            }));
        }

        await unitOfWork.BeginAsync();
        try
        {
            if (input.Id.HasValue)
            {
                var header = await db.Queryable<ErpInquiry>().Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT").FirstAsync();
                if (header == null) throw new UserFriendlyException("询价单不存在或已发布。");
                inquiryNo = header.InquiryNo;
                var oldItemIds = await db.Queryable<ErpInquiryItem>().Where(x => x.InquiryId == id).Select(x => x.Id).ToListAsync();
                if (oldItemIds.Count > 0 && await db.Queryable<ErpSupplierQuotationItem>()
                        .AnyAsync(x => oldItemIds.Contains(x.InquiryItemId)))
                    throw new UserFriendlyException("询价单已有下游报价来源，不能改写明细。");
                await db.Updateable<ErpInquiry>().SetColumns(x => new ErpInquiry {
                    ProjectId = input.ProjectId, Title = input.Title.Trim(),
                    QuoteDeadlineAt = input.QuoteDeadlineAt, UpdatedAt = now })
                    .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT").ExecuteCommandAsync();
                if (oldItemIds.Count > 0)
                    await db.Deleteable<ErpInquiryItemLink>().Where(x => oldItemIds.Contains(x.TargetItemId)).ExecuteCommandAsync();
                await db.Deleteable<ErpInquiryItem>().Where(x => x.InquiryId == id).ExecuteCommandAsync();
            }
            else
            {
                await db.Insertable(new ErpInquiry { Id = id, OrgId = orgId, InquiryNo = inquiryNo,
                    ProjectId = input.ProjectId, Title = input.Title.Trim(), QuoteDeadlineAt = input.QuoteDeadlineAt,
                    Status = "DRAFT", CreatedBy = userId, CreatedAt = now }).ExecuteCommandAsync();
            }
            await db.Insertable(items).ExecuteCommandAsync();
            if (links.Count > 0) await db.Insertable(links).ExecuteCommandAsync();
            unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
                orgId, DashboardScreenCodes.SupplyChain, "erp.inquiry.saved", cancellationToken));
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task PublishAsync(Guid orgId, Guid id)
    {
        await unitOfWork.BeginAsync();
        try
        {
            var inquiry = await db.Queryable<ErpInquiry>()
                .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT").FirstAsync();
            if (inquiry == null) throw new UserFriendlyException("询价单不存在或已发布。");
            var now = DateTime.UtcNow;
            if (inquiry.QuoteDeadlineAt.HasValue && inquiry.QuoteDeadlineAt <= now)
                throw new UserFriendlyException("报价截止时间必须晚于当前时间。");
            var items = await db.Queryable<ErpInquiryItem>().Where(x => x.InquiryId == id).ToListAsync();
            if (items.Count == 0) throw new UserFriendlyException("询价单缺少明细。");
            var itemIds = items.Select(x => x.Id).ToList();
            var requestItemIds = items.Where(x => x.SourceRequestItemId.HasValue)
                .Select(x => x.SourceRequestItemId!.Value).ToList();
            var linkedRequestItemIds = await db.Queryable<ErpInquiryItemLink>()
                .Where(x => itemIds.Contains(x.TargetItemId))
                .Select(x => x.SourceRequestItemId).ToListAsync();
            requestItemIds.AddRange(linkedRequestItemIds);
            requestItemIds = requestItemIds.Distinct().ToList();
            if (requestItemIds.Count > 0)
            {
                var requestIds = await db.Queryable<ErpPurchaseRequestItem>()
                    .Where(x => requestItemIds.Contains(x.Id)).Select(x => x.RequestId).ToListAsync();
                requestIds = requestIds.Distinct().ToList();
                var approvedCount = await db.Queryable<ErpPurchaseRequest>()
                    .Where(x => x.OrgId == orgId && requestIds.Contains(x.Id) && x.Status == "APPROVED")
                    .CountAsync();
                if (approvedCount != requestIds.Count)
                    throw new UserFriendlyException("询价来源请购单必须全部已批准。");
            }
            var changed = await db.Updateable<ErpInquiry>()
                .SetColumns(x => new ErpInquiry { Status = "PUBLISHED", PublishedAt = now, UpdatedAt = now })
                .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT").ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("询价单已由其他人发布。");
            unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
                orgId, DashboardScreenCodes.SupplyChain, "erp.inquiry.published", cancellationToken));
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
