using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.System.Notifications;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/notifications")]
public class NotificationController(NotificationService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<NotificationDto>>> GetListAsync([FromQuery] NotificationQuery input) =>
        SuccessAsync(service.GetListAsync(input, GetUserId()));

    [HttpGet("unread-count")]
    public Task<ApiResponse<int>> GetUnreadCountAsync() => SuccessAsync(service.GetUnreadCountAsync(GetUserId()));

    [HttpGet("unread-summary")]
    public Task<ApiResponse<NotificationUnreadSummaryDto>> GetUnreadSummaryAsync() => SuccessAsync(service.GetUnreadSummaryAsync(GetUserId()));

    [HttpPost("{id:guid}/read")]
    public Task<ApiResponse<object?>> MarkReadAsync(Guid id) => SuccessAsync(service.MarkReadAsync(id, GetUserId()));

    [HttpPost("read-all")]
    public Task<ApiResponse<object?>> MarkAllReadAsync() => SuccessAsync(service.MarkAllReadAsync(GetUserId()));

    [HttpDelete("{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id, GetUserId()));

    [HttpDelete("read")]
    public Task<ApiResponse<object?>> ClearReadAsync() => SuccessAsync(service.ClearReadAsync(GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
