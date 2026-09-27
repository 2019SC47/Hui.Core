using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.ERP.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp")]
public class ErpProcurementAdminController(
    ErpPurchaseRequestAdminService requests,
    ErpInquiryAdminService inquiries,
    ErpQuotationAdminService quotations,
    ErpPurchaseOrderAdminService orders,
    ErpSourceCandidateService candidates) : AbpControllerBase
{
    [HttpGet("purchase-requests/source-candidates")]
    public Task<PageResult<ErpRequestSourceCandidateDto>> GetRequestSourceCandidatesAsync(
        [FromQuery] Guid? materialId, [FromQuery] PageRequest input) =>
        candidates.GetRequestItemsAsync(GetOrgId(), materialId, input);

    [HttpGet("quotations/source-candidates")]
    public Task<PageResult<ErpQuotationSourceCandidateDto>> GetQuotationSourceCandidatesAsync(
        [FromQuery] Guid? materialId, [FromQuery] Guid? supplierId, [FromQuery] PageRequest input) =>
        candidates.GetQuotationItemsAsync(GetOrgId(), materialId, supplierId, input);

    [HttpGet("purchase-requests")]
    public Task<PageResult<ErpDocumentListDto>> GetRequestsAsync([FromQuery] ErpDocumentQuery input) =>
        requests.GetListAsync(GetOrgId(), input);

    [HttpGet("purchase-requests/{id:guid}")]
    public async Task<ActionResult<ErpPurchaseRequestDetailDto>> GetRequestAsync(Guid id) =>
        await requests.GetAsync(GetOrgId(), id) is { } item ? Ok(item) : NotFound();

    [HttpPost("purchase-requests/save")]
    public Task<Guid> SaveRequestAsync(SaveErpPurchaseRequestInput input) => requests.SaveAsync(GetOrgId(), GetUserId(), input);

    [HttpGet("inquiries")]
    public Task<PageResult<ErpDocumentListDto>> GetInquiriesAsync([FromQuery] ErpDocumentQuery input) =>
        inquiries.GetListAsync(GetOrgId(), input);

    [HttpGet("inquiries/{id:guid}")]
    public async Task<ActionResult<ErpInquiryDetailDto>> GetInquiryAsync(Guid id) =>
        await inquiries.GetAsync(GetOrgId(), id) is { } item ? Ok(item) : NotFound();

    [HttpPost("inquiries/save")]
    public Task<Guid> SaveInquiryAsync(SaveErpInquiryInput input) => inquiries.SaveAsync(GetOrgId(), GetUserId(), input);

    [HttpPost("inquiries/{id:guid}/publish")]
    public Task PublishInquiryAsync(Guid id) => inquiries.PublishAsync(GetOrgId(), id);

    [HttpGet("inquiries/{id:guid}/quotations")]
    public Task<PageResult<ErpDocumentListDto>> GetQuotationsAsync(Guid id, [FromQuery] ErpDocumentQuery input) =>
        quotations.GetListAsync(GetOrgId(), id, input);

    [HttpGet("quotations/{id:guid}")]
    public async Task<ActionResult<ErpQuotationDetailDto>> GetQuotationAsync(Guid id) =>
        await quotations.GetAsync(GetOrgId(), id) is { } item ? Ok(item) : NotFound();

    [HttpPost("quotations/save")]
    public Task<Guid> SaveQuotationAsync(SaveErpQuotationInput input) => quotations.SaveAsync(GetOrgId(), GetUserId(), input);

    [HttpPost("quotations/{id:guid}/submit")]
    public Task SubmitQuotationAsync(Guid id) => quotations.SubmitAsync(GetOrgId(), id);

    [HttpGet("purchase-orders")]
    public Task<PageResult<ErpDocumentListDto>> GetOrdersAsync([FromQuery] ErpDocumentQuery input) =>
        orders.GetListAsync(GetOrgId(), input);

    [HttpGet("purchase-orders/{id:guid}")]
    public async Task<ActionResult<ErpPurchaseOrderDetailDto>> GetOrderAsync(Guid id) =>
        await orders.GetAsync(GetOrgId(), id) is { } item ? Ok(item) : NotFound();

    [HttpPost("purchase-orders/save")]
    public Task<Guid> SaveOrderAsync(SaveErpPurchaseOrderInput input) => orders.SaveAsync(GetOrgId(), GetUserId(), input);

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => ParseClaim("Uid");

    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id)
        ? id : throw new UnauthorizedAccessException();
}
