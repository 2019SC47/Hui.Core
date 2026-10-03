using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ERP.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp")]
public class ErpBudgetAdminController(ErpBudgetAdminService service) : BaseApiController
{
    [HttpGet("budgets")]
    public Task<ApiResponse<PageResult<ErpBudgetDto>>> GetBudgetsAsync([FromQuery] ErpBudgetQuery input) =>
        SuccessAsync(service.GetBudgetsAsync(GetOrgId(), input));

    [HttpGet("budgets/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ErpBudgetDto>>> GetBudgetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetBudgetAsync(GetOrgId(), id));

    [HttpPost("budgets/save")]
    public Task<ApiResponse<Guid>> SaveBudgetAsync(SaveErpBudgetInput input) =>
        SuccessAsync(service.SaveBudgetAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("budgets/{id:guid}/publish")]
    public Task<ApiResponse<object?>> PublishBudgetAsync(Guid id, ChangeErpBudgetStatusInput input) =>
        SuccessAsync(service.PublishBudgetAsync(GetOrgId(), id, input));

    [HttpPost("budgets/{id:guid}/close")]
    public Task<ApiResponse<object?>> CloseBudgetAsync(Guid id, ChangeErpBudgetStatusInput input) =>
        SuccessAsync(service.CloseBudgetAsync(GetOrgId(), id, input));

    [HttpPost("budget-lines/{lineId:guid}/reserve")]
    public Task<ApiResponse<Guid>> ReserveAsync(Guid lineId, ReserveErpBudgetInput input) =>
        SuccessAsync(service.ReserveAsync(GetOrgId(), GetUserId(), lineId, input));

    [HttpGet("budget-lines/{lineId:guid}/commitments")]
    public Task<ApiResponse<PageResult<ErpBudgetCommitmentDto>>> GetCommitmentsAsync(Guid lineId, [FromQuery] ErpBudgetCommitmentQuery input) =>
        SuccessAsync(service.GetCommitmentsAsync(GetOrgId(), lineId, input));

    [HttpGet("budget-lines/{lineId:guid}/flows")]
    public Task<ApiResponse<PageResult<ErpBudgetFlowDto>>> GetFlowsAsync(Guid lineId, [FromQuery] ErpBudgetFlowQuery input) =>
        SuccessAsync(service.GetFlowsAsync(GetOrgId(), lineId, input));

    [HttpPost("budget-commitments/{id:guid}/execute")]
    public Task<ApiResponse<object?>> ExecuteAsync(Guid id, ChangeErpBudgetCommitmentInput input) =>
        SuccessAsync(service.ExecuteAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("budget-commitments/{id:guid}/release")]
    public Task<ApiResponse<object?>> ReleaseAsync(Guid id, ChangeErpBudgetCommitmentInput input) =>
        SuccessAsync(service.ReleaseAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
