using Hui.Core.System.Authorization;
using Hui.Core.System.Dashboard;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Hui.Core.System;

[Authorize]
public sealed class DashboardHub(UserPermissionService permissionService) : Hub
{
    private static readonly (string Permission, string Screen)[] ScreenPermissions =
    [
        ("erp.dashboard.view", DashboardScreenCodes.Executive),
        ("erp.dashboard.supply-chain.view", DashboardScreenCodes.SupplyChain),
        ("mes.dashboard.view", DashboardScreenCodes.Production)
    ];

    public override async Task OnConnectedAsync()
    {
        if (!string.Equals(Context.User?.FindFirst("Platform")?.Value, "internal", StringComparison.OrdinalIgnoreCase))
            throw new HubException("Forbidden");

        var userId = GetUserId();
        var orgId = GetOrgId();
        var permissions = await permissionService.GetPermissionCodesAsync(userId);
        var isAdministrator = permissions.Contains("*");

        foreach (var item in ScreenPermissions)
        {
            if (isAdministrator || permissions.Contains(item.Permission))
                await Groups.AddToGroupAsync(Context.ConnectionId, GetScreenGroup(orgId, item.Screen));
        }

        await base.OnConnectedAsync();
    }

    public static string GetScreenGroup(Guid orgId, string screen) => $"dashboard:{orgId:N}:{screen}";

    private Guid GetUserId()
    {
        var value = Context.User?.FindFirst("Uid")?.Value ?? Context.User?.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new HubException("Unauthorized");
    }

    private Guid GetOrgId()
    {
        var value = Context.User?.FindFirst("OrgId")?.Value;
        return Guid.TryParse(value, out var orgId) ? orgId : throw new HubException("Organization required");
    }
}
