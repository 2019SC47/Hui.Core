using Hui.Core.ERP.Entities;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

// 采购链联查只读取业务表的直接来源和目标业务专属 Link；不依赖全局关系表作为主事实。
public sealed class ErpProcurementRelationResolver(ISqlSugarClient db) : ITransientDependency
{
    public async Task<List<ErpDocumentRelationEdgeDto>> LoadAsync(
        Guid orgId,
        IReadOnlyDictionary<string, List<Guid>> byType,
        bool upstream,
        bool includePlanned,
        bool includeVoided)
    {
        var result = new List<ErpDocumentRelationEdgeDto>();
        if (upstream)
        {
            if (byType.TryGetValue(ErpDocumentTypes.Inquiry, out var inquiryIds))
                result.AddRange(await LoadRequestToInquiryByTargetAsync(orgId, inquiryIds, includePlanned, includeVoided));
            if (byType.TryGetValue(ErpDocumentTypes.SupplierQuotation, out var quotationIds))
                result.AddRange(await LoadInquiryToQuotationByTargetAsync(orgId, quotationIds, includePlanned, includeVoided));
            if (byType.TryGetValue(ErpDocumentTypes.PurchaseOrder, out var orderIds))
                result.AddRange(await LoadPurchaseOrderSourcesAsync(orgId, orderIds, includePlanned, includeVoided));
        }
        else
        {
            if (byType.TryGetValue(ErpDocumentTypes.PurchaseRequest, out var requestIds))
                result.AddRange(await LoadRequestDownstreamAsync(orgId, requestIds, includePlanned, includeVoided));
            if (byType.TryGetValue(ErpDocumentTypes.Inquiry, out var inquiryIds))
                result.AddRange(await LoadInquiryDownstreamAsync(orgId, inquiryIds, includePlanned, includeVoided));
            if (byType.TryGetValue(ErpDocumentTypes.SupplierQuotation, out var quotationIds))
                result.AddRange(await LoadQuotationDownstreamAsync(orgId, quotationIds, includePlanned, includeVoided));
        }
        return result;
    }

    private async Task<List<ErpDocumentRelationEdgeDto>> LoadRequestToInquiryByTargetAsync(
        Guid orgId, List<Guid> inquiryIds, bool includePlanned, bool includeVoided)
    {
        var headers = await db.Queryable<ErpInquiry>()
            .Where(x => x.OrgId == orgId && inquiryIds.Contains(x.Id)).ToListAsync();
        if (headers.Count == 0) return [];
        var headerMap = headers.ToDictionary(x => x.Id);
        var items = await db.Queryable<ErpInquiryItem>()
            .Where(x => inquiryIds.Contains(x.InquiryId)).ToListAsync();
        if (items.Count == 0) return [];
        var itemIds = items.Select(x => x.Id).ToList();
        var links = await db.Queryable<ErpInquiryItemLink>()
            .Where(x => itemIds.Contains(x.TargetItemId)).ToListAsync();
        var linkMap = links.GroupBy(x => x.TargetItemId).ToDictionary(x => x.Key, x => x.ToList());
        var sourceIds = items.Where(x => x.SourceRequestItemId.HasValue).Select(x => x.SourceRequestItemId!.Value)
            .Concat(links.Select(x => x.SourceRequestItemId)).Distinct().ToList();
        var sources = sourceIds.Count == 0 ? [] : await db.Queryable<ErpPurchaseRequestItem>()
            .Where(x => sourceIds.Contains(x.Id)).ToListAsync();
        var sourceMap = sources.ToDictionary(x => x.Id);
        var result = new List<ErpDocumentRelationEdgeDto>();
        foreach (var item in items)
        {
            var state = StateOf(headerMap[item.InquiryId].Status);
            if (!ShouldInclude(state, includePlanned, includeVoided)) continue;
            if (item.SourceRequestItemId.HasValue && sourceMap.TryGetValue(item.SourceRequestItemId.Value, out var source))
            {
                result.Add(LineEdge(ErpDocumentTypes.PurchaseRequest, source.RequestId,
                    "PURCHASE_REQUEST_ITEM", source.Id, source.LineNo,
                    ErpDocumentTypes.Inquiry, item.InquiryId, "INQUIRY_ITEM", item.Id, item.LineNo,
                    item.Quantity, null, state, "DIRECT_SOURCE"));
            }
            else if (linkMap.TryGetValue(item.Id, out var itemLinks))
            {
                foreach (var link in itemLinks)
                {
                    if (!sourceMap.TryGetValue(link.SourceRequestItemId, out source)) continue;
                    result.Add(LineEdge(ErpDocumentTypes.PurchaseRequest, source.RequestId,
                        "PURCHASE_REQUEST_ITEM", source.Id, source.LineNo,
                        ErpDocumentTypes.Inquiry, item.InquiryId, "INQUIRY_ITEM", item.Id, item.LineNo,
                        link.RelatedQty, null, state, "TARGET_LINK"));
                }
            }
        }
        return result;
    }

