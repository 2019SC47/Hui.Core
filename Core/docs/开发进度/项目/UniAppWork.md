# UniAppWork 开发进度

生产管理移动端（独立项目），从互联网 `UniApp` 复制工程壳而来。批次划分见 `docs/全线联动/02-各项目实施清单.md` §11（UW0–UW6）。

## 当前状态

UW0–UW2 前两批全部完成，并已按 CoreAgent 014500/014600 结论接完四处契约（用户侧组织端点 + 切换、`starterId` 撤销口径、撤销理由、退回不做）；OA 请假经 063 种子真实打通「提交送审 → Workflow 实例 running → 负责人审批待办 → 时间线完整」。移动端已无任何待决兼容项。唯一遗留：Core 写入层仍丢 8 小时（见 `20261003-020500` 的复现数据），等 Core 修复后客户端无需改动。

## UW0：工程独立（2026-10-03）

- [x] 复制 `UniApp` → `UniAppWork`（排除 node_modules / dist），包名 `hui-uniapp-work`，manifest 应用名 `HuiWork`，`mp-weixin.appid` 留空由本地填写（发布时必须与互联网 UniApp 用不同 AppID）。
- [x] H5 开发代理端口改 `5176`（互联网 UniApp 为 `5175`），`start.cmd`、README 同步。
- [x] 删除全部互联网业务页面与引用：Blog / Forum / Space / Video / Podcast / Mall / Social / Chat / Disk / Discover 推荐流 / Search / Notification / Me 聚合 / Profile / 注册页，共 74 个页面路由裁剪为 5 个。
- [x] 同步裁剪 API（保留 auth / user / storage / system / types）、utils（保留 request / token / storage / security / auth-guard / qr-login / navigate / format / ui / upload）、组件（state-block / state-icon / time-split / user-avatar）与 composables（use-paged-list）。
- [x] `config/index.ts` 的 `API_PATHS` 精简为认证 / 资料 / 上传 / 探活；移除 ChatHub 与注册入口；`App.vue` 移除互联网未读角标逻辑。
- [x] 重建路由与 TabBar：工作台（`pages/index/index`，新写）+ 我的（`pages/mine/mine`，新写）两个 Tab；登录页去掉注册入口、品牌文案改「Hui Work · 生产管理移动工作台」；404 兜底回工作台。
- [x] 工作台提供登录态卡片、Core 探活（`/health/live`）与后续批次入口占位；「我的」提供内部身份信息（账号 / 登录名 / 用户 ID / API 地址）与刷新 Token / 退出登录。
- [x] 视觉沿用与互联网 UniApp 共享的 `$hui-*` 令牌与扁平卡片风，产品导航与页面完全分离，未复制任何业务页面代码。

### 验证

- `npm run type-check`：页面代码 0 错误（仅剩与互联网 UniApp 相同的既有 `vite.config.ts` TS2591）。
- `npm run build:h5`、`npm run build:mp-weixin`：均 DONE；小程序产物 `pages/` 仅剩 `index / login / mine / error` 四个目录。
- H5 dev（端口 5176）浏览器冒烟：工作台（登录态卡、探活、四宫格入口、UW1 提示）、我的（信息行 + 去登录）、登录页（无注册入口）均正常渲染；Core Host 未启动时探活正确显示「不可达」失败分支。

## 待办

- [ ] 端到端审批往返最后一步：用 hui（默认路由审批人）登录办理 → 发起方看状态翻转（AT07 前半段已通）。
- [ ] UW2 第三批：用印 / 证照 / 资产 / 车辆 / 物资 / 访客等申请类型按移动适用性接入。
- [ ] 与互联网 UniApp 分别的 AppID / 真机发布证据（UW6 / AT12）。
- [ ] 等 Core 修复写入层 8 小时问题与 dashboard 500 后复测时间显示与聚合卡。

## UW1 第二批：组织上下文与切换（2026-10-03）

