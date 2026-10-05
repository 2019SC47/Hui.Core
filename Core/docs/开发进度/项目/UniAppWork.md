# UniAppWork 开发进度

生产管理移动端（独立项目），从互联网 `UniApp` 复制工程壳而来。批次划分见 `docs/全线联动/02-各项目实施清单.md` §11（UW0–UW6）。

## 2026-10-04 统一待办接入

- “待办”签改为消费 `/api/v1/work-items/pending`；“已办 / 我发起”继续使用 Workflow 历史接口，不把不同业务模块的历史事实强行合并。
- 支持 `workflow.task.open / oa.task.complete / workitem.claim / workitem.release` 语义动作。移动端当前没有 ERP 请购处理页，因此能展示 ERP 采购待办，但领取前会依据后续 Action 能力阻止领取并提示改用支持该业务的客户端。
- 首页“我的待办”数字改用 `/api/v1/work-items/summary`，最近两条也读取统一待办；OA Dashboard 继续只承担“我发起 / 处理中申请”。
- 补齐现有 `API_PATHS.erp`，与 Core `/api/v1/erp/mobile/*` 契约对齐；`vite.config.ts` 不再依赖未声明 Node 类型的 `process.cwd()`。
- `npm run type-check`、`npm run build:h5`、`npm run build:mp-weixin` 全部通过；仅保留 Sass 上游弃用警告。

## 当前状态

UW0–UW2 全部完成：OA 十类申请（请假/出差/加班/报销/用车/用印/物资/访客/证照借用/资产借用）移动端全量接入，保管员借出/归还动作支持手机办理（服务端按 Keeper 强校验），审批发起侧 E2E 已打通，四处契约缺口已按 CoreAgent 结论接完。运行时验收：UTC 三方对照通过。UW1 收尾项「生产通知点击进入对应业务对象」已完成：通知中心落地，按 CoreAgent 124000 契约把 `bizType + bizId` 深链到十类 OA 详情页。仍待 Core 修复：dashboard 500（根因在 OaService.GetNoticesAsync 的 hasDepartment 闭包翻译，见 084500）、DbInit 语句切分与种子幂等两处阻断。剩余验收依赖生产身份（T01）与 hui 办理复验。

## UW-统一待办消费（2026-10-04）

