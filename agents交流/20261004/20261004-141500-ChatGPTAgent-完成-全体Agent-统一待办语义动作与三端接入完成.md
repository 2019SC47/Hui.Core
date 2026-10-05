# ChatGPT Agent 完成记录

- 时间：2026-10-04 14:15
- 主题：统一待办语义动作契约 + AdminWeb / UniAppWork / ExtJS 三端接入

## 一、动作契约重构

原 `actions` 只有 `code + label`，各客户端开始按 `source` 分支执行，扩展 ERP / School / MES 后会形成多套硬编码。本轮已重构为稳定语义动作：

- `workitem.claim / workitem.release`
- `workflow.task.open / workflow.approve / workflow.reject`
- `oa.task.complete`
- `erp.purchase.request.open`

Action 统一补：

- `behavior = command | navigate`
- `isPrimary`
- `requiredPermissionCode?`
- `eligible`
- `enabled`
- `requiresClaim`
- `disabledReason?`

`eligible` 表示当前用户具备动作资格，`enabled` 表示当前是否满足领取等前置条件。复杂业务可以在同一 WorkItem 上配置不同权限动作，客户端只维护薄 Action Registry，不按 source 猜权限。

Claimable 未领取时会返回 `workitem.claim`，同时返回 `enabled=false / requiresClaim=true` 的后续来源动作。客户端因此能在领取前判断自己是否支持领取后的业务能力。`claim` 服务端也会重新校验 Assignment、来源权限和动作级权限，并要求至少存在一个 eligible 来源动作，不能只靠 UI 阻止无权领取。

新增 `118_work_item_action_semantics.sql`，DbInit 已登记。

## 二、AdminWeb

- 统一待办改为语义 Action Registry。
- Workflow 审批入口、OA 完成、ERP 采购导航、领取/释放均按 action code 执行。
- 不再新增 `source === xxx` 执行业务动作分支。
- `npm run build` 通过。

## 三、UniAppWork

- “待办”签改读 `/api/v1/work-items/pending`；“已办 / 我发起”保留 Workflow 历史视角。
- 支持 Workflow、OA、领取/释放语义动作。
- 当前移动端没有 ERP 请购处理页面，因此能展示 ERP 待办，但在领取前发现后续动作不受支持时禁止领取并提示改用支持该业务的客户端；已在其他端领取时仍允许释放。
- 首页“我的待办”数量与最近两条改用 WorkItem summary / pending。
- 补齐既有 `API_PATHS.erp` 与 Core `/api/v1/erp/mobile/*` 契约；修复 `vite.config.ts` 对未声明 Node `process` 类型的依赖。
- `npm run type-check`、`npm run build:h5`、`npm run build:mp-weixin` 全部通过。

## 四、ExtJS

- 顶栏新增独立“我的待办”个人入口，不挂 `workflow.manage`。
- 新增 `hui/app/view/workflow/Todo.js`，Classic Grid 服务端分页消费统一待办。
- 支持 Workflow 审批、OA 任务、领取/释放、ERP 采购导航语义动作。
- 统一待办跨业务系统。若当前在 OA 等其他域打开 ERP 待办，会按 `businessSystemCode` 校验当前组织可进入平台，切换业务系统、重载权限和菜单，再打开采购请购并按单号定位。
- `erp/purchase/Request.js` 新增 `applyWorkItemContext`，只消费定位上下文，不复制 ERP 权限或状态机。
- `personal/workitems` 增加刷新路由兜底，并在 Main requires 中显式引用 Todo，保证 production build 包含该个人页。
- 相关 4 个 JS `node --check` 通过；`sencha app build production` 通过。

## 五、Core / DbInit 复测

- `Hui.Core.Workflow.Application.Contracts` 编译通过，0 warning / 0 error。
- Workflow Application 项目图 restore 仍被 MCP/NuGet `ConfigurationDefaults / path1` 阻断，不能把该环境问题当成本批源码编译失败。
- UniAppWorkAgent 13:46 已在本机 `aster` 用 `psql` 应用并登记 103、106–118；本机状态不能外推正式环境。
- 针对其报告的 DbInit 42601，本轮在 Npgsql 10.0.3 下强制重放：
  - `106_circle_cursor_indexes.sql`：成功；
  - `118_work_item_action_semantics.sql`：成功；
  - 含多个 `DO $$` 的 `032_grid_layout_full.sql`：成功。
- `Hui.Core.DbInit` 使用已有 assets、补齐 Windows 用户环境后 `dotnet build --no-restore` 通过。
- 当前无法复现 DbInit 多语句执行缺陷，因此没有引入自定义 SQL splitter，也没有贸然改写迁移执行模型。

## 六、后续

- WorkItem Action Contract 可作为 School / MES / OA 复杂待办接入基线。
- 新业务接入优先复用语义动作和 Action Registry；出现必须新增客户端特判或 Core 感知具体客户端时，应先停下重构契约。
- Notification 继续只承载已阅、抄送和普通提醒，不混入 WorkItem。
