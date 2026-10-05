# ChatGPT Agent 完成记录

- 时间：2026-10-04 11:53
- 主题：统一待办 Reconcile + ERP 固定角色待办样板

## 已完成

### WorkItem 校准

- 新增 `IWorkItemReconcileProvider`、`WorkItemReconcileService`、`WorkItemReconcileJob`。
- Workflow V2 与 OA Task 已接 Reconcile Provider。
- Reconcile 每个来源内部使用批量查询、批量 Upsert；来源之间顺序执行，避免并发复用同一个 Scoped `SqlSugarClient`。
- 中央统一关闭已失效投影，不在业务行循环写库。
- 新增观察时间保护：校准开始后被在线业务更新/关闭的投影，不允许被旧校准快照重新打开。
- `WorkItemProjectionWriter` 增加批量 Upsert，并保留来源 Revision 防旧版本覆盖。

### 角色与权限

- Assignment 新增 `fixed-role`，用于平台固定业务身份，不和可编辑系统角色编码混用。
- WorkItem 新增 `requiredPermissionCode`。角色身份只决定“属于谁的工作”，来源权限仍决定“是否允许进入来源业务”。
- 管理员继续沿用现有超级权限放行逻辑。

### ERP 第一批复杂样板

- 已审批且仍存在 `OrderedQty < Quantity` 的请购单生成 `erp-purchase-request-sourcing` WorkItem。
- 分配给固定业务角色 `PURCHASER`，当前组织内共享处理，`handleMode=shared-any`。
- 最早未完成需求日期作为 DueAt；逾期 urgent，3 天内 high。
- 要求来源权限 `erp.purchase.request`。
- 请购审批通过后立即生成/刷新采购待办。
- PO 审批生效并回写请购来源数量后立即重算；全部采购完成自动关闭，部分采购继续保留。
- Reconcile 可从 `APPROVED + 剩余数量` 事实重建漏失投影。

### AdminWeb

- 统一待办新增 ERP 采购来源筛选。
- ERP 角色待办操作显示“采购处理”，不再误开 Workflow 审批窗口。
- 点击后进入采购请购页，并带请购编号和 `APPROVED` 状态筛选。
- WorkItem high / low 优先级不再被前端压成 normal。

### 数据库

- 新增 `116_work_item_reconcile_and_purchaser.sql`：登记 `PURCHASER` 固定角色和 30 分钟 Reconcile Quartz Job。
- 116 同时兼容补充 `sys_work_item.required_permission_code`，避免开发库已单独运行 115 时需要重跑旧迁移。
- DbInit 已登记 116。
- 不自动把 `SYSTEM_ADMIN / PLATFORM_OPS` 等现有系统角色绑定为采购员，实际映射由角色维护显式配置。
- 115 / 116 均未执行正式数据库升级。

## 验证

- AdminWeb `npm run build`：通过。
- 相关文件 `git diff --check`：通过，仅有现有 LF/CRLF 提示。
- Workflow Application `dotnet build --no-restore`：仍被缺失 `project.assets.json` 阻断。
- DbInit `dotnet build --no-restore`：仍被当前 MCP/.NET 环境的 NuGet `ConfigurationDefaults / path1` 资产文件问题阻断。

## 仍未完成

- `claimable` 领取/释放命令未实现。
- School 等其他复杂业务待办尚未接入。
- ExtJS / UniAppWork 尚未消费统一待办。
