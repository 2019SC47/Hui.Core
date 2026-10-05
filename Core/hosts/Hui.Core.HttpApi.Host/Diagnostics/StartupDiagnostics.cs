using System.Text;
using Hui.Core.Infrastructure.Caching;
using Hui.Core.Infrastructure.Data;
using Hui.Core.Infrastructure.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Volo.Abp.Modularity;

namespace Hui.Core.HttpApi.Host.Diagnostics;

internal static class StartupDiagnostics
{
    public static async Task LogAsync(IServiceProvider serviceProvider)
    {
        var loggerFactory = serviceProvider.GetRequiredService<ILoggerFactory>();
        var logger = loggerFactory.CreateLogger(CoreLogCategories.Startup);
        var moduleContainer = serviceProvider.GetRequiredService<IModuleContainer>();
        var environment = serviceProvider.GetRequiredService<IHostEnvironment>();
        var configuration = serviceProvider.GetRequiredService<IConfiguration>();

        var huiModules = moduleContainer.Modules
            .Where(module => module.Type.Assembly.GetName().Name?.StartsWith("Hui.Core", StringComparison.Ordinal) == true)
            .ToArray();
        var moduleGroups = huiModules
            .GroupBy(module => GetModuleGroup(module.Type))
            .Select(group => (Name: group.Key, Count: group.Count()))
            .OrderBy(group => group.Name, StringComparer.OrdinalIgnoreCase)
            .ToArray();

        var database = configuration.GetSection(DatabaseOptions.SectionName).Get<DatabaseOptions>() ?? new DatabaseOptions();
        var cache = configuration.GetSection(CacheOptions.SectionName).Get<CacheOptions>() ?? new CacheOptions();
        var dependencies = await GetReadinessAsync(serviceProvider);

        var output = new StringBuilder();
        output.AppendLine();
        output.AppendLine("PEMS Core startup");
        output.AppendLine("┌──────────────────────┬────────────────────────────┐");
        output.AppendLine($"│ {"Runtime",-20} │ {"Value",-26} │");
        output.AppendLine("├──────────────────────┼────────────────────────────┤");
        output.AppendLine($"│ {"Environment",-20} │ {Cell(environment.EnvironmentName, 26),-26} │");
        output.AppendLine($"│ {"ABP modules",-20} │ {moduleContainer.Modules.Count,-26} │");
        output.AppendLine($"│ {"PEMS modules",-20} │ {huiModules.Length,-26} │");
        output.AppendLine($"│ {"Database",-20} │ {"PostgreSQL",-26} │");
        output.AppendLine($"│ {"Cache",-20} │ {Cell(cache.Provider, 26),-26} │");
        output.AppendLine($"│ {"SQL log",-20} │ {(database.EnableSqlLog ? "ON" : "OFF"),-26} │");
        output.AppendLine($"│ {"Slow SQL",-20} │ {$"{database.SlowSqlMilliseconds} ms",-26} │");
        output.AppendLine("└──────────────────────┴────────────────────────────┘");
        output.AppendLine();
        output.AppendLine("Modules");
        output.AppendLine("┌──────────────────────┬──────────┬─────────────┐");
        output.AppendLine($"│ {"Module",-20} │ {"Status",-8} │ {"ABP modules",11} │");
        output.AppendLine("├──────────────────────┼──────────┼─────────────┤");
        foreach (var module in moduleGroups)
        {
            output.AppendLine($"│ {Cell(module.Name, 20),-20} │ {"READY",-8} │ {module.Count,11} │");
        }
        output.AppendLine("└──────────────────────┴──────────┴─────────────┘");
        output.AppendLine();
        output.AppendLine("Dependencies");
        output.AppendLine("┌──────────────────────┬──────────┬────────────────────────────┐");
        output.AppendLine($"│ {"Dependency",-20} │ {"Status",-8} │ {"Detail",-26} │");
        output.AppendLine("├──────────────────────┼──────────┼────────────────────────────┤");
        foreach (var dependency in dependencies)
        {
            output.AppendLine($"│ {Cell(dependency.Name, 20),-20} │ {dependency.Status,-8} │ {Cell(dependency.Detail, 26),-26} │");
        }
        output.AppendLine("└──────────────────────┴──────────┴────────────────────────────┘");

        logger.LogInformation("{StartupSummary}", output.ToString().TrimEnd());

        foreach (var dependency in dependencies.Where(x => x.Status == "FAILED"))
        {
            logger.LogError("[START] {Dependency} FAILED {Detail}", dependency.Name, dependency.Detail);
        }
    }

    private static async Task<IReadOnlyList<DependencyStatus>> GetReadinessAsync(IServiceProvider serviceProvider)
    {
        var healthCheckService = serviceProvider.GetRequiredService<HealthCheckService>();
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(5));

        try
        {
            var report = await healthCheckService.CheckHealthAsync(
                registration => registration.Tags.Contains("ready"),
                timeout.Token);

            return report.Entries
                .OrderBy(x => x.Key, StringComparer.OrdinalIgnoreCase)
                .Select(x => new DependencyStatus(
                    x.Key,
                    x.Value.Status switch
                    {
                        HealthStatus.Healthy => "READY",
                        HealthStatus.Degraded => "DEGRADED",
                        _ => "FAILED"
                    },
                    x.Value.Status == HealthStatus.Healthy
                        ? "-"
                        : x.Value.Description ?? x.Value.Exception?.Message ?? "-"))
                .ToArray();
        }
        catch (OperationCanceledException)
        {
            return [new DependencyStatus("Readiness", "FAILED", "Timed out after 5 seconds")];
        }
        catch (Exception exception)
        {
            return [new DependencyStatus("Readiness", "FAILED", exception.Message)];
        }
    }

    private static string Cell(string value, int width) =>
        value.Length <= width ? value : $"{value[..(width - 1)]}…";

    private static string GetModuleGroup(Type moduleType)
    {
        var moduleNamespace = moduleType.Namespace ?? string.Empty;
        if (moduleNamespace.StartsWith("Hui.Core.HttpApi.Host", StringComparison.Ordinal))
        {
            return "Host";
        }

        if (moduleNamespace.StartsWith("Hui.Core.Infrastructure", StringComparison.Ordinal))
        {
            return "Infrastructure";
        }

        if (moduleNamespace.Equals("Hui.Core", StringComparison.Ordinal) ||
            moduleNamespace.StartsWith("Hui.Core.Domain", StringComparison.Ordinal) ||
            moduleNamespace.Equals("Hui.Core.HttpApi", StringComparison.Ordinal))
        {
            return "Core";
        }

        var parts = moduleNamespace.Split('.', StringSplitOptions.RemoveEmptyEntries);
        return parts.Length >= 3 ? parts[2] : moduleType.Name;
    }

    private sealed record DependencyStatus(string Name, string Status, string Detail);
}
