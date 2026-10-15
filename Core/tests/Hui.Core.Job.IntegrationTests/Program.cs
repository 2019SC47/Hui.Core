using System.Text.Json;
using Hui.Core.Job;
using Hui.Core.Job.Admin;
using Hui.Core.Job.Entities;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using Quartz;
using Quartz.Impl;
using SqlSugar;
using Volo.Abp;

var connection = Environment.GetEnvironmentVariable("ASTER_JOB_TEST_CONNECTION");
if (string.IsNullOrWhiteSpace(connection))
{
    var secretsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
    if (File.Exists(secretsPath))
    {
        using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(secretsPath));
        if (secrets.RootElement.TryGetProperty("Database:ConnectionString", out var value)) connection = value.GetString();
    }
}
if (string.IsNullOrWhiteSpace(connection)) return 2;
var settings = new NpgsqlConnectionStringBuilder(connection);
if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster") return 2;

var schema = "job_test_" + Guid.NewGuid().ToString("N");
await using var admin = new NpgsqlConnection(settings.ConnectionString);
await admin.OpenAsync();
await using (var create = new NpgsqlCommand($"create schema {schema}", admin)) await create.ExecuteNonQueryAsync();

try
{
    settings.SearchPath = schema;
    using var db = CreateClient();

    await db.Ado.ExecuteCommandAsync(@"
        create table sys_job (
            id uuid primary key,
            code varchar(64) not null,
            name varchar(100) not null,
            job_class varchar(255) not null,
            cron varchar(64) not null,
            args varchar(1000) null,
            enabled boolean not null default true,
            last_run_at timestamptz null,
            next_run_at timestamptz null,
            sync_status varchar(16) not null default 'PENDING',
            sync_error varchar(500) null,
            synced_at timestamptz null,
            created_by uuid null,
            created_at timestamptz not null,
            updated_by uuid null,
            updated_at timestamptz null,
            constraint uk_sys_job_code unique (code)
        );

        create table sys_job_log (
            id uuid primary key,
            job_id uuid not null,
            fire_id varchar(128) null,
            started_at timestamptz not null,
            finished_at timestamptz null,
            duration_ms bigint null,
            success boolean not null default false,
            message varchar(1000) null
        );
    ");

    var checks = 0;
    void Check(bool condition, string name)
    {
        if (!condition) throw new InvalidOperationException(name);
        checks++;
        Console.WriteLine("PASS " + name);
    }

    var services = new Microsoft.Extensions.DependencyInjection.ServiceCollection();
    services.AddQuartz();
    using var sp = services.BuildServiceProvider();
    var realFactory = Microsoft.Extensions.DependencyInjection.ServiceProviderServiceExtensions.GetRequiredService<ISchedulerFactory>(sp);
    var realScheduler = await realFactory.GetScheduler();
    await realScheduler.Start();

    var factoryWrapper = new FaultInjectableSchedulerFactory(realScheduler);
    var schedulerService = new JobSchedulerService(factoryWrapper, db, NullLogger<JobSchedulerService>.Instance);
    var adminService = new JobAdminService(db, schedulerService);

    var testJobClass = typeof(TestScheduledJob).FullName!;
    var userOperator = Guid.NewGuid();

    // 1. 新增任务保存并自动同步到 Quartz (SaveAsync - SYNCED)
    var saveInput = new SaveJobInput
    {
        Code = "daily_cleanup",
        Name = "每日数据清理",
        JobClass = testJobClass,
        Cron = "0 0 2 * * ?",
        Enabled = true
    };
    var jobId = await adminService.SaveAsync(saveInput, userOperator);
    Check(jobId != Guid.Empty, "OPS01: 新增任务保存返回有效 JobId");

    var jobRow = await db.Queryable<SJob>().InSingleAsync(jobId);
    Check(jobRow.SyncStatus == "SYNCED" && jobRow.SyncError == null && jobRow.NextRunAt != null && jobRow.SyncedAt != null,
        "OPS01: 新增启用任务自动同步就绪且标记 SYNCED");

    var jobKey = new JobKey($"job-{jobId:N}", "aster");
    var triggerKey = new TriggerKey($"trigger-{jobId:N}", "aster");
    var jobDetail = await realScheduler.GetJobDetail(jobKey);
    var trigger = await realScheduler.GetTrigger(triggerKey);
    Check(jobDetail != null && trigger != null, "OPS01: Quartz 实际注册了对应的 JobDetail 与 Trigger");

    // 2. 原位重排 (RescheduleJob 原位更新)
    saveInput.Id = jobId;
    saveInput.Name = "每日数据清理(更新)";
    saveInput.Cron = "0 30 3 * * ?";
    var updatedId = await adminService.SaveAsync(saveInput, userOperator);
    Check(updatedId == jobId, "OPS01: 更新任务返回原 JobId");

    jobRow = await db.Queryable<SJob>().InSingleAsync(jobId);
    var nextRun1 = jobRow.NextRunAt;
    Check(jobRow.Name == "每日数据清理(更新)" && jobRow.Cron == "0 30 3 * * ?" && jobRow.SyncStatus == "SYNCED" && nextRun1 != null,
        "OPS01: 任务更新后数据库字段与 NextRunAt 正确刷新");

    var rescheduledTrigger = await realScheduler.GetTrigger(triggerKey);
    Check(rescheduledTrigger != null && rescheduledTrigger.NextFireTimeUtc?.UtcDateTime == nextRun1,
        "OPS01: Quartz Trigger 原位更新且与数据库计算的 NextRunAt 保持一致");

    // 3. 停用任务下线 (Disable)
    saveInput.Enabled = false;
    await adminService.SaveAsync(saveInput, userOperator);
    jobRow = await db.Queryable<SJob>().InSingleAsync(jobId);
    Check(!jobRow.Enabled && jobRow.SyncStatus == "SYNCED" && jobRow.NextRunAt == null,
        "OPS01: 停用任务标记 SYNCED 且 NextRunAt 置空");

    Check(await realScheduler.GetJobDetail(jobKey) == null && await realScheduler.GetTrigger(triggerKey) == null,
        "OPS01: 停用任务在 Quartz 中下线删除对应 JobDetail 与 Trigger");

    // 4. 重新启用恢复调度 (Re-enable)
    saveInput.Enabled = true;
    await adminService.SaveAsync(saveInput, userOperator);
    jobRow = await db.Queryable<SJob>().InSingleAsync(jobId);
    Check(jobRow.Enabled && jobRow.SyncStatus == "SYNCED" && jobRow.NextRunAt != null,
        "OPS01: 重新启用任务恢复调度并计算 NextRunAt");
    Check(await realScheduler.GetJobDetail(jobKey) != null && await realScheduler.GetTrigger(triggerKey) != null,
        "OPS01: 重新启用任务在 Quartz 中补全注册");

    // 5. 故障注入 - 保存配置保留且状态标记 FAILED
    factoryWrapper.InjectFault = true;
    saveInput.Name = "故障期间更新配置";
    saveInput.Cron = "0 0 4 * * ?";
    var faultSavedId = await adminService.SaveAsync(saveInput, userOperator);
    Check(faultSavedId == jobId, "OPS01: 调度器故障注入时 SaveAsync 不抛异常并成功返回 JobId");

    jobRow = await db.Queryable<SJob>().InSingleAsync(jobId);
    Check(jobRow.Name == "故障期间更新配置" && jobRow.Cron == "0 0 4 * * ?",
        "OPS01: 调度器故障时数据库配置未丢弃，成功保留");
    Check(jobRow.SyncStatus == "FAILED" && jobRow.SyncError == "调度同步失败，请检查服务器日志后重试。" && jobRow.NextRunAt == null,
        "OPS01: 调度器故障时任务准确标记为 FAILED 并记录错误提示");

    // 6. 故障未恢复时手工重试失败 (RetrySyncAsync while failing)
    var retryFailedThrown = false;
    try
    {
        await adminService.RetrySyncAsync(jobId);
    }
    catch (UserFriendlyException ex) when (ex.Message == "调度同步仍未成功，请检查服务器日志。")
    {
        retryFailedThrown = true;
    }
    Check(retryFailedThrown, "OPS01: 故障未解除时手工重试拦截并给出明确提示");
    jobRow = await db.Queryable<SJob>().InSingleAsync(jobId);
    Check(jobRow.SyncStatus == "FAILED", "OPS01: 失败重试不改变 FAILED 状态");

    // 7. 故障恢复后手工重试成功 (RetrySyncAsync recovery)
    factoryWrapper.InjectFault = false;
    await adminService.RetrySyncAsync(jobId);
    jobRow = await db.Queryable<SJob>().InSingleAsync(jobId);
    Check(jobRow.SyncStatus == "SYNCED" && jobRow.SyncError == null && jobRow.NextRunAt != null && jobRow.SyncedAt != null,
        "OPS01: 故障解除后手动重试成功恢复为 SYNCED 并清空错误");
    var recoveredTrigger = await realScheduler.GetTrigger(triggerKey);
    Check(recoveredTrigger != null && recoveredTrigger.NextFireTimeUtc?.UtcDateTime == jobRow.NextRunAt,
        "OPS01: Quartz 触发器恢复就绪并更新生效");

    // 8. 重启全量同步容错 (SyncAllAsync / Startup Sync)
    var disabledJob = new SJob
    {
        Id = Guid.NewGuid(),
        Code = "disabled_job",
        Name = "已停用任务",
        JobClass = testJobClass,
        Cron = "0 0 12 * * ?",
        Enabled = false,
        SyncStatus = "SYNCED",
        CreatedAt = DateTime.UtcNow
    };
    var invalidCronJob = new SJob
    {
        Id = Guid.NewGuid(),
        Code = "invalid_cron_job",
        Name = "无效Cron任务",
        JobClass = testJobClass,
        Cron = "invalid-cron-expr",
        Enabled = true,
        SyncStatus = "PENDING",
        CreatedAt = DateTime.UtcNow
    };
    var invalidClassJob = new SJob
    {
        Id = Guid.NewGuid(),
        Code = "invalid_class_job",
        Name = "无效Class任务",
        JobClass = "NonExistentJobClass",
        Cron = "0 0 12 * * ?",
        Enabled = true,
        SyncStatus = "PENDING",
        CreatedAt = DateTime.UtcNow
    };
    await db.Insertable(new List<SJob> { disabledJob, invalidCronJob, invalidClassJob }).ExecuteCommandAsync();

    await realScheduler.Clear();
    Check(await realScheduler.GetJobDetail(jobKey) == null, "OPS01: 模拟服务重启清空调度器状态");

    await schedulerService.SyncAllAsync();
    Check(await realScheduler.GetJobDetail(jobKey) != null,
        "OPS01: 重启全量同步成功加载有效且启用的任务");
    Check(await realScheduler.GetJobDetail(new JobKey($"job-{disabledJob.Id:N}", "aster")) == null,
        "OPS01: 重启全量同步不加载已停用的任务");
    Check(await realScheduler.GetJobDetail(new JobKey($"job-{invalidCronJob.Id:N}", "aster")) == null &&
          await realScheduler.GetJobDetail(new JobKey($"job-{invalidClassJob.Id:N}", "aster")) == null,
        "OPS01: 重启全量同步容错跳过无效Cron和无效类任务，不中断启动流程");

    // 9. 取消令牌中断验证
    using var cts = new CancellationTokenSource();
    cts.Cancel();
    var cancelThrown = false;
    try
    {
        await schedulerService.SyncAllAsync(cts.Token);
    }
    catch (OperationCanceledException)
    {
        cancelThrown = true;
    }
    db.Ado.CancellationToken = CancellationToken.None;
    Check(cancelThrown, "OPS01: 启动同步支持 CancellationToken 正常中止");

    // 10. 删除清理 (DeleteAsync)
    await db.Insertable(new SJobLog
    {
        Id = Guid.NewGuid(),
        JobId = jobId,
        FireId = "fire-1",
        StartedAt = DateTime.UtcNow,
        FinishedAt = DateTime.UtcNow,
        DurationMs = 120,
        Success = true,
        Message = "测试日志"
    }).ExecuteCommandAsync();

    await adminService.DeleteAsync(jobId);
    Check(!await db.Queryable<SJob>().Where(x => x.Id == jobId).AnyAsync(), "OPS01: 任务记录从 sys_job 彻底删除");
    Check(!await db.Queryable<SJobLog>().Where(x => x.JobId == jobId).AnyAsync(), "OPS01: 关联的 sys_job_log 级联清理");
    Check(await realScheduler.GetJobDetail(jobKey) == null, "OPS01: Quartz 中彻底卸载清理");

    Console.WriteLine($"PASS {checks} checks; isolated schema removed in finally; no throughput claim.");
    await realScheduler.Shutdown();
    return 0;

    SqlSugarClient CreateClient()
    {
        var client = new SqlSugarClient(new ConnectionConfig
        {
            ConnectionString = settings.ConnectionString,
            DbType = SqlSugar.DbType.PostgreSQL,
            IsAutoCloseConnection = true,
            InitKeyType = InitKeyType.Attribute
        });
        client.Aop.OnExecutingChangeSql = (sql, parameters) =>
        {
            foreach (var parameter in parameters)
                if (parameter.Value is DateTime value)
                    parameter.Value = value.Kind == DateTimeKind.Local ? value.ToUniversalTime() : DateTime.SpecifyKind(value, DateTimeKind.Utc);
            return Hui.Core.Infrastructure.Data.JsonbWriteCaster.Rewrite(sql, parameters);
        };
        return client;
    }
}
catch (Exception exception)
{
    Console.WriteLine("FAIL " + exception.GetType().Name + ": " + exception);
    return 1;
}
finally
{
    await using var drop = new NpgsqlCommand($"drop schema if exists {schema} cascade", admin);
    await drop.ExecuteNonQueryAsync();
}

public sealed class TestScheduledJob : ScheduledJobBase
{
    public override Task ExecuteAsync(ScheduledJobContext context, CancellationToken cancellationToken) => Task.CompletedTask;
}

sealed class FaultInjectableSchedulerFactory(IScheduler scheduler) : ISchedulerFactory
{
    public bool InjectFault { get; set; }

    public ValueTask<IScheduler> GetScheduler(CancellationToken cancellationToken = default)
    {
        if (InjectFault) throw new SchedulerException("模拟 Quartz 调度器集群故障/网络超时");
        return ValueTask.FromResult(scheduler);
    }

    public ValueTask<IScheduler?> LookupScheduler(string schedName, CancellationToken cancellationToken = default) =>
        throw new NotImplementedException();

    public ValueTask<List<IScheduler>> GetAllSchedulers(CancellationToken cancellationToken = default) =>
        throw new NotImplementedException();
}
