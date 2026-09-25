using Hui.Core.System.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Route("api/v1/auth")]
public class AuthController(AuthService authService) : AbpControllerBase
{
    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<ActionResult<TokenDto>> LoginAsync(LoginInput input)
    {
        var token = await authService.LoginAsync(input);
        return token == null ? Unauthorized() : Ok(token);
    }

    [AllowAnonymous]
    [HttpPost("register")]
    public Task<TokenDto> RegisterAsync(RegisterInput input) => authService.RegisterAsync(input);

    [AllowAnonymous]
    [HttpPost("refresh")]
    public async Task<ActionResult<TokenDto>> RefreshAsync(RefreshTokenInput input)
    {
        var token = await authService.RefreshAsync(input.RefreshToken);
        return token == null ? Unauthorized() : Ok(token);
    }
}

