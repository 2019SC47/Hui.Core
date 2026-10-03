using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Dashboard;

public static class DashboardScreenCodes
{
    public const string Executive = "executive";
    public const string SupplyChain = "supply-chain";
    public const string Production = "production";
}

public sealed class DashboardChangedDto
{
    public string Screen { get; set; } = string.Empty;
    public string Topic { get; set; } = string.Empty;
    public DateTime OccurredAt { get; set; }
}

public interface IDashboardChangeNotifier
{
    Task NotifyAsync(Guid orgId, string screen, string topic, CancellationToken cancellationToken = default);
}

[ExposeServices(typeof(IDashboardChangeNotifier))]
public sealed class NullDashboardChangeNotifier : IDashboardChangeNotifier, ITransientDependency
{
    public Task NotifyAsync(Guid orgId, string screen, string topic, CancellationToken cancellationToken = default) =>
        Task.CompletedTask;
}
