using Hui.Core.HttpApi;
using Hui.Core.System.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/system/orgs")]
public class OrgSelfServiceController(InternalAuthService internalAuthService) : BaseApiController
{
    [HttpGet("mine")]
    public Task<ApiResponse<List<InternalLoginOrgDto>>> GetMyOrgsAsync() =>
        SuccessAsync(internalAuthService.GetMyOrganizationsAsync(GetUserId()));

    [HttpPost("switch")]
    public Task<ApiResponse<TokenDto>> SwitchAsync(InternalSwitchOrgInput input) =>
        SuccessAsync(internalAuthService.SwitchOrganizationAsync(GetUserId(), input.OrgId));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
