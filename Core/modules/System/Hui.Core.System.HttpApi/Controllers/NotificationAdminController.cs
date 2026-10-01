using Hui.Core.HttpApi;
using Hui.Core.System.Notifications;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/notifications")]
public class NotificationAdminController(NotificationService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<Hui.Core.Paging.PageResult<AdminNotificationDto>>> GetListAsync([FromQuery] AdminNotificationQuery input) =>
        SuccessAsync(service.GetAdminListAsync(input));

    [HttpPost]
    public Task<ApiResponse<int>> SendAsync(SendSystemNotificationInput input) => SuccessAsync(service.SendSystemAsync(input));
}
