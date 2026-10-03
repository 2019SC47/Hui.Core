using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Topic.Controllers;

[ApiController]
[Route("api/v2/topics")]
public class TopicController(TopicService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<TopicCursorResultDto>> GetListAsync([FromQuery] TopicListQuery input) =>
        SuccessAsync(service.GetListAsync(input, TryGetUserId()));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<TopicDto>>> GetAsync(Guid id)
    {
        var item = await service.GetAsync(id, TryGetUserId());
        return SuccessOrNotFound(item);
    }

    [HttpGet("{id:guid}/contents")]
    public Task<ApiResponse<TopicContentCursorResultDto>> GetContentsAsync(Guid id, [FromQuery] TopicContentQuery input) =>
        SuccessAsync(service.GetContentsAsync(id, input));

    [Authorize]
    [HttpPost]
    public Task<ApiResponse<Guid>> CreateAsync(CreateTopicInput input) =>
        SuccessAsync(service.CreateAsync(input, GetUserId()));

    [Authorize]
    [HttpPut("{id:guid}")]
    public Task<ApiResponse<object?>> UpdateAsync(Guid id, UpdateTopicInput input) =>
        SuccessAsync(service.UpdateAsync(id, input, GetUserId()));

    [Authorize]
    [HttpPost("{id:guid}/follow")]
    public Task<ApiResponse<object?>> FollowAsync(Guid id) =>
        SuccessAsync(service.FollowAsync(id, GetUserId()));

    [Authorize]
    [HttpDelete("{id:guid}/follow")]
    public Task<ApiResponse<object?>> UnfollowAsync(Guid id) =>
        SuccessAsync(service.UnfollowAsync(id, GetUserId()));

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