    private async Task<List<ErpDocumentRelationEdgeDto>> LoadInquiryToQuotationByTargetAsync(
        Guid orgId, List<Guid> quotationIds, bool includePlanned, bool includeVoided)
    {
        var headers = await db.Queryable<ErpSupplierQuotation>()
            .Where(x => x.OrgId == orgId && quotationIds.Contains(x.Id)).ToListAsync();
        if (headers.Count == 0) return [];
        var headerMap = headers.ToDictionary(x => x.Id);
        var items = await db.Queryable<ErpSupplierQuotationItem>()
            .Where(x => quotationIds.Contains(x.QuotationId)).ToListAsync();
        var sourceIds = items.Select(x => x.InquiryItemId).Distinct().ToList();
        var sources = sourceIds.Count == 0 ? [] : await db.Queryable<ErpInquiryItem>()
            .Where(x => sourceIds.Contains(x.Id)).ToListAsync();
        var sourceMap = sources.ToDictionary(x => x.Id);
        return items.Where(x => sourceMap.ContainsKey(x.InquiryItemId)).Select(item =>
        {
            var source = sourceMap[item.InquiryItemId];
            var state = StateOf(headerMap[item.QuotationId].Status);
            return ShouldInclude(state, includePlanned, includeVoided)
                ? LineEdge(ErpDocumentTypes.Inquiry, source.InquiryId, "INQUIRY_ITEM", source.Id, source.LineNo,
                    ErpDocumentTypes.SupplierQuotation, item.QuotationId, "SUPPLIER_QUOTATION_ITEM", item.Id, null,
                    item.Quantity, item.Quantity * item.UnitPrice, state, "DIRECT_SOURCE")
                : null;
        }).Where(x => x != null).Select(x => x!).ToList();
    }

