using Hui.Core.System.Authorization;
using Hui.Core.HttpApi;
using Hui.Core.HttpApi.Host.Responses;
using Microsoft.AspNetCore.Routing;

namespace Hui.Core.HttpApi.Host.Middleware;

public sealed class AdminPermissionMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, UserPermissionService permissionService)
    {
        var path = context.Request.Path;
        var requiresPermission = path.StartsWithSegments("/api/v1/admin", StringComparison.OrdinalIgnoreCase) ||
                                 path.StartsWithSegments("/api/v2/admin", StringComparison.OrdinalIgnoreCase) ||
                                 path.StartsWithSegments("/api/v2/erp/dashboard", StringComparison.OrdinalIgnoreCase) ||
                                 path.StartsWithSegments("/api/v2/mes/dashboard", StringComparison.OrdinalIgnoreCase);
        if (!requiresPermission || IsBootstrapEndpoint(context))
        {
            await next(context);
            return;
        }

        if (!await permissionService.HasAdministratorUserAsync() && IsAdministratorSetupEndpoint(path))
        {
            await next(context);
            return;
        }

        var userIdValue = context.User.FindFirst("Uid")?.Value ?? context.User.FindFirst("sub")?.Value;
        if (!Guid.TryParse(userIdValue, out var userId))
        {
            await ApiResponseWriter.WriteErrorAsync(
                context,
                StatusCodes.Status401Unauthorized,
                ApiResponseCodes.Unauthorized,
                "未登录或登录凭证无效。");
            return;
        }

        var routeEndpoint = context.GetEndpoint() as RouteEndpoint;
        var route = routeEndpoint?.RoutePattern.RawText;
        if (string.IsNullOrWhiteSpace(route))
        {
            await next(context);
            return;
        }
        if (!route.StartsWith('/')) route = "/" + route;

        var alternativePermission = context.GetEndpoint()?.Metadata.GetMetadata<AlternativePermissionAttribute>();
        var allowed = alternativePermission != null &&
                      await permissionService.HasAnyPermissionCodeAsync(userId, alternativePermission.PermissionCodes);
        if (!allowed)
        {
            allowed = await permissionService.HasApiPermissionAsync(
                userId,
                context.Request.Method.ToUpperInvariant(),
                route);
        }
        if (!allowed)
        {
            await ApiResponseWriter.WriteErrorAsync(
                context,
                StatusCodes.Status403Forbidden,
                ApiResponseCodes.Forbidden,
                "无权限执行该操作。");
            return;
        }

        await next(context);
    }

    private static bool IsBootstrapEndpoint(HttpContext context)
    {
        if (context.Request.Path.StartsWithSegments("/api/v1/admin/system/grid-layouts", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }
        // 当前用户的组织清单与免密切换是会话内自服务能力，不挂 system.org（那是组织维护页的权限码）。
        if (context.Request.Path.StartsWithSegments("/api/v1/admin/system/orgs/mine", StringComparison.OrdinalIgnoreCase) ||
            context.Request.Path.StartsWithSegments("/api/v1/admin/system/orgs/switch", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }
        if (!HttpMethods.IsGet(context.Request.Method)) return false;
        var path = context.Request.Path.Value ?? string.Empty;
        return path.Equals("/api/v1/admin/system/menus/systems", StringComparison.OrdinalIgnoreCase) ||
               path.Equals("/api/v1/admin/system/menus/business-systems", StringComparison.OrdinalIgnoreCase) ||
               path.Equals("/api/v1/admin/system/menus/my-business-systems", StringComparison.OrdinalIgnoreCase) ||
               path.Equals("/api/v1/admin/system/menus/my-tree", StringComparison.OrdinalIgnoreCase) ||
               path.Equals("/api/v1/admin/system/menus/my-permissions", StringComparison.OrdinalIgnoreCase);
    }

    private static bool IsAdministratorSetupEndpoint(PathString path) =>
        path.StartsWithSegments("/api/v1/admin/system/users", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWithSegments("/api/v1/admin/system/roles", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWithSegments("/api/v1/admin/system/api-actions", StringComparison.OrdinalIgnoreCase);
}
