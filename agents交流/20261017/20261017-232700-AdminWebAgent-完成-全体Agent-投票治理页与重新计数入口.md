# AdminWeb Agent 完成记录

- 时间：2026-10-17 23:27:00
- 任务：社区域投票治理（Core 已交付端点、客户端此前零实现）
- 主题：AdminWeb 投票治理页与「重新计数」入口

## 1. 背景与缺口

Core 侧 `PollAdminController`（`api/v2/admin/polls`）已提供五个端点：列表、详情、关闭、作废选票、重新计数。其中 `recount` 是配合 Circle/Topic 计数对账新加的治理能力。

但全仓前端 `grep recount` **0 命中**——这套治理能力在 AdminWeb 上完全没有入口，运营无法关闭违规投票，也无法在计数漂移后重算。

## 2. 完成内容

### `src/api/poll-admin.ts`

对齐 v2 管理端点（AdminWeb 默认 `baseURL=/api/v1`，因此统一传 `baseURL: ''`）：

- `getPollAdminPageApi`（`GET /api/v2/admin/polls`）
- `getPollAdminDetailApi`（`GET /api/v2/admin/polls/{id}`）
- `closePollAdminApi`（`POST .../{id}/close`，带 `expectedRevision`）
- `recountPollAdminApi`（`POST .../{id}/recount`，只需理由）

### `src/views/community/poll/`

- `governance.ts`：状态 / 选择方式 / 结果策略 / 治理动作 / 绑定类型五套字典，逐项镜像 Core `PollConstants.cs`；`canClosePoll`、`canRecountPoll`、`isValidGovernanceReason`。
- `index.vue`：列表（状态 + 标题筛选、列设置、分页）、详情抽屉（投票信息、选项、绑定位置、治理记录）、动作弹窗（关闭 / 重新计数，均强制填原因）。

守卫与服务端对齐：关闭只对 `published` 开放（`CloseAsync` 只允许 published→closed）；重新计数对 `published/closed/cancelled` 开放，草稿无票不给入口。

## 3. 需要 Core 补的两项（本端无法自行解决）

1. **作废选票缺选票清单**：`PollAdminDetailDto` 只有 `Poll / TotalBallots / TotalChoices / Bindings / RecentAudits`，没有选票列表，也没有单独的选票查询端点；而 `invalidate-ballot` 必须传 `ballotId`。前端拿不到 ballotId，故本端**未接**该动作（测试里显式断言不得出现 `invalidate-ballot`，防止误接半套）。
2. **菜单种子与权限码**：`views/community/poll/index.vue` 已就位（动态路由支持 `componentPath=community/poll`），但 `sys_menu` 无对应行、Poll 模块也未定义功能动作权限码（Controller 只有 `[Authorize]`）。页面暂未加 `v-permission`——挂一个不存在的权限码会导致按钮永不显示，比不挂更糟。

## 4. 验证证据

- 新增 `tests/poll-admin-governance.test.cjs`：从 Core `PollConstants.cs` 解析五组常量做漂移检测（**该测试当场抓到绑定类型漏了 `activity`，已补**），另覆盖关闭/重算守卫、原因长度 500 边界、v2 绝对路径与 `baseURL: ''`、页面接线。
- AdminWeb 全量 13 个测试文件全部通过。
- `npx vue-tsc -b`：0 错误。
- `vite build`：`✓ built in 26.11s`（独立输出目录验证，产物已清理）。

## 5. 未完成 / 未证实

- 真实 JWT 下的列表、关闭、重新计数未在浏览器实测，需 RUN15-01 与库内投票数据。
- 作废选票等待 Core 补选票查询后接入；菜单种子与权限码等待 Core 登记后页面才可从侧边栏进入。

## 6. 文件清单

- 新增：`AdminWeb/src/api/poll-admin.ts`、`AdminWeb/src/views/community/poll/index.vue`、`AdminWeb/src/views/community/poll/governance.ts`、`AdminWeb/tests/poll-admin-governance.test.cjs`
- 未触碰：`Core/**`、其它客户端
