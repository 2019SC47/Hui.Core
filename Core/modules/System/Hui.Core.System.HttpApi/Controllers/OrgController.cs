using Hui.Core.HttpApi;
using Hui.Core.System.Auth;
using Hui.Core.System.Orgs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/system/orgs")]
public class OrgController(OrgService service, InternalAuthService internalAuthService) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<List<OrgDto>>> GetListAsync() => SuccessAsync(service.GetListAsync());

    // 会话内自服务：只按当前 Token 的用户返回本人可登录组织，不开放组织维护权限。
    [HttpGet("mine")]
    public Task<ApiResponse<List<InternalLoginOrgDto>>> GetMyOrgsAsync() =>
        SuccessAsync(internalAuthService.GetMyOrganizationsAsync(GetUserId()));

    // 免密切换：校验当前用户在该组织的可用员工身份后重新签发内部 Token，不要求重新输入口令。
    [HttpPost("switch")]
    public Task<ApiResponse<TokenDto>> SwitchAsync(InternalSwitchOrgInput input) =>
        SuccessAsync(internalAuthService.SwitchOrganizationAsync(GetUserId(), input.OrgId));

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveOrgInput input) => SuccessAsync(service.SaveAsync(input));

    [HttpDelete("{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

