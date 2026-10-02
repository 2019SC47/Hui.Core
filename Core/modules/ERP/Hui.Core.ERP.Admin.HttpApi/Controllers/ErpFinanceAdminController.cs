using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.Workflow;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ERP.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp")]
public class ErpFinanceAdminController(ErpFinanceAdminService service) : BaseApiController
{
    [HttpGet("payables")]
    public Task<ApiResponse<PageResult<ErpPayableDto>>> GetPayablesAsync([FromQuery] ErpPayableQuery input) =>
        SuccessAsync(service.GetPayablesAsync(GetOrgId(), input));

    [HttpGet("payment-requests")]
    public Task<ApiResponse<PageResult<ErpPaymentRequestDto>>> GetPaymentRequestsAsync([FromQuery] ErpPaymentRequestQuery input) =>
        SuccessAsync(service.GetPaymentRequestsAsync(GetOrgId(), input));

    [HttpGet("payment-requests/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpPaymentRequestDto>>> GetPaymentRequestAsync(Guid id) =>
        SuccessOrNotFound(await service.GetPaymentRequestAsync(GetOrgId(), id));

    [HttpPost("payment-requests/save")]
    public Task<ApiResponse<Guid>> SavePaymentRequestAsync(SaveErpPaymentRequestInput input) =>
        SuccessAsync(service.SavePaymentRequestAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("payment-requests/{id:guid}/submit")]
    public Task<ApiResponse<WorkflowStartResult>> SubmitPaymentRequestAsync(Guid id, SubmitErpPaymentRequestInput input) =>
        SuccessAsync(service.SubmitPaymentRequestAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("payment-requests/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelPaymentRequestAsync(Guid id, CancelErpPaymentRequestInput input) =>
        SuccessAsync(service.CancelPaymentRequestAsync(GetOrgId(), GetUserId(), id, input));

    [HttpGet("payments")]
    public Task<ApiResponse<PageResult<ErpPaymentDto>>> GetPaymentsAsync([FromQuery] ErpPaymentQuery input) =>
        SuccessAsync(service.GetPaymentsAsync(GetOrgId(), input));

    [HttpGet("payments/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpPaymentDto>>> GetPaymentAsync(Guid id) =>
        SuccessOrNotFound(await service.GetPaymentAsync(GetOrgId(), id));

    [HttpPost("payments")]
    public Task<ApiResponse<Guid>> PostPaymentAsync(PostErpPaymentInput input) =>
        SuccessAsync(service.PostPaymentAsync(GetOrgId(), GetUserId(), input));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
