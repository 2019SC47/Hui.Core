using Hui.Core.System.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Route("api/v1/internal/auth")]
public class InternalAuthController(InternalAuthService service) : AbpControllerBase
{
    [AllowAnonymous]
    [HttpPost("prepare")]
    public async Task<ActionResult<InternalPrepareLoginResult>> PrepareAsync(InternalPrepareLoginInput input)
    {
        var result = await service.PrepareAsync(input);
        return result == null ? Unauthorized() : Ok(result);
    }

    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<ActionResult<TokenDto>> LoginAsync(InternalLoginInput input)
    {
        var result = await service.LoginAsync(input);
        return result == null ? Unauthorized() : Ok(result);
    }
}
