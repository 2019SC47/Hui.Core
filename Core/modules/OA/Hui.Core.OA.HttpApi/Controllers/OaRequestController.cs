using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/oa")]
public class OaRequestController(OaRequestService service) : BaseApiController
{
    [HttpGet("leaves")]
    public Task<ApiResponse<PageResult<OaLeaveDto>>> GetLeavesAsync([FromQuery] OaRequestQuery input) => SuccessAsync(service.GetLeavesAsync(input, GetUserId()));

    [HttpGet("leaves/{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaLeaveDto>>> GetLeaveAsync(Guid id)
    {
        var item = await service.GetLeaveAsync(id, GetUserId());
        return SuccessOrNotFound(item);
    }

    [HttpPost("leaves/save")]
    public Task<ApiResponse<Guid>> SaveLeaveAsync(SaveOaLeaveInput input) => SuccessAsync(service.SaveLeaveAsync(input, GetUserId()));

    [HttpPost("leaves/{id:guid}/submit")]
    public Task<ApiResponse<Guid>> SubmitLeaveAsync(Guid id) => SuccessAsync(service.SubmitLeaveAsync(id, GetUserId()));

    [HttpPost("leaves/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelLeaveAsync(Guid id) => SuccessAsync(service.CancelLeaveAsync(id, GetUserId()));

    [HttpGet("trips")]
    public Task<ApiResponse<PageResult<OaTripDto>>> GetTripsAsync([FromQuery] OaRequestQuery input) => SuccessAsync(service.GetTripsAsync(input, GetUserId()));

    [HttpGet("trips/{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaTripDto>>> GetTripAsync(Guid id)
    {
        var item = await service.GetTripAsync(id, GetUserId());
        return SuccessOrNotFound(item);
    }

    [HttpPost("trips/save")]
    public Task<ApiResponse<Guid>> SaveTripAsync(SaveOaTripInput input) => SuccessAsync(service.SaveTripAsync(input, GetUserId()));

    [HttpPost("trips/{id:guid}/submit")]
    public Task<ApiResponse<Guid>> SubmitTripAsync(Guid id) => SuccessAsync(service.SubmitTripAsync(id, GetUserId()));

    [HttpPost("trips/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelTripAsync(Guid id) => SuccessAsync(service.CancelTripAsync(id, GetUserId()));

    [HttpGet("overtimes")]
    public Task<ApiResponse<PageResult<OaOvertimeDto>>> GetOvertimesAsync([FromQuery] OaRequestQuery input) => SuccessAsync(service.GetOvertimesAsync(input, GetUserId()));

    [HttpGet("overtimes/{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaOvertimeDto>>> GetOvertimeAsync(Guid id)
    {
        var item = await service.GetOvertimeAsync(id, GetUserId());
        return SuccessOrNotFound(item);
    }

    [HttpPost("overtimes/save")]
    public Task<ApiResponse<Guid>> SaveOvertimeAsync(SaveOaOvertimeInput input) => SuccessAsync(service.SaveOvertimeAsync(input, GetUserId()));

    [HttpPost("overtimes/{id:guid}/submit")]
    public Task<ApiResponse<Guid>> SubmitOvertimeAsync(Guid id, SubmitOaOvertimeInput input) => SuccessAsync(service.SubmitOvertimeAsync(id, input, GetUserId()));

    [HttpPost("overtimes/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelOvertimeAsync(Guid id) => SuccessAsync(service.CancelOvertimeAsync(id, GetUserId()));

    [HttpGet("expenses")]
    public Task<ApiResponse<PageResult<OaExpenseDto>>> GetExpensesAsync([FromQuery] OaRequestQuery input) => SuccessAsync(service.GetExpensesAsync(input, GetUserId()));

    [HttpGet("expenses/{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaExpenseDto>>> GetExpenseAsync(Guid id)
    {
        var item = await service.GetExpenseAsync(id, GetUserId());
        return SuccessOrNotFound(item);
    }

    [HttpPost("expenses/save")]
    public Task<ApiResponse<Guid>> SaveExpenseAsync(SaveOaExpenseInput input) => SuccessAsync(service.SaveExpenseAsync(input, GetUserId()));

    [HttpPost("expenses/{id:guid}/submit")]
    public Task<ApiResponse<Guid>> SubmitExpenseAsync(Guid id) => SuccessAsync(service.SubmitExpenseAsync(id, GetUserId()));

    [HttpPost("expenses/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelExpenseAsync(Guid id) => SuccessAsync(service.CancelExpenseAsync(id, GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
