using Hui.Core.Job;
using Hui.Core.System.Configs;
using Hui.Core.System.Entities;
using Microsoft.Extensions.Logging;
using SqlSugar;

namespace Hui.Core.System.Maintenance;

public sealed class SystemCleanupJob(
    ISqlSugarClient db,
    ConfigService configService,
    ILogger<SystemCleanupJob> logger) : ScheduledJobBase
{
    public override async Task ExecuteAsync(ScheduledJobContext context, CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var operationLogDays = await configService.GetIntAsync(
            "system.operation_log.retention_days", 180, 1, 3650);
        var loginLogDays = await configService.GetIntAsync(
            "system.login_log.retention_days", 180, 1, 3650);

        var refreshTokenCount = await db.Deleteable<SRefreshToken>()
            .Where(x => x.ExpiresAt <= now)
            .ExecuteCommandAsync();
        var operationLogCount = await db.Deleteable<SOperationLog>()
            .Where(x => x.CreatedAt < now.AddDays(-operationLogDays))
            .ExecuteCommandAsync();
        var loginLogCount = await db.Deleteable<SLoginLog>()
            .Where(x => x.CreatedAt < now.AddDays(-loginLogDays))
            .ExecuteCommandAsync();

        logger.LogInformation(
            "System cleanup completed. RefreshTokens={RefreshTokens}, OperationLogs={OperationLogs}, LoginLogs={LoginLogs}",
            refreshTokenCount, operationLogCount, loginLogCount);
    }
}
