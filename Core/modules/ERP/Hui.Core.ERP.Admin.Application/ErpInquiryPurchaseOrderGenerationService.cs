using System.Security.Cryptography;
using System.Text;
using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.System.Dashboard;
using Hui.Core.UnitOfWork;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpInquiryPurchaseOrderGenerationService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IDashboardChangeNotifier dashboardNotifier,
    IWorkflowRuntime workflowRuntime) : ITransientDependency
{
    public async Task<ErpInquiryPurchaseOrderGenerationResultDto> GenerateAsync(
        Guid orgId,
        Guid userId,
        Guid inquiryId,
        GenerateErpInquiryPurchaseOrdersInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("生成命令标识不能为空。");

        var inquiry = await db.Queryable<ErpInquiry>()
            .Where(x => x.OrgId == orgId && x.Id == inquiryId && x.Status == "PUBLISHED")
            .FirstAsync() ?? throw new UserFriendlyException("询价单不存在或当前状态不能生成采购订单。");
        var awardCommand = await db.Queryable<ErpInquiryAwardCommand>()
            .Where(x => x.InquiryId == inquiryId)
            .OrderBy(x => x.ResultRevision, OrderByType.Desc)
            .FirstAsync() ?? throw new UserFriendlyException("询价单尚未完成定标。");

        if (inquiry.Revision != input.ExpectedRevision || awardCommand.ResultRevision != input.ExpectedRevision)
            throw new UserFriendlyException("询价单或定标结果已更新，请重新加载后再生成采购订单。");

        var replayByCommand = await db.Queryable<ErpInquiryPurchaseOrderGeneration>()
            .Where(x => x.CommandId == input.CommandId)
            .FirstAsync();
        if (replayByCommand != null)
        {
            if (replayByCommand.InquiryId != inquiryId || replayByCommand.AwardRevision != awardCommand.ResultRevision)
                throw new UserFriendlyException("命令ID已用于其他采购订单生成任务。");
            return await LoadResultAsync(orgId, replayByCommand, true);
        }

        var existingGeneration = await db.Queryable<ErpInquiryPurchaseOrderGeneration>()
            .Where(x => x.InquiryId == inquiryId && x.AwardRevision == awardCommand.ResultRevision)
            .FirstAsync();
        if (existingGeneration != null)
            return await LoadResultAsync(orgId, existingGeneration, true);

        var inquiryItems = await db.Queryable<ErpInquiryItem>()
            .Where(x => x.InquiryId == inquiryId)
            .OrderBy(x => x.LineNo)
            .ToListAsync();
        if (inquiryItems.Count == 0) throw new UserFriendlyException("询价单没有可生成订单的明细。");
        var inquiryItemMap = inquiryItems.ToDictionary(x => x.Id);

        var awards = await db.Queryable<ErpInquiryAward>()
            .Where(x => x.InquiryId == inquiryId && x.AwardRevision == awardCommand.ResultRevision)
            .ToListAsync();
        if (awards.Count == 0) throw new UserFriendlyException("当前定标版本没有中标明细。");
        if (awards.Any(x => !inquiryItemMap.ContainsKey(x.InquiryItemId)))
            throw new UserFriendlyException("当前定标结果包含失效的询价明细，请重新定标。");

        var awardQtyByItem = awards.GroupBy(x => x.InquiryItemId)
            .ToDictionary(x => x.Key, x => x.Sum(y => y.AwardedQty));
        if (inquiryItems.Any(x => !awardQtyByItem.TryGetValue(x.Id, out var quantity) || quantity != x.Quantity))
            throw new UserFriendlyException("询价单尚未全部定标，不能生成采购订单。");

        var quotationItemIds = awards.Select(x => x.QuotationItemId).Distinct().ToList();
        if (await db.Queryable<ErpPurchaseOrderItem>()
                .AnyAsync(x => x.QuotationItemId != null && quotationItemIds.Contains(x.QuotationItemId.Value)))
            throw new UserFriendlyException("当前定标结果已存在下游采购订单，不能重复自动生成。");

        var quotationItems = await db.Queryable<ErpSupplierQuotationItem>()
            .Where(x => quotationItemIds.Contains(x.Id))
            .ToListAsync();
        if (quotationItems.Count != quotationItemIds.Count)
            throw new UserFriendlyException("当前定标引用的报价明细已失效。");
        var quotationItemMap = quotationItems.ToDictionary(x => x.Id);
        var quotationIds = quotationItems.Select(x => x.QuotationId).Distinct().ToList();
        var quotations = await db.Queryable<ErpSupplierQuotation>()
            .Where(x => x.OrgId == orgId && quotationIds.Contains(x.Id) && x.Status == "SUBMITTED")
            .ToListAsync();
        if (quotations.Count != quotationIds.Count)
            throw new UserFriendlyException("当前定标引用的报价版本已失效。");
        var quotationMap = quotations.ToDictionary(x => x.Id);

        foreach (var award in awards)
        {
            var quoteItem = quotationItemMap[award.QuotationItemId];
            if (!quotationMap.TryGetValue(quoteItem.QuotationId, out var quote) ||
                quote.InquiryId != inquiryId || quoteItem.InquiryItemId != award.InquiryItemId ||
                quote.SupplierId != award.SupplierId || quote.CurrencyId != award.CurrencyId ||
                award.AwardedQty > quoteItem.Quantity || quoteItem.OrderedQty > 0)
                throw new UserFriendlyException("当前定标与报价来源已不一致，请重新加载后处理。");
        }

        var supplierIds = awards.Select(x => x.SupplierId).Distinct().ToList();
        var suppliers = await db.Queryable<ErpSupplier>()
            .Where(x => x.OrgId == orgId && x.Enabled && supplierIds.Contains(x.Id))
            .ToListAsync();
        if (suppliers.Count != supplierIds.Count)
            throw new UserFriendlyException("中标供应商已停用或不属于当前组织。");
        var supplierMap = suppliers.ToDictionary(x => x.Id);

        var currencyIds = awards.Select(x => x.CurrencyId).Distinct().ToList();
        var currencies = await db.Queryable<ErpCurrency>()
            .Where(x => x.Enabled && currencyIds.Contains(x.Id))
            .ToListAsync();
        if (currencies.Count != currencyIds.Count)
            throw new UserFriendlyException("中标报价使用的币种已停用。");
        var currencyMap = currencies.ToDictionary(x => x.Id);

        if (inquiry.ProjectId.HasValue && !await db.Queryable<ErpProject>()
                .AnyAsync(x => x.OrgId == orgId && x.Id == inquiry.ProjectId.Value && x.Enabled))
            throw new UserFriendlyException("询价项目已停用，不能生成采购订单。");

        var materialIds = inquiryItems.Select(x => x.MaterialId).Distinct().ToList();
        var materials = await db.Queryable<ErpMaterial>()
            .Where(x => x.OrgId == orgId && x.Enabled && materialIds.Contains(x.Id))
            .ToListAsync();
        if (materials.Count != materialIds.Count)
            throw new UserFriendlyException("询价物料已停用或不属于当前组织。");
        var materialMap = materials.ToDictionary(x => x.Id);

        var inquiryItemIds = inquiryItems.Select(x => x.Id).ToList();
        var sourceLinks = await db.Queryable<ErpInquiryItemLink>()
            .Where(x => inquiryItemIds.Contains(x.TargetItemId))
            .ToListAsync();
        var sourceIds = inquiryItems.Where(x => x.SourceRequestItemId.HasValue)
            .Select(x => x.SourceRequestItemId!.Value)
            .Concat(sourceLinks.Select(x => x.SourceRequestItemId))
            .Distinct()
            .ToList();
        var requestItems = sourceIds.Count == 0 ? [] : await db.Queryable<ErpPurchaseRequestItem>()
            .Where(x => sourceIds.Contains(x.Id))
            .ToListAsync();
        if (requestItems.Count != sourceIds.Count)
            throw new UserFriendlyException("询价关联的请购来源已失效。");
        var requestItemMap = requestItems.ToDictionary(x => x.Id);
        var requestIds = requestItems.Select(x => x.RequestId).Distinct().ToList();
        var requests = requestIds.Count == 0 ? [] : await db.Queryable<ErpPurchaseRequest>()
            .Where(x => x.OrgId == orgId && requestIds.Contains(x.Id) && x.Status == "APPROVED")
            .ToListAsync();
        if (requests.Count != requestIds.Count)
            throw new UserFriendlyException("询价关联的请购单已失效或不再处于已批准状态。");

        var sourceBalanceMap = BuildSourceBalances(inquiryItems, sourceLinks);
        ValidateSourceBalances(inquiryItems, sourceBalanceMap, requestItemMap, materialMap);
        var awardAllocations = AllocateRequestSources(inquiryItems, awards, sourceBalanceMap, supplierMap);
        ValidateRequestAvailability(awardAllocations, requestItemMap);

        var now = DateTime.UtcNow;
        var orderHeaders = new List<ErpPurchaseOrder>();
        var orderItems = new List<ErpPurchaseOrderItem>();
        var orderLinks = new List<ErpPurchaseOrderItemLink>();
        var generationOrders = new List<ErpInquiryPurchaseOrderGenerationOrder>();
        var resultOrders = new List<ErpGeneratedPurchaseOrderDto>();
        var groupedAwards = awards
            .GroupBy(x => new { x.SupplierId, x.CurrencyId })
            .OrderBy(x => supplierMap[x.Key.SupplierId].Code)
            .ThenBy(x => currencyMap[x.Key.CurrencyId].Code)
            .ToList();

        for (var groupIndex = 0; groupIndex < groupedAwards.Count; groupIndex++)
        {
            var group = groupedAwards[groupIndex];
            var supplier = supplierMap[group.Key.SupplierId];
            var currency = currencyMap[group.Key.CurrencyId];
            var orderId = IdGenerator.New();
            var orderNo = $"PO{now:yyyyMMdd}{orderId.ToString("N")[16..]}";
            var groupAwards = group.OrderBy(x => inquiryItemMap[x.InquiryItemId].LineNo).ToList();
            var hasDirectLine = groupAwards.Any(x => awardAllocations[x.Id].Count == 0);

            orderHeaders.Add(new ErpPurchaseOrder
            {
                Id = orderId,
                OrgId = orgId,
                OrderNo = orderNo,
                ProjectId = inquiry.ProjectId,
                SupplierId = supplier.Id,
                SupplierName = supplier.Name,
                CurrencyId = currency.Id,
                OrderDate = now.Date,
                DirectPurchaseReason = hasDirectLine
                    ? $"由询价 {inquiry.InquiryNo} 定标自动生成，原询价行无请购来源。"
                    : null,
                Status = "DRAFT",
                Revision = 0,
                CreatedBy = userId,
                CreatedAt = now
            });

            decimal totalAmount = 0;
            for (var lineIndex = 0; lineIndex < groupAwards.Count; lineIndex++)
            {
                var award = groupAwards[lineIndex];
                var inquiryItem = inquiryItemMap[award.InquiryItemId];
                var material = materialMap[inquiryItem.MaterialId];
                var allocations = awardAllocations[award.Id];
                var orderItemId = IdGenerator.New();

                orderItems.Add(new ErpPurchaseOrderItem
                {
                    Id = orderItemId,
                    OrderId = orderId,
                    LineNo = lineIndex + 1,
                    MaterialId = material.Id,
                    MaterialName = material.Name,
                    Specification = material.Specification,
                    UomId = inquiryItem.UomId,
                    OrderedQty = award.AwardedQty,
                    ReceivedQty = 0,
                    QuotationItemId = award.QuotationItemId,
                    SourceRequestItemId = allocations.Count == 1 ? allocations[0].RequestItemId : null,
                    UnitPrice = award.UnitPrice,
                    TaxRate = award.TaxRate,
                    ExpectedDate = award.DeliveryDate?.Date,
                    Remark = null
                });
                if (allocations.Count > 1)
                {
                    orderLinks.AddRange(allocations.Select(allocation => new ErpPurchaseOrderItemLink
                    {
                        TargetItemId = orderItemId,
                        SourceRequestItemId = allocation.RequestItemId,
                        RelatedQty = allocation.Quantity,
                        CreatedBy = userId,
                        CreatedAt = now
                    }));
                }
                totalAmount += award.AwardedQty * award.UnitPrice;
            }

            generationOrders.Add(new ErpInquiryPurchaseOrderGenerationOrder
            {
                CommandId = input.CommandId,
                OrderId = orderId,
                Sort = groupIndex + 1
            });
            resultOrders.Add(new ErpGeneratedPurchaseOrderDto
            {
                Id = orderId,
                OrderNo = orderNo,
                SupplierId = supplier.Id,
                SupplierName = supplier.Name,
                CurrencyId = currency.Id,
                CurrencyCode = currency.Code,
                Status = "DRAFT",
                Revision = 0,
                ItemCount = groupAwards.Count,
                TotalAmount = totalAmount
            });
        }

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(orderHeaders).ExecuteCommandAsync();
            await db.Insertable(orderItems).ExecuteCommandAsync();
            if (orderLinks.Count > 0) await db.Insertable(orderLinks).ExecuteCommandAsync();
            await db.Insertable(new ErpInquiryPurchaseOrderGeneration
            {
                CommandId = input.CommandId,
                InquiryId = inquiryId,
                AwardRevision = awardCommand.ResultRevision,
                CreatedBy = userId,
                CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(generationOrders).ExecuteCommandAsync();

            unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
                orgId, DashboardScreenCodes.SupplyChain, "erp.inquiry.purchase-orders.generated", cancellationToken));
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }

        return new ErpInquiryPurchaseOrderGenerationResultDto
        {
            InquiryId = inquiryId,
            AwardRevision = awardCommand.ResultRevision,
            Replayed = false,
            Orders = resultOrders
        };
    }

    public async Task<List<ErpGeneratedPurchaseOrderDto>> GetGeneratedOrdersAsync(
        Guid orgId,
        Guid inquiryId,
        int awardRevision)
    {
        var generation = await db.Queryable<ErpInquiryPurchaseOrderGeneration>()
            .Where(x => x.InquiryId == inquiryId && x.AwardRevision == awardRevision)
            .FirstAsync();
        return generation == null ? [] : await LoadOrdersAsync(orgId, generation.CommandId);
    }

    public async Task<ErpGeneratedPurchaseOrderBatchSubmitResultDto> SubmitGeneratedAsync(
        Guid orgId,
        Guid userId,
        Guid inquiryId,
        SubmitGeneratedErpPurchaseOrdersInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("批量提交命令标识不能为空。");

        var inquiry = await db.Queryable<ErpInquiry>()
            .Where(x => x.OrgId == orgId && x.Id == inquiryId && x.Status == "PUBLISHED")
            .FirstAsync() ?? throw new UserFriendlyException("询价单不存在或当前状态不能提交采购订单。");
        if (inquiry.Revision != input.ExpectedRevision)
            throw new UserFriendlyException("询价单或定标结果已更新，请重新加载后再提交采购订单。");

        var generation = await db.Queryable<ErpInquiryPurchaseOrderGeneration>()
            .Where(x => x.InquiryId == inquiryId && x.AwardRevision == input.ExpectedRevision)
            .FirstAsync() ?? throw new UserFriendlyException("当前定标版本尚未生成采购订单。");
        var refs = await db.Queryable<ErpInquiryPurchaseOrderGenerationOrder>()
            .Where(x => x.CommandId == generation.CommandId)
            .OrderBy(x => x.Sort)
            .ToListAsync();
        if (refs.Count == 0) throw new UserFriendlyException("当前定标版本没有可提交的采购订单。");

        var orderIds = refs.Select(x => x.OrderId).ToList();
        var orders = await db.Queryable<ErpPurchaseOrder>()
            .Where(x => x.OrgId == orgId && orderIds.Contains(x.Id))
            .ToListAsync();
        if (orders.Count != orderIds.Count)
            throw new UserFriendlyException("生成的采购订单已缺失，请到采购订单页面核对后处理。");
        var itemCounts = await db.Queryable<ErpPurchaseOrderItem>()
            .Where(x => orderIds.Contains(x.OrderId))
            .GroupBy(x => x.OrderId)
            .Select(x => new { OrderId = x.OrderId, Count = SqlFunc.AggregateCount(x.Id) })
            .ToListAsync();
        var orderMap = orders.ToDictionary(x => x.Id);
        var itemCountMap = itemCounts.ToDictionary(x => x.OrderId, x => x.Count);
        var result = new ErpGeneratedPurchaseOrderBatchSubmitResultDto
        {
            InquiryId = inquiryId,
            AwardRevision = input.ExpectedRevision
        };

        foreach (var reference in refs)
        {
            var order = orderMap[reference.OrderId];
            var item = new ErpGeneratedPurchaseOrderSubmitItemDto
            {
                Id = order.Id,
                OrderNo = order.OrderNo,
                Status = order.Status
            };
            result.Orders.Add(item);

            if (order.Status != "DRAFT")
            {
                item.Result = "SKIPPED";
                item.Message = order.Status == "PENDING_APPROVAL" || order.Status == "OPEN"
                    ? "采购订单已提交审批，无需重复提交。"
                    : $"采购订单当前状态为 {order.Status}，请单独打开处理。";
                result.SkippedCount++;
                continue;
            }
            if (order.Revision != 0)
            {
                item.Result = "SKIPPED";
                item.Message = "采购订单生成后已被修改，请单独打开确认后提交。";
                result.SkippedCount++;
                continue;
            }
            if (!itemCountMap.TryGetValue(order.Id, out var itemCount) || itemCount == 0)
            {
                item.Result = "FAILED";
                item.Message = "采购订单明细为空，不能提交审批。";
                result.FailedCount++;
                continue;
            }

            try
            {
                var workflow = await workflowRuntime.StartBusinessAsync(new StartWorkflowBusinessInput
                {
                    BizType = "erp.purchase.order",
                    BizId = order.Id.ToString(),
                    StarterId = userId,
                    OrganizationId = orgId,
                    CommandId = BuildChildCommandId(input.CommandId, order.Id)
                });
                item.Result = "SUBMITTED";
                item.Message = workflow.Replayed ? "该采购订单已提交审批。" : "已提交审批。";
                item.WorkflowInstanceId = workflow.InstanceId;
                item.WorkflowInstanceNo = workflow.InstanceNo;
                result.SubmittedCount++;
            }
            catch (UserFriendlyException ex)
            {
                item.Result = "FAILED";
                item.Message = ex.Message;
                result.FailedCount++;
            }
        }

        return result;
    }

    private async Task<ErpInquiryPurchaseOrderGenerationResultDto> LoadResultAsync(
        Guid orgId,
        ErpInquiryPurchaseOrderGeneration generation,
        bool replayed)
    {
        var result = await LoadOrdersAsync(orgId, generation.CommandId);
        return new ErpInquiryPurchaseOrderGenerationResultDto
        {
            InquiryId = generation.InquiryId,
            AwardRevision = generation.AwardRevision,
            Replayed = replayed,
            Orders = result
        };
    }

    private async Task<List<ErpGeneratedPurchaseOrderDto>> LoadOrdersAsync(Guid orgId, Guid commandId)
    {
        var refs = await db.Queryable<ErpInquiryPurchaseOrderGenerationOrder>()
            .Where(x => x.CommandId == commandId)
            .OrderBy(x => x.Sort)
            .ToListAsync();
        var orderIds = refs.Select(x => x.OrderId).ToList();
        var orders = orderIds.Count == 0 ? [] : await db.Queryable<ErpPurchaseOrder>()
            .Where(x => x.OrgId == orgId && orderIds.Contains(x.Id))
            .ToListAsync();
        var items = orderIds.Count == 0 ? [] : await db.Queryable<ErpPurchaseOrderItem>()
            .Where(x => orderIds.Contains(x.OrderId))
            .ToListAsync();
        var currencyIds = orders.Select(x => x.CurrencyId).Distinct().ToList();
        var currencies = currencyIds.Count == 0 ? [] : await db.Queryable<ErpCurrency>()
            .Where(x => currencyIds.Contains(x.Id))
            .ToListAsync();
        var orderMap = orders.ToDictionary(x => x.Id);
        var itemMap = items.GroupBy(x => x.OrderId).ToDictionary(x => x.Key, x => x.ToList());
        var currencyMap = currencies.ToDictionary(x => x.Id, x => x.Code);
        var result = new List<ErpGeneratedPurchaseOrderDto>();

        foreach (var reference in refs)
        {
            if (!orderMap.TryGetValue(reference.OrderId, out var order)) continue;
            var orderLines = itemMap.GetValueOrDefault(order.Id, []);
            result.Add(new ErpGeneratedPurchaseOrderDto
            {
                Id = order.Id,
                OrderNo = order.OrderNo,
                SupplierId = order.SupplierId,
                SupplierName = order.SupplierName,
                CurrencyId = order.CurrencyId,
                CurrencyCode = currencyMap.GetValueOrDefault(order.CurrencyId, string.Empty),
                Status = order.Status,
                Revision = order.Revision,
                ItemCount = orderLines.Count,
                TotalAmount = orderLines.Sum(x => x.OrderedQty * x.UnitPrice)
            });
        }
        return result;
    }

    private static Guid BuildChildCommandId(Guid commandId, Guid orderId)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes($"{commandId:N}:{orderId:N}"));
        return new Guid(bytes.AsSpan(0, 16));
    }

    private static Dictionary<Guid, List<RequestSourceBalance>> BuildSourceBalances(
        IReadOnlyCollection<ErpInquiryItem> inquiryItems,
        IReadOnlyCollection<ErpInquiryItemLink> sourceLinks)
    {
        var linkMap = sourceLinks.GroupBy(x => x.TargetItemId).ToDictionary(x => x.Key, x => x.ToList());
        var result = new Dictionary<Guid, List<RequestSourceBalance>>();
        foreach (var item in inquiryItems)
        {
            if (item.SourceRequestItemId.HasValue)
            {
                result[item.Id] = [new RequestSourceBalance(item.SourceRequestItemId.Value, item.Quantity)];
            }
            else if (linkMap.TryGetValue(item.Id, out var links))
            {
                result[item.Id] = links.OrderBy(x => x.SourceRequestItemId)
                    .Select(x => new RequestSourceBalance(x.SourceRequestItemId, x.RelatedQty))
                    .ToList();
            }
            else
            {
                result[item.Id] = [];
            }
        }
        return result;
    }

    private static void ValidateSourceBalances(
        IReadOnlyCollection<ErpInquiryItem> inquiryItems,
        IReadOnlyDictionary<Guid, List<RequestSourceBalance>> sourceBalanceMap,
        IReadOnlyDictionary<Guid, ErpPurchaseRequestItem> requestItemMap,
        IReadOnlyDictionary<Guid, ErpMaterial> materialMap)
    {
        foreach (var item in inquiryItems)
        {
            var balances = sourceBalanceMap[item.Id];
            if (balances.Count == 0) continue;
            if (balances.Sum(x => x.Remaining) != item.Quantity)
                throw new UserFriendlyException($"询价第 {item.LineNo} 行的请购来源数量已不一致。");
            foreach (var balance in balances)
            {
                if (!requestItemMap.TryGetValue(balance.RequestItemId, out var source) ||
                    source.MaterialId != item.MaterialId || source.UomId != materialMap[item.MaterialId].BaseUomId)
                    throw new UserFriendlyException($"询价第 {item.LineNo} 行的请购来源物料或单位已变化。");
            }
        }
    }

    private static Dictionary<Guid, List<ErpRequestAllocationInput>> AllocateRequestSources(
        IReadOnlyCollection<ErpInquiryItem> inquiryItems,
        IReadOnlyCollection<ErpInquiryAward> awards,
        IReadOnlyDictionary<Guid, List<RequestSourceBalance>> sourceBalanceMap,
        IReadOnlyDictionary<Guid, ErpSupplier> supplierMap)
    {
        var lineMap = inquiryItems.ToDictionary(x => x.Id, x => x.LineNo);
        var result = new Dictionary<Guid, List<ErpRequestAllocationInput>>();
        foreach (var award in awards
                     .OrderBy(x => lineMap[x.InquiryItemId])
                     .ThenBy(x => supplierMap[x.SupplierId].Code)
                     .ThenBy(x => x.QuotationItemId))
        {
            var allocations = new List<ErpRequestAllocationInput>();
            var balances = sourceBalanceMap[award.InquiryItemId];
            var remaining = award.AwardedQty;
            foreach (var balance in balances)
            {
                if (remaining <= 0) break;
                if (balance.Remaining <= 0) continue;
                var quantity = Math.Min(balance.Remaining, remaining);
                allocations.Add(new ErpRequestAllocationInput
                {
                    RequestItemId = balance.RequestItemId,
                    Quantity = quantity
                });
                balance.Remaining -= quantity;
                remaining -= quantity;
            }
            if (remaining > 0 && balances.Count > 0)
                throw new UserFriendlyException("定标数量超过询价可分配的请购来源数量。");
            result[award.Id] = allocations;
        }
        return result;
    }

    private static void ValidateRequestAvailability(
        IReadOnlyDictionary<Guid, List<ErpRequestAllocationInput>> awardAllocations,
        IReadOnlyDictionary<Guid, ErpPurchaseRequestItem> requestItemMap)
    {
        var quantities = awardAllocations.Values.SelectMany(x => x)
            .GroupBy(x => x.RequestItemId)
            .ToDictionary(x => x.Key, x => x.Sum(y => y.Quantity));
        foreach (var allocation in quantities)
        {
            var source = requestItemMap[allocation.Key];
            if (source.OrderedQty + allocation.Value > source.Quantity)
                throw new UserFriendlyException("请购来源可下单数量已变化，请刷新后重新生成采购订单。");
        }
    }

    private sealed class RequestSourceBalance(Guid requestItemId, decimal remaining)
    {
        public Guid RequestItemId { get; } = requestItemId;
        public decimal Remaining { get; set; } = remaining;
    }
}