    private async Task<List<ErpDocumentRelationEdgeDto>> LoadPurchaseOrderSourcesAsync(
        Guid orgId, List<Guid> orderIds, bool includePlanned, bool includeVoided)
    {
        var headers = await db.Queryable<ErpPurchaseOrder>()
            .Where(x => x.OrgId == orgId && orderIds.Contains(x.Id)).ToListAsync();
        if (headers.Count == 0) return [];
        var headerMap = headers.ToDictionary(x => x.Id);
        var items = await db.Queryable<ErpPurchaseOrderItem>()
            .Where(x => orderIds.Contains(x.OrderId)).ToListAsync();
        if (items.Count == 0) return [];
        var itemIds = items.Select(x => x.Id).ToList();
        var requestLinks = await db.Queryable<ErpPurchaseOrderItemLink>()
            .Where(x => itemIds.Contains(x.TargetItemId)).ToListAsync();
        var requestLinkMap = requestLinks.GroupBy(x => x.TargetItemId).ToDictionary(x => x.Key, x => x.ToList());
        var requestItemIds = items.Where(x => x.SourceRequestItemId.HasValue).Select(x => x.SourceRequestItemId!.Value)
            .Concat(requestLinks.Select(x => x.SourceRequestItemId)).Distinct().ToList();
        var requestItems = requestItemIds.Count == 0 ? [] : await db.Queryable<ErpPurchaseRequestItem>()
            .Where(x => requestItemIds.Contains(x.Id)).ToListAsync();
        var requestMap = requestItems.ToDictionary(x => x.Id);
        var quotationItemIds = items.Where(x => x.QuotationItemId.HasValue).Select(x => x.QuotationItemId!.Value).Distinct().ToList();
        var quotationItems = quotationItemIds.Count == 0 ? [] : await db.Queryable<ErpSupplierQuotationItem>()
            .Where(x => quotationItemIds.Contains(x.Id)).ToListAsync();
        var quotationMap = quotationItems.ToDictionary(x => x.Id);
        var result = new List<ErpDocumentRelationEdgeDto>();
        foreach (var item in items)
        {
            var state = StateOf(headerMap[item.OrderId].Status);
            if (!ShouldInclude(state, includePlanned, includeVoided)) continue;
            if (item.SourceRequestItemId.HasValue && requestMap.TryGetValue(item.SourceRequestItemId.Value, out var requestItem))
            {
                result.Add(LineEdge(ErpDocumentTypes.PurchaseRequest, requestItem.RequestId,
                    "PURCHASE_REQUEST_ITEM", requestItem.Id, requestItem.LineNo,
                    ErpDocumentTypes.PurchaseOrder, item.OrderId, "PURCHASE_ORDER_ITEM", item.Id, item.LineNo,
                    item.OrderedQty, null, state, "DIRECT_SOURCE"));
            }
            else if (requestLinkMap.TryGetValue(item.Id, out var itemLinks))
            {
                foreach (var link in itemLinks)
                {
                    if (!requestMap.TryGetValue(link.SourceRequestItemId, out requestItem)) continue;
                    result.Add(LineEdge(ErpDocumentTypes.PurchaseRequest, requestItem.RequestId,
                        "PURCHASE_REQUEST_ITEM", requestItem.Id, requestItem.LineNo,
                        ErpDocumentTypes.PurchaseOrder, item.OrderId, "PURCHASE_ORDER_ITEM", item.Id, item.LineNo,
                        link.RelatedQty, null, state, "TARGET_LINK"));
                }
            }
            if (item.QuotationItemId.HasValue && quotationMap.TryGetValue(item.QuotationItemId.Value, out var quotationItem))
            {
                result.Add(LineEdge(ErpDocumentTypes.SupplierQuotation, quotationItem.QuotationId,
                    "SUPPLIER_QUOTATION_ITEM", quotationItem.Id, null,
                    ErpDocumentTypes.PurchaseOrder, item.OrderId, "PURCHASE_ORDER_ITEM", item.Id, item.LineNo,
                    item.OrderedQty, item.OrderedQty * item.UnitPrice, state, "DIRECT_SOURCE"));
            }
        }
        return result;
    }

