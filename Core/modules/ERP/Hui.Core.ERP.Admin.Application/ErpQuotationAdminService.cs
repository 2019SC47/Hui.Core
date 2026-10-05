using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Dashboard;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpQuotationAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IDashboardChangeNotifier dashboardNotifier) : ITransientDependency
{
    public async Task<PageResult<ErpDocumentListDto>> GetListAsync(Guid orgId, Guid inquiryId, ErpDocumentQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var status = input.Status?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpSupplierQuotation>()
            .LeftJoin<ErpSupplier>((quotation, supplier) => quotation.SupplierId == supplier.Id)
            .Where((quotation, supplier) => quotation.OrgId == orgId && quotation.InquiryId == inquiryId)
            .WhereIF(!string.IsNullOrEmpty(keyword), (quotation, supplier) => quotation.QuotationNo.Contains(keyword!))
            .WhereIF(!string.IsNullOrEmpty(status), (quotation, supplier) => quotation.Status == status)
            .OrderBy((quotation, supplier) => quotation.SupplierId)
            .OrderBy((quotation, supplier) => quotation.VersionNo, OrderByType.Desc)
            .Select((quotation, supplier) => new ErpDocumentListDto { Id = quotation.Id, DocumentNo = quotation.QuotationNo,
                Status = quotation.Status, SupplierId = quotation.SupplierId,
                SupplierCode = supplier.Code, SupplierName = supplier.Name, VersionNo = quotation.VersionNo,
                CreatedAt = quotation.CreatedAt, Revision = quotation.Revision })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ErpDocumentListDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<ErpQuotationDetailDto?> GetAsync(Guid orgId, Guid id)
    {
        var header = await db.Queryable<ErpSupplierQuotation>()
            .Where(x => x.OrgId == orgId && x.Id == id).FirstAsync();
        if (header == null) return null;
        var items = await db.Queryable<ErpSupplierQuotationItem>().Where(x => x.QuotationId == id)
            .OrderBy(x => x.InquiryItemId)
            .Select(x => new ErpQuotationItemDto { Id = x.Id, InquiryItemId = x.InquiryItemId,
                Quantity = x.Quantity, UnitPrice = x.UnitPrice, TaxRate = x.TaxRate,
                DeliveryDate = x.DeliveryDate, Remark = x.Remark }).ToListAsync();
        var supplier = await db.Queryable<ErpSupplier>().Where(x => x.OrgId == orgId && x.Id == header.SupplierId).FirstAsync();
        var currency = await db.Queryable<ErpCurrency>().Where(x => x.Id == header.CurrencyId).FirstAsync();
        return new ErpQuotationDetailDto { Id = id, QuotationNo = header.QuotationNo,
            InquiryId = header.InquiryId, SupplierId = header.SupplierId,
            SupplierCode = supplier?.Code ?? string.Empty, SupplierName = supplier?.Name ?? string.Empty,
            VersionNo = header.VersionNo, Source = header.Source, SupersedesId = header.SupersedesId,
            CurrencyId = header.CurrencyId, CurrencyCode = currency?.Code ?? string.Empty, CurrencyName = currency?.Name ?? string.Empty,
            ValidUntil = header.ValidUntil,
            Status = header.Status, Revision = header.Revision, SubmittedAt = header.SubmittedAt,
            SubmittedBy = header.SubmittedBy, Items = items };
    }

    public async Task<Guid> SaveAsync(Guid orgId, Guid userId, SaveErpQuotationInput input)
    {
        if (input.Items.Count == 0 || input.Items.Any(x => x.Quantity <= 0 || x.UnitPrice < 0 || x.TaxRate is < 0 or > 1) ||
            input.Items.Select(x => x.InquiryItemId).Distinct().Count() != input.Items.Count)
            throw new UserFriendlyException("报价明细数量、价格、税率或询价行重复不合法。");
        var inquiry = await db.Queryable<ErpInquiry>()
            .Where(x => x.OrgId == orgId && x.Id == input.InquiryId && x.Status == "PUBLISHED").FirstAsync();
        if (inquiry == null) throw new UserFriendlyException("询价单尚未发布或已关闭。");
        if (await db.Queryable<ErpInquiryAwardCommand>().AnyAsync(x => x.InquiryId == input.InquiryId))
            throw new UserFriendlyException("询价单已开始定标，不能新增或修改报价。");
        if (inquiry.QuoteDeadlineAt.HasValue && inquiry.QuoteDeadlineAt <= DateTime.UtcNow)
            throw new UserFriendlyException("询价已超过报价截止时间。");
        if (!await db.Queryable<ErpSupplier>().AnyAsync(x => x.OrgId == orgId && x.Id == input.SupplierId && x.Enabled))
            throw new UserFriendlyException("供应商不在当前组织或已停用。");
        if (!await db.Queryable<ErpInquirySupplier>().AnyAsync(x => x.InquiryId == input.InquiryId &&
                x.SupplierId == input.SupplierId && x.ResponseStatus != "DECLINED" && x.ResponseStatus != "CLOSED"))
            throw new UserFriendlyException("该供应商未被当前询价邀请或邀请已关闭。");
        if (!await db.Queryable<ErpCurrency>().AnyAsync(x => x.Id == input.CurrencyId && x.Enabled))
            throw new UserFriendlyException("币种不存在或已停用。");
        var inquiryItemIds = input.Items.Select(x => x.InquiryItemId).ToList();
        var inquiryItems = await db.Queryable<ErpInquiryItem>()
            .Where(x => x.InquiryId == input.InquiryId && inquiryItemIds.Contains(x.Id)).ToListAsync();
        if (inquiryItems.Count != inquiryItemIds.Count) throw new UserFriendlyException("报价引用的询价明细不存在。");
        var inquiryItemMap = inquiryItems.ToDictionary(x => x.Id);
        if (input.Items.Any(x => x.Quantity > inquiryItemMap[x.InquiryItemId].Quantity))
            throw new UserFriendlyException("报价数量不能超过询价数量。");
        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        var validUntil = input.ValidUntil?.Date;
        var quotationNo = $"QT{now:yyyyMMdd}{id.ToString("N")[16..]}";
        var items = input.Items.Select(x => new ErpSupplierQuotationItem { Id = IdGenerator.New(),
            QuotationId = id, InquiryItemId = x.InquiryItemId, Quantity = x.Quantity,
            UnitPrice = x.UnitPrice, TaxRate = x.TaxRate, DeliveryDate = x.DeliveryDate?.Date,
            Remark = string.IsNullOrWhiteSpace(x.Remark) ? null : x.Remark.Trim() }).ToList();
        await unitOfWork.BeginAsync();
        try
        {
            if (input.Id.HasValue)
            {
                var header = await db.Queryable<ErpSupplierQuotation>()
                    .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT").FirstAsync();
                if (header == null) throw new UserFriendlyException("报价单不存在或已提交。");
                if (input.Revision.HasValue && header.Revision != input.Revision.Value)
                    throw new UserFriendlyException("报价单已被其他人修改，请刷新后重试。");
                if (header.InquiryId != input.InquiryId || header.SupplierId != input.SupplierId)
                    throw new UserFriendlyException("报价单不能更换询价单或供应商。");
                var oldItemIds = await db.Queryable<ErpSupplierQuotationItem>()
                    .Where(x => x.QuotationId == id).Select(x => x.Id).ToListAsync();
                if (oldItemIds.Count > 0 && await db.Queryable<ErpPurchaseOrderItem>()
                        .AnyAsync(x => x.QuotationItemId != null && oldItemIds.Contains(x.QuotationItemId.Value)))
                    throw new UserFriendlyException("报价已被订单引用，不能改写明细。");
                quotationNo = header.QuotationNo;
                var changed = await db.Updateable<ErpSupplierQuotation>().SetColumns(x => new ErpSupplierQuotation {
                    CurrencyId = input.CurrencyId, ValidUntil = validUntil,
                    Revision = header.Revision + 1, UpdatedAt = now })
                    .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT" && x.Revision == header.Revision)
                    .ExecuteCommandAsync();
                if (changed == 0) throw new UserFriendlyException("报价单已被其他人修改，请刷新后重试。");
                await db.Deleteable<ErpSupplierQuotationItem>().Where(x => x.QuotationId == id).ExecuteCommandAsync();
            }
            else
            {
                if (await db.Queryable<ErpSupplierQuotation>()
                        .AnyAsync(x => x.InquiryId == input.InquiryId && x.SupplierId == input.SupplierId && x.Status == "DRAFT"))
                    throw new UserFriendlyException("该供应商对当前询价已有草稿报价。");
                var previous = await db.Queryable<ErpSupplierQuotation>()
                    .Where(x => x.InquiryId == input.InquiryId && x.SupplierId == input.SupplierId)
                    .OrderBy(x => x.VersionNo, OrderByType.Desc).FirstAsync();
                var versionNo = previous?.VersionNo + 1 ?? 1;
                await db.Insertable(new ErpSupplierQuotation { Id = id, OrgId = orgId,
                    QuotationNo = quotationNo, InquiryId = input.InquiryId, SupplierId = input.SupplierId,
                    VersionNo = versionNo, Source = "internal", SupersedesId = previous?.Id,
                    CurrencyId = input.CurrencyId, ValidUntil = input.ValidUntil?.Date,
                    Status = "DRAFT", Revision = 0, EnteredBy = userId, CreatedAt = now }).ExecuteCommandAsync();
            }
            await db.Insertable(items).ExecuteCommandAsync();
            unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
                orgId, DashboardScreenCodes.SupplyChain, "erp.quotation.saved", cancellationToken));
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task SubmitAsync(Guid orgId, Guid userId, Guid id, SubmitErpQuotationInput? input)
    {
        await unitOfWork.BeginAsync();
        try
        {
            var quotation = await db.Queryable<ErpSupplierQuotation>()
                .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT").FirstAsync();
            if (quotation == null) throw new UserFriendlyException("报价单不存在或已提交。");
            if (input?.Revision.HasValue == true && quotation.Revision != input.Revision.Value)
                throw new UserFriendlyException("报价单已被其他人修改，请刷新后重试。");
            var now = DateTime.UtcNow;
            if (quotation.ValidUntil.HasValue && quotation.ValidUntil.Value.Date < now.Date)
                throw new UserFriendlyException("报价有效期已过。");
            if (!await db.Queryable<ErpInquiry>()
                    .AnyAsync(x => x.OrgId == orgId && x.Id == quotation.InquiryId && x.Status == "PUBLISHED" &&
                        (x.QuoteDeadlineAt == null || x.QuoteDeadlineAt >= now)))
                throw new UserFriendlyException("询价单尚未发布或已关闭。");
            if (!await db.Queryable<ErpInquirySupplier>().AnyAsync(x => x.InquiryId == quotation.InquiryId &&
                    x.SupplierId == quotation.SupplierId && x.ResponseStatus != "DECLINED" && x.ResponseStatus != "CLOSED"))
                throw new UserFriendlyException("供应商邀请已关闭，不能提交报价。");
            if (await db.Queryable<ErpInquiryAwardCommand>().AnyAsync(x => x.InquiryId == quotation.InquiryId))
                throw new UserFriendlyException("询价单已开始定标，不能再提交新报价版本。");
            if (!await db.Queryable<ErpSupplierQuotationItem>().AnyAsync(x => x.QuotationId == id))
                throw new UserFriendlyException("报价单缺少明细。");
            var changed = await db.Updateable<ErpSupplierQuotation>()
                .SetColumns(x => new ErpSupplierQuotation { Status = "SUBMITTED", SubmittedAt = now,
                    SubmittedBy = userId, Revision = quotation.Revision + 1, UpdatedAt = now })
                .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT" && x.Revision == quotation.Revision)
                .ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("报价单已由其他人提交。");
            await db.Updateable<ErpSupplierQuotation>()
                .SetColumns(x => new ErpSupplierQuotation { Status = "SUPERSEDED", UpdatedAt = now })
                .Where(x => x.OrgId == orgId && x.InquiryId == quotation.InquiryId &&
                    x.SupplierId == quotation.SupplierId && x.Id != quotation.Id && x.Status == "SUBMITTED")
                .ExecuteCommandAsync();
            await db.Updateable<ErpInquirySupplier>()
                .SetColumns(x => new ErpInquirySupplier { ResponseStatus = "RESPONDED", RespondedAt = now, UpdatedAt = now })
                .Where(x => x.InquiryId == quotation.InquiryId && x.SupplierId == quotation.SupplierId &&
                    x.ResponseStatus == "INVITED")
                .ExecuteCommandAsync();
            unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
                orgId, DashboardScreenCodes.SupplyChain, "erp.quotation.submitted", cancellationToken));
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