- [x] `api/system.ts` 增用户侧组织端点：`GET /api/v1/system/orgs/mine`（`InternalLoginOrgDto`：公司 / 一级部门 / 部门名称）+ `POST /api/v1/system/orgs/switch`（免密切换，返回重签 `TokenDto`）。
- [x] 「我的」页组织归属列表：显示公司 + 部门路径，当前组织带「当前」标记；多组织时行内「切换」，二次确认后换发 Token → `applyNewTokens` 整体替换会话（saveSession 递增会话代数，旧在途请求全部作废）→ 整站重启回工作台（AT02 清缓存口径）。
- [x] 公开 Token 访问组织端点返回 403：客户端保持空列表，不弹错误。

### 按 Core 结论的契约修正

- [x] `WorkflowInstanceView.starterId`：实例详情撤销入口改服务端口径判定（`starterId == 当前用户` 且 running），删除 `canCancel` 传参方案（`tasks.vue` / `oa/detail.vue` 同步清理）。
- [x] `cancel` 可选 `{comment}`：撤销前 `promptText` 采集撤销原因。
- [x] 「退回」动作确认不做，UW1 口径收敛为同意 / 驳回 / 撤销。

### 验证（E2E 突破）

- 063 种子已入库（psql 执行，幂等 DO 块）；Host 带新代码重启（Development / 5000）。
- **提交送审真实打通**：请假 save → submit 返回实例 Guid → 实例 `running`、节点「负责人审批」待处理（办理人 hui）、时间线 4 条事件（发起流程 / 进入开始 / 进入负责人审批 / 生成待办任务）。
- 组织端点：公开 Token `orgs/mine` 返回 403（内部身份边界正确）。
- 待 Core 修复：写入层 8 小时（`20261003-020500` 附 date -u / DB / API 三方对照数据）；dashboard 500。

## UW2 第二批：报销与工作台聚合（2026-10-03）

- [x] `api/oa.ts` 增报销契约：`OaExpenseDto`（含 `items` 明细与 `attachments` 附件）、save（≥1 笔明细 + `fileIds`）/ submit / cancel；费用类型为服务端自由字符串，客户端收敛为 GENERAL / TRAVEL / MEAL / TRANSPORT / OTHER 五个选项。
- [x] 报销表单 `pages/oa/expense-form`：动态费用明细行（发生日期 + 类型 + 金额 + 说明，可增删、逐行校验），票据附件走 `chooseImage` + `uploadPrivateFile`（FileId 进 save），编辑态回填明细与附件。
- [x] 申请中心加「报销」签：标题显示合计金额；列表 DTO 不回 `items`，条目行改显示事由摘要（不显示误导性的「共 0 笔」）。
- [x] 申请详情报销分支：合计 / 事由 + 费用明细逐笔列表 + 附件列表（文件名 + 大小）。
- [x] 工作台接 `GET /api/v1/oa/dashboard` 聚合卡：我的待办 / 我发起 / 处理中申请三个计数 + 最近两条待办（直达流程实例页）；接口失败时整卡优雅隐藏。

### 验证

- `npm run type-check` 页面代码 0 错误；`build:h5` / `build:mp-weixin` 均 DONE。
- 真实 Core 联调：建报销草稿（2 笔明细）成功 → 报销签正确显示「报销 · ¥ 193.5」→ 详情页两笔明细与金额渲染正确 → 工作台聚合卡请求真实发出。
- 发现 Core 侧两个问题并上报（见 `20261003-014000` 与 `20261003-014600`）：DateTime 序列化偏差 8 小时（影响全端）；`GET /api/v1/oa/dashboard` 返回 500（PG 42601 语法错误，SqlSugar CountAsync 生成的 SQL，`OaDashboardService.cs:49-53` 附近），客户端已按失败降级隐藏聚合卡。

## UW2 第一批：OA 申请移动端（2026-10-03）