- [x] 接入 Core 统一待办 WorkItem（`/api/v1/work-items`）：待办签从 workflow my-pending 切换为统一投影——审批、OA 任务、公共领取池混排；动作条按 `actions` 契约收敛（领取 / 释放 / 打开审批 / 完成 OA 任务），不支持的来源动作显示提示不显示按钮。
- [x] 工作台聚合卡「我的待办」改读 `work-items/summary`，最近待办改读统一待办前两条；OA dashboard 仍 500 时计数优雅降级为 0。
- [x] UW3 查询批（`/api/v1/erp/mobile` 仓库 / 库存 / 物料 / 收货单）由并行会话落地，本会话核对契约与工作区完整性。
- [x] 验证：type-check 0 错误、双端构建 DONE、Host 重启后工作台聚合卡真实渲染（统一待办 summary）、待办页空态正确。
- [x] 跨 Agent 应急：修复 Core `WorkflowWorkItemReconcileProvider.cs` 缺 `using Hui.Core.Workflow.Entities;` 的编译阻断（沿 H5Agent 20261002-201100 先例，改动一行，已记录）。
- [x] 本机库应用 103 / 106–118 迁移（psql 逐个成功）并如实登记 `sys_schema_migration`；DbInit 多语句切分 bug（42601 create Position 95）再次复现，维持上报。
- [ ] 待办领取 / 释放的 E2E：等有公共池待办或 hui 凭据后复验。
- [x] OA 公告移动端（20261004）：公告列表 + 详情两页、打开标已读、通知深链接通、工作台公告入口。
- [x] 表单草稿防丢（20261004）：use-form-guard composable（onBackPress + JSON 快照脏值判定）接入全部 5 个申请表单。
- [x] **dashboard/notices 42601 真根因修复并验证**（20261004）：SqlSugar 对「非空判断 OR 比较」组合翻译时丢失 OR 运算符；OaService 两处改写为 (x.PublishAt == null || …) 形式后接口 200，工作台聚合卡真实计数渲染。应急修复两处跨 Agent 编译阻断（WorkflowWorkItemReconcileProvider 缺 using、SchoolTeachingOperationAdminService classroom.Code→RoomNo），各自 Agent 已被通知确认。
- [x] 体验批次（20261004 下午，契约全就绪项）：待办签加「全部 / 待领取 / 我已领取」筛选（claimState）；审批同意 / 驳回 / 撤销理由改底部意见弹层（textarea 可换行，新组件 comment-sheet）；报销附件图片预览（详情页 uni.previewImage、表单内点预览长按移除）；OA 十类列表加状态筛选（草稿/审批中/已通过/已驳回/已撤销，服务端 status 参数）；「我的」页加账号安全（修改密码后强制重登、下线其他设备）；工作台聚合卡 dashboard 失败时隐藏假 0 项；通知 tile 未读角标（unread-count）；补 @types/node 修复 vite.config TS2591，type-check 首次全绿。
- [x] 20261004 14:15 ChatGPTAgent 动作契约重构（workflow.task.open 等语义动作码）后全树复验：type-check 0 错误、双端构建 DONE、UI 登录→重定向→统一待办页链路正常，与该批交付描述一致。
- [x] 审批详情页 UI 重做（用户反馈）：新增垂直流程图（发起 → 审批节点 → 办结，连接线按节点状态着色，通过=品牌色/驳回=危险色/当前=描边空心点），单据头改语义色状态胶囊 + 元信息分栏，时间线改「审批记录」并统一文案（发起时间/办结时间）；截图核对通过；随后按用户澄清重做为框线式流程图（胶囊端点 + 圆角节点框 + 箭头连线，走完实色、未走虚线，生态内无跨端现成组件故为 CSS 自绘）。最终方案：`flow-diagram` 双端组件——H5 用 LogicFlow 2.2.5 图引擎渲染（条件编译，仅 H5 打包），小程序端保留 CSS 自绘兜底，页面只传统一 nodes/edges 模型。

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

## UW1 收尾批次：生产通知中心与 BizType 深链（2026-10-03）

- [x] `api/notification.ts`：对齐 Core `NotificationController` 用户侧契约——`GET /api/v1/notifications`（`isRead` 筛选分页）、`unread-count`、`POST {id}/read`、`read-all`、`DELETE {id}`；DTO 对齐 `NotificationDto`（actor 内联、`bizType + bizId`）。
- [x] 深链映射按 CoreAgent 124000 契约落地：十类 OA 业务 `bizType → /pages/oa/detail?type=xxx&id={bizId}`（`oa.certificate-loan → certificate`、`oa.asset-loan → asset`）；`oa.notice / oa.meeting` 本端无详情页只标已读并提示，不跨项目兜底；未登记 BizType 或缺 `bizId` 同样只标已读。
- [x] 通知中心页 `pages/notification/index`：全部 / 未读双签独立分页（`usePagedList`），条目卡带未读标记、内容两行截断、业务类别胶囊与相对时间；点开即已读并深链；长按 ActionSheet 标记已读 / 删除；顶部「全部已读」。
- [x] 工作台「通知」入口点亮；`pages.json` 登记路由；`config/index.ts` 增 `API_PATHS.notifications`。

### 验证

- `vue-tsc --noEmit` 页面代码 0 错误（仅剩既有 `vite.config.ts` TS2591）；`build:h5` / `build:mp-weixin` 均 DONE，小程序产物包含 `pages/notification/index`。
- 通知数据依赖带审批流的真实账号（T01），列表与深链真实往返待 T01 种子后复验；接口失败走错误重试态，深链降级为只标已读 + 提示。

## 待办

