using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Poll.Controllers;

[Authorize]
[ApiController]
[Route("api/v2/admin/polls")]
public class PollAdminController(PollAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<PollAdminListItemDto>>> GetPageAsync([FromQuery] PollAdminQuery input) =>
        SuccessAsync(service.GetPageAsync(input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<PollAdminDetailDto>>> GetAsync(Guid id)
    {
        var result = await service.GetAsync(id);
        return SuccessOrNotFound(result);
    }

    [HttpPost("{id:guid}/close")]
    public Task<ApiResponse<object?>> CloseAsync(Guid id, PollGovernanceInput input) =>
        SuccessAsync(service.CloseAsync(id, input, GetUserId()));

    [HttpPost("{id:guid}/invalidate-ballot")]
    public Task<ApiResponse<object?>> InvalidateBallotAsync(Guid id, InvalidatePollBallotInput input) =>
        SuccessAsync(service.InvalidateBallotAsync(id, input, GetUserId()));

    [HttpPost("{id:guid}/recount")]
    public Task<ApiResponse<object?>> RecountAsync(Guid id, PollRecountInput input) =>
        SuccessAsync(service.RecountAsync(id, input, GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