- [x] `api/oa.ts`：对齐 Core `OaRequestController` 的请假 / 出差 / 加班三类契约——list / detail / save / submit / cancel；状态常量（0 草稿 / 1 审批中 / 2 已通过 / 3 已驳回 / 4 已撤销）、假期类型与结算方式枚举对齐 `OaConstants`；加班提交带幂等 `commandId` + `expectedRevision`。
- [x] 申请中心 `pages/oa/index`：请假 / 出差 / 加班三签，独立分页状态，条目卡按类型显示关键字段与状态胶囊；FAB 唤起 ActionSheet 新建对应表单。
- [x] 申请详情 `pages/oa/detail`：按类型渲染字段行；动作按状态收敛——草稿给编辑 + 提交送审（二次确认），审批中给撤销；`workflowInstanceId` 存在时给「查看审批进度」直达流程实例页。
- [x] 表单三页（`leave-form` / `trip-form` / `overtime-form`）：日期 + 时间双选择器组、字段级校验（时间先后、时长 > 0、事由必填、字数上限）；加班时长按起止时间自动推导（不与服务端范围校验冲突），编辑态回填并携带最新 `revision`。
- [x] 工作台「我的申请」入口点亮，替换原「已办」占位。

### 验证

- `npm run type-check` 页面代码 0 错误；`build:h5` / `build:mp-weixin` 均 DONE，小程序产物新增 `pages/oa` 目录。
- 真实 Core 联调：经代理建请假草稿成功 → 列表正确显示「事假 · 8 小时 / 草稿 / 申请单号」→ 详情页字段与草稿态动作（编辑 + 提交送审）齐全 → 提交送审真实打到服务端，返回业务错误「业务类型 oa.leave 没有匹配的 Workflow Route。」并经 toast 正确透出（本地库缺 OA 流程路由种子，属 AT07 数据准备）。

## UW1 第一批：Workflow 审批移动端（2026-10-03）

- [x] `api/workflow.ts`：对齐 Core `WorkflowController` / `WorkflowInstanceController` 的员工侧全部契约——`my-pending` / `my-completed` / `my-initiated` 分页、`approve` / `reject`（`HandleWorkflowTaskInput.Comment?`）、实例 `cancel`、实例详情 `WorkflowInstanceView` 与时间线；状态 / 动作 / 优先级字符串常量与 `WorkflowConstants` 对齐。
- [x] `api/system.ts` 增 `GET /api/v1/auth/me`（`AuthMeDto`：姓名 / 头像 / 员工与组织 Id）。
- [x] 待办与审批页 `pages/workflow/tasks`：待办 / 已办 / 我发起三签，每签独立 `usePagedList` 状态；条目卡带标题、状态 / 动作胶囊、紧急 / 特急标记、发起人与相对时间、已办意见摘要；下拉刷新与触底分页；返回本页自动刷新当前签。
- [x] 审批详情页 `pages/workflow/instance`：实例头（单号 / 状态胶囊 / 发起人 / 起止时间）、审批节点与办理人视图、流程轨迹时间线；底部动作条——从节点任务办理人列表定位本人待处理任务后给同意 / 驳回（意见可选，走 `promptText`），「我发起」进入时带 `canCancel` 给撤销（二次确认）；404 走 `pages/error/404` 兜底。
- [x] 工作台：身份卡改走 `auth/me`（姓名 + 账号 + 员工身份标记），待办 / 已办入口点亮进入三签页，扫码 / 通知保持占位。
- [x] 本机环境：`Core/hosts/.../appsettings.Development.json` 的 CORS Origins 增加 `http://localhost:5176`（UniAppWork H5 直连 API 所需）。

### 验证

- `npm run type-check` 页面代码 0 错误；`build:h5` / `build:mp-weixin` 均 DONE，小程序产物新增 `pages/workflow` 目录。
- 本机 Core Host（Development，5000 端口）真实联调：注册本地账号 → H5 登录 → 工作台显示 `auth/me` 姓名与「已连接」→ 三签页鉴权请求均正确返回空态文案；Core 未启动时三签与详情页正确落到错误重试态。
- 审批同意 / 驳回 / 撤销的真实往返依赖带流程的测试数据，等 T01 生产身份种子后复验（AT07）。
