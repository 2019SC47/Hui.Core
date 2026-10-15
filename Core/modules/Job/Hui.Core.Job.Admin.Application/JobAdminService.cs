using Hui.Core.Identifiers;
using Hui.Core.Job.Entities;
using Hui.Core.Paging;
using Quartz;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Job.Admin;

public sealed class JobAdminService(ISqlSugarClient db, JobSchedulerService scheduler) : ITransientDependency
{
    public async Task<PageResult<JobDto>> GetJobsAsync(JobQuery input)
    {
        var query = db.Queryable<SJob>()
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Code.Contains(input.Keyword!) || x.Name.Contains(input.Keyword!))
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled)
            .OrderBy(x => x.Code);
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<JobDto>(rows.Select(Map).ToList(), total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveAsync(SaveJobInput input, Guid? userId)
    {
        if (string.IsNullOrWhiteSpace(input.Code) || string.IsNullOrWhiteSpace(input.Name) || string.IsNullOrWhiteSpace(input.JobClass))
        {
            throw new UserFriendlyException("任务编码、名称、运行类不能为空。");
        }
        try
        {
            _ = new CronExpression(input.Cron);
        }
        catch (FormatException)
        {
            throw new UserFriendlyException("Cron 表达式无效。");
        }
        if (!JobTypeResolver.IsValid(input.JobClass))
        {
            throw new UserFriendlyException("运行类不存在或未继承 ScheduledJobBase。");
        }

        var code = input.Code.Trim();
        if (await db.Queryable<SJob>()
                .Where(x => x.Code == code)
                .WhereIF(input.Id.HasValue, x => x.Id != input.Id!.Value)
                .AnyAsync())
        {
            throw new UserFriendlyException("任务编码已存在。");
        }

        var now = DateTime.UtcNow;
        SJob job;
        if (input.Id.HasValue)
        {
            job = await db.Queryable<SJob>().Where(x => x.Id == input.Id.Value).FirstAsync()
                ?? throw new UserFriendlyException("任务不存在。");
            job.Code = code;
            job.Name = input.Name.Trim();
            job.JobClass = input.JobClass.Trim();
            job.Cron = input.Cron.Trim();
            job.Args = input.Args;
            job.Enabled = input.Enabled;
            job.SyncStatus = "PENDING";
            job.SyncError = null;
            job.NextRunAt = null;
            job.UpdatedBy = userId;
            job.UpdatedAt = now;
            await db.Updateable(job).ExecuteCommandAsync();
        }
        else
        {
            job = new SJob
            {
                Id = IdGenerator.New(),
                Code = code,
                Name = input.Name.Trim(),
                JobClass = input.JobClass.Trim(),
                Cron = input.Cron.Trim(),
                Args = input.Args,
                Enabled = input.Enabled,
                CreatedBy = userId,
                CreatedAt = now
            };
            await db.Insertable(job).ExecuteCommandAsync();
        }

        try
        {
            await scheduler.SyncAsync(job);
        }
        catch (SchedulerException)
        {
            return job.Id;
        }
        return job.Id;
    }

    public async Task RetrySyncAsync(Guid id)
    {
        var job = await db.Queryable<SJob>().Where(x => x.Id == id).FirstAsync()
            ?? throw new UserFriendlyException("任务不存在。");
        try
        {
            await scheduler.SyncAsync(job);
        }
        catch (SchedulerException)
        {
            throw new UserFriendlyException("调度同步仍未成功，请检查服务器日志。");
        }
    }

    public async Task DeleteAsync(Guid id)
    {
        await scheduler.DeleteAsync(id);
        await db.Deleteable<SJobLog>().Where(x => x.JobId == id).ExecuteCommandAsync();
        await db.Deleteable<SJob>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public Task RunNowAsync(Guid id) => scheduler.RunNowAsync(id);

    public async Task<PageResult<JobLogDto>> GetLogsAsync(JobLogQuery input)
    {
        var query = db.Queryable<SJobLog>()
            .WhereIF(input.JobId.HasValue, x => x.JobId == input.JobId)
            .WhereIF(input.Success.HasValue, x => x.Success == input.Success)
            .OrderBy(x => x.StartedAt, OrderByType.Desc);
        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var items = rows.Select(x => new JobLogDto
        {
            Id = x.Id,
            JobId = x.JobId,
            FireId = x.FireId,
            StartedAt = x.StartedAt,
            FinishedAt = x.FinishedAt,
            DurationMs = x.DurationMs,
            Success = x.Success,
            Message = x.Message
        }).ToList();
        return new PageResult<JobLogDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    private static JobDto Map(SJob x) => new()
    {
        Id = x.Id,
        Code = x.Code,
        Name = x.Name,
        JobClass = x.JobClass,
        Cron = x.Cron,
        Args = x.Args,
        Enabled = x.Enabled,
        LastRunAt = x.LastRunAt,
        NextRunAt = x.NextRunAt,
        SyncStatus = x.SyncStatus,
        SyncError = x.SyncError,
        SyncedAt = x.SyncedAt
    };
}
