using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using Hui.Core.System.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc.ActionConstraints;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Mvc.Infrastructure;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.DependencyInjection;
using SqlSugar;

namespace Hui.Core.System.Authorization;

public sealed class ApiActionSyncService(
    IActionDescriptorCollectionProvider actions,
    IServiceScopeFactory scopeFactory,
    ILogger<ApiActionSyncService> logger) : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        try
        {
            await SyncAsync();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "API action sync failed.");
        }
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    private async Task SyncAsync()
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ISqlSugarClient>();

        var current = await db.Queryable<SApiAction>().ToListAsync();
        var currentMap = current.ToDictionary(
            x => BuildKey(x.HttpMethod, x.Url),
            StringComparer.OrdinalIgnoreCase);

        var now = DateTime.UtcNow;
        var inserts = new List<SApiAction>();
        var updates = new List<SApiAction>();

        foreach (var item in GetActions())
        {
            var key = BuildKey(item.HttpMethod, item.Url);
            if (!currentMap.TryGetValue(key, out var exists))
            {
                item.Id = IdGenerator.New();
                item.CreatedAt = now;
                inserts.Add(item);
                continue;
            }

            var shouldFillPermission = string.IsNullOrWhiteSpace(exists.PermissionCode) &&
                                       !string.IsNullOrWhiteSpace(item.PermissionCode);
            if (exists.Controller == item.Controller &&
                exists.Action == item.Action &&
                exists.AuthType == item.AuthType &&
                exists.RoleCode == item.RoleCode &&
                !shouldFillPermission)
            {
                continue;
            }

            exists.Name = item.Name;
            exists.Controller = item.Controller;
            exists.Action = item.Action;
            exists.AuthType = item.AuthType;
            exists.RoleCode = item.RoleCode;
            if (shouldFillPermission)
            {
                exists.PermissionCode = item.PermissionCode;
            }
            exists.UpdatedAt = now;
            updates.Add(exists);
        }

        if (inserts.Count > 0)
        {
            await db.Insertable(inserts).ExecuteCommandAsync();
        }

        if (updates.Count > 0)
        {
            await db.Updateable(updates).ExecuteCommandAsync();
        }

        logger.LogInformation("API action sync completed. Added {Added}, updated {Updated}.", inserts.Count, updates.Count);
    }

    private List<SApiAction> GetActions()
    {
        var result = new List<SApiAction>();

        foreach (var descriptor in actions.ActionDescriptors.Items.OfType<ControllerActionDescriptor>())
        {
            var route = descriptor.AttributeRouteInfo?.Template;
            if (string.IsNullOrWhiteSpace(route))
            {
                continue;
            }

            if (!route.StartsWith('/'))
            {
                route = "/" + route;
            }

            var methods = descriptor.ActionConstraints?
                .OfType<HttpMethodActionConstraint>()
                .SelectMany(x => x.HttpMethods)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToArray();

            if (methods == null || methods.Length == 0)
            {
                methods = ["GET"];
            }

            var metadata = descriptor.EndpointMetadata;
            var role = metadata.OfType<RoleAuthorizeAttribute>().LastOrDefault();
            var authType = metadata.OfType<AllowAnonymousAttribute>().Any()
                ? ApiAuthTypes.Anonymous
                : role != null
                    ? ApiAuthTypes.Role
                    : metadata.OfType<PermissionAuthorizeAttribute>().Any()
                        ? ApiAuthTypes.Permission
                        : metadata.OfType<AuthorizeAttribute>().Any()
                            ? ApiAuthTypes.Authenticated
                            : ApiAuthTypes.Anonymous;

            foreach (var method in methods)
            {
                result.Add(new SApiAction
                {
                    Name = descriptor.ActionName,
                    Controller = descriptor.ControllerName,
                    Action = descriptor.ActionName,
                    HttpMethod = method.ToUpperInvariant(),
                    Url = route,
                    AuthType = authType,
                    RoleCode = role?.RoleCode,
                    PermissionCode = ResolveDefaultPermissionCode(route),
                    Enabled = true
                });
            }
        }

        return result
            .GroupBy(x => BuildKey(x.HttpMethod, x.Url), StringComparer.OrdinalIgnoreCase)
            .Select(x => x.First())
            .ToList();
    }

    private static string? ResolveDefaultPermissionCode(string route)
    {
        var path = route.ToLowerInvariant();
        if (path.StartsWith("/api/v1/admin/blog")) return "content.blog";
        if (path.StartsWith("/api/v1/admin/forum")) return "content.forum";
        if (path.StartsWith("/api/v1/admin/space")) return "content.space";
        if (path.StartsWith("/api/v1/admin/social")) return "content.social";
        if (path.StartsWith("/api/v1/admin/chat")) return "content.chat";
        if (path.StartsWith("/api/v1/admin/video")) return "content.video";
        if (path.StartsWith("/api/v1/admin/podcast")) return "content.podcast";
        if (path.StartsWith("/api/v1/admin/games")) return "content.game";
        if (path.StartsWith("/api/v1/admin/mall")) return "mall.manage";
        if (path.StartsWith("/api/v1/admin/members")) return "member.manage";
        if (path.StartsWith("/api/v1/admin/jobs")) return "system.job";
        if (path.StartsWith("/api/v1/admin/storage")) return "system.storage";

        if (path.StartsWith("/api/v1/admin/system/users")) return "system.user";
        if (path.StartsWith("/api/v1/admin/system/roles")) return "system.role";
        if (path.StartsWith("/api/v1/admin/system/menus")) return "system.menu";
        if (path.StartsWith("/api/v1/admin/system/api-actions")) return "system.api-action";
        if (path.StartsWith("/api/v1/admin/system/orgs") ||
            path.StartsWith("/api/v1/admin/system/departments") ||
            path.StartsWith("/api/v1/admin/system/employees")) return "system.org";
        if (path.StartsWith("/api/v1/admin/system/dicts") ||
            path.StartsWith("/api/v1/admin/system/i18n")) return "system.dict";
        if (path.StartsWith("/api/v1/admin/system/configs")) return "system.config";
        if (path.StartsWith("/api/v1/admin/system/blacklist") ||
            path.StartsWith("/api/v1/admin/system/login-logs") ||
            path.StartsWith("/api/v1/admin/system/operation-logs")) return "system.security";
        if (path.StartsWith("/api/v1/admin/system/notifications")) return "system.notification";
        if (path.StartsWith("/api/v1/admin/system/reports")) return "system.report";
        if (path.StartsWith("/api/v1/admin/system/grid-layouts")) return "system.layout";
        return null;
    }

    private static string BuildKey(string method, string url) => $"{method.ToUpperInvariant()} {url}";
}

