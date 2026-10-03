using Hui.Core.ERP.Entities;
using Hui.Core.Paging;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

public sealed class ErpSourceCandidateService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<PageResult<ErpRequestSourceCandidateDto>> GetRequestItemsAsync(
        Guid orgId, Guid? materialId, PageRequest input)
    {
        RefAsync<int> total = 0;
        var rows = await db.Queryable<ErpPurchaseRequestItem, ErpPurchaseRequest>((item, request) =>
                new object[] { JoinType.Inner, item.RequestId == request.Id })
            .Where((item, request) => request.OrgId == orgId && request.Status == "APPROVED" && item.OrderedQty < item.Quantity)
            .WhereIF(materialId.HasValue, (item, request) => item.MaterialId == materialId.Value)
            .OrderBy((item, request) => request.CreatedAt, OrderByType.Desc)
            .Select((item, request) => new ErpRequestSourceCandidateDto {
                RequestId = request.Id, RequestNo = request.RequestNo,
                RequestItemId = item.Id, LineNo = item.LineNo, MaterialId = item.MaterialId,
                MaterialName = item.MaterialName, UomId = item.UomId, Quantity = item.Quantity,
                AvailableQuantity = item.Quantity - item.OrderedQty })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ErpRequestSourceCandidateDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<ErpQuotationSourceCandidateDto>> GetQuotationItemsAsync(
        Guid orgId, Guid? materialId, Guid? supplierId, PageRequest input)
    {
        RefAsync<int> total = 0;
        var today = DateTime.UtcNow.Date;
        var rows = await db.Queryable<ErpSupplierQuotationItem, ErpSupplierQuotation, ErpInquiryItem>(
                (item, quotation, inquiryItem) => new object[] {
                    JoinType.Inner, item.QuotationId == quotation.Id,
                    JoinType.Inner, item.InquiryItemId == inquiryItem.Id })
            .Where((item, quotation, inquiryItem) => quotation.OrgId == orgId &&
                quotation.Status == "SUBMITTED" && item.OrderedQty < item.Quantity &&
                (quotation.ValidUntil == null || quotation.ValidUntil >= today))
            .WhereIF(materialId.HasValue, (item, quotation, inquiryItem) => inquiryItem.MaterialId == materialId.Value)
            .WhereIF(supplierId.HasValue, (item, quotation, inquiryItem) => quotation.SupplierId == supplierId.Value)
            .OrderBy((item, quotation, inquiryItem) => quotation.CreatedAt, OrderByType.Desc)
            .Select((item, quotation, inquiryItem) => new ErpQuotationSourceCandidateDto {
                QuotationId = quotation.Id, QuotationNo = quotation.QuotationNo,
                QuotationItemId = item.Id, SupplierId = quotation.SupplierId, CurrencyId = quotation.CurrencyId,
                MaterialId = inquiryItem.MaterialId, UomId = inquiryItem.UomId,
                Quantity = item.Quantity, AvailableQuantity = item.Quantity - item.OrderedQty,
                UnitPrice = item.UnitPrice, TaxRate = item.TaxRate })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ErpQuotationSourceCandidateDto>(rows, total.Value, input.PageIndex, input.PageSize);
    }
}
