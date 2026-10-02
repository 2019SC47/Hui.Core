using Hui.Core.HttpApi;
using Hui.Core.System.Authorization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/system/permissions")]
public sealed class PermissionSelfServiceController(UserPermissionService permissionService) : BaseApiController
{
    [HttpGet("me")]
    public Task<ApiResponse<List<string>>> GetMineAsync() =>
        SuccessAsync(permissionService.GetPermissionCodesAsync(GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
