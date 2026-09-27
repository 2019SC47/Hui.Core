using Hui.Core.System.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Route("api/v1/auth")]
[IgnoreAntiforgeryToken]
public class AuthController(AuthService authService, LoginLogService loginLogService) : AbpControllerBase
{
    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<ActionResult<TokenDto>> LoginAsync(LoginInput input)
    {
        var token = await authService.LoginAsync(input);
        await loginLogService.WriteAsync(new WriteLoginLogInput
        {
            UserId = token?.UserId,
            Account = input.Account,
            Platform = "public",
            Success = token != null,
            FailureReason = token == null ? "账号、密码无效或账号不可用" : null,
            Ip = HttpContext.Connection.RemoteIpAddress?.ToString(),
            UserAgent = Request.Headers.UserAgent.ToString()
        });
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

    [AllowAnonymous]
    [HttpPost("logout")]
    public async Task<IActionResult> LogoutAsync(RefreshTokenInput input)
    {
        await authService.RevokeRefreshTokenAsync(input.RefreshToken);
        return NoContent();
    }

    [Authorize]
    [HttpGet("me")]
    public ActionResult<AuthMeDto> GetMe()
    {
        var userId = TryGetGuidClaim("Uid") ?? TryGetGuidClaim("sub");
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        return Ok(new AuthMeDto
        {
            UserId = userId.Value,
            Account = User.FindFirst("Account")?.Value ?? string.Empty,
            Platform = User.FindFirst("Platform")?.Value ?? "public",
            EmployeeId = TryGetGuidClaim("EmployeeId"),
            OrgId = TryGetGuidClaim("OrgId"),
            TopDeptId = TryGetGuidClaim("TopDeptId"),
            DeptId = TryGetGuidClaim("DeptId")
        });
    }

    [Authorize]
    [HttpPut("password")]
    public async Task<IActionResult> ChangePasswordAsync(ChangePasswordInput input)
    {
        var userId = TryGetGuidClaim("Uid") ?? TryGetGuidClaim("sub");
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        await authService.ChangePasswordAsync(userId.Value, input);
        return NoContent();
    }

    [Authorize]
    [HttpPost("logout-all")]
    public async Task<IActionResult> LogoutAllAsync()
    {
        var userId = TryGetGuidClaim("Uid") ?? TryGetGuidClaim("sub");
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        await authService.RevokeAllRefreshTokensAsync(userId.Value);
        return NoContent();
    }

    private Guid? TryGetGuidClaim(string type)
    {
        var value = User.FindFirst(type)?.Value;
        return Guid.TryParse(value, out var id) ? id : null;
    }
}