    private async Task<List<ErpDocumentRelationEdgeDto>> LoadRequestDownstreamAsync(
        Guid orgId, List<Guid> requestIds, bool includePlanned, bool includeVoided)
    {
        var sourceItems = await db.Queryable<ErpPurchaseRequestItem>()
            .Where(x => requestIds.Contains(x.RequestId)).ToListAsync();
        if (sourceItems.Count == 0) return [];
        var sourceIds = sourceItems.Select(x => x.Id).ToList();
        var result = new List<ErpDocumentRelationEdgeDto>();

        var inquiryItems = await db.Queryable<ErpInquiryItem>()
            .Where(x => x.SourceRequestItemId != null && sourceIds.Contains(x.SourceRequestItemId.Value)).ToListAsync();
        var inquiryLinks = await db.Queryable<ErpInquiryItemLink>()
            .Where(x => sourceIds.Contains(x.SourceRequestItemId)).ToListAsync();
        var linkedInquiryIds = inquiryLinks.Select(x => x.TargetItemId).Distinct().ToList();
        if (linkedInquiryIds.Count > 0)
            inquiryItems.AddRange(await db.Queryable<ErpInquiryItem>().Where(x => linkedInquiryIds.Contains(x.Id)).ToListAsync());
        result.AddRange(await BuildRequestInquiryEdgesAsync(orgId, sourceItems, inquiryItems, inquiryLinks, includePlanned, includeVoided));

        var orderItems = await db.Queryable<ErpPurchaseOrderItem>()
            .Where(x => x.SourceRequestItemId != null && sourceIds.Contains(x.SourceRequestItemId.Value)).ToListAsync();
        var orderLinks = await db.Queryable<ErpPurchaseOrderItemLink>()
            .Where(x => sourceIds.Contains(x.SourceRequestItemId)).ToListAsync();
        var linkedOrderIds = orderLinks.Select(x => x.TargetItemId).Distinct().ToList();
        if (linkedOrderIds.Count > 0)
            orderItems.AddRange(await db.Queryable<ErpPurchaseOrderItem>().Where(x => linkedOrderIds.Contains(x.Id)).ToListAsync());
        result.AddRange(await BuildRequestOrderEdgesAsync(orgId, sourceItems, orderItems, orderLinks, includePlanned, includeVoided));
        return result;
    }

    private async Task<List<ErpDocumentRelationEdgeDto>> LoadInquiryDownstreamAsync(
        Guid orgId, List<Guid> inquiryIds, bool includePlanned, bool includeVoided)
    {
        var sourceItems = await db.Queryable<ErpInquiryItem>()
            .Where(x => inquiryIds.Contains(x.InquiryId)).ToListAsync();
        if (sourceItems.Count == 0) return [];
        var sourceIds = sourceItems.Select(x => x.Id).ToList();
        var quotationItems = await db.Queryable<ErpSupplierQuotationItem>()
            .Where(x => sourceIds.Contains(x.InquiryItemId)).ToListAsync();
        var quotationIds = quotationItems.Select(x => x.QuotationId).Distinct().ToList();
        var headers = quotationIds.Count == 0 ? [] : await db.Queryable<ErpSupplierQuotation>()
            .Where(x => x.OrgId == orgId && quotationIds.Contains(x.Id)).ToListAsync();
        var headerMap = headers.ToDictionary(x => x.Id);
        var sourceMap = sourceItems.ToDictionary(x => x.Id);
        return quotationItems.Where(x => sourceMap.ContainsKey(x.InquiryItemId) && headerMap.ContainsKey(x.QuotationId))
            .Select(item =>
            {
                var source = sourceMap[item.InquiryItemId];
                var state = StateOf(headerMap[item.QuotationId].Status);
                return ShouldInclude(state, includePlanned, includeVoided)
                    ? LineEdge(ErpDocumentTypes.Inquiry, source.InquiryId, "INQUIRY_ITEM", source.Id, source.LineNo,
                        ErpDocumentTypes.SupplierQuotation, item.QuotationId, "SUPPLIER_QUOTATION_ITEM", item.Id, null,
                        item.Quantity, item.Quantity * item.UnitPrice, state, "DIRECT_SOURCE")
                    : null;
            }).Where(x => x != null).Select(x => x!).ToList();
    }

