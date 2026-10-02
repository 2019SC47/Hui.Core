using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.Workflow;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ERP.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp")]
public class ErpProcurementAdminController(
    ErpPurchaseRequestAdminService requests,
    ErpInquiryAdminService inquiries,
    ErpQuotationAdminService quotations,
    ErpPurchaseOrderAdminService orders,
    ErpSourceCandidateService candidates) : BaseApiController
{
    [HttpGet("purchase-requests/source-candidates")]
    public Task<ApiResponse<PageResult<ErpRequestSourceCandidateDto>>> GetRequestSourceCandidatesAsync(
        [FromQuery] Guid? materialId, [FromQuery] PageRequest input) =>
        SuccessAsync(candidates.GetRequestItemsAsync(GetOrgId(), materialId, input));

    [HttpGet("quotations/source-candidates")]
    public Task<ApiResponse<PageResult<ErpQuotationSourceCandidateDto>>> GetQuotationSourceCandidatesAsync(
        [FromQuery] Guid? materialId, [FromQuery] Guid? supplierId, [FromQuery] PageRequest input) =>
        SuccessAsync(candidates.GetQuotationItemsAsync(GetOrgId(), materialId, supplierId, input));

    [HttpGet("purchase-requests")]
    public Task<ApiResponse<PageResult<ErpDocumentListDto>>> GetRequestsAsync([FromQuery] ErpDocumentQuery input) =>
        SuccessAsync(requests.GetListAsync(GetOrgId(), input));

    [HttpGet("purchase-requests/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpPurchaseRequestDetailDto>>> GetRequestAsync(Guid id) =>
        SuccessOrNotFound(await requests.GetAsync(GetOrgId(), id));

    [HttpPost("purchase-requests/save")]
    public Task<ApiResponse<Guid>> SaveRequestAsync(SaveErpPurchaseRequestInput input) => SuccessAsync(requests.SaveAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("purchase-requests/{id:guid}/submit")]
    public Task<ApiResponse<WorkflowStartResult>> SubmitRequestAsync(Guid id, [FromBody] SubmitErpPurchaseRequestInput? input) =>
        SuccessAsync(requests.SubmitAsync(GetOrgId(), GetUserId(), id, input));

    [HttpGet("inquiries")]
    public Task<ApiResponse<PageResult<ErpDocumentListDto>>> GetInquiriesAsync([FromQuery] ErpDocumentQuery input) =>
        SuccessAsync(inquiries.GetListAsync(GetOrgId(), input));

    [HttpGet("inquiries/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpInquiryDetailDto>>> GetInquiryAsync(Guid id) =>
        SuccessOrNotFound(await inquiries.GetAsync(GetOrgId(), id));

    [HttpPost("inquiries/save")]
    public Task<ApiResponse<Guid>> SaveInquiryAsync(SaveErpInquiryInput input) => SuccessAsync(inquiries.SaveAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("inquiries/{id:guid}/publish")]
    public Task<ApiResponse<object?>> PublishInquiryAsync(Guid id) => SuccessAsync(inquiries.PublishAsync(GetOrgId(), id));

    [HttpGet("inquiries/{id:guid}/quotations")]
    public Task<ApiResponse<PageResult<ErpDocumentListDto>>> GetQuotationsAsync(Guid id, [FromQuery] ErpDocumentQuery input) =>
        SuccessAsync(quotations.GetListAsync(GetOrgId(), id, input));

    [HttpGet("quotations/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpQuotationDetailDto>>> GetQuotationAsync(Guid id) =>
        SuccessOrNotFound(await quotations.GetAsync(GetOrgId(), id));

    [HttpPost("quotations/save")]
    public Task<ApiResponse<Guid>> SaveQuotationAsync(SaveErpQuotationInput input) => SuccessAsync(quotations.SaveAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("quotations/{id:guid}/submit")]
    public Task<ApiResponse<object?>> SubmitQuotationAsync(Guid id) => SuccessAsync(quotations.SubmitAsync(GetOrgId(), id));

    [HttpGet("purchase-orders")]
    public Task<ApiResponse<PageResult<ErpDocumentListDto>>> GetOrdersAsync([FromQuery] ErpDocumentQuery input) =>
        SuccessAsync(orders.GetListAsync(GetOrgId(), input));

    [HttpGet("purchase-orders/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpPurchaseOrderDetailDto>>> GetOrderAsync(Guid id) =>
        SuccessOrNotFound(await orders.GetAsync(GetOrgId(), id));

    [HttpPost("purchase-orders/save")]
    public Task<ApiResponse<Guid>> SaveOrderAsync(SaveErpPurchaseOrderInput input) => SuccessAsync(orders.SaveAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("purchase-orders/{id:guid}/submit")]
    public Task<ApiResponse<WorkflowStartResult>> SubmitOrderAsync(Guid id, [FromBody] SubmitErpPurchaseOrderInput? input) =>
        SuccessAsync(orders.SubmitAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => ParseClaim("Uid");

    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id)
        ? id : throw new UnauthorizedAccessException();
}
