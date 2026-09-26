using Hui.Core.System.Notifications;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/notifications")]
public class NotificationAdminController(NotificationService service) : AbpControllerBase
{
    [HttpGet]
    public Task<Hui.Core.Paging.PageResult<AdminNotificationDto>> GetListAsync([FromQuery] AdminNotificationQuery input) =>
        service.GetAdminListAsync(input);

    [HttpPost]
    public Task<int> SendAsync(SendSystemNotificationInput input) => service.SendSystemAsync(input);
}
