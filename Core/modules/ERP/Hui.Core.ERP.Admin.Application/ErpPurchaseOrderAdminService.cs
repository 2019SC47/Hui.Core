using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Dashboard;
using Hui.Core.UnitOfWork;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpPurchaseOrderAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IWorkflowRuntime workflowRuntime,
    IDashboardChangeNotifier dashboardNotifier) : ITransientDependency
{
    public async Task<ErpPurchaseAssistantSourceDto?> GetAssistantSourceAsync(Guid orgId, Guid id)
    {
        var header = await db.Queryable<ErpPurchaseOrder>().Where(x => x.OrgId == orgId && x.Id == id)
            .Select(x => new ErpPurchaseOrderDetailDto
            {
                Id = x.Id, OrderNo = x.OrderNo, SupplierName = x.SupplierName, Status = x.Status,
                Revision = x.Revision, OrderDate = x.OrderDate, ExpectedDate = x.ExpectedDate
            }).FirstAsync();
        if (header == null) return null;
        var items = await db.Queryable<ErpPurchaseOrderItem>().Where(x => x.OrderId == id)
            .OrderBy(x => x.LineNo).Take(21).Select(x => new ErpPurchaseOrderItemDto
            {
                LineNo = x.LineNo, MaterialName = x.MaterialName, OrderedQty = x.OrderedQty, ExpectedDate = x.ExpectedDate
            }).ToListAsync();
        if (items.Count > 20 || header.OrderNo.Length > 64 || header.SupplierName.Length > 120
            || items.Any(x => x.MaterialName.Length > 120))
            throw new UserFriendlyException("该采购订单超出助手的上下文范围，请查看原始详情。");
        return new("purchase-order", "erp.purchase-order", header.Id, header.OrderNo, header.Revision,
            DateTime.UtcNow, header.SupplierName, header.Status, header.OrderDate, header.ExpectedDate,
            items.Select(x => new ErpPurchaseAssistantItemDto(x.LineNo, x.MaterialName, x.OrderedQty, x.ExpectedDate)).ToList());
    }

    public async Task<PageResult<ErpDocumentListDto>> GetListAsync(Guid orgId, ErpDocumentQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var status = input.Status?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpPurchaseOrder>().Where(x => x.OrgId == orgId)
            .WhereIF(!string.IsNullOrEmpty(keyword), x => x.OrderNo.Contains(keyword!))
            .WhereIF(!string.IsNullOrEmpty(status), x => x.Status == status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ErpDocumentListDto { Id = x.Id, DocumentNo = x.OrderNo,
                Status = x.Status, ProjectId = x.ProjectId, SupplierId = x.SupplierId,
                SupplierName = x.SupplierName, CreatedAt = x.CreatedAt, Revision = x.Revision })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillListLabelsAsync(orgId, rows);
        return new PageResult<ErpDocumentListDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpPurchaseOrderDetailDto?> GetAsync(Guid orgId, Guid id)
    {
        var header = await db.Queryable<ErpPurchaseOrder>().Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (header == null) return null;
        var entities = await db.Queryable<ErpPurchaseOrderItem>().Where(x => x.OrderId == id)
            .OrderBy(x => x.LineNo).ToListAsync();
        var itemIds = entities.Select(x => x.Id).ToList();
        var links = itemIds.Count == 0 ? [] : await db.Queryable<ErpPurchaseOrderItemLink>()
            .Where(x => itemIds.Contains(x.TargetItemId)).ToListAsync();
        var linkMap = links.GroupBy(x => x.TargetItemId).ToDictionary(x => x.Key, x => x.ToList());
        var items = entities.Select(x =>
        {
            var dto = new ErpPurchaseOrderItemDto
            {
                Id = x.Id,
                LineNo = x.LineNo,
                MaterialId = x.MaterialId,
                MaterialName = x.MaterialName,
                Specification = x.Specification,
                UomId = x.UomId,
                OrderedQty = x.OrderedQty,
                UnitPrice = x.UnitPrice,
                TaxRate = x.TaxRate,
                ExpectedDate = x.ExpectedDate,
                Remark = x.Remark,
                QuotationItemId = x.QuotationItemId
            };
            if (x.SourceRequestItemId.HasValue)
            {
                dto.RequestAllocations.Add(new ErpRequestAllocationInput
                {
                    RequestItemId = x.SourceRequestItemId.Value,
                    Quantity = x.OrderedQty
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
        var supplier = await db.Queryable<ErpSupplier>().Where(x => x.OrgId == orgId && x.Id == header.SupplierId).FirstAsync();
        var currency = await db.Queryable<ErpCurrency>().Where(x => x.Id == header.CurrencyId).FirstAsync();
        return new ErpPurchaseOrderDetailDto { Id = id, OrderNo = header.OrderNo,
            ProjectId = header.ProjectId, ProjectNo = project?.ProjectNo, ProjectName = project?.Name,
            SupplierId = header.SupplierId, SupplierCode = supplier?.Code ?? string.Empty, SupplierName = header.SupplierName,
            CurrencyId = header.CurrencyId, CurrencyCode = currency?.Code ?? string.Empty, CurrencyName = currency?.Name ?? string.Empty,
            OrderDate = header.OrderDate,
            ExpectedDate = header.ExpectedDate, DirectPurchaseReason = header.DirectPurchaseReason,
            Status = header.Status, Revision = header.Revision, Items = items };
    }

    private async Task FillListLabelsAsync(Guid orgId, List<ErpDocumentListDto> rows)
    {
        if (rows.Count == 0) return;
        var projectIds = rows.Where(x => x.ProjectId.HasValue).Select(x => x.ProjectId!.Value).Distinct().ToList();
        var supplierIds = rows.Where(x => x.SupplierId.HasValue).Select(x => x.SupplierId!.Value).Distinct().ToList();
        var projects = projectIds.Count == 0 ? [] : await db.Queryable<ErpProject>()
            .Where(x => x.OrgId == orgId && projectIds.Contains(x.Id)).ToListAsync();
        var suppliers = supplierIds.Count == 0 ? [] : await db.Queryable<ErpSupplier>()
            .Where(x => x.OrgId == orgId && supplierIds.Contains(x.Id)).ToListAsync();
        var projectMap = projects.ToDictionary(x => x.Id);
        var supplierMap = suppliers.ToDictionary(x => x.Id);
        foreach (var row in rows)
        {
            if (row.ProjectId.HasValue && projectMap.TryGetValue(row.ProjectId.Value, out var project))
            {
                row.ProjectNo = project.ProjectNo;
                row.ProjectName = project.Name;
            }
            if (row.SupplierId.HasValue && supplierMap.TryGetValue(row.SupplierId.Value, out var supplier))
            {
                row.SupplierCode = supplier.Code;
                row.SupplierName = supplier.Name;
            }
        }
    }

    public async Task<Guid> SaveAsync(Guid orgId, Guid userId, SaveErpPurchaseOrderInput input)
    {
        if (input.Items.Count == 0 || input.Items.Any(x => x.OrderedQty <= 0 || x.UnitPrice < 0 || x.TaxRate is < 0 or > 1))
            throw new UserFriendlyException("订单明细数量、价格或税率不合法。");
        if (input.Items.Any(x => x.RequestAllocations.Count > 0 &&
                (x.RequestAllocations.Any(a => a.Quantity <= 0 || a.RequestItemId == Guid.Empty) ||
                 x.RequestAllocations.Sum(a => a.Quantity) != x.OrderedQty ||
                 x.RequestAllocations.Select(a => a.RequestItemId).Distinct().Count() != x.RequestAllocations.Count)))
            throw new UserFriendlyException("订单请购来源数量必须等于该行数量，且来源不能重复。");
        if (input.Items.Any(x => x.RequestAllocations.Count == 0) && string.IsNullOrWhiteSpace(input.DirectPurchaseReason))
            throw new UserFriendlyException("无请购来源的订单行必须填写直采原因。");
        if (input.ProjectId.HasValue && !await db.Queryable<ErpProject>()
                .AnyAsync(x => x.OrgId == orgId && x.Id == input.ProjectId.Value && x.Enabled))
            throw new UserFriendlyException("项目不在当前组织或已停用。");
        var supplier = await db.Queryable<ErpSupplier>()
            .Where(x => x.OrgId == orgId && x.Id == input.SupplierId && x.Enabled).FirstAsync();
        if (supplier == null) throw new UserFriendlyException("供应商不在当前组织或已停用。");
        if (!await db.Queryable<ErpCurrency>().AnyAsync(x => x.Id == input.CurrencyId && x.Enabled))
            throw new UserFriendlyException("币种不存在或已停用。");
        var materialIds = input.Items.Select(x => x.MaterialId).Distinct().ToList();
        var materials = await db.Queryable<ErpMaterial>()
            .Where(x => x.OrgId == orgId && x.Enabled && materialIds.Contains(x.Id)).ToListAsync();
        if (materials.Count != materialIds.Count) throw new UserFriendlyException("订单物料不在当前组织或已停用。");
        var materialMap = materials.ToDictionary(x => x.Id);

        var requestItemIds = input.Items.SelectMany(x => x.RequestAllocations.Select(a => a.RequestItemId)).Distinct().ToList();
        List<ErpPurchaseRequestItem> requestItems = requestItemIds.Count == 0 ? [] : await db.Queryable<ErpPurchaseRequestItem>()
            .Where(x => requestItemIds.Contains(x.Id)).ToListAsync();
        if (requestItems.Count != requestItemIds.Count) throw new UserFriendlyException("订单请购来源明细不存在。");
        var requestIds = requestItems.Select(x => x.RequestId).Distinct().ToList();
        List<ErpPurchaseRequest> requests = requestIds.Count == 0 ? [] : await db.Queryable<ErpPurchaseRequest>()
            .Where(x => x.OrgId == orgId && requestIds.Contains(x.Id) && x.Status == "APPROVED")
            .ToListAsync();
        if (requests.Count != requestIds.Count) throw new UserFriendlyException("订单请购来源不在当前组织或已失效。");
        var requestItemMap = requestItems.ToDictionary(x => x.Id);

        var quotationItemIds = input.Items.Where(x => x.QuotationItemId.HasValue)
            .Select(x => x.QuotationItemId!.Value).Distinct().ToList();
        List<ErpSupplierQuotationItem> quotationItems = quotationItemIds.Count == 0 ? [] : await db.Queryable<ErpSupplierQuotationItem>()
            .Where(x => quotationItemIds.Contains(x.Id)).ToListAsync();
        if (quotationItems.Count != quotationItemIds.Count) throw new UserFriendlyException("报价来源明细不存在。");
        var quotationIds = quotationItems.Select(x => x.QuotationId).Distinct().ToList();
        var today = DateTime.UtcNow.Date;
        List<ErpSupplierQuotation> quotations = quotationIds.Count == 0 ? [] : await db.Queryable<ErpSupplierQuotation>()
            .Where(x => x.OrgId == orgId && quotationIds.Contains(x.Id) && x.SupplierId == input.SupplierId &&
                x.CurrencyId == input.CurrencyId && x.Status == "SUBMITTED" &&
                (x.ValidUntil == null || x.ValidUntil >= today))
            .ToListAsync();
        if (quotations.Count != quotationIds.Count) throw new UserFriendlyException("报价来源与供应商或币种不一致。");
        var quotationMap = quotations.ToDictionary(x => x.Id);
        var quotationItemMap = quotationItems.ToDictionary(x => x.Id);
        var inquiryItemIds = quotationItems.Select(x => x.InquiryItemId).Distinct().ToList();
        List<ErpInquiryItem> inquiryItems = inquiryItemIds.Count == 0 ? [] : await db.Queryable<ErpInquiryItem>()
            .Where(x => inquiryItemIds.Contains(x.Id)).ToListAsync();
        if (inquiryItems.Count != inquiryItemIds.Count) throw new UserFriendlyException("报价引用的询价明细不存在。");
        var inquiryItemMap = inquiryItems.ToDictionary(x => x.Id);
        var quotationInquiryIds = quotations.Select(x => x.InquiryId).Distinct().ToList();
        var awardCommands = quotationInquiryIds.Count == 0 ? [] : await db.Queryable<ErpInquiryAwardCommand>()
            .Where(x => quotationInquiryIds.Contains(x.InquiryId))
            .ToListAsync();
        var latestAwardRevisionMap = awardCommands.GroupBy(x => x.InquiryId)
            .ToDictionary(x => x.Key, x => x.Max(y => y.ResultRevision));
        var allAwards = latestAwardRevisionMap.Count == 0 ? [] : await db.Queryable<ErpInquiryAward>()
            .Where(x => quotationInquiryIds.Contains(x.InquiryId))
            .ToListAsync();
        var currentAwardMap = allAwards
            .Where(x => latestAwardRevisionMap.TryGetValue(x.InquiryId, out var revision) && x.AwardRevision == revision)
            .ToDictionary(x => x.QuotationItemId);
        var inputQuotationQty = input.Items.Where(x => x.QuotationItemId.HasValue)
            .GroupBy(x => x.QuotationItemId!.Value)
            .ToDictionary(x => x.Key, x => x.Sum(y => y.OrderedQty));
        foreach (var allocation in inputQuotationQty)
        {
            var quotationItem = quotationItemMap[allocation.Key];
            var quotation = quotationMap[quotationItem.QuotationId];
            if (!latestAwardRevisionMap.ContainsKey(quotation.InquiryId)) continue;
            if (!currentAwardMap.TryGetValue(allocation.Key, out var award))
                throw new UserFriendlyException("订单引用的报价未被当前定标选中。");
            if (quotationItem.OrderedQty + allocation.Value > award.AwardedQty)
                throw new UserFriendlyException("订单数量超过当前定标可下单数量。");
        }
        var inquiryLinks = inquiryItemIds.Count == 0 ? [] : await db.Queryable<ErpInquiryItemLink>()
            .Where(x => inquiryItemIds.Contains(x.TargetItemId)).ToListAsync();
        var inquiryRequestSources = inquiryLinks.GroupBy(x => x.TargetItemId)
            .ToDictionary(x => x.Key, x => x.Select(link => link.SourceRequestItemId).ToHashSet());
        foreach (var inquiryItem in inquiryItems.Where(x => x.SourceRequestItemId.HasValue))
            inquiryRequestSources[inquiryItem.Id] = [inquiryItem.SourceRequestItemId!.Value];

        foreach (var line in input.Items)
        {
            var material = materialMap[line.MaterialId];
            foreach (var allocation in line.RequestAllocations)
            {
                var requestItem = requestItemMap[allocation.RequestItemId];
                if (requestItem.MaterialId != material.Id || requestItem.UomId != material.BaseUomId)
                    throw new UserFriendlyException("订单请购来源物料或单位不一致。");
                if (requestItem.OrderedQty + allocation.Quantity > requestItem.Quantity)
                    throw new UserFriendlyException("订单请购来源数量超过当前可下单数量。");
            }
            if (!line.QuotationItemId.HasValue) continue;
            var quotationItem = quotationItemMap[line.QuotationItemId.Value];
            var inquiryItem = inquiryItemMap[quotationItem.InquiryItemId];
            if (inquiryItem.MaterialId != material.Id || inquiryItem.UomId != material.BaseUomId ||
                quotationItem.OrderedQty + line.OrderedQty > quotationItem.Quantity)
                throw new UserFriendlyException("订单报价来源物料、单位或可用数量不一致。");
            if (quotationMap[quotationItem.QuotationId].InquiryId != inquiryItem.InquiryId)
                throw new UserFriendlyException("报价与询价来源不一致。");
            if (inquiryRequestSources.TryGetValue(inquiryItem.Id, out var sourceIds) &&
                (line.RequestAllocations.Count == 0 || line.RequestAllocations.Any(x => !sourceIds.Contains(x.RequestItemId))))
                throw new UserFriendlyException("订单请购分配必须来自该报价对应的询价来源。");
        }

        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        var expectedDate = input.ExpectedDate?.Date;
        var directPurchaseReason = string.IsNullOrWhiteSpace(input.DirectPurchaseReason) ? null : input.DirectPurchaseReason.Trim();
        var orderNo = $"PO{now:yyyyMMdd}{id.ToString("N")[16..]}";
        var items = input.Items.Select((line, index) =>
        {
            var material = materialMap[line.MaterialId];
            return new ErpPurchaseOrderItem { Id = IdGenerator.New(), OrderId = id, LineNo = index + 1,
                MaterialId = material.Id, MaterialName = material.Name, Specification = material.Specification,
                UomId = material.BaseUomId, OrderedQty = line.OrderedQty, ReceivedQty = 0,
                QuotationItemId = line.QuotationItemId,
                SourceRequestItemId = line.RequestAllocations.Count == 1 ? line.RequestAllocations[0].RequestItemId : null,
                UnitPrice = line.UnitPrice, TaxRate = line.TaxRate, ExpectedDate = line.ExpectedDate?.Date,
                Remark = string.IsNullOrWhiteSpace(line.Remark) ? null : line.Remark.Trim() };
        }).ToList();
        var links = new List<ErpPurchaseOrderItemLink>();
        for (var index = 0; index < input.Items.Count; index++)
        {
            if (input.Items[index].RequestAllocations.Count <= 1) continue;
            links.AddRange(input.Items[index].RequestAllocations.Select(allocation => new ErpPurchaseOrderItemLink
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
                if (!input.Revision.HasValue) throw new UserFriendlyException("修改订单需要 revision。");
                var header = await db.Queryable<ErpPurchaseOrder>()
                    .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT" && x.Revision == input.Revision.Value)
                    .FirstAsync();
                if (header == null) throw new UserFriendlyException("订单不存在、已提交或已被其他人修改。");
                orderNo = header.OrderNo;
                var changed = await db.Updateable<ErpPurchaseOrder>()
                    .SetColumns(x => new ErpPurchaseOrder { ProjectId = input.ProjectId,
                        SupplierId = supplier.Id, SupplierName = supplier.Name, CurrencyId = input.CurrencyId,
                        ExpectedDate = expectedDate, DirectPurchaseReason = directPurchaseReason,
                        Revision = x.Revision + 1, UpdatedAt = now })
                    .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT" && x.Revision == input.Revision.Value)
                    .ExecuteCommandAsync();
                if (changed == 0) throw new UserFriendlyException("订单已被其他人修改。");
                var oldItemIds = await db.Queryable<ErpPurchaseOrderItem>().Where(x => x.OrderId == id).Select(x => x.Id).ToListAsync();
                if (oldItemIds.Count > 0)
                    await db.Deleteable<ErpPurchaseOrderItemLink>().Where(x => oldItemIds.Contains(x.TargetItemId)).ExecuteCommandAsync();
                await db.Deleteable<ErpPurchaseOrderItem>().Where(x => x.OrderId == id).ExecuteCommandAsync();
            }
            else
            {
                await db.Insertable(new ErpPurchaseOrder { Id = id, OrgId = orgId, OrderNo = orderNo,
                    ProjectId = input.ProjectId, SupplierId = supplier.Id, SupplierName = supplier.Name,
                    CurrencyId = input.CurrencyId, OrderDate = now.Date, ExpectedDate = expectedDate,
                    DirectPurchaseReason = directPurchaseReason,
                    Status = "DRAFT", CreatedBy = userId, CreatedAt = now }).ExecuteCommandAsync();
            }
            await db.Insertable(items).ExecuteCommandAsync();
            if (links.Count > 0) await db.Insertable(links).ExecuteCommandAsync();
            unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
                orgId, DashboardScreenCodes.Executive, "erp.purchase-order.saved", cancellationToken));
            unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
                orgId, DashboardScreenCodes.SupplyChain, "erp.purchase-order.saved", cancellationToken));
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<WorkflowStartResult> SubmitAsync(Guid orgId, Guid userId, Guid id, SubmitErpPurchaseOrderInput? input)
    {
        var order = await db.Queryable<ErpPurchaseOrder>()
            .Where(x => x.OrgId == orgId && x.Id == id)
            .FirstAsync() ?? throw new UserFriendlyException("采购订单不存在。");
        if (order.Status != "DRAFT" && order.Status != "RETURNED")
            throw new UserFriendlyException($"当前状态（{order.Status}）不允许提交审批。");
        if (input?.Revision.HasValue == true && order.Revision != input.Revision.Value)
            throw new UserFriendlyException("采购订单已被其他人修改，请刷新后重试。");
        var itemCount = await db.Queryable<ErpPurchaseOrderItem>()
            .Where(x => x.OrderId == id)
            .CountAsync();
        if (itemCount == 0)
            throw new UserFriendlyException("采购订单明细为空，不能提交审批。");

        var commandId = input?.CommandId ?? IdGenerator.New();
        return await workflowRuntime.StartBusinessAsync(new StartWorkflowBusinessInput
        {
            BizType = "erp.purchase.order",
            BizId = id.ToString(),
            StarterId = userId,
            OrganizationId = orgId,
            CommandId = commandId
        });
    }
}