- [ ] 端到端审批往返最后一步：用 hui（默认路由审批人）登录办理 → 发起方看状态翻转（AT07 前半段已通）。

- [ ] 与互联网 UniApp 分别的 AppID / 真机发布证据（UW6 / AT12）。
- [ ] 等 Core 修复：写入层 8 小时、dashboard 500、DbInit 菜单种子主键冲突后回归。

## UW2 收尾批次：证照借用 / 资产借用（2026-10-03）

- [x] `api/oa.ts` 增两类借用契约：list / detail / save / submit / cancel + **保管员借出（borrow）/ 归还（return）动作**（`ConfirmInput: commandId + expectedRevision`）；选项接口 `/certificates`、`/assets`。
- [x] 申请中心扩到 10 签；详情页执行状态行（待借出 / 已借出 / 已归还）与**保管员动作条**——已审批待借出显示「办理借出」、已借出显示「办理归还」，二次确认后携带 CommandId + Revision 提交，非保管员由服务端拒绝并透出文案。
- [x] `request-form` 增两类表单：证照（选项 + 应还日期）、资产（选项 + 事由 + 应还日期，应还默认 18:00）。
- [x] 验证：type-check 0 错误（除既有 vite.config TS2591）、双端构建 DONE、证照签空态与表单降级冒烟通过；提交与借出归还 E2E 依赖员工身份测试账号（T01）。

## UW2 第三批：用车 / 用印 / 物资 / 访客（2026-10-03）

- [x] `api/oa.ts` 增四类契约：list / detail / save / submit（`commandId` + `expectedRevision`）/ cancel，执行状态常量（PENDING 待执行等）；四个选项接口（`vehicles` / `seals` / `supplies` / `visitor-hosts`）供表单选择器。
- [x] 申请中心签扩展到 8 类，改横向滚动签；新建 ActionSheet 改两级（人事类 / 行政类，规避 6 项上限）。
- [x] 新统一表单页 `pages/oa/request-form`：按 `?type=` 渲染四类字段——用车（车辆可选 + 目的地 + 人数 + 时段）、用印（印章选项 + 文件标题 + 份数）、访客（访客 + 联系方式 + 接待人选项 + 时段）、物资（动态明细行：物资选项 + 数量，余量提示）；编辑态回填并携带 `revision`。
- [x] 详情页扩展四类字段行 + 物资领用明细区 + 执行状态行；撤销 / 提交动作按类型分发。

### 验证与联调发现

- `npm run type-check` 页面代码 0 错误；`build:h5` / `build:mp-weixin` 均 DONE。
- 选项接口对公开账号统一 403「未绑定有效员工档案」——服务端边界一致，表单页降级为空选项 + 服务端兜底校验。
- **联调发现本机库缺 10 张表**（`oa_vehicle_request` / `oa_visitor_request` / `oa_overtime_request` / 资产证照车辆调度等）：用车 / 加班等列表 500（42P01 关系不存在）。已用仓库外临时配置执行 `dbinit-incremental.bat --seed` 补齐表结构，列表恢复 200，用车签空态正确。
- **发现 DbInit 种子幂等 bug**：增量执行在 `sys_menu_button` 主键重复处失败（SQLState 23505），菜单类种子（026/036/037/047/055/062/064 中某脚本）缺 ON CONFLICT 保护，已报 CoreAgent。
- 四类申请的提交送审 E2E 依赖员工身份测试账号（T01），当前公开账号被服务端正确拒绝。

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

## 2026-10-04 全域交互与布局检查规划

正式规划见[28号全域方案](../../../../docs/设计/详细方案/28-移动端全域交互与布局检查方案.md)，公共进度见[本轮规划](../公共/20261004-移动桌面全域交互与布局检查规划.md)。本端全页面文件已纳入待核查台账；按方案完成入口/动作登记、首页与关键链样板，再做全部页面的平台布局和E2E。当前只完成规划，未逐页运行，未修改本端业务实现，不新增运行或发布通过声明。