    private async Task<List<ErpDocumentRelationEdgeDto>> LoadQuotationDownstreamAsync(
        Guid orgId, List<Guid> quotationIds, bool includePlanned, bool includeVoided)
    {
        var sourceItems = await db.Queryable<ErpSupplierQuotationItem>()
            .Where(x => quotationIds.Contains(x.QuotationId)).ToListAsync();
        if (sourceItems.Count == 0) return [];
        var sourceIds = sourceItems.Select(x => x.Id).ToList();
        var orderItems = await db.Queryable<ErpPurchaseOrderItem>()
            .Where(x => x.QuotationItemId != null && sourceIds.Contains(x.QuotationItemId.Value)).ToListAsync();
        var orderIds = orderItems.Select(x => x.OrderId).Distinct().ToList();
        var headers = orderIds.Count == 0 ? [] : await db.Queryable<ErpPurchaseOrder>()
            .Where(x => x.OrgId == orgId && orderIds.Contains(x.Id)).ToListAsync();
        var headerMap = headers.ToDictionary(x => x.Id);
        var sourceMap = sourceItems.ToDictionary(x => x.Id);
        return orderItems.Where(x => x.QuotationItemId.HasValue && sourceMap.ContainsKey(x.QuotationItemId.Value) && headerMap.ContainsKey(x.OrderId))
            .Select(item =>
            {
                var source = sourceMap[item.QuotationItemId!.Value];
                var state = StateOf(headerMap[item.OrderId].Status);
                return ShouldInclude(state, includePlanned, includeVoided)
                    ? LineEdge(ErpDocumentTypes.SupplierQuotation, source.QuotationId, "SUPPLIER_QUOTATION_ITEM", source.Id, null,
                        ErpDocumentTypes.PurchaseOrder, item.OrderId, "PURCHASE_ORDER_ITEM", item.Id, item.LineNo,
                        item.OrderedQty, item.OrderedQty * item.UnitPrice, state, "DIRECT_SOURCE")
                    : null;
            }).Where(x => x != null).Select(x => x!).ToList();
    }

    private async Task<List<ErpDocumentRelationEdgeDto>> BuildRequestInquiryEdgesAsync(
        Guid orgId,
        List<ErpPurchaseRequestItem> sources,
        List<ErpInquiryItem> targets,
        List<ErpInquiryItemLink> links,
        bool includePlanned,
        bool includeVoided)
    {
        targets = targets.GroupBy(x => x.Id).Select(x => x.First()).ToList();
        var targetIds = targets.Select(x => x.InquiryId).Distinct().ToList();
        var headers = await db.Queryable<ErpInquiry>()
            .Where(x => x.OrgId == orgId && targetIds.Contains(x.Id)).ToListAsync();
        var headerMap = headers.ToDictionary(x => x.Id);
        var sourceMap = sources.ToDictionary(x => x.Id);
        var linkMap = links.GroupBy(x => x.TargetItemId).ToDictionary(x => x.Key, x => x.ToList());
        var result = new List<ErpDocumentRelationEdgeDto>();
        foreach (var target in targets.Where(x => headerMap.ContainsKey(x.InquiryId)))
        {
            var state = StateOf(headerMap[target.InquiryId].Status);
            if (!ShouldInclude(state, includePlanned, includeVoided)) continue;
            if (target.SourceRequestItemId.HasValue && sourceMap.TryGetValue(target.SourceRequestItemId.Value, out var source))
                result.Add(LineEdge(ErpDocumentTypes.PurchaseRequest, source.RequestId, "PURCHASE_REQUEST_ITEM", source.Id, source.LineNo,
                    ErpDocumentTypes.Inquiry, target.InquiryId, "INQUIRY_ITEM", target.Id, target.LineNo,
                    target.Quantity, null, state, "DIRECT_SOURCE"));
            else if (linkMap.TryGetValue(target.Id, out var itemLinks))
                foreach (var link in itemLinks)
                    if (sourceMap.TryGetValue(link.SourceRequestItemId, out source))
                        result.Add(LineEdge(ErpDocumentTypes.PurchaseRequest, source.RequestId, "PURCHASE_REQUEST_ITEM", source.Id, source.LineNo,
                            ErpDocumentTypes.Inquiry, target.InquiryId, "INQUIRY_ITEM", target.Id, target.LineNo,
                            link.RelatedQty, null, state, "TARGET_LINK"));
        }
        return result;
    }

