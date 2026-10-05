using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.System.Dashboard;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpInquiryAwardAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IDashboardChangeNotifier dashboardNotifier,
    ErpInquiryPurchaseOrderGenerationService generationService) : ITransientDependency
{
    public async Task<ErpInquiryComparisonDto?> GetComparisonAsync(Guid orgId, Guid inquiryId)
    {
        var inquiry = await db.Queryable<ErpInquiry>()
            .Where(x => x.OrgId == orgId && x.Id == inquiryId)
            .FirstAsync();
        if (inquiry == null) return null;

        var inquiryItems = await db.Queryable<ErpInquiryItem>()
            .Where(x => x.InquiryId == inquiryId)
            .OrderBy(x => x.LineNo)
            .ToListAsync();
        var materialIds = inquiryItems.Select(x => x.MaterialId).Distinct().ToList();
        var materials = materialIds.Count == 0 ? [] : await db.Queryable<ErpMaterial>()
            .Where(x => x.OrgId == orgId && materialIds.Contains(x.Id))
            .Select(x => new { x.Id, x.Code, x.Name })
            .ToListAsync();
        var materialMap = materials.ToDictionary(x => x.Id);

        var suppliers = await db.Queryable<ErpInquirySupplier>()
            .LeftJoin<ErpSupplier>((invitation, supplier) => invitation.SupplierId == supplier.Id)
            .Where((invitation, supplier) => invitation.InquiryId == inquiryId && supplier.OrgId == orgId)
            .OrderBy((invitation, supplier) => supplier.Name)
            .Select((invitation, supplier) => new ErpInquiryComparisonSupplierDto
            {
                SupplierId = invitation.SupplierId,
                SupplierCode = supplier.Code,
                SupplierName = supplier.Name,
                ResponseStatus = invitation.ResponseStatus
            })
            .ToListAsync();

        var quotationHeaders = await db.Queryable<ErpSupplierQuotation>()
            .Where(x => x.OrgId == orgId && x.InquiryId == inquiryId && x.Status == "SUBMITTED")
            .ToListAsync();
        var quotationIds = quotationHeaders.Select(x => x.Id).ToList();
        var quotationItems = quotationIds.Count == 0 ? [] : await db.Queryable<ErpSupplierQuotationItem>()
            .Where(x => quotationIds.Contains(x.QuotationId))
            .ToListAsync();
        var supplierIds = quotationHeaders.Select(x => x.SupplierId).Distinct().ToList();
        var supplierNames = supplierIds.Count == 0 ? [] : await db.Queryable<ErpSupplier>()
            .Where(x => x.OrgId == orgId && supplierIds.Contains(x.Id))
            .Select(x => new { x.Id, x.Name })
            .ToListAsync();
        var supplierNameMap = supplierNames.ToDictionary(x => x.Id, x => x.Name);
        var currencyIds = quotationHeaders.Select(x => x.CurrencyId).Distinct().ToList();
        var currencies = currencyIds.Count == 0 ? [] : await db.Queryable<ErpCurrency>()
            .Where(x => currencyIds.Contains(x.Id))
            .Select(x => new { x.Id, x.Code })
            .ToListAsync();
        var currencyMap = currencies.ToDictionary(x => x.Id, x => x.Code);
        var quotationMap = quotationHeaders.ToDictionary(x => x.Id);

        var latestCommand = await db.Queryable<ErpInquiryAwardCommand>()
            .Where(x => x.InquiryId == inquiryId)
            .OrderBy(x => x.ResultRevision, OrderByType.Desc)
            .FirstAsync();
        var awards = latestCommand == null ? [] : await db.Queryable<ErpInquiryAward>()
            .Where(x => x.InquiryId == inquiryId && x.AwardRevision == latestCommand.ResultRevision)
            .ToListAsync();
        var awardQuoteItemMap = awards.GroupBy(x => x.QuotationItemId)
            .ToDictionary(x => x.Key, x => x.Sum(y => y.AwardedQty));
        var awardItemMap = awards.GroupBy(x => x.InquiryItemId)
            .ToDictionary(x => x.Key, x => x.Sum(y => y.AwardedQty));
        var generatedOrders = latestCommand == null
            ? []
            : await generationService.GetGeneratedOrdersAsync(orgId, inquiryId, latestCommand.ResultRevision);

        var currentAwardQuoteItemIds = awards.Select(x => x.QuotationItemId).Distinct().ToList();
        var awardLocked = currentAwardQuoteItemIds.Count > 0 && await db.Queryable<ErpPurchaseOrderItem>()
            .AnyAsync(x => x.QuotationItemId != null && currentAwardQuoteItemIds.Contains(x.QuotationItemId.Value));

        var quoteMap = quotationItems.GroupBy(x => x.InquiryItemId)
            .ToDictionary(x => x.Key, x => x.Select(item =>
            {
                var header = quotationMap[item.QuotationId];
                return new ErpInquiryComparisonQuoteDto
                {
                    QuotationId = header.Id,
                    QuotationItemId = item.Id,
                    SupplierId = header.SupplierId,
                    SupplierName = supplierNameMap.GetValueOrDefault(header.SupplierId, string.Empty),
                    VersionNo = header.VersionNo,
                    CurrencyId = header.CurrencyId,
                    CurrencyCode = currencyMap.GetValueOrDefault(header.CurrencyId, string.Empty),
                    Quantity = item.Quantity,
                    UnitPrice = item.UnitPrice,
                    TaxRate = item.TaxRate,
                    DeliveryDate = item.DeliveryDate,
                    SubmittedAt = header.SubmittedAt,
                    AwardedQty = awardQuoteItemMap.GetValueOrDefault(item.Id)
                };
            }).OrderBy(x => x.SupplierName).ToList());

        var items = inquiryItems.Select(item =>
        {
            materialMap.TryGetValue(item.MaterialId, out var material);
            return new ErpInquiryComparisonItemDto
            {
                InquiryItemId = item.Id,
                LineNo = item.LineNo,
                MaterialId = item.MaterialId,
                MaterialCode = material?.Code ?? string.Empty,
                MaterialName = material?.Name ?? string.Empty,
                UomId = item.UomId,
                Quantity = item.Quantity,
                RequiredDate = item.RequiredDate,
                AwardedQty = awardItemMap.GetValueOrDefault(item.Id),
                Quotes = quoteMap.GetValueOrDefault(item.Id, [])
            };
        }).ToList();

        var awardStatus = awards.Count == 0 ? "NONE" :
            items.Count > 0 && items.All(x => Math.Abs(x.Quantity - x.AwardedQty) < 0.0001m) ? "COMPLETE" : "PARTIAL";
        var actions = new List<string>();
        if (inquiry.Status == "PUBLISHED" && quotationItems.Count > 0)
        {
            actions.Add("compare");
            if (!awardLocked) actions.Add("award");
            if (!awardLocked && awardStatus == "COMPLETE") actions.Add("generatePurchaseOrders");
            if (generatedOrders.Any(x => x.Status == "DRAFT" && x.Revision == 0))
                actions.Add("submitGeneratedPurchaseOrders");
        }

        return new ErpInquiryComparisonDto
        {
            InquiryId = inquiry.Id,
            InquiryNo = inquiry.InquiryNo,
            Revision = inquiry.Revision,
            Status = inquiry.Status,
            AwardStatus = awardStatus,
            AwardStarted = latestCommand != null,
            AwardLocked = awardLocked,
            AllowedActions = actions,
            Suppliers = suppliers,
            Items = items,
            GeneratedPurchaseOrders = generatedOrders
        };
    }

    public async Task<int> SaveAwardsAsync(Guid orgId, Guid userId, Guid inquiryId, SaveErpInquiryAwardsInput input)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException("定标命令标识不能为空。");
        if (input.Items.Any(x => x.InquiryItemId == Guid.Empty || x.QuotationItemId == Guid.Empty || x.AwardedQty <= 0))
            throw new UserFriendlyException("定标明细不完整或中标数量不合法。");
        if (input.Items.Select(x => x.QuotationItemId).Distinct().Count() != input.Items.Count)
            throw new UserFriendlyException("同一报价行不能重复定标。");

        var payloadHash = BuildPayloadHash(input);
        var replay = await db.Queryable<ErpInquiryAwardCommand>()
            .Where(x => x.CommandId == input.CommandId)
            .FirstAsync();
        if (replay != null)
        {
            if (replay.InquiryId != inquiryId || replay.SourceRevision != input.ExpectedRevision || replay.PayloadHash != payloadHash)
                throw new UserFriendlyException("命令ID已用于其他定标内容。");
            return replay.ResultRevision;
        }

        await unitOfWork.BeginAsync();
        try
        {
            var inquiry = await db.Queryable<ErpInquiry>()
                .Where(x => x.OrgId == orgId && x.Id == inquiryId && x.Status == "PUBLISHED")
                .FirstAsync();
            if (inquiry == null) throw new UserFriendlyException("询价单不存在或当前状态不能定标。");
            if (inquiry.Revision != input.ExpectedRevision)
                throw new UserFriendlyException("询价单已被其他人修改，请重新加载比价结果。");

            var allQuotationHeaders = await db.Queryable<ErpSupplierQuotation>()
                .Where(x => x.OrgId == orgId && x.InquiryId == inquiryId)
                .ToListAsync();
            var allQuotationIds = allQuotationHeaders.Select(x => x.Id).ToList();
            var allQuotationItems = allQuotationIds.Count == 0 ? [] : await db.Queryable<ErpSupplierQuotationItem>()
                .Where(x => allQuotationIds.Contains(x.QuotationId))
                .ToListAsync();
            var allQuotationItemIds = allQuotationItems.Select(x => x.Id).ToList();
            if (allQuotationItemIds.Count > 0 && await db.Queryable<ErpPurchaseOrderItem>()
                    .AnyAsync(x => x.QuotationItemId != null && allQuotationItemIds.Contains(x.QuotationItemId.Value)))
                throw new UserFriendlyException("该询价已生成下游采购订单，不能重新定标。");

            var inquiryItems = await db.Queryable<ErpInquiryItem>()
                .Where(x => x.InquiryId == inquiryId)
                .ToListAsync();
            var inquiryItemMap = inquiryItems.ToDictionary(x => x.Id);
            if (input.Items.Any(x => !inquiryItemMap.ContainsKey(x.InquiryItemId)))
                throw new UserFriendlyException("定标引用的询价明细不存在。");

            var selectedQuotationItemIds = input.Items.Select(x => x.QuotationItemId).Distinct().ToList();
            var selectedQuotationItems = selectedQuotationItemIds.Count == 0 ? [] : allQuotationItems
                .Where(x => selectedQuotationItemIds.Contains(x.Id))
                .ToList();
            if (selectedQuotationItems.Count != selectedQuotationItemIds.Count)
                throw new UserFriendlyException("定标引用的报价明细不存在。");
            var selectedQuotationItemMap = selectedQuotationItems.ToDictionary(x => x.Id);
            var headerMap = allQuotationHeaders.ToDictionary(x => x.Id);

            foreach (var award in input.Items)
            {
                var quoteItem = selectedQuotationItemMap[award.QuotationItemId];
                if (!headerMap.TryGetValue(quoteItem.QuotationId, out var quote) || quote.Status != "SUBMITTED")
                    throw new UserFriendlyException("只能定标当前有效的已提交报价版本。");
                if (quoteItem.InquiryItemId != award.InquiryItemId)
                    throw new UserFriendlyException("报价行与询价行不匹配。");
                if (award.AwardedQty > quoteItem.Quantity)
                    throw new UserFriendlyException("中标数量不能超过该报价行数量。");
            }

            foreach (var group in input.Items.GroupBy(x => x.InquiryItemId))
            {
                var inquiryItem = inquiryItemMap[group.Key];
                if (group.Sum(x => x.AwardedQty) > inquiryItem.Quantity)
                    throw new UserFriendlyException($"询价第 {inquiryItem.LineNo} 行中标数量超过询价数量。");
            }

            var now = DateTime.UtcNow;
            var resultRevision = inquiry.Revision + 1;
            var awards = input.Items.Select(x =>
            {
                var quoteItem = selectedQuotationItemMap[x.QuotationItemId];
                var quote = headerMap[quoteItem.QuotationId];
                return new ErpInquiryAward
                {
                    Id = IdGenerator.New(),
                    InquiryId = inquiryId,
                    AwardRevision = resultRevision,
                    InquiryItemId = x.InquiryItemId,
                    QuotationId = quote.Id,
                    QuotationItemId = quoteItem.Id,
                    SupplierId = quote.SupplierId,
                    CurrencyId = quote.CurrencyId,
                    AwardedQty = x.AwardedQty,
                    UnitPrice = quoteItem.UnitPrice,
                    TaxRate = quoteItem.TaxRate,
                    DeliveryDate = quoteItem.DeliveryDate,
                    CreatedBy = userId,
                    CreatedAt = now
                };
            }).ToList();

            var changed = await db.Updateable<ErpInquiry>()
                .SetColumns(x => new ErpInquiry { Revision = inquiry.Revision + 1, UpdatedAt = now })
                .Where(x => x.OrgId == orgId && x.Id == inquiryId && x.Status == "PUBLISHED" && x.Revision == inquiry.Revision)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("询价单已被其他人修改，请重新加载比价结果。");
            if (awards.Count > 0) await db.Insertable(awards).ExecuteCommandAsync();
            await db.Insertable(new ErpInquiryAwardCommand
            {
                CommandId = input.CommandId,
                InquiryId = inquiryId,
                SourceRevision = input.ExpectedRevision,
                ResultRevision = resultRevision,
                PayloadHash = payloadHash,
                CreatedBy = userId,
                CreatedAt = now
            }).ExecuteCommandAsync();

            unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
                orgId, DashboardScreenCodes.SupplyChain, "erp.inquiry.awarded", cancellationToken));
            await unitOfWork.CommitAsync();
            return resultRevision;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private static string BuildPayloadHash(SaveErpInquiryAwardsInput input)
    {
        var payload = string.Join('|', input.Items
            .OrderBy(x => x.InquiryItemId)
            .ThenBy(x => x.QuotationItemId)
            .Select(x => $"{x.InquiryItemId:N}:{x.QuotationItemId:N}:{x.AwardedQty.ToString("0.####", CultureInfo.InvariantCulture)}"));
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(payload)));
    }
}
