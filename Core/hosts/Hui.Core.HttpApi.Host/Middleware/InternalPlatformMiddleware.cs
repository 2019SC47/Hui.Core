using Hui.Core.HttpApi;
using Hui.Core.HttpApi.Host.Responses;

namespace Hui.Core.HttpApi.Host.Middleware;

public sealed class InternalPlatformMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var internalOnly =
            context.Request.Path.StartsWithSegments("/api/v1/admin", StringComparison.OrdinalIgnoreCase) ||
            context.Request.Path.StartsWithSegments("/api/v2/admin", StringComparison.OrdinalIgnoreCase) ||
            context.Request.Path.StartsWithSegments("/api/v1/system/orgs/mine", StringComparison.OrdinalIgnoreCase) ||
            context.Request.Path.StartsWithSegments("/api/v1/system/orgs/switch", StringComparison.OrdinalIgnoreCase) ||
            context.Request.Path.StartsWithSegments("/api/v1/system/permissions/me", StringComparison.OrdinalIgnoreCase) ||
            context.Request.Path.StartsWithSegments("/api/v2/erp/dashboard", StringComparison.OrdinalIgnoreCase) ||
            context.Request.Path.StartsWithSegments("/api/v2/mes/dashboard", StringComparison.OrdinalIgnoreCase) ||
            context.Request.Path.StartsWithSegments("/hubs/dashboard", StringComparison.OrdinalIgnoreCase);
        if (internalOnly)
        {
            if (context.User.Identity?.IsAuthenticated != true)
            {
                context.Response.Headers.WWWAuthenticate = "Bearer";
                await ApiResponseWriter.WriteErrorAsync(
                    context,
                    StatusCodes.Status401Unauthorized,
                    ApiResponseCodes.Unauthorized,
                    "请重新登录后访问管理功能。");
                return;
            }
            if (!string.Equals(context.User.FindFirst("Platform")?.Value, "internal", StringComparison.OrdinalIgnoreCase))
            {
                await ApiResponseWriter.WriteErrorAsync(
                    context,
                    StatusCodes.Status403Forbidden,
                    ApiResponseCodes.Forbidden,
                    "当前账号无权访问内部管理接口。");
                return;
            }
        }

        await next(context);
    }
}
