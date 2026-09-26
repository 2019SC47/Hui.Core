using Hui.Core.Paging;
using Hui.Core.System.Notifications;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/notifications")]
public class NotificationController(NotificationService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<NotificationDto>> GetListAsync([FromQuery] NotificationQuery input) =>
        service.GetListAsync(input, GetUserId());

    [HttpGet("unread-count")]
    public Task<int> GetUnreadCountAsync() => service.GetUnreadCountAsync(GetUserId());

    [HttpGet("unread-summary")]
    public Task<NotificationUnreadSummaryDto> GetUnreadSummaryAsync() => service.GetUnreadSummaryAsync(GetUserId());

    [HttpPost("{id:guid}/read")]
    public async Task<IActionResult> MarkReadAsync(Guid id)
    {
        await service.MarkReadAsync(id, GetUserId());
        return NoContent();
    }

    [HttpPost("read-all")]
    public async Task<IActionResult> MarkAllReadAsync()
    {
        await service.MarkAllReadAsync(GetUserId());
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id, GetUserId());
        return NoContent();
    }

    [HttpDelete("read")]
    public async Task<IActionResult> ClearReadAsync()
    {
        await service.ClearReadAsync(GetUserId());
        return NoContent();
    }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
