using Hui.Core.Job.Entities;
using Microsoft.Extensions.Logging;
using Quartz;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Job;

public sealed class JobSchedulerService(
    ISchedulerFactory schedulerFactory,
    ISqlSugarClient db,
    ILogger<JobSchedulerService> logger) : ITransientDependency
{
    public async Task SyncAllAsync(CancellationToken cancellationToken = default)
    {
        var jobs = await db.Queryable<SJob>().Where(x => x.Enabled).ToListAsync(cancellationToken);
        foreach (var job in jobs)
        {
            cancellationToken.ThrowIfCancellationRequested();
            try
            {
                _ = new CronExpression(job.Cron);
            }
            catch (FormatException)
            {
                logger.LogError("跳过配置无效的任务 {JobId}：Cron 表达式无效。", job.Id);
                continue;
            }
            if (!JobTypeResolver.IsValid(job.JobClass))
            {
                logger.LogError("跳过配置无效的任务 {JobId}：运行类无效。", job.Id);
                continue;
            }

            await SyncAsync(job, cancellationToken);
        }
    }

    public async Task SyncAsync(SJob job, CancellationToken cancellationToken = default)
    {
        var jobKey = GetJobKey(job.Id);
        var triggerKey = GetTriggerKey(job.Id);
        try
        {
            var scheduler = await schedulerFactory.GetScheduler(cancellationToken);
            if (!job.Enabled)
            {
                await scheduler.DeleteJob(jobKey, cancellationToken);
                await UpdateNextRunAsync(job.Id, null);
                return;
            }

            try
            {
                _ = new CronExpression(job.Cron);
            }
            catch (FormatException)
            {
                throw new InvalidOperationException($"Cron 表达式无效：{job.Cron}");
            }
            if (!JobTypeResolver.IsValid(job.JobClass))
            {
                throw new InvalidOperationException($"运行类无效或未继承 ScheduledJobBase：{job.JobClass}");
            }

            var detail = JobBuilder.Create<JobExecutionProxy>()
                .WithIdentity(jobKey)
                .UsingJobData("JobId", job.Id.ToString())
                .Build();

            var trigger = TriggerBuilder.Create()
                .WithIdentity(triggerKey)
                .ForJob(detail)
                .WithCronSchedule(job.Cron)
                .StartNow()
                .Build();

            if (await scheduler.GetJobDetail(jobKey, cancellationToken) == null)
            {
                await scheduler.ScheduleJob(detail, trigger, new ScheduleJobOptions(), cancellationToken);
            }
            else if (await scheduler.GetTrigger(triggerKey, cancellationToken) != null)
            {
                await scheduler.RescheduleJob(triggerKey, trigger, cancellationToken);
            }
            else
            {
                await scheduler.ScheduleJob(trigger, new ScheduleJobOptions(), cancellationToken);
            }

            var scheduledTrigger = await scheduler.GetTrigger(triggerKey, cancellationToken);
            var nextRunAt = scheduledTrigger?.NextFireTimeUtc?.UtcDateTime;
            await db.Updateable<SJob>()
                .SetColumns(x => new SJob
                {
                    SyncStatus = "SYNCED",
                    SyncError = null,
                    SyncedAt = DateTime.UtcNow,
                    NextRunAt = nextRunAt
                })
                .Where(x => x.Id == job.Id)
                .ExecuteCommandAsync();
        }
        catch (SchedulerException ex)
        {
            logger.LogError(ex, "同步任务调度失败 {JobId}", job.Id);
            await MarkFailedAsync(job.Id);
            throw;
        }
    }


    public async Task DeleteAsync(Guid jobId, CancellationToken cancellationToken = default)
    {
        var scheduler = await schedulerFactory.GetScheduler(cancellationToken);
        await scheduler.DeleteJob(GetJobKey(jobId), cancellationToken);
    }

    public async Task RunNowAsync(Guid jobId, CancellationToken cancellationToken = default)
    {
        var scheduler = await schedulerFactory.GetScheduler(cancellationToken);
        var key = GetJobKey(jobId);
        if (await scheduler.GetJobDetail(key, cancellationToken) == null)
        {
            var job = await db.Queryable<SJob>().Where(x => x.Id == jobId).FirstAsync(cancellationToken)
                ?? throw new InvalidOperationException("任务不存在。");
            await SyncAsync(job, cancellationToken);
        }
        await scheduler.TriggerJob(key, null, cancellationToken);
    }

    public async Task<DateTime?> GetNextRunAsync(Guid jobId, CancellationToken cancellationToken = default)
    {
        var scheduler = await schedulerFactory.GetScheduler(cancellationToken);
        var trigger = await scheduler.GetTrigger(GetTriggerKey(jobId), cancellationToken);
        return trigger?.NextFireTimeUtc?.UtcDateTime;
    }

    private Task UpdateNextRunAsync(Guid jobId, DateTime? nextRunAt) =>
        db.Updateable<SJob>()
            .SetColumns(x => new SJob
            {
                NextRunAt = nextRunAt,
                SyncStatus = "SYNCED",
                SyncError = null,
                SyncedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == jobId)
            .ExecuteCommandAsync();

    private Task MarkFailedAsync(Guid jobId) =>
        db.Updateable<SJob>()
            .SetColumns(x => new SJob
            {
                SyncStatus = "FAILED",
                SyncError = "调度同步失败，请检查服务器日志后重试。",
                NextRunAt = null
            })
            .Where(x => x.Id == jobId)
            .ExecuteCommandAsync();

    private static JobKey GetJobKey(Guid id) => new($"job-{id:N}", "aster");
    private static TriggerKey GetTriggerKey(Guid id) => new($"trigger-{id:N}", "aster");
}
