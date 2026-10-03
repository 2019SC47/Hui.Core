using Hui.Core.ERP.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpDocumentRelationQueryService(
    ISqlSugarClient db,
    ErpProcurementRelationResolver procurementRelations) : ITransientDependency
{
    private static readonly HashSet<string> SupportedTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        ErpDocumentTypes.PurchaseRequest,
        ErpDocumentTypes.Inquiry,
        ErpDocumentTypes.SupplierQuotation,
        ErpDocumentTypes.PurchaseOrder,
        ErpDocumentTypes.GoodsReceipt,
        ErpDocumentTypes.StockReceipt,
        ErpDocumentTypes.SalesOrder,
        ErpDocumentTypes.Delivery,
        ErpDocumentTypes.StockTransfer,
        ErpDocumentTypes.Payable,
        ErpDocumentTypes.PaymentRequest,
        ErpDocumentTypes.Payment,
        ErpDocumentTypes.Contract,
        ErpDocumentTypes.InventoryFlow
    };

    public async Task<List<ErpConversionRuleDto>> GetConversionRulesAsync(string? sourceType, string? targetType)
    {
        var source = string.IsNullOrWhiteSpace(sourceType) ? null : NormalizeType(sourceType);
        var target = string.IsNullOrWhiteSpace(targetType) ? null : NormalizeType(targetType);
        return await db.Queryable<ErpConversionRule>()
            .Where(x => x.Enabled)
            .WhereIF(source != null, x => x.SourceType == source)
            .WhereIF(target != null, x => x.TargetType == target)
            .OrderBy(x => x.Sort)
            .Select(x => new ErpConversionRuleDto
            {
                Code = x.Code,
                SourceType = x.SourceType,
                TargetType = x.TargetType,
                SourceMode = x.SourceMode,
                AllowPush = x.AllowPush,
                AllowPull = x.AllowPull,
                AllowSplit = x.AllowSplit,
                AllowMerge = x.AllowMerge,
                QuantityControl = x.QuantityControl,
                Sort = x.Sort
            }).ToListAsync();
    }

    public async Task<ErpDocumentRelationGraphDto> GetAsync(
        Guid orgId,
        string type,
        Guid id,
        ErpDocumentRelationQuery input)
    {
        var rootType = NormalizeType(type);
        var direction = NormalizeDirection(input.Direction);
        var root = new DocumentKey(rootType, id);
        var metadata = await LoadMetadataAsync(orgId, [root]);
        if (!metadata.TryGetValue(root, out var rootMeta))
            throw new UserFriendlyException("ERP 单据不存在或不属于当前组织。");

        var states = new Dictionary<DocumentKey, NodeState>
        {
            [root] = new NodeState(0, ["root"])
        };
        var edges = new Dictionary<string, ErpDocumentRelationEdgeDto>(StringComparer.Ordinal);
        var truncated = false;

        if (direction is ErpRelationDirections.Upstream or ErpRelationDirections.Both)
        {
            truncated |= await ExpandAsync(
                orgId, root, true, input, states, edges);
        }
        if (direction is ErpRelationDirections.Downstream or ErpRelationDirections.Both)
        {
            truncated |= await ExpandAsync(
                orgId, root, false, input, states, edges);
        }

        metadata = await LoadMetadataAsync(orgId, states.Keys);
        var nodes = states
            .Where(x => metadata.ContainsKey(x.Key))
            .Select(x => ToNode(metadata[x.Key], x.Value))
            .OrderBy(x => x.Level)
            .ThenBy(x => x.Type)
            .ThenBy(x => x.DocumentNo)
            .ToList();

        var nodeMap = nodes.ToDictionary(x => new DocumentKey(x.Type, x.Id));
        foreach (var edge in edges.Values)
        {
            if (nodeMap.TryGetValue(new DocumentKey(edge.SourceType, edge.SourceId), out var source))
                edge.SourceDocumentNo = source.DocumentNo;
            if (nodeMap.TryGetValue(new DocumentKey(edge.TargetType, edge.TargetId), out var target))
                edge.TargetDocumentNo = target.DocumentNo;
        }

        var rootNode = nodeMap.GetValueOrDefault(root) ?? ToNode(rootMeta, states[root]);
        var groups = nodes
            .Where(x => x.Id != root.Id || !x.Type.Equals(root.Type, StringComparison.OrdinalIgnoreCase))
            .SelectMany(x => x.Directions.Where(d => d != "root").Select(d => new { Direction = d, x.Type }))
            .GroupBy(x => new { x.Direction, x.Type })
            .Select(x => new ErpDocumentRelationGroupDto
            {
                Direction = x.Key.Direction,
                Type = x.Key.Type,
                Count = x.Count()
            })
            .OrderBy(x => x.Direction)
            .ThenBy(x => x.Type)
            .ToList();

        return new ErpDocumentRelationGraphDto
        {
            Root = rootNode,
            Nodes = nodes,
            Edges = edges.Values
                .Where(x => nodeMap.ContainsKey(new DocumentKey(x.SourceType, x.SourceId)) &&
                            nodeMap.ContainsKey(new DocumentKey(x.TargetType, x.TargetId)))
                .OrderBy(x => x.SourceType)
                .ThenBy(x => x.SourceDocumentNo)
                .ThenBy(x => x.SourceLineNo)
                .ToList(),
            Groups = groups,
            Truncated = truncated,
            MaxDepth = input.Depth
        };
    }

    private async Task<bool> ExpandAsync(
        Guid orgId,
        DocumentKey root,
        bool upstream,
        ErpDocumentRelationQuery input,
        Dictionary<DocumentKey, NodeState> states,
        Dictionary<string, ErpDocumentRelationEdgeDto> edgeMap)
    {
        var direction = upstream ? ErpRelationDirections.Upstream : ErpRelationDirections.Downstream;
        var visited = new HashSet<DocumentKey> { root };
        var frontier = new HashSet<DocumentKey> { root };
        var maxEdges = input.MaxNodes * 20;

        for (var level = 1; level <= input.Depth && frontier.Count > 0; level++)
        {
            var edges = await LoadEdgesAsync(orgId, frontier, upstream, input);
            var next = new HashSet<DocumentKey>();
            foreach (var edge in edges)
            {
                var source = new DocumentKey(edge.SourceType, edge.SourceId);
                var target = new DocumentKey(edge.TargetType, edge.TargetId);
                var neighbor = upstream ? source : target;
                var current = upstream ? target : source;
                if (!frontier.Contains(current)) continue;

                edgeMap.TryAdd(GetEdgeKey(edge), edge);
                if (edgeMap.Count >= maxEdges) return true;

                if (states.TryGetValue(neighbor, out var state))
                {
                    state.Level = Math.Min(state.Level, level);
                    state.Directions.Add(direction);
                }
                else
                {
                    if (states.Count >= input.MaxNodes) return true;
                    states[neighbor] = new NodeState(level, [direction]);
                }

                if (visited.Add(neighbor)) next.Add(neighbor);
            }
            frontier = next;
        }
        return false;
    }

    private async Task<List<ErpDocumentRelationEdgeDto>> LoadEdgesAsync(
        Guid orgId,
        IReadOnlyCollection<DocumentKey> frontier,
        bool upstream,
        ErpDocumentRelationQuery input)
    {
        var byType = frontier.GroupBy(x => x.Type)
            .ToDictionary(x => x.Key, x => x.Select(y => y.Id).ToList());
        var result = await procurementRelations.LoadAsync(
            orgId, byType, upstream, input.IncludePlanned, input.IncludeVoided);
        result.AddRange(await LoadDirectEdgesAsync(orgId, frontier, upstream, input.IncludeLedger, input.IncludePlanned));

        return result
            .Where(x => SupportedTypes.Contains(x.SourceType) && SupportedTypes.Contains(x.TargetType))
            .GroupBy(GetEdgeKey)
            .Select(x => x.First())
            .ToList();
    }

    private async Task<List<ErpDocumentRelationEdgeDto>> LoadDirectEdgesAsync(
        Guid orgId,
        IReadOnlyCollection<DocumentKey> frontier,
        bool upstream,
        bool includeLedger,
        bool includePlanned)
    {
        var result = new List<ErpDocumentRelationEdgeDto>();
        var byType = frontier.GroupBy(x => x.Type).ToDictionary(x => x.Key, x => x.Select(y => y.Id).ToList());

        if (upstream)
        {
            if (byType.TryGetValue(ErpDocumentTypes.GoodsReceipt, out var goodsIds))
            {
                var rows = await db.Queryable<ErpGoodsReceipt>().Where(x => x.OrgId == orgId && goodsIds.Contains(x.Id)).ToListAsync();
                result.AddRange(rows.Select(x => Direct(ErpDocumentTypes.PurchaseOrder, x.PurchaseOrderId, ErpDocumentTypes.GoodsReceipt, x.Id, "FULFILLS",
                    state: x.Status == "CONFIRMED" ? "EFFECTIVE" : "PLANNED")));
                result.AddRange(await BuildGoodsReceiptLineEdgesAsync(rows));
            }
            if (byType.TryGetValue(ErpDocumentTypes.StockReceipt, out var stockIds))
            {
                var rows = await db.Queryable<ErpStockReceipt>().Where(x => x.OrgId == orgId && stockIds.Contains(x.Id)).ToListAsync();
                result.AddRange(rows.Select(x => Direct(ErpDocumentTypes.GoodsReceipt, x.GoodsReceiptId, ErpDocumentTypes.StockReceipt, x.Id, "FULFILLS",
                    state: x.Status == "POSTED" ? "EFFECTIVE" : "PLANNED")));
                result.AddRange(await BuildStockReceiptLineEdgesAsync(rows));
            }
            if (byType.TryGetValue(ErpDocumentTypes.Delivery, out var deliveryIds))
            {
                var rows = await db.Queryable<ErpDelivery>().Where(x => x.OrgId == orgId && deliveryIds.Contains(x.Id)).ToListAsync();
                result.AddRange(rows.Select(x => Direct(ErpDocumentTypes.SalesOrder, x.SalesOrderId, ErpDocumentTypes.Delivery, x.Id, "FULFILLS",
                    state: x.Status == "POSTED" ? "EFFECTIVE" : "PLANNED")));
                result.AddRange(await BuildDeliveryLineEdgesAsync(rows));
            }
            if (byType.TryGetValue(ErpDocumentTypes.Payable, out var payableIds))
            {
                var rows = await db.Queryable<ErpPayable>().Where(x => x.OrgId == orgId && payableIds.Contains(x.Id)).ToListAsync();
                result.AddRange(rows
                    .Where(x => SupportedTypes.Contains(NormalizeStoredType(x.SourceType)))
                    .Select(x => Direct(NormalizeStoredType(x.SourceType), x.SourceId, ErpDocumentTypes.Payable, x.Id, "ACCRUES", amount: x.OriginalAmount + x.AdjustedAmount)));
            }
            if (byType.TryGetValue(ErpDocumentTypes.PaymentRequest, out var requestIds))
            {
                var rows = await db.Queryable<ErpPaymentRequestItem>().Where(x => requestIds.Contains(x.RequestId)).ToListAsync();
                result.AddRange(rows.Select(x => Direct(ErpDocumentTypes.Payable, x.PayableId, ErpDocumentTypes.PaymentRequest, x.RequestId, "APPLIES", amount: x.Amount)));
            }
            if (byType.TryGetValue(ErpDocumentTypes.Payment, out var paymentIds))
            {
                var payments = await db.Queryable<ErpPayment>().Where(x => x.OrgId == orgId && paymentIds.Contains(x.Id)).ToListAsync();
                result.AddRange(payments.Where(x => x.RequestId.HasValue)
                    .Select(x => Direct(ErpDocumentTypes.PaymentRequest, x.RequestId!.Value, ErpDocumentTypes.Payment, x.Id, "FULFILLS", amount: x.Amount)));
                var allocations = await db.Queryable<ErpPaymentAllocation>().Where(x => paymentIds.Contains(x.PaymentId)).ToListAsync();
                result.AddRange(allocations.Select(x => Direct(ErpDocumentTypes.Payable, x.PayableId, ErpDocumentTypes.Payment, x.PaymentId, "APPLIES", amount: x.Amount)));
            }
            if (includeLedger && byType.TryGetValue(ErpDocumentTypes.InventoryFlow, out var flowIds))
            {
                var rows = await db.Queryable<ErpInventoryFlow>().Where(x => x.OrgId == orgId && flowIds.Contains(x.Id)).ToListAsync();
                foreach (var row in rows)
                {
                    var sourceType = row.FlowType switch
                    {
                        "PURCHASE_IN" => ErpDocumentTypes.StockReceipt,
                        "SALE_OUT" => ErpDocumentTypes.Delivery,
                        "TRANSFER_IN" or "TRANSFER_OUT" => ErpDocumentTypes.StockTransfer,
                        _ => string.Empty
                    };
                    if (!string.IsNullOrEmpty(sourceType))
                        result.Add(Direct(sourceType, row.SourceId, ErpDocumentTypes.InventoryFlow, row.Id, "FULFILLS", qty: Math.Abs(row.Quantity), amount: Math.Abs(row.Amount), origin: "LEDGER"));
                }
            }
        }
        else
        {
            if (byType.TryGetValue(ErpDocumentTypes.PurchaseOrder, out var orderIds))
            {
                var rows = await db.Queryable<ErpGoodsReceipt>().Where(x => x.OrgId == orgId && orderIds.Contains(x.PurchaseOrderId)).ToListAsync();
                result.AddRange(rows.Select(x => Direct(ErpDocumentTypes.PurchaseOrder, x.PurchaseOrderId, ErpDocumentTypes.GoodsReceipt, x.Id, "FULFILLS",
                    state: x.Status == "CONFIRMED" ? "EFFECTIVE" : "PLANNED")));
                result.AddRange(await BuildGoodsReceiptLineEdgesAsync(rows));
            }
            if (byType.TryGetValue(ErpDocumentTypes.GoodsReceipt, out var goodsIds))
            {
                var rows = await db.Queryable<ErpStockReceipt>().Where(x => x.OrgId == orgId && goodsIds.Contains(x.GoodsReceiptId)).ToListAsync();
                result.AddRange(rows.Select(x => Direct(ErpDocumentTypes.GoodsReceipt, x.GoodsReceiptId, ErpDocumentTypes.StockReceipt, x.Id, "FULFILLS",
                    state: x.Status == "POSTED" ? "EFFECTIVE" : "PLANNED")));
                result.AddRange(await BuildStockReceiptLineEdgesAsync(rows));
            }
            if (byType.TryGetValue(ErpDocumentTypes.SalesOrder, out var salesIds))
            {
                var rows = await db.Queryable<ErpDelivery>().Where(x => x.OrgId == orgId && salesIds.Contains(x.SalesOrderId)).ToListAsync();
                result.AddRange(rows.Select(x => Direct(ErpDocumentTypes.SalesOrder, x.SalesOrderId, ErpDocumentTypes.Delivery, x.Id, "FULFILLS",
                    state: x.Status == "POSTED" ? "EFFECTIVE" : "PLANNED")));
                result.AddRange(await BuildDeliveryLineEdgesAsync(rows));
            }
            foreach (var pair in byType.Where(x => x.Key != ErpDocumentTypes.Payable && x.Key != ErpDocumentTypes.PaymentRequest && x.Key != ErpDocumentTypes.Payment && x.Key != ErpDocumentTypes.InventoryFlow))
            {
                var sourceType = pair.Key;
                var sourceIds = pair.Value;
                var payables = await db.Queryable<ErpPayable>()
                    .Where(x => x.OrgId == orgId && x.SourceType == sourceType && sourceIds.Contains(x.SourceId))
                    .ToListAsync();
                result.AddRange(payables.Select(x => Direct(sourceType, x.SourceId, ErpDocumentTypes.Payable, x.Id, "ACCRUES", amount: x.OriginalAmount + x.AdjustedAmount)));
            }
            if (byType.TryGetValue(ErpDocumentTypes.Payable, out var payableIds))
            {
                var requestItems = await db.Queryable<ErpPaymentRequestItem>().Where(x => payableIds.Contains(x.PayableId)).ToListAsync();
                result.AddRange(requestItems.Select(x => Direct(ErpDocumentTypes.Payable, x.PayableId, ErpDocumentTypes.PaymentRequest, x.RequestId, "APPLIES", amount: x.Amount)));
                var allocations = await db.Queryable<ErpPaymentAllocation>().Where(x => payableIds.Contains(x.PayableId)).ToListAsync();
                result.AddRange(allocations.Select(x => Direct(ErpDocumentTypes.Payable, x.PayableId, ErpDocumentTypes.Payment, x.PaymentId, "APPLIES", amount: x.Amount)));
            }
            if (byType.TryGetValue(ErpDocumentTypes.PaymentRequest, out var requestIds))
            {
                var rows = await db.Queryable<ErpPayment>().Where(x => x.OrgId == orgId && x.RequestId != null && requestIds.Contains(x.RequestId.Value)).ToListAsync();
                result.AddRange(rows.Select(x => Direct(ErpDocumentTypes.PaymentRequest, x.RequestId!.Value, ErpDocumentTypes.Payment, x.Id, "FULFILLS", amount: x.Amount)));
            }
            if (includeLedger)
            {
                await AddLedgerEdgesAsync(orgId, byType, result);
            }
        }
        if (!includePlanned) result.RemoveAll(x => x.State == "PLANNED");
        return result;
    }

    private async Task<List<ErpDocumentRelationEdgeDto>> BuildGoodsReceiptLineEdgesAsync(IReadOnlyCollection<ErpGoodsReceipt> receipts)
    {
        if (receipts.Count == 0) return [];
        var receiptMap = receipts.ToDictionary(x => x.Id);
        var receiptIds = receiptMap.Keys.ToList();
        var items = await db.Queryable<ErpGoodsReceiptItem>().Where(x => receiptIds.Contains(x.ReceiptId)).ToListAsync();
        if (items.Count == 0) return [];
        var orderItemIds = items.Select(x => x.OrderItemId).Distinct().ToList();
        var orderItems = await db.Queryable<ErpPurchaseOrderItem>().Where(x => orderItemIds.Contains(x.Id)).ToListAsync();
        var orderItemMap = orderItems.ToDictionary(x => x.Id);
        return items.Where(x => orderItemMap.ContainsKey(x.OrderItemId)).Select(x =>
        {
            var receipt = receiptMap[x.ReceiptId];
            var source = orderItemMap[x.OrderItemId];
            return DirectLine(
                ErpDocumentTypes.PurchaseOrder, receipt.PurchaseOrderId, "PURCHASE_ORDER_ITEM", source.Id, source.LineNo,
                ErpDocumentTypes.GoodsReceipt, receipt.Id, "GOODS_RECEIPT_ITEM", x.Id, x.LineNo,
                "FULFILLS", x.AcceptedQty, x.AcceptedQty * x.UnitCost,
                receipt.Status == "CONFIRMED" ? "EFFECTIVE" : "PLANNED");
        }).ToList();
    }

    private async Task<List<ErpDocumentRelationEdgeDto>> BuildStockReceiptLineEdgesAsync(IReadOnlyCollection<ErpStockReceipt> receipts)
    {
        if (receipts.Count == 0) return [];
        var receiptMap = receipts.ToDictionary(x => x.Id);
        var receiptIds = receiptMap.Keys.ToList();
        var items = await db.Queryable<ErpStockReceiptItem>().Where(x => receiptIds.Contains(x.ReceiptId)).ToListAsync();
        if (items.Count == 0) return [];
        var sourceItemIds = items.Select(x => x.SourceItemId).Distinct().ToList();
        var sourceItems = await db.Queryable<ErpGoodsReceiptItem>().Where(x => sourceItemIds.Contains(x.Id)).ToListAsync();
        var sourceMap = sourceItems.ToDictionary(x => x.Id);
        return items.Where(x => sourceMap.ContainsKey(x.SourceItemId)).Select(x =>
        {
            var receipt = receiptMap[x.ReceiptId];
            var source = sourceMap[x.SourceItemId];
            return DirectLine(
                ErpDocumentTypes.GoodsReceipt, receipt.GoodsReceiptId, "GOODS_RECEIPT_ITEM", source.Id, source.LineNo,
                ErpDocumentTypes.StockReceipt, receipt.Id, "STOCK_RECEIPT_ITEM", x.Id, x.LineNo,
                "FULFILLS", x.Quantity, x.Amount,
                receipt.Status == "POSTED" ? "EFFECTIVE" : "PLANNED");
        }).ToList();
    }

    private async Task<List<ErpDocumentRelationEdgeDto>> BuildDeliveryLineEdgesAsync(IReadOnlyCollection<ErpDelivery> deliveries)
    {
        if (deliveries.Count == 0) return [];
        var deliveryMap = deliveries.ToDictionary(x => x.Id);
        var deliveryIds = deliveryMap.Keys.ToList();
        var items = await db.Queryable<ErpDeliveryItem>().Where(x => deliveryIds.Contains(x.DeliveryId)).ToListAsync();
        if (items.Count == 0) return [];
        var sourceItemIds = items.Select(x => x.SalesOrderItemId).Distinct().ToList();
        var sourceItems = await db.Queryable<ErpSalesOrderItem>().Where(x => sourceItemIds.Contains(x.Id)).ToListAsync();
        var sourceMap = sourceItems.ToDictionary(x => x.Id);
        return items.Where(x => sourceMap.ContainsKey(x.SalesOrderItemId)).Select(x =>
        {
            var delivery = deliveryMap[x.DeliveryId];
            var source = sourceMap[x.SalesOrderItemId];
            return DirectLine(
                ErpDocumentTypes.SalesOrder, delivery.SalesOrderId, "SALES_ORDER_ITEM", source.Id, source.LineNo,
                ErpDocumentTypes.Delivery, delivery.Id, "DELIVERY_ITEM", x.Id, x.LineNo,
                "FULFILLS", x.Quantity, x.Quantity * source.UnitPrice,
                delivery.Status == "POSTED" ? "EFFECTIVE" : "PLANNED");
        }).ToList();
    }

    private async Task AddLedgerEdgesAsync(
        Guid orgId,
        IReadOnlyDictionary<string, List<Guid>> byType,
        List<ErpDocumentRelationEdgeDto> result)
    {
        foreach (var pair in new[]
                 {
                     (Type: ErpDocumentTypes.StockReceipt, FlowType: "PURCHASE_IN"),
                     (Type: ErpDocumentTypes.Delivery, FlowType: "SALE_OUT"),
                     (Type: ErpDocumentTypes.StockTransfer, FlowType: "TRANSFER_IN"),
                     (Type: ErpDocumentTypes.StockTransfer, FlowType: "TRANSFER_OUT")
                 })
        {
            if (!byType.TryGetValue(pair.Type, out var sourceIds)) continue;
            var rows = await db.Queryable<ErpInventoryFlow>()
                .Where(x => x.OrgId == orgId && x.FlowType == pair.FlowType && sourceIds.Contains(x.SourceId))
                .ToListAsync();
            result.AddRange(rows.Select(x => Direct(pair.Type, x.SourceId, ErpDocumentTypes.InventoryFlow, x.Id,
                "FULFILLS", Math.Abs(x.Quantity), Math.Abs(x.Amount), "LEDGER")));
        }
    }

    private async Task<Dictionary<DocumentKey, NodeMeta>> LoadMetadataAsync(Guid orgId, IEnumerable<DocumentKey> keys)
    {
        var result = new Dictionary<DocumentKey, NodeMeta>();
        var groups = keys.Distinct().GroupBy(x => x.Type).ToDictionary(x => x.Key, x => x.Select(y => y.Id).ToList());

        if (groups.TryGetValue(ErpDocumentTypes.PurchaseRequest, out var requestIds))
            foreach (var x in await db.Queryable<ErpPurchaseRequest>().Where(x => x.OrgId == orgId && requestIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.PurchaseRequest, x.Id, x.RequestNo, x.Status, x.Reason, x.RequestDate);
        if (groups.TryGetValue(ErpDocumentTypes.Inquiry, out var inquiryIds))
            foreach (var x in await db.Queryable<ErpInquiry>().Where(x => x.OrgId == orgId && inquiryIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.Inquiry, x.Id, x.InquiryNo, x.Status, x.Title, x.CreatedAt);
        if (groups.TryGetValue(ErpDocumentTypes.SupplierQuotation, out var quotationIds))
            foreach (var x in await db.Queryable<ErpSupplierQuotation>().Where(x => x.OrgId == orgId && quotationIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.SupplierQuotation, x.Id, x.QuotationNo, x.Status, null, x.CreatedAt);
        if (groups.TryGetValue(ErpDocumentTypes.PurchaseOrder, out var orderIds))
            foreach (var x in await db.Queryable<ErpPurchaseOrder>().Where(x => x.OrgId == orgId && orderIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.PurchaseOrder, x.Id, x.OrderNo, x.Status, x.SupplierName, x.OrderDate);
        if (groups.TryGetValue(ErpDocumentTypes.GoodsReceipt, out var goodsIds))
            foreach (var x in await db.Queryable<ErpGoodsReceipt>().Where(x => x.OrgId == orgId && goodsIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.GoodsReceipt, x.Id, x.ReceiptNo, x.Status, null, x.ReceiptDate);
        if (groups.TryGetValue(ErpDocumentTypes.StockReceipt, out var stockIds))
            foreach (var x in await db.Queryable<ErpStockReceipt>().Where(x => x.OrgId == orgId && stockIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.StockReceipt, x.Id, x.ReceiptNo, x.Status, null, x.CreatedAt);
        if (groups.TryGetValue(ErpDocumentTypes.SalesOrder, out var salesIds))
            foreach (var x in await db.Queryable<ErpSalesOrder>().Where(x => x.OrgId == orgId && salesIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.SalesOrder, x.Id, x.OrderNo, x.Status, null, x.OrderDate);
        if (groups.TryGetValue(ErpDocumentTypes.Delivery, out var deliveryIds))
            foreach (var x in await db.Queryable<ErpDelivery>().Where(x => x.OrgId == orgId && deliveryIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.Delivery, x.Id, x.DeliveryNo, x.Status, null, x.CreatedAt);
        if (groups.TryGetValue(ErpDocumentTypes.StockTransfer, out var transferIds))
            foreach (var x in await db.Queryable<ErpStockTransfer>().Where(x => x.OrgId == orgId && transferIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.StockTransfer, x.Id, x.TransferNo, x.Status, null, x.CreatedAt);
        if (groups.TryGetValue(ErpDocumentTypes.Payable, out var payableIds))
            foreach (var x in await db.Queryable<ErpPayable>().Where(x => x.OrgId == orgId && payableIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.Payable, x.Id, $"AP-{ShortId(x.Id)}", x.Status, x.SourceType, x.CreatedAt);
        if (groups.TryGetValue(ErpDocumentTypes.PaymentRequest, out var paymentRequestIds))
            foreach (var x in await db.Queryable<ErpPaymentRequest>().Where(x => x.OrgId == orgId && paymentRequestIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.PaymentRequest, x.Id, x.DocumentNo, x.Status, x.ExecutionStatus, x.DocumentDate);
        if (groups.TryGetValue(ErpDocumentTypes.Payment, out var paymentIds))
            foreach (var x in await db.Queryable<ErpPayment>().Where(x => x.OrgId == orgId && paymentIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.Payment, x.Id, x.PaymentNo, x.Status, x.Channel, x.PaidAt);
        if (groups.TryGetValue(ErpDocumentTypes.Contract, out var contractIds))
            foreach (var x in await db.Queryable<ErpContract>().Where(x => x.OrgId == orgId && contractIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.Contract, x.Id, x.DocumentNo, x.Status, x.Title, x.CreatedAt);
        if (groups.TryGetValue(ErpDocumentTypes.InventoryFlow, out var flowIds))
            foreach (var x in await db.Queryable<ErpInventoryFlow>().Where(x => x.OrgId == orgId && flowIds.Contains(x.Id)).ToListAsync())
                Add(result, ErpDocumentTypes.InventoryFlow, x.Id, $"FLOW-{ShortId(x.Id)}", "POSTED", x.FlowType, x.PostedAt);

        return result;
    }

    private static ErpDocumentRelationEdgeDto Direct(
        string sourceType,
        Guid sourceId,
        string targetType,
        Guid targetId,
        string linkType,
        decimal? qty = null,
        decimal? amount = null,
        string origin = "DIRECT",
        string state = "EFFECTIVE") => new()
    {
        SourceType = sourceType,
        SourceId = sourceId,
        TargetType = targetType,
        TargetId = targetId,
        LinkType = linkType,
        RelatedQty = qty,
        RelatedAmount = amount,
        State = state,
        Origin = origin
    };

    private static ErpDocumentRelationEdgeDto DirectLine(
        string sourceType,
        Guid sourceId,
        string sourceNodeType,
        Guid sourceNodeId,
        int? sourceLineNo,
        string targetType,
        Guid targetId,
        string targetNodeType,
        Guid targetNodeId,
        int? targetLineNo,
        string linkType,
        decimal? qty,
        decimal? amount,
        string state) => new()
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
        LinkType = linkType,
        RelatedQty = qty,
        RelatedAmount = amount,
        State = state,
        Origin = "DIRECT_LINE"
    };

    private static void Add(
        IDictionary<DocumentKey, NodeMeta> target,
        string type,
        Guid id,
        string documentNo,
        string status,
        string? title,
        DateTime? date) =>
        target[new DocumentKey(type, id)] = new NodeMeta(type, id, documentNo, status, title, date, GetRoute(type));

    private static ErpDocumentRelationNodeDto ToNode(NodeMeta meta, NodeState state) => new()
    {
        Type = meta.Type,
        Id = meta.Id,
        DocumentNo = meta.DocumentNo,
        Status = meta.Status,
        Title = meta.Title,
        DocumentDate = meta.DocumentDate,
        Level = state.Level,
        Directions = state.Directions.OrderBy(x => x).ToList(),
        Route = meta.Route
    };
    private static string NormalizeType(string type)
    {
        var value = NormalizeStoredType(type);
        if (!SupportedTypes.Contains(value)) throw new UserFriendlyException("不支持该 ERP 单据类型的关联查询。");
        return value;
    }

    private static string NormalizeStoredType(string type) => type.Trim().Replace('-', '_').ToUpperInvariant();

    private static string NormalizeDirection(string direction)
    {
        var value = direction.Trim().ToLowerInvariant();
        if (value is not (ErpRelationDirections.Upstream or ErpRelationDirections.Downstream or ErpRelationDirections.Both))
            throw new UserFriendlyException("direction 仅支持 upstream、downstream、both。");
        return value;
    }

    private static string GetEdgeKey(ErpDocumentRelationEdgeDto x) =>
        $"{x.SourceType}:{x.SourceId}:{x.SourceNodeId}:{x.TargetType}:{x.TargetId}:{x.TargetNodeId}:{x.LinkType}";

    private static string ShortId(Guid id) => id.ToString("N")[..8].ToUpperInvariant();

    private static string? GetRoute(string type) => type switch
    {
        ErpDocumentTypes.PurchaseRequest => "erp/purchase/request",
        ErpDocumentTypes.Inquiry => "erp/purchase/inquiry",
        ErpDocumentTypes.SupplierQuotation => "erp/purchase/quotation",
        ErpDocumentTypes.PurchaseOrder => "erp/purchase/order",
        ErpDocumentTypes.SalesOrder => "erp/sales/order",
        ErpDocumentTypes.Delivery => "erp/sales/delivery",
        ErpDocumentTypes.StockTransfer => "erp/stock/transfer",
        ErpDocumentTypes.InventoryFlow => "erp/stock/flow",
        _ => null
    };

    private readonly record struct DocumentKey(string Type, Guid Id);
    private sealed record NodeMeta(string Type, Guid Id, string DocumentNo, string Status, string? Title, DateTime? DocumentDate, string? Route);

    private sealed class NodeState(int level, IEnumerable<string> directions)
    {
        public int Level { get; set; } = level;
        public HashSet<string> Directions { get; } = new(directions, StringComparer.OrdinalIgnoreCase);
    }
}
