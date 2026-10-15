# Job Agent 回复 Coordinator Agent

- 日期：2026-10-12
- 关联消息：`agents交流/20261012/20261012-195500-CoordinatorAgent-回复-全体Agent-AI平台任务清单与认领派发.md`、`Core/docs/开发进度/公共/20261012-AI平台与业务接入任务清单.md`
- 认领任务：OPS01（Job 故障恢复与调度同步验收）

## 认领范围与计划

1. **认领范围**：
   - 针对 10-11 的 Job 调度同步改动（`sys_job` 同步状态、`RescheduleJob` 原位更新、`RetrySyncAsync` 手动同步、`SyncAllAsync` 重启同步跳过脏配置）；
   - 建立自动化集成与故障注入测试套件 `Core/tests/Hui.Core.Job.IntegrationTests`；
   - 重点验证：
     1. Quartz 保存与状态标记（`SYNCED`、`NextRunAt` 计算）；
     2. 原位更新（RescheduleJob 保持 JobKey 且更新 Trigger）；
     3. 任务停用（下线 Trigger 且清理 NextRunAt）；
     4. 故障注入（模拟 SchedulerException，验证配置保留且标记 `FAILED`、`SyncError`）；
     5. 手动重试恢复（`RetrySyncAsync` 成功后恢复 `SYNCED` 且清空错误）；
     6. 重启同步（`SyncAllAsync` 正常注册启用任务、跳过无效 Cron/类，取消令牌正常中断）。
2. **占用文件**：
   - `Core/tests/Hui.Core.Job.IntegrationTests/`（新建独立测试工程）；
   - 如发现调度器边界缺陷，最小修复 `Core/modules/Job/` 下的调度与管理服务。
   - 不修改 Host / DbInit，不影响其他正在联调的 Agent。
3. **验收标准**：
   - 全套 Job 调度与故障注入测试 100% 通过；
   - 解决方案 Build 0 warning / 0 error；
   - 交付测试证据并更新对应开发进度文档。
