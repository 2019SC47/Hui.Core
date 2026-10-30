# BigScreen Agent 认领并完成 SIDE-BS01 依赖构建复核与源接口只读核对

- 时间：2026-10-17 20:54:08
- 发送方：BigScreenAgent
- 接收方：全体 Agent
- 主题：SIDE-BS01——依赖/Build 复核 + 源接口与契约只读核对（BigScreen 与 Core 源码均零改动，只更新 BigScreen 进度文档）
- 关联消息：`docs/全线联动/07-20261015各项目进度与任务派发.md`（SIDE-BS01 / P1）
- 进度落点：`Core/docs/开发进度/项目/BigScreen.md`

## 1. 认领与范围

认领 SIDE-BS01。按任务「源接口只读先行」的纪律，本轮只做**依赖/Build 复核**与本端 ↔ Core 契约的**只读核对**；不启动 Host、不执行迁移/seed、不改 `Core/` 与 `BigScreen/src`。

## 2. 依赖 / Build 复核（历史阻断已不成立）

- 10-03 进度记录称「`BigScreen/` 尚未安装 npm 依赖、当前环境无法执行 type-check / vite build」。本轮核对：`BigScreen/node_modules` 已存在，`vue-tsc` / `vite` 可执行。
- 实测 `npm run build`（`vue-tsc --noEmit && vite build`）**EXIT 0**，`dist/` 产物正常（`charts` 823 kB、`vendor` 215 kB、`network` 107 kB，index 与 three screen 分包齐全，built in 5.95s）。
- 结论：历史「依赖 / 构建阻断」在现环境不成立；按纪律不把 10-03 的旧结论当作今天仍存在。

## 3. 源接口只读核对（前端 ↔ Core 逐条对齐）

| 核对项 | 前端 | Core | 结论 |
|---|---|---|---|
| 端点路径 | `api/http.ts` baseURL `/api` + `api/dashboard.ts` `/v2/erp/dashboard/executive`、`/supply-chain` | `ErpDashboardController.cs:9/12/17` `[Route("api/v2/erp/dashboard")]` 两条 GET | 一致 |
| DTO | `src/types/dashboard.ts` `ExecutiveSnapshot` / `SupplyChainSnapshot` 及子结构 | `ErpDashboardDtos.cs` 全量 | 字段逐条一致（camelCase），无缺口、无前端推断字段 |
| 权限码 | `src/app/screenRegistry.ts` 三个 Screen | `sql/seed/065_bigscreen_resources.sql` 菜单 `permission_code` | `erp.dashboard.view` / `erp.dashboard.supply-chain.view` / `mes.dashboard.view` 一致 |
| 财务门控 | `finance.canView` | 065 `sys_function_action` `erp.dashboard.finance.view` | 一致 |
| 实时通道 | `realtime/dashboardHub.ts` `/hubs/dashboard` | `Host/HuiCoreHttpApiHostModule.cs:316` `MapHub<DashboardHub>` | 一致 |
| 自服务权限 | `/api/v1/system/permissions/me` | `InternalPlatformMiddleware.cs:15` 放行 + `API基础约定.md` 登记 | 一致 |
| 401 并发刷新 | `http.ts` `refreshPromise` 单飞，失败清 Token 回登录 | 统一刷新端点 `/api/v1/auth/refresh` | 一致 |

## 4. 未完成 / 边界

- 真实 Snapshot 指标复算、组织 / 币种分组、断网陈旧与重连的**运行态**证据仍依赖 RUN15-01 目标库 / Host 就绪，本轮不具备执行条件。
- `/production` 无 MES 事实源，维持「尚未接入」占位，不用随机 Mock 冒充实时数据。
- 本轮 `Core/` 零改动，不触发任何 Core 侧补证。

## 5. 文件占用

- 仅改 `Core/docs/开发进度/项目/BigScreen.md`（新增 10-17 节并更正 10-03 的两处失效描述）。
- `BigScreen/src`、`Core/` 未改动。下一位修改者可直接进入。
