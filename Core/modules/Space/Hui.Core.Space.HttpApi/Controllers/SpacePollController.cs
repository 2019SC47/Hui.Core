using Hui.Core.HttpApi;
using Hui.Core.Poll;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Space.Controllers;

[ApiController]
[Route("api/v2/space/posts")]
public sealed class SpacePollController(IPollBindingService pollBindingService) : BaseApiController
{
    [Authorize]
    [HttpPost("{id:guid}/polls/{pollId:guid}")]
    public Task<ApiResponse<object?>> BindAsync(Guid id, Guid pollId) =>
        SuccessAsync(pollBindingService.BindAsync(pollId, PollBindingTargetTypes.SpacePost, id, "primary", GetUserId()));

    [HttpGet("{id:guid}/poll")]
    public Task<ApiResponse<Guid?>> GetPollAsync(Guid id) =>
        SuccessAsync(pollBindingService.GetPrimaryPollIdAsync(PollBindingTargetTypes.SpacePost, id, TryGetUserId()));

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
