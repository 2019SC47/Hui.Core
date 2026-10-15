using Hui.Core.AI;
using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Chat.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/chat")]
public sealed class ChatAiUserAdminController(ChatAiUserService service) : BaseApiController
{
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id)
        ? id : throw new Volo.Abp.UserFriendlyException("请重新登录。");
    [HttpGet("ai-users/{userId:guid}")]
    [AlternativePermission(ChatAiUserService.PermissionCode)]
    public Task<ApiResponse<ChatAiUserDto>> GetAsync(Guid userId) => SuccessAsync(service.GetAsync(userId, GetUserId()));

    [HttpPut("ai-users/{userId:guid}")]
    [AlternativePermission(ChatAiUserService.PermissionCode)]
    public Task<ApiResponse<ChatAiUserDto>> SaveAsync(Guid userId, SetChatAiUserInput input) => SuccessAsync(service.SaveAsync(userId, input, GetUserId()));

    [HttpGet("ai-models")]
    [AlternativePermission(ChatAiUserService.PermissionCode)]
    public Task<ApiResponse<IReadOnlyList<AiModelStateDto>>> GetModelsAsync() => SuccessAsync(service.GetModelsAsync(GetUserId()));
}
