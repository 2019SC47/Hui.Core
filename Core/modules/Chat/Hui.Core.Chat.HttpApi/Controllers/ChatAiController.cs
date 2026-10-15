using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Chat.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/chat/sessions/{sessionId:guid}/ai")]
public sealed class ChatAiController(ChatAiQueue queue) : BaseApiController
{
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id)
        ? id : throw new Volo.Abp.UserFriendlyException("请重新登录。");
    [HttpGet]
    public Task<ApiResponse<ChatAiStateDto>> GetAsync(Guid sessionId) => SuccessAsync(queue.GetStateAsync(sessionId, GetUserId()));

    [HttpPut("model")]
    public Task<ApiResponse<object?>> SetModelAsync(Guid sessionId, SetChatAiModelInput input) =>
        SuccessAsync(queue.SetModelAsync(sessionId, GetUserId(), input.ModelCode));

    [HttpPost("replies/{sourceId:guid}/retry")]
    public Task<ApiResponse<object?>> RetryAsync(Guid sessionId, Guid sourceId) => SuccessAsync(queue.RetryAsync(sessionId, GetUserId(), sourceId));
}
