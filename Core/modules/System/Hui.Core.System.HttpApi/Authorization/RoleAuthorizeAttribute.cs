using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.DependencyInjection;
using SqlSugar;
using Hui.Core.System.Entities;

namespace Hui.Core.System.Authorization;

[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = true)]
public sealed class RoleAuthorizeAttribute(string roleCode) : Attribute, IAsyncAuthorizationFilter
{
    public string RoleCode { get; } = roleCode;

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

        var db = context.HttpContext.RequestServices.GetRequiredService<ISqlSugarClient>();
        var hasRole = await db.Queryable<SUserRole, SRole, SRoleFixedRole, SFixedRole>(
                (userRole, role, roleFixedRole, fixedRole) =>
                    userRole.RoleId == role.Id &&
                    role.Id == roleFixedRole.RoleId &&
                    roleFixedRole.FixedRoleId == fixedRole.Id)
            .Where((userRole, role, roleFixedRole, fixedRole) =>
                userRole.UserId == userId &&
                role.Enabled &&
                fixedRole.Code == RoleCode)
            .AnyAsync();

        if (!hasRole)
        {
            context.Result = new ForbidResult();
        }
    }
}

