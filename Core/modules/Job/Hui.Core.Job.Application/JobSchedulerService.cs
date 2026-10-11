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
            if (!CronExpression.IsValidExpression(job.Cron))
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
        var scheduler = await schedulerFactory.GetScheduler(cancellationToken);
        var jobKey = GetJobKey(job.Id);
        var triggerKey = GetTriggerKey(job.Id);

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

        await scheduler.DeleteJob(jobKey, cancellationToken);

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

        await scheduler.ScheduleJob(detail, trigger, new ScheduleJobOptions(), cancellationToken);
        await UpdateNextRunAsync(job.Id, trigger.NextFireTimeUtc?.UtcDateTime);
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
            .SetColumns(x => x.NextRunAt == nextRunAt)
            .Where(x => x.Id == jobId)
            .ExecuteCommandAsync();

    private static JobKey GetJobKey(Guid id) => new($"job-{id:N}", "aster");
    private static TriggerKey GetTriggerKey(Guid id) => new($"trigger-{id:N}", "aster");
}
