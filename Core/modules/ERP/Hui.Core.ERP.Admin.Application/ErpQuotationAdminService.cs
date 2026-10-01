using Hui.Core.ERP.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpQuotationAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<ErpDocumentListDto>> GetListAsync(Guid orgId, Guid inquiryId, ErpDocumentQuery input)
    {
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpSupplierQuotation>()
            .LeftJoin<ErpSupplier>((quotation, supplier) => quotation.SupplierId == supplier.Id)
            .Where((quotation, supplier) => quotation.OrgId == orgId && quotation.InquiryId == inquiryId)
            .WhereIF(!string.IsNullOrEmpty(keyword), (quotation, supplier) => quotation.QuotationNo.Contains(keyword!))
            .OrderBy((quotation, supplier) => quotation.CreatedAt, OrderByType.Desc)
            .Select((quotation, supplier) => new ErpDocumentListDto { Id = quotation.Id, DocumentNo = quotation.QuotationNo,
                Status = quotation.Status, SupplierId = quotation.SupplierId,
                SupplierName = supplier.Name, CreatedAt = quotation.CreatedAt })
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
        return new ErpQuotationDetailDto { Id = id, QuotationNo = header.QuotationNo,
            InquiryId = header.InquiryId, SupplierId = header.SupplierId,
            CurrencyId = header.CurrencyId, ValidUntil = header.ValidUntil,
            Status = header.Status, Items = items };
    }

    public async Task<Guid> SaveAsync(Guid orgId, Guid userId, SaveErpQuotationInput input)
    {
        if (input.Items.Count == 0 || input.Items.Any(x => x.Quantity <= 0 || x.UnitPrice < 0 || x.TaxRate is < 0 or > 1) ||
            input.Items.Select(x => x.InquiryItemId).Distinct().Count() != input.Items.Count)
            throw new UserFriendlyException("报价明细数量、价格、税率或询价行重复不合法。");
        var inquiry = await db.Queryable<ErpInquiry>()
            .Where(x => x.OrgId == orgId && x.Id == input.InquiryId &&
                (x.Status == "DRAFT" || x.Status == "PUBLISHED")) .FirstAsync();
        if (inquiry == null) throw new UserFriendlyException("询价单不存在或已关闭。");
        if (!await db.Queryable<ErpSupplier>().AnyAsync(x => x.OrgId == orgId && x.Id == input.SupplierId && x.Enabled))
            throw new UserFriendlyException("供应商不在当前组织或已停用。");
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
                if (header.InquiryId != input.InquiryId || header.SupplierId != input.SupplierId)
                    throw new UserFriendlyException("报价单不能更换询价单或供应商。");
                if (await db.Queryable<ErpDocumentRelation>()
                        .AnyAsync(x => x.OrgId == orgId && x.SourceDocumentId == id && x.VoidedAt == null))
                    throw new UserFriendlyException("报价已被订单引用，不能改写明细。");
                quotationNo = header.QuotationNo;
                await db.Updateable<ErpSupplierQuotation>().SetColumns(x => new ErpSupplierQuotation {
                    CurrencyId = input.CurrencyId, ValidUntil = validUntil, UpdatedAt = now })
                    .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT").ExecuteCommandAsync();
                await db.Deleteable<ErpDocumentRelation>()
                    .Where(x => x.OrgId == orgId && x.TargetDocumentId == id && x.EffectiveAt == null && x.VoidedAt == null)
                    .ExecuteCommandAsync();
                await db.Deleteable<ErpSupplierQuotationItem>().Where(x => x.QuotationId == id).ExecuteCommandAsync();
            }
            else
            {
                if (await db.Queryable<ErpSupplierQuotation>()
                        .AnyAsync(x => x.InquiryId == input.InquiryId && x.SupplierId == input.SupplierId))
                    throw new UserFriendlyException("该供应商对当前询价已有报价单。");
                await db.Insertable(new ErpSupplierQuotation { Id = id, OrgId = orgId,
                    QuotationNo = quotationNo, InquiryId = input.InquiryId, SupplierId = input.SupplierId,
                    CurrencyId = input.CurrencyId, ValidUntil = input.ValidUntil?.Date,
                    Status = "DRAFT", EnteredBy = userId, CreatedAt = now }).ExecuteCommandAsync();
            }
            await db.Insertable(items).ExecuteCommandAsync();
            var edges = items.Select(item =>
            {
                var source = inquiryItemMap[item.InquiryItemId];
                return new ErpDocumentRelation { Id = IdGenerator.New(), OrgId = orgId,
                    SourceDocumentType = "INQUIRY", SourceDocumentId = inquiry.Id,
                    SourceDocumentNo = inquiry.InquiryNo, SourceNodeType = "INQUIRY_ITEM",
                    SourceNodeId = source.Id, SourceLineNo = source.LineNo,
                    TargetDocumentType = "SUPPLIER_QUOTATION", TargetDocumentId = id,
                    TargetDocumentNo = quotationNo, TargetNodeType = "SUPPLIER_QUOTATION_ITEM",
                    TargetNodeId = item.Id, LinkType = "DERIVED_FROM", RelatedQty = item.Quantity,
                    CreatedBy = userId, CreatedAt = now };
            }).ToList();
            await db.Insertable(edges).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task SubmitAsync(Guid orgId, Guid id)
    {
        await unitOfWork.BeginAsync();
        try
        {
            var quotation = await db.Queryable<ErpSupplierQuotation>()
                .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT").FirstAsync();
            if (quotation == null) throw new UserFriendlyException("报价单不存在或已提交。");
            var now = DateTime.UtcNow;
            if (quotation.ValidUntil.HasValue && quotation.ValidUntil.Value.Date < now.Date)
                throw new UserFriendlyException("报价有效期已过。");
            if (!await db.Queryable<ErpInquiry>()
                    .AnyAsync(x => x.OrgId == orgId && x.Id == quotation.InquiryId && x.Status == "PUBLISHED" &&
                        (x.QuoteDeadlineAt == null || x.QuoteDeadlineAt >= now)))
                throw new UserFriendlyException("询价单尚未发布或已关闭。");
            if (!await db.Queryable<ErpSupplierQuotationItem>().AnyAsync(x => x.QuotationId == id))
                throw new UserFriendlyException("报价单缺少明细。");
            var changed = await db.Updateable<ErpSupplierQuotation>()
                .SetColumns(x => new ErpSupplierQuotation { Status = "SUBMITTED", SubmittedAt = now, UpdatedAt = now })
                .Where(x => x.OrgId == orgId && x.Id == id && x.Status == "DRAFT").ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("报价单已由其他人提交。");
            await db.Updateable<ErpDocumentRelation>()
                .SetColumns(x => new ErpDocumentRelation { EffectiveAt = now })
                .Where(x => x.OrgId == orgId && x.TargetDocumentId == id &&
                    x.SourceDocumentType == "INQUIRY" && x.EffectiveAt == null && x.VoidedAt == null)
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
