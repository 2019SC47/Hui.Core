using Hui.Core.System.Blacklists;

namespace Hui.Core.HttpApi.Host.Middleware;

public sealed class BlacklistMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, BlacklistService blacklistService)
    {
        var path = context.Request.Path.Value ?? string.Empty;
        if (path.StartsWith("/api/v1/health", StringComparison.OrdinalIgnoreCase) ||
            path.StartsWith("/swagger", StringComparison.OrdinalIgnoreCase))
        {
            await next(context);
            return;
        }

        var ip = context.Connection.RemoteIpAddress?.MapToIPv4().ToString();
        if (!string.IsNullOrWhiteSpace(ip) && await blacklistService.IsIpBlockedAsync(ip))
        {
            await WriteForbiddenAsync(context);
            return;
        }

        if (context.User.Identity?.IsAuthenticated == true)
        {
            var value = context.User.FindFirst("Uid")?.Value ?? context.User.FindFirst("sub")?.Value;
            if (Guid.TryParse(value, out var userId) && await blacklistService.IsUserBlockedAsync(userId))
            {
                await WriteForbiddenAsync(context);
                return;
            }
        }

        await next(context);
    }

    private static async Task WriteForbiddenAsync(HttpContext context)
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        context.Response.ContentType = "application/problem+json";
        await context.Response.WriteAsJsonAsync(new
        {
            type = "about:blank",
            title = "访问已被禁止",
            status = StatusCodes.Status403Forbidden,
            detail = "当前账号或网络地址已被平台限制访问。"
        });
    }
}
