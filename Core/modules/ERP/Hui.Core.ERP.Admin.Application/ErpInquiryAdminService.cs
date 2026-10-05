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
                Status = x.Status, ProjectId = x.ProjectId, CreatedAt = x.CreatedAt, Revision = x.Revision })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillProjectLabelsAsync(orgId, rows);
        return new PageResult<ErpDocumentListDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpInquiryDetailDto?> GetAsync(Guid orgId, Guid id)
    {
        var header = await db.Queryable<ErpInquiry>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (header == null) return null;
        var entities = await db.Queryable<ErpInquiryItem>().Where(x => x.InquiryId == id)
            .OrderBy(x => x.LineNo).ToListAsync();
        var itemIds = entities.Select(x => x.Id).ToList();
        var materialIds = entities.Select(x => x.MaterialId).Distinct().ToList();
        var materials = materialIds.Count == 0 ? [] : await db.Queryable<ErpMaterial>()
            .Where(x => x.OrgId == orgId && materialIds.Contains(x.Id))
            .Select(x => new { x.Id, x.Code, x.Name })
            .ToListAsync();
        var materialMap = materials.ToDictionary(x => x.Id);
        var links = itemIds.Count == 0 ? [] : await db.Queryable<ErpInquiryItemLink>()
            .Where(x => itemIds.Contains(x.TargetItemId)).ToListAsync();
        var suppliers = await db.Queryable<ErpInquirySupplier>()
            .LeftJoin<ErpSupplier>((invitation, supplier) => invitation.SupplierId == supplier.Id)
            .Where((invitation, supplier) => invitation.InquiryId == id && supplier.OrgId == orgId)
            .OrderBy((invitation, supplier) => invitation.InvitedAt)
            .Select((invitation, supplier) => new ErpInquirySupplierDto
            {
                SupplierId = invitation.SupplierId,
                SupplierCode = supplier.Code,
                SupplierName = supplier.Name,
                ResponseStatus = invitation.ResponseStatus,
                InvitedAt = invitation.InvitedAt,
                RespondedAt = invitation.RespondedAt,
                ResponseReason = invitation.ResponseReason
            }).ToListAsync();
        var linkMap = links.GroupBy(x => x.TargetItemId).ToDictionary(x => x.Key, x => x.ToList());
        var items = entities.Select(x =>
        {
            materialMap.TryGetValue(x.MaterialId, out var material);
            var dto = new ErpInquiryItemDto
            {
                Id = x.Id,
                LineNo = x.LineNo,
                MaterialId = x.MaterialId,
                MaterialCode = material?.Code ?? string.Empty,
                MaterialName = material?.Name ?? string.Empty,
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
        var project = header.ProjectId.HasValue
            ? await db.Queryable<ErpProject>().Where(x => x.OrgId == orgId && x.Id == header.ProjectId.Value).FirstAsync()
            : null;
        return new ErpInquiryDetailDto { Id = id, InquiryNo = header.InquiryNo,
            ProjectId = header.ProjectId, ProjectNo = project?.ProjectNo, ProjectName = project?.Name,
            Title = header.Title, QuoteDeadlineAt = header.QuoteDeadlineAt,
            Status = header.Status, Revision = header.Revision, Items = items, Suppliers = suppliers };
    }

    private async Task FillProjectLabelsAsync(Guid orgId, List<ErpDocumentListDto> rows)
    {
        var ids = rows.Where(x => x.ProjectId.HasValue).Select(x => x.ProjectId!.Value).Distinct().ToList();
        if (ids.Count == 0) return;
        var projects = await db.Queryable<ErpProject>().Where(x => x.OrgId == orgId && ids.Contains(x.Id)).ToListAsync();
        var map = projects.ToDictionary(x => x.Id);
        foreach (var row in rows)
        {
            if (!row.ProjectId.HasValue || !map.TryGetValue(row.ProjectId.Value, out var project)) continue;
            row.ProjectNo = project.ProjectNo;
            row.ProjectName = project.Name;
        }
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
                if (input.Revision.HasValue && header.Revision != input.Revision.Value)
                    throw new UserFriendlyException("询价单已被其他人修改，请刷新后重试。");
                inquiryNo = header.InquiryNo;
                var oldItemIds = await db.Queryable<ErpInquiryItem>().Where(x => x.InquiryId == id).Select(x => x.Id).ToListAsync();
                if (oldItemIds.Count > 0 && await db.Queryable<ErpSupplierQuotationItem>()
                        .AnyAsync(x => oldItemIds.Contains(x.InquiryItemId)))
                    throw new UserFriendlyException("询价单已有下游报价来源，不能改写明细。");
                var changed = await db.Updateable<ErpInquiry>().SetColumns(x => new ErpInquiry {
                    ProjectId = input.ProjectId, Title = input.Title.Trim(),
                    QuoteDeadlineAt = input.QuoteDeadlineAt, Revision = header.Revision + 1, UpdatedAt = now })
                    .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT" && x.Revision == header.Revision)
                    .ExecuteCommandAsync();
                if (changed == 0) throw new UserFriendlyException("询价单已被其他人修改，请刷新后重试。");
                if (oldItemIds.Count > 0)
                    await db.Deleteable<ErpInquiryItemLink>().Where(x => oldItemIds.Contains(x.TargetItemId)).ExecuteCommandAsync();
                await db.Deleteable<ErpInquiryItem>().Where(x => x.InquiryId == id).ExecuteCommandAsync();
            }
            else
            {
                await db.Insertable(new ErpInquiry { Id = id, OrgId = orgId, InquiryNo = inquiryNo,
                    ProjectId = input.ProjectId, Title = input.Title.Trim(), QuoteDeadlineAt = input.QuoteDeadlineAt,
                    Status = "DRAFT", Revision = 0, CreatedBy = userId, CreatedAt = now }).ExecuteCommandAsync();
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

    public async Task SaveSuppliersAsync(Guid orgId, Guid userId, Guid id, SaveErpInquirySuppliersInput input)
    {
        if (input.SupplierIds.Any(x => x == Guid.Empty) || input.SupplierIds.Distinct().Count() != input.SupplierIds.Count)
            throw new UserFriendlyException("询价供应商不能为空或重复。");

        await unitOfWork.BeginAsync();
        try
        {
            var inquiry = await db.Queryable<ErpInquiry>()
                .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT").FirstAsync();
            if (inquiry == null) throw new UserFriendlyException("询价单不存在或已发布。");
            if (input.Revision.HasValue && inquiry.Revision != input.Revision.Value)
                throw new UserFriendlyException("询价单已被其他人修改，请刷新后重试。");
            if (await db.Queryable<ErpSupplierQuotation>().AnyAsync(x => x.OrgId == orgId && x.InquiryId == id))
                throw new UserFriendlyException("询价单已有报价，不能重新选择供应商。");

            if (input.SupplierIds.Count > 0)
            {
                var supplierCount = await db.Queryable<ErpSupplier>()
                    .CountAsync(x => x.OrgId == orgId && x.Enabled && input.SupplierIds.Contains(x.Id));
                if (supplierCount != input.SupplierIds.Count)
                    throw new UserFriendlyException("存在不属于当前组织或已停用的供应商。");
            }

            await db.Deleteable<ErpInquirySupplier>().Where(x => x.InquiryId == id).ExecuteCommandAsync();
            if (input.SupplierIds.Count > 0)
            {
                var now = DateTime.UtcNow;
                var invitations = input.SupplierIds.Select(supplierId => new ErpInquirySupplier
                {
                    InquiryId = id,
                    SupplierId = supplierId,
                    InvitedAt = now,
                    ResponseStatus = "INVITED",
                    CreatedBy = userId,
                    CreatedAt = now
                }).ToList();
                await db.Insertable(invitations).ExecuteCommandAsync();
            }

            var changed = await db.Updateable<ErpInquiry>()
                .SetColumns(x => new ErpInquiry { Revision = inquiry.Revision + 1, UpdatedAt = DateTime.UtcNow })
                .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT" && x.Revision == inquiry.Revision)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("询价单已被其他人修改，请刷新后重试。");

            unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
                orgId, DashboardScreenCodes.SupplyChain, "erp.inquiry.suppliers.saved", cancellationToken));
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task PublishAsync(Guid orgId, Guid id, PublishErpInquiryInput? input)
    {
        await unitOfWork.BeginAsync();
        try
        {
            var inquiry = await db.Queryable<ErpInquiry>()
                .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT").FirstAsync();
            if (inquiry == null) throw new UserFriendlyException("询价单不存在或已发布。");
            if (input?.Revision.HasValue == true && inquiry.Revision != input.Revision.Value)
                throw new UserFriendlyException("询价单已被其他人修改，请刷新后重试。");
            var now = DateTime.UtcNow;
            if (inquiry.QuoteDeadlineAt.HasValue && inquiry.QuoteDeadlineAt <= now)
                throw new UserFriendlyException("报价截止时间必须晚于当前时间。");
            var items = await db.Queryable<ErpInquiryItem>().Where(x => x.InquiryId == id).ToListAsync();
            if (items.Count == 0) throw new UserFriendlyException("询价单缺少明细。");
            var supplierIds = await db.Queryable<ErpInquirySupplier>()
                .Where(x => x.InquiryId == id).Select(x => x.SupplierId).ToListAsync();
            if (supplierIds.Count == 0) throw new UserFriendlyException("询价单至少需要邀请一个供应商。");
            var enabledSupplierCount = await db.Queryable<ErpSupplier>()
                .CountAsync(x => x.OrgId == orgId && x.Enabled && supplierIds.Contains(x.Id));
            if (enabledSupplierCount != supplierIds.Count)
                throw new UserFriendlyException("询价供应商已停用或不属于当前组织，请重新选择。");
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
                .SetColumns(x => new ErpInquiry { Status = "PUBLISHED", PublishedAt = now,
                    Revision = inquiry.Revision + 1, UpdatedAt = now })
                .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT" && x.Revision == inquiry.Revision)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("询价单已由其他人发布。");
            await db.Updateable<ErpInquirySupplier>()
                .SetColumns(x => new ErpInquirySupplier { InvitedAt = now, ResponseStatus = "INVITED", UpdatedAt = now })
                .Where(x => x.InquiryId == id)
                .ExecuteCommandAsync();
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