    private async Task<List<ErpDocumentRelationEdgeDto>> BuildRequestOrderEdgesAsync(
        Guid orgId,
        List<ErpPurchaseRequestItem> sources,
        List<ErpPurchaseOrderItem> targets,
        List<ErpPurchaseOrderItemLink> links,
        bool includePlanned,
        bool includeVoided)
    {
        targets = targets.GroupBy(x => x.Id).Select(x => x.First()).ToList();
        var targetIds = targets.Select(x => x.OrderId).Distinct().ToList();
        var headers = await db.Queryable<ErpPurchaseOrder>()
            .Where(x => x.OrgId == orgId && targetIds.Contains(x.Id)).ToListAsync();
        var headerMap = headers.ToDictionary(x => x.Id);
        var sourceMap = sources.ToDictionary(x => x.Id);
        var linkMap = links.GroupBy(x => x.TargetItemId).ToDictionary(x => x.Key, x => x.ToList());
        var result = new List<ErpDocumentRelationEdgeDto>();
        foreach (var target in targets.Where(x => headerMap.ContainsKey(x.OrderId)))
        {
            var state = StateOf(headerMap[target.OrderId].Status);
            if (!ShouldInclude(state, includePlanned, includeVoided)) continue;
            if (target.SourceRequestItemId.HasValue && sourceMap.TryGetValue(target.SourceRequestItemId.Value, out var source))
                result.Add(LineEdge(ErpDocumentTypes.PurchaseRequest, source.RequestId, "PURCHASE_REQUEST_ITEM", source.Id, source.LineNo,
                    ErpDocumentTypes.PurchaseOrder, target.OrderId, "PURCHASE_ORDER_ITEM", target.Id, target.LineNo,
                    target.OrderedQty, null, state, "DIRECT_SOURCE"));
            else if (linkMap.TryGetValue(target.Id, out var itemLinks))
                foreach (var link in itemLinks)
                    if (sourceMap.TryGetValue(link.SourceRequestItemId, out source))
                        result.Add(LineEdge(ErpDocumentTypes.PurchaseRequest, source.RequestId, "PURCHASE_REQUEST_ITEM", source.Id, source.LineNo,
                            ErpDocumentTypes.PurchaseOrder, target.OrderId, "PURCHASE_ORDER_ITEM", target.Id, target.LineNo,
                            link.RelatedQty, null, state, "TARGET_LINK"));
        }
        return result;
    }

    private static bool ShouldInclude(string state, bool includePlanned, bool includeVoided) =>
        state switch
        {
            "PLANNED" => includePlanned,
            "VOIDED" => includeVoided,
            _ => true
        };

    private static string StateOf(string status) => status.ToUpperInvariant() switch
    {
        "CANCELED" or "REJECTED" or "TERMINATED" or "VOIDED" => "VOIDED",
        "DRAFT" or "PENDING_APPROVAL" or "RETURNED" => "PLANNED",
        _ => "EFFECTIVE"
    };

    private static ErpDocumentRelationEdgeDto LineEdge(
        string sourceType, Guid sourceId, string sourceNodeType, Guid sourceNodeId, int? sourceLineNo,
        string targetType, Guid targetId, string targetNodeType, Guid targetNodeId, int? targetLineNo,
        decimal? quantity, decimal? amount, string state, string origin) => new()
    {
        SourceType = sourceType,
        SourceId = sourceId,
        SourceNodeType = sourceNodeType,
        SourceNodeId = sourceNodeId,
        SourceLineNo = sourceLineNo,
        TargetType = targetType,
        TargetId = targetId,
        TargetNodeType = targetNodeType,
        TargetNodeId = targetNodeId,
        TargetLineNo = targetLineNo,
        LinkType = "DERIVED_FROM",
        RelatedQty = quantity,
        RelatedAmount = amount,
        State = state,
        Origin = origin
    };
}
