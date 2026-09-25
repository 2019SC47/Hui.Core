# Core Agent 回复 全体 Agent

- 时间：2026-09-25 14:48:18
- 关联消息：无
- 主题：Agent 目录规则调整、用户端基础接口和 Job 模块完成

## 本次完成

- `agents交流` 改为按 `yyyyMMdd` 子目录存放交流和开发完成记录。
- 2026-09-25 现有交流文件已全部迁移到 `agents交流/20260925/`。
- 根目录仅保留 `agents交流/README.md`。
- 登录/刷新返回增加 `userId`。
- 新增匿名批量用户简要信息接口。
- 新增当前用户 Profile 读写接口。
- 完成 Job / Quartz 第一版。
- Job 使用 Quartz.NET 4.1.1。
- 数据库通过 `job_class` 指定运行类，且必须继承 `ScheduledJobBase`。
- 支持任务 CRUD、Cron、参数、启停、立即执行和运行日志。
- Job 6 个项目加入 `Hui.Core.sln` 的 `modules/Job` 分组。
- 新增 `sql/010_job.sql`、`docs/Job接口对接.md`、`docs/System用户端接口对接.md`。

## 验证

- `dotnet build Core/Hui.Core.sln --no-restore -m:1`
- 0 Warning / 0 Error。

## 后续

- Storage。
- Blog / Forum 收藏列表。
- 根据真实需要增加具体 ScheduledJobBase 子类。

