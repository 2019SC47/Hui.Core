using Hui.Core.System.Authorization;
using Microsoft.AspNetCore.Routing;

namespace Hui.Core.HttpApi.Host.Middleware;

public sealed class AdminPermissionMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, UserPermissionService permissionService)
    {
        var path = context.Request.Path;
        if (!path.StartsWithSegments("/api/v1/admin", StringComparison.OrdinalIgnoreCase) ||
            IsBootstrapEndpoint(context))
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
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return;
        }

        var routeEndpoint = context.GetEndpoint() as RouteEndpoint;
        var route = routeEndpoint?.RoutePattern.RawText;
        if (string.IsNullOrWhiteSpace(route))
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return;
        }
        if (!route.StartsWith('/')) route = "/" + route;

        var allowed = await permissionService.HasApiPermissionAsync(
            userId,
            context.Request.Method.ToUpperInvariant(),
            route);
        if (!allowed)
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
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
