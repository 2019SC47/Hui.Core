# Job 定时任务接口对接

面向：AdminWeb / ExtJS7。

Job 没有用户端 HTTP API，管理接口统一：

```text
/api/v1/admin/jobs/...
```

## 1. 设计规则

- Quartz.NET 4.1.1。
- 任务配置保存在 `sys_job`。
- 运行日志保存在 `sys_job_log`。
- 数据库 `job_class` 直接指定运行类。
- 运行类必须继承 `ScheduledJobBase`。
- Quartz 只执行统一代理 `JobExecutionProxy`，代理再通过 DI 创建真实运行类。
- 同一个配置任务默认禁止并发执行。

任务类示例：

```csharp
public sealed class CacheCleanJob : ScheduledJobBase
{
    public override async Task ExecuteAsync(
        ScheduledJobContext context,
        CancellationToken cancellationToken)
    {
        // context.Args 为数据库配置参数。
    }
}
```

`job_class` 推荐填写完整类型名：

```text
Hui.Core.xxx.Jobs.CacheCleanJob
```

如果使用 Assembly Qualified Name 也支持。

## 2. 任务列表

```http
GET /api/v1/admin/jobs?pageIndex=1&pageSize=20&keyword=&enabled=
```

主要字段：

```text
id
code
name
jobClass
cron
args
enabled
lastRunAt
nextRunAt
```

## 3. 保存任务

```http
POST /api/v1/admin/jobs/save
```

```json
{
  "id": null,
  "code": "CACHE_CLEAN",
  "name": "缓存清理",
  "jobClass": "Hui.Core.xxx.Jobs.CacheCleanJob",
  "cron": "0 0/30 * * * ?",
  "args": "{\"days\":7}",
  "enabled": true
}
```

保存时会校验：

- Cron 是否有效。
- 运行类是否存在。
- 运行类是否继承 `ScheduledJobBase`。
- `code` 是否重复。

保存成功后立即同步 Quartz 调度，不需要重启服务。

## 4. 删除任务

```http
DELETE /api/v1/admin/jobs/{id}
```

同时删除 Quartz 调度和该任务运行日志。

## 5. 立即执行

```http
POST /api/v1/admin/jobs/{id}/run
```

用于后台“立即执行”。

任务仍通过相同的 `JobExecutionProxy` 执行并记录日志。

## 6. 执行日志

```http
GET /api/v1/admin/jobs/logs?pageIndex=1&pageSize=20&jobId=&success=
```

返回：

```text
fireId
startedAt
finishedAt
durationMs
success
message
```

失败日志第一版保存异常消息，不保存完整 StackTrace。

## 7. 后台页面建议

任务列表使用高信息密度表格：

- 编码
- 名称
- 运行类
- Cron
- 启用状态
- 上次执行时间
- 下次执行时间
- 操作：编辑 / 立即执行 / 日志 / 删除

编辑使用普通 Dialog 即可，不需要流程设计器。

日志建议 Drawer 或独立页面，支持按成功/失败筛选。

