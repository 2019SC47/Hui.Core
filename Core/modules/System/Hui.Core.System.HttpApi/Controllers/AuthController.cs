using Hui.Core.HttpApi;
using Hui.Core.System.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Route("api/v1/auth")]
[IgnoreAntiforgeryToken]
public class AuthController(AuthService authService, LoginLogService loginLogService) : BaseApiController
{
    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<ActionResult<ApiResponse<TokenDto>>> LoginAsync(LoginInput input)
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
        return token == null
            ? Unauthorized(ApiResponse<TokenDto>.Fail("账号或密码错误，或账号不可用。", ApiResponseCodes.Unauthorized))
            : Success(token);
    }

    [AllowAnonymous]
    [HttpPost("register")]
    public Task<ApiResponse<TokenDto>> RegisterAsync(RegisterInput input) => SuccessAsync(authService.RegisterAsync(input));

    [AllowAnonymous]
    [HttpPost("refresh")]
    public async Task<ActionResult<ApiResponse<TokenDto>>> RefreshAsync(RefreshTokenInput input)
    {
        var token = await authService.RefreshAsync(input.RefreshToken);
        return token == null ? Unauthorized() : Success(token);
    }

    [AllowAnonymous]
    [HttpPost("logout")]
    public Task<ApiResponse<object?>> LogoutAsync(RefreshTokenInput input) =>
        SuccessAsync(authService.RevokeRefreshTokenAsync(input.RefreshToken));

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<ApiResponse<AuthMeDto>>> GetMeAsync()
    {
        var userId = TryGetGuidClaim("Uid") ?? TryGetGuidClaim("sub");
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        return Success(await authService.GetMeAsync(
            userId.Value,
            User.FindFirst("Account")?.Value ?? string.Empty,
            User.FindFirst("Platform")?.Value ?? "public",
            TryGetGuidClaim("EmployeeId"),
            TryGetGuidClaim("OrgId"),
            TryGetGuidClaim("TopDeptId"),
            TryGetGuidClaim("DeptId")));
    }

    [Authorize]
    [HttpPut("password")]
    public async Task<ActionResult<ApiResponse<object?>>> ChangePasswordAsync(ChangePasswordInput input)
    {
        var userId = TryGetGuidClaim("Uid") ?? TryGetGuidClaim("sub");
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        await authService.ChangePasswordAsync(userId.Value, input);
        return Success();
    }

    [Authorize]
    [HttpPost("logout-all")]
    public async Task<ActionResult<ApiResponse<object?>>> LogoutAllAsync()
    {
        var userId = TryGetGuidClaim("Uid") ?? TryGetGuidClaim("sub");
        if (!userId.HasValue)
        {
            return Unauthorized();
        }

        await authService.RevokeAllRefreshTokensAsync(userId.Value);
        return Success();
    }

    private Guid? TryGetGuidClaim(string type)
    {
        var value = User.FindFirst(type)?.Value;
        return Guid.TryParse(value, out var id) ? id : null;
    }
}

