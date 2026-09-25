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
    [HttpPost]
    public Task<int> SendAsync(SendSystemNotificationInput input) => service.SendSystemAsync(input);
}
