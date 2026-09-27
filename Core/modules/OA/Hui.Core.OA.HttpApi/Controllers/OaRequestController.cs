using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.OA.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/oa")]
public class OaRequestController(OaRequestService service) : AbpControllerBase
{
    [HttpGet("leaves")]
    public Task<PageResult<OaLeaveDto>> GetLeavesAsync([FromQuery] OaRequestQuery input) => service.GetLeavesAsync(input, GetUserId());

    [HttpGet("leaves/{id:guid}")]
    public async Task<ActionResult<OaLeaveDto>> GetLeaveAsync(Guid id)
    {
        var item = await service.GetLeaveAsync(id, GetUserId());
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPost("leaves/save")]
    public Task<Guid> SaveLeaveAsync(SaveOaLeaveInput input) => service.SaveLeaveAsync(input, GetUserId());

    [HttpPost("leaves/{id:guid}/submit")]
    public Task<Guid> SubmitLeaveAsync(Guid id) => service.SubmitLeaveAsync(id, GetUserId());

    [HttpPost("leaves/{id:guid}/cancel")]
    public async Task<IActionResult> CancelLeaveAsync(Guid id)
    {
        await service.CancelLeaveAsync(id, GetUserId());
        return NoContent();
    }

    [HttpGet("trips")]
    public Task<PageResult<OaTripDto>> GetTripsAsync([FromQuery] OaRequestQuery input) => service.GetTripsAsync(input, GetUserId());

    [HttpGet("trips/{id:guid}")]
    public async Task<ActionResult<OaTripDto>> GetTripAsync(Guid id)
    {
        var item = await service.GetTripAsync(id, GetUserId());
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPost("trips/save")]
    public Task<Guid> SaveTripAsync(SaveOaTripInput input) => service.SaveTripAsync(input, GetUserId());

    [HttpPost("trips/{id:guid}/submit")]
    public Task<Guid> SubmitTripAsync(Guid id) => service.SubmitTripAsync(id, GetUserId());

    [HttpPost("trips/{id:guid}/cancel")]
    public async Task<IActionResult> CancelTripAsync(Guid id)
    {
        await service.CancelTripAsync(id, GetUserId());
        return NoContent();
    }

    [HttpGet("expenses")]
    public Task<PageResult<OaExpenseDto>> GetExpensesAsync([FromQuery] OaRequestQuery input) => service.GetExpensesAsync(input, GetUserId());

    [HttpGet("expenses/{id:guid}")]
    public async Task<ActionResult<OaExpenseDto>> GetExpenseAsync(Guid id)
    {
        var item = await service.GetExpenseAsync(id, GetUserId());
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPost("expenses/save")]
    public Task<Guid> SaveExpenseAsync(SaveOaExpenseInput input) => service.SaveExpenseAsync(input, GetUserId());

    [HttpPost("expenses/{id:guid}/submit")]
    public Task<Guid> SubmitExpenseAsync(Guid id) => service.SubmitExpenseAsync(id, GetUserId());

    [HttpPost("expenses/{id:guid}/cancel")]
    public async Task<IActionResult> CancelExpenseAsync(Guid id)
    {
        await service.CancelExpenseAsync(id, GetUserId());
        return NoContent();
    }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
