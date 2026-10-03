using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Circle.Controllers;

[ApiController]
[Route("api/v2/circles")]
public class CircleController(CircleService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<CircleCursorResultDto>> GetListAsync([FromQuery] CircleListQuery input) =>
        SuccessAsync(service.GetListAsync(input, TryGetUserId()));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<CircleDto>>> GetAsync(Guid id)
    {
        var item = await service.GetAsync(id, TryGetUserId());
        return SuccessOrNotFound(item);
    }

    [Authorize]
    [HttpPost]
    public Task<ApiResponse<Guid>> CreateAsync(CreateCircleInput input) =>
        SuccessAsync(service.CreateAsync(input, GetUserId()));

    [Authorize]
    [HttpPut("{id:guid}")]
    public Task<ApiResponse<object?>> UpdateAsync(Guid id, UpdateCircleInput input) =>
        SuccessAsync(service.UpdateAsync(id, input, GetUserId()));

    [Authorize]
    [HttpPost("{id:guid}/close")]
    public Task<ApiResponse<object?>> CloseAsync(Guid id, CircleStateCommandInput input) =>
        SuccessAsync(service.CloseAsync(id, input.ExpectedRevision, GetUserId()));

    [Authorize]
    [HttpPost("{id:guid}/owner/transfer")]
    public Task<ApiResponse<object?>> TransferOwnerAsync(Guid id, TransferCircleOwnerInput input) =>
        SuccessAsync(service.TransferOwnerAsync(id, input, GetUserId()));

    [Authorize]
    [HttpPost("{id:guid}/join")]
    public Task<ApiResponse<CircleJoinResultDto>> JoinAsync(Guid id, CircleJoinInput input) =>
        SuccessAsync(service.JoinAsync(id, input, GetUserId()));

    [Authorize]
    [HttpPost("{id:guid}/leave")]
    public Task<ApiResponse<object?>> LeaveAsync(Guid id) =>
        SuccessAsync(service.LeaveAsync(id, GetUserId()));

    [HttpGet("{id:guid}/members")]
    public Task<ApiResponse<CircleMemberCursorResultDto>> GetMembersAsync(Guid id, [FromQuery] CircleMemberListQuery input) =>
        SuccessAsync(service.GetMembersAsync(id, input, TryGetUserId()));

    [Authorize]
    [HttpPost("{id:guid}/members")]
    public Task<ApiResponse<object?>> AddMemberAsync(Guid id, AddCircleMemberInput input) =>
        SuccessAsync(service.AddMemberAsync(id, input, GetUserId()));

    [Authorize]
    [HttpPut("{id:guid}/members/{userId:guid}/role")]
    public Task<ApiResponse<object?>> ChangeMemberRoleAsync(Guid id, Guid userId, ChangeCircleMemberRoleInput input) =>
        SuccessAsync(service.ChangeMemberRoleAsync(id, userId, input, GetUserId()));

    [Authorize]
    [HttpDelete("{id:guid}/members/{userId:guid}")]
    public Task<ApiResponse<object?>> RemoveMemberAsync(Guid id, Guid userId) =>
        SuccessAsync(service.RemoveMemberAsync(id, userId, GetUserId()));

    [Authorize]
    [HttpGet("{id:guid}/join-requests")]
    public Task<ApiResponse<List<CircleJoinRequestDto>>> GetJoinRequestsAsync(Guid id) =>
        SuccessAsync(service.GetPendingJoinRequestsAsync(id, GetUserId()));

    [Authorize]
    [HttpPost("{id:guid}/join-requests/{requestId:guid}/review")]
    public Task<ApiResponse<object?>> ReviewJoinRequestAsync(Guid id, Guid requestId, ReviewCircleJoinRequestInput input) =>
        SuccessAsync(service.ReviewJoinRequestAsync(id, requestId, input, GetUserId()));

    [Authorize]
    [HttpPost("{id:guid}/polls/{pollId:guid}")]
    public Task<ApiResponse<object?>> BindPollAsync(Guid id, Guid pollId) =>
        SuccessAsync(service.BindPollAsync(id, pollId, GetUserId()));

    [HttpGet("{id:guid}/polls/latest")]
    public Task<ApiResponse<Guid?>> GetLatestPollAsync(Guid id) =>
        SuccessAsync(service.GetLatestPollIdAsync(id, TryGetUserId()));

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
