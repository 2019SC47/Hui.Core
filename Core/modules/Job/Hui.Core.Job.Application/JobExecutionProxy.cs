using System.Diagnostics;
using Hui.Core.Identifiers;
using Hui.Core.Job.Entities;
using Microsoft.Extensions.DependencyInjection;
using Quartz;
using SqlSugar;

namespace Hui.Core.Job;

[DisallowConcurrentExecution]
public sealed class JobExecutionProxy(IServiceScopeFactory scopeFactory) : IJob
{
    public async ValueTask Execute(IJobExecutionContext context, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(context.MergedJobDataMap.GetString("JobId"), out var jobId))
        {
            throw new JobExecutionException("JobId 无效。");
        }

        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ISqlSugarClient>();
        var job = await db.Queryable<SJob>().Where(x => x.Id == jobId).FirstAsync();
        if (job == null || !job.Enabled)
        {
            return;
        }

        var jobType = JobTypeResolver.Resolve(job.JobClass);
        if (jobType == null || jobType.IsAbstract || !typeof(ScheduledJobBase).IsAssignableFrom(jobType))
        {
            throw new JobExecutionException($"运行类无效：{job.JobClass}");
        }

        var startedAt = DateTime.UtcNow;
        var fireId = context.FireInstanceId ?? IdGenerator.New().ToString();
        var logId = IdGenerator.New();
        await db.Insertable(new SJobLog
        {
            Id = logId,
            JobId = job.Id,
            FireId = fireId,
            StartedAt = startedAt,
            Success = false
        }).ExecuteCommandAsync();

        var watch = Stopwatch.StartNew();
        try
        {
            var instance = (ScheduledJobBase)ActivatorUtilities.CreateInstance(scope.ServiceProvider, jobType);
            await instance.ExecuteAsync(new ScheduledJobContext
            {
                JobId = job.Id,
                Code = job.Code,
                Args = job.Args,
                FireTimeUtc = startedAt
            }, cancellationToken);

            watch.Stop();
            var finishedAt = DateTime.UtcNow;
            var nextRunAt = context.NextFireTimeUtc.HasValue
                ? context.NextFireTimeUtc.Value.UtcDateTime
                : (DateTime?)null;
            await db.Updateable<SJobLog>()
                .SetColumns(x => new SJobLog
                {
                    FinishedAt = finishedAt,
                    DurationMs = watch.ElapsedMilliseconds,
                    Success = true,
                    Message = null
                })
                .Where(x => x.Id == logId)
                .ExecuteCommandAsync();
            await db.Updateable<SJob>()
                .SetColumns(x => new SJob
                {
                    LastRunAt = finishedAt,
                    NextRunAt = nextRunAt
                })
                .Where(x => x.Id == job.Id)
                .ExecuteCommandAsync();
        }
        catch (Exception ex)
        {
            watch.Stop();
            var finishedAt = DateTime.UtcNow;
            var nextRunAt = context.NextFireTimeUtc.HasValue
                ? context.NextFireTimeUtc.Value.UtcDateTime
                : (DateTime?)null;
            var message = ex.Message.Length > 4000 ? ex.Message.Substring(0, 4000) : ex.Message;
            await db.Updateable<SJobLog>()
                .SetColumns(x => new SJobLog
                {
                    FinishedAt = finishedAt,
                    DurationMs = watch.ElapsedMilliseconds,
                    Success = false,
                    Message = message
                })
                .Where(x => x.Id == logId)
                .ExecuteCommandAsync();
            await db.Updateable<SJob>()
                .SetColumns(x => new SJob
                {
                    LastRunAt = finishedAt,
                    NextRunAt = nextRunAt
                })
                .Where(x => x.Id == job.Id)
                .ExecuteCommandAsync();
            throw;
        }
    }
}
