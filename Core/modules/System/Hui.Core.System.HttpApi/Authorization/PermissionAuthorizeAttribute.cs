using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.AspNetCore.Routing;
using SqlSugar;
using Hui.Core.System.Entities;

namespace Hui.Core.System.Authorization;

[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class PermissionAuthorizeAttribute : Attribute, IAsyncAuthorizationFilter
{
    public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        var user = context.HttpContext.User;
        if (user.Identity?.IsAuthenticated != true)
        {
            context.Result = new UnauthorizedResult();
            return;
        }

        var userIdValue = user.FindFirst("Uid")?.Value
            ?? user.FindFirst("sub")?.Value;

        if (!Guid.TryParse(userIdValue, out var userId))
        {
            context.Result = new UnauthorizedResult();
            return;
        }

        var request = context.HttpContext.Request;
        var httpMethod = request.Method.ToUpperInvariant();
        var routeEndpoint = context.HttpContext.GetEndpoint() as RouteEndpoint;
        var url = routeEndpoint?.RoutePattern.RawText ?? request.Path.Value ?? string.Empty;
        if (!url.StartsWith('/'))
        {
            url = "/" + url;
        }
        var db = context.HttpContext.RequestServices.GetRequiredService<ISqlSugarClient>();

        var apiAction = await db.Queryable<SApiAction>()
            .Where(x => x.Enabled && x.HttpMethod == httpMethod && x.Url == url)
            .FirstAsync();

        if (apiAction == null || string.IsNullOrWhiteSpace(apiAction.PermissionCode))
        {
            context.Result = new ForbidResult();
            return;
        }

        var hasPermission = await db.Queryable<SUserRole, SRole, SRolePermission>((userRole, role, permission) =>
                userRole.RoleId == role.Id && role.Id == permission.RoleId)
            .Where((userRole, role, permission) =>
                userRole.UserId == userId &&
                role.Enabled &&
                permission.PermissionCode == apiAction.PermissionCode)
            .AnyAsync();

        if (!hasPermission)
        {
            context.Result = new ForbidResult();
        }
    }
}

