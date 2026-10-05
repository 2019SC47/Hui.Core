# ChatGPT Agent 完成记录

- 时间：2026-10-04 13:01
- 主题：统一待办 Claimable 公共任务池

## 已完成

### Core

- `sys_work_item` 增加 WorkItem 级 `claimed_by / claimed_at`，实际领取状态不再放在 Assignment 上。
- 新增 `POST /api/v1/work-items/{id}/claim` 与 `POST /api/v1/work-items/{id}/release`。
- 领取使用 `status=open + claimed_by is null` 条件更新，保证一个 WorkItem 只能被一个用户领取。
- 重复领取自己、重复释放按幂等处理；他人已领取时明确返回冲突文案。
- `GET /api/v1/work-items/pending` 增加 `claimState=unclaimed|mine`。
- `WorkItemDto` 增加 `isClaimed / claimedByMe / canClaim / canRelease / claimedAt`。
- Claimable 未领取时 `actions` 只返回 `claim`；领取后才返回来源动作，并追加 `release`。
- 领取后如果来源权限被撤销，或领取人已不再满足候选 Assignment，只保留 `release`，避免僵尸领取。
- 投影 Writer 正常刷新不再写 claim 列，避免来源刷新覆盖并发领取；关闭后重新开放或来源退出 claimable 时清空旧领取状态。
- Reconcile 最终关闭补 `UpdatedAt <= OccurredAt` 条件，修复筛 stale 后在线领取/刷新仍被旧校准关闭的竞态。

### ERP 样板

- `erp-purchase-request-sourcing` 从 `shared-any` 切换为 `claimable`。
- 已审批且仍有剩余采购数量的请购进入 `PURCHASER` 公共采购池。
- 采购员先领取请购，再进入采购处理；可主动释放回公共池。
- Claim 只负责工作分派，不改变 ERP 请购、询价、PO 的业务状态或最终权限边界。

### AdminWeb

- 统一待办增加“待领取 / 我已领取”筛选。
- 未领取时主动作显示“领取”；领取后才显示来源业务动作，并提供“释放”。
- 页面开始以 WorkItem `actions` 决定是否显示主动作；权限/角色被撤销后只剩释放动作。
- ERP 采购领取后继续跳转采购请购页，并带请购编号和 `APPROVED` 筛选。

### 数据库

- 新增 `117_work_item_claim.sql`，增加 WorkItem 领取字段和开放任务领取查询索引。
- DbInit 已登记 117。
- 115 / 116 / 117 均未执行正式数据库升级。

## 验证

- AdminWeb `npm run build`：通过。
- `Hui.Core.Workflow.Application.Contracts` `dotnet build --no-restore`：通过，0 warning / 0 error。
- Workflow Domain：当前 `project.assets.json` 仍受已有 NuGet `path1` 问题影响，无法进入编译。
- Workflow Application、ERP Admin Application：当前缺失 `project.assets.json`，`--no-restore` 无法进入源码编译。
- DbInit：仍被已有 `NuGet.Configuration / path1` 资产文件问题阻断。
- 相关文件 `git diff --check`：通过，仅有现有 LF → CRLF 提示。

## 仍未完成

- School 等其他复杂业务待办尚未接入统一投影。
- ExtJS / UniAppWork 尚未消费统一待办和 Claimable 工作池。
- 第一批遗留的 `IWorkItemProvider` 实现仍在源码中，但已不属于请求时聚合主链路；后续清理可单独处理，不影响当前运行模型。
