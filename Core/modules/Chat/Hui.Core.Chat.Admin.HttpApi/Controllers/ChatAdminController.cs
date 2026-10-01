using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Chat.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/chat")]
public class ChatAdminController(ChatAdminService service) : BaseApiController
{
    [HttpGet("sessions")]
    public Task<ApiResponse<PageResult<ChatAdminSessionDto>>> GetSessionsAsync([FromQuery] ChatAdminSessionQuery input) => SuccessAsync(service.GetSessionsAsync(input));

    [HttpGet("messages")]
    public Task<ApiResponse<PageResult<ChatAdminMessageDto>>> GetMessagesAsync([FromQuery] ChatAdminMessageQuery input) => SuccessAsync(service.GetMessagesAsync(input));

    [HttpDelete("messages/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteMessageAsync(Guid id) => SuccessAsync(service.DeleteMessageAsync(id));

    [HttpDelete("sessions/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteSessionAsync(Guid id) => SuccessAsync(service.DeleteSessionAsync(id));
}
