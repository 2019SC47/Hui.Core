using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Chat.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/chat")]
public class ChatAdminController(ChatAdminService service) : AbpControllerBase
{
    [HttpGet("sessions")]
    public Task<PageResult<ChatAdminSessionDto>> GetSessionsAsync([FromQuery] ChatAdminSessionQuery input) => service.GetSessionsAsync(input);

    [HttpGet("messages")]
    public Task<PageResult<ChatAdminMessageDto>> GetMessagesAsync([FromQuery] ChatAdminMessageQuery input) => service.GetMessagesAsync(input);

    [HttpDelete("messages/{id:guid}")]
    public async Task<IActionResult> DeleteMessageAsync(Guid id)
    {
        await service.DeleteMessageAsync(id);
        return NoContent();
    }

    [HttpDelete("sessions/{id:guid}")]
    public async Task<IActionResult> DeleteSessionAsync(Guid id)
    {
        await service.DeleteSessionAsync(id);
        return NoContent();
    }
}
