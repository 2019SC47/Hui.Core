using Hui.Core.System.Dashboard;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;

namespace Hui.Core.System;

public sealed class SignalRDashboardChangeNotifier(
    IHubContext<DashboardHub> hub,
    ILogger<SignalRDashboardChangeNotifier> logger) : IDashboardChangeNotifier
{
    public async Task NotifyAsync(Guid orgId, string screen, string topic, CancellationToken cancellationToken = default)
    {
        try
        {
            await hub.Clients.Group(DashboardHub.GetScreenGroup(orgId, screen))
                .SendAsync("DashboardChanged", new DashboardChangedDto
                {
                    Screen = screen,
                    Topic = topic,
                    OccurredAt = DateTime.UtcNow
                }, cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Dashboard notification failed. OrgId={OrgId}, Screen={Screen}, Topic={Topic}", orgId, screen, topic);
        }
    }
}
