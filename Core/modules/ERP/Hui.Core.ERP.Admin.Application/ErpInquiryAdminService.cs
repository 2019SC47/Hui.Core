using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpInquiryAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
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
        var items = await db.Queryable<ErpInquiryItem>().Where(x => x.InquiryId == id).OrderBy(x => x.LineNo)
            .Select(x => new ErpInquiryItemDto { Id = x.Id, LineNo = x.LineNo, MaterialId = x.MaterialId,
                UomId = x.UomId, Quantity = x.Quantity, RequiredDate = x.RequiredDate, Remark = x.Remark })
            .ToListAsync();
        var edges = await db.Queryable<ErpDocumentRelation>()
            .Where(x => x.OrgId == orgId && x.TargetDocumentId == id &&
                x.SourceNodeType == "PURCHASE_REQUEST_ITEM" && x.VoidedAt == null)
            .Select(x => new { x.TargetNodeId, x.SourceNodeId, x.RelatedQty }).ToListAsync();
        var grouped = edges.GroupBy(x => x.TargetNodeId).ToDictionary(x => x.Key,
            x => x.Select(edge => new ErpRequestAllocationInput { RequestItemId = edge.SourceNodeId,
                Quantity = edge.RelatedQty ?? 0 }).ToList());
        foreach (var item in items)
            if (grouped.TryGetValue(item.Id, out var allocations)) item.RequestAllocations = allocations;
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
        var requestMap = requests.ToDictionary(x => x.Id);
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
        var items = input.Items.Select((item, index) => new ErpInquiryItem { Id = IdGenerator.New(),
            InquiryId = id, LineNo = index + 1, MaterialId = item.MaterialId,
            UomId = materialMap[item.MaterialId].BaseUomId, Quantity = item.Quantity,
            RequiredDate = item.RequiredDate?.Date,
            Remark = string.IsNullOrWhiteSpace(item.Remark) ? null : item.Remark.Trim() }).ToList();
        await unitOfWork.BeginAsync();
        try
        {
            if (input.Id.HasValue)
            {
                var header = await db.Queryable<ErpInquiry>().Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT").FirstAsync();
                if (header == null) throw new UserFriendlyException("询价单不存在或已发布。");
                inquiryNo = header.InquiryNo;
                if (await db.Queryable<ErpDocumentRelation>()
                        .AnyAsync(x => x.OrgId == orgId && x.SourceDocumentId == id && x.VoidedAt == null))
                    throw new UserFriendlyException("询价单已有下游报价来源，不能改写明细。");
                await db.Updateable<ErpInquiry>().SetColumns(x => new ErpInquiry {
                    ProjectId = input.ProjectId, Title = input.Title.Trim(),
                    QuoteDeadlineAt = input.QuoteDeadlineAt, UpdatedAt = now })
                    .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT").ExecuteCommandAsync();
                await db.Deleteable<ErpDocumentRelation>()
                    .Where(x => x.OrgId == orgId && x.TargetDocumentId == id && x.EffectiveAt == null && x.VoidedAt == null)
                    .ExecuteCommandAsync();
                await db.Deleteable<ErpInquiryItem>().Where(x => x.InquiryId == id).ExecuteCommandAsync();
            }
            else
            {
                await db.Insertable(new ErpInquiry { Id = id, OrgId = orgId, InquiryNo = inquiryNo,
                    ProjectId = input.ProjectId, Title = input.Title.Trim(), QuoteDeadlineAt = input.QuoteDeadlineAt,
                    Status = "DRAFT", CreatedBy = userId, CreatedAt = now }).ExecuteCommandAsync();
            }
            await db.Insertable(items).ExecuteCommandAsync();
            var edges = new List<ErpDocumentRelation>();
            for (var index = 0; index < input.Items.Count; index++)
                foreach (var allocation in input.Items[index].RequestAllocations)
                {
                    var source = sourceMap[allocation.RequestItemId];
                    var request = requestMap[source.RequestId];
                    edges.Add(new ErpDocumentRelation { Id = IdGenerator.New(), OrgId = orgId,
                        SourceDocumentType = "PURCHASE_REQUEST", SourceDocumentId = request.Id,
                        SourceDocumentNo = request.RequestNo, SourceNodeType = "PURCHASE_REQUEST_ITEM",
                        SourceNodeId = source.Id, SourceLineNo = source.LineNo,
                        TargetDocumentType = "INQUIRY", TargetDocumentId = id,
                        TargetDocumentNo = inquiryNo, TargetNodeType = "INQUIRY_ITEM",
                        TargetNodeId = items[index].Id, TargetLineNo = items[index].LineNo,
                        LinkType = "DERIVED_FROM", RelatedQty = allocation.Quantity,
                        CreatedBy = userId, CreatedAt = now });
                }
            if (edges.Count > 0) await db.Insertable(edges).ExecuteCommandAsync();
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
            var hasItems = await db.Queryable<ErpInquiryItem>().AnyAsync(x => x.InquiryId == id);
            if (!hasItems) throw new UserFriendlyException("询价单缺少明细。");
            var requestIds = await db.Queryable<ErpDocumentRelation>()
                .Where(x => x.OrgId == orgId && x.TargetDocumentId == id &&
                    x.SourceDocumentType == "PURCHASE_REQUEST" && x.EffectiveAt == null && x.VoidedAt == null)
                .Select(x => x.SourceDocumentId).ToListAsync();
            requestIds = requestIds.Distinct().ToList();
            if (requestIds.Count > 0)
            {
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
            await db.Updateable<ErpDocumentRelation>()
                .SetColumns(x => new ErpDocumentRelation { EffectiveAt = now })
                .Where(x => x.OrgId == orgId && x.TargetDocumentId == id &&
                    x.SourceDocumentType == "PURCHASE_REQUEST" && x.EffectiveAt == null && x.VoidedAt == null)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
