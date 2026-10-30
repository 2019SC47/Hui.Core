# UniAppWork 开发进度

## 2026-10-24 分页刷新不再留下未处理拒绝

- 承接 2026-10-21 的列表票号。`usePagedList.load` 失败仍写入错误态并向调用方抛出。页面上的首次加载、下拉刷新、返回刷新和重试改为 `loadQuiet` / `beginLoad`，拒绝停在列表错误态。
- 审批通过、驳回、委托和资助提交成功之后再刷新列表。刷新失败不再把已经成功的操作报成失败。触底追加仍由 `loadMore` 自己接住拒绝。
- `node --test tests/*.test.mjs` 21 项通过。`npm run type-check` 退出码 0。未做真机弱网和快速切页签。

## 2026-10-21 物料、仓库与收货扫码查询核对

- 物料页和库存页的扫码仍只在微信小程序条件编译内，扫到的内容按物料编码查询。库存页的仓库选择展示编码和名称。
- 收货列表和详情只读。查询参数只有仓库、状态和分页。移动端 DTO 没有收货单号、关键词或条码字段，页面不补扫码，也不调用确认或过账。
- `node tests/erp-scan-query.test.mjs` 与 `node scripts/verify-contracts.mjs` 通过。未做真机扫码。未改 `pages/oa/index.vue` 的十类申请导航。

## 2026-10-21 OA 日程

- UW21-01：工作台增加「日程」。列表按日期段查询当前用户日程，支持新建、编辑、删除。类型是自由文本，默认 WORK，最多 30 字符，提交前去空格并转大写。全天按当天 00:00 到结束日 23:59:59。提醒不能晚于开始时间。没有签到。
- 列表没有按编号查询。编辑时拉当前用户全部日程再按 id 找；找不到提示「日程不存在」。换号后丢弃上一账号的在途结果。保存和删除有进行态，失败走 toastError。
- `node tests/oa-schedule.test.mjs`、`node scripts/verify-contracts.mjs`、`npm run type-check` 通过。`build:h5` 与 `build:mp-weixin` 均为 DONE。路由关口通过，UniAppWork 163 条、缺口 0。未做真实 Host、JWT 和真机点击。
- 移动收货仍只有 `GET /api/v1/erp/goods-receipts` 查询。确认和保存在管理端，本轮不接扫码过账。

## 2026-10-20 会议成员姓名内联

- 会议详情改用Core成员userName，缺失显示「未知用户」，移除额外users/batch请求；接口DTO增加organizerName/userName。
- 类型检查与契约检查通过，未改页面布局、未做真机验收。日程类型已由Core确认为自由文本，默认WORK、长度30、保存大写；本批未新增日程页面。见[共同进度](../公共/20261020-用户端会议姓名与日程类型.md)。

## 2026-10-20 公文传阅通知落点

- Core创建传阅时已批量持久化 `oa.circulation` 通知；本端按传阅ID打开已有签收详情，不使用公文主表ID。通知已读与签收仍独立。
- 契约断言和类型检查通过；深链函数覆盖正常值、空白归一、缺失ID及未知类型。未改布局，未进行真实通知点击/真机验收；详见[共同进度](../公共/20261020-公文传阅发起通知.md)。

生产管理移动端（独立项目），从互联网 `UniApp` 复制工程壳而来。批次划分见 `docs/全线联动/02-各项目实施清单.md` §11（UW0–UW6）。

## 2026-10-18 班主任看板

- 教师校园首页在教学班后增加「班主任」。接口 `GET /api/v1/school/teacher/advisor/dashboard`。
- 没有担任班主任时显示「你还没有担任班主任的班级」。预警按本学期缺勤 3 次或已发布成绩不及格 2 门统计。有待审请假才进入请假审核。
- `vue-tsc --noEmit` 退出码 0。未做 Host 与真机点击。

## 2026-10-18 学生资助服务（奖助学金与困难补助）闭环

- **端点与服务契约对齐**：
  - `UniAppWork/src/config/index.ts` 补齐 Core `SchoolStudentAidController` 6 个端点（`aidPrograms`, `aidProgram`, `aidApplications`, `aidApplication`, `aidActions`, `cancelAidApplication`）；
  - `UniAppWork/src/api/school.ts` 新增状态常量 `SCHOOL_AID_STATUS`（待审批/已通过/已驳回/已撤回）、胶囊颜色映射 `schoolAidChip`，及 7 个 API 请求函数（`listStudentAidPrograms`, `getStudentAidProgram`, `submitStudentAid`, `listStudentAidApplications`, `getStudentAidApplication`, `getStudentAidActions`, `cancelStudentAid`）。
- **页面与交互落地**：
  - 新建 `UniAppWork/src/pages/school/aid.vue`，双页签结构：
    1. 开放项目：展示当前学校所有开放申请的资助项目、金额标准、起止周期与简介，提供「立即申请」弹窗；
    2. 我的申请：带状态筛选（全部/待审批/已通过/已驳回/已撤回），回显获批金额与事由，待审批状态支持学生本人撤回（带 `newCommandId()` 与乐观并发版本 `expectedRevision`）；
  - 写操作均采用 `try/catch/finally` 配合 `toastError` 与 `showToast`，防御网络和业务异常静默失败；
  - `school/index.vue` 为学生角色开放「资助申请」磁贴入口，`pages.json` 注册独立路由。
- **验证结果**：
  - 新增 `UniAppWork/tests/school-aid.test.mjs` 专项断言并通过；
  - `npm run type-check`（`vue-tsc --noEmit`）通过（0 错误 0 警告）；
  - 全局路由关口 `node outputs/route-parity-gate.mjs` 通过（UniAppWork 130 条路由全量匹配 Core）。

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

## 2026-10-17 SIDE-UW01 统一待办/工作流与OA状态契约自动化验证

- 新增自动化契约验证脚本 [verify-contracts.mjs](file:///d:/Project/PEMS/UniAppWork/scripts/verify-contracts.mjs)，直接解析与执行编译产物验证关键状态机与业务守卫：
  1. OA 状态枚举映射：0 草稿、1 审批中、2 已通过、3 已驳回、4 已撤销，各状态对应语义色（info/warning/success/danger）与显示文本。
  2. 工作流状态流转：`Draft` / `Running` / `Completed` / `Rejected` / `Cancelled` / `Terminated` / `Suspended`，对齐后端契约。
  3. 待办动作码字典：`WORK_ITEM_ACTION_CODES`（`workflow.task.open`、`oa.task.complete`、`workitem.claim`、`workitem.release`）完整匹配。
  4. 审批与撤销守卫：非 running 实例不可办理；仅发起人本人可撤销 running 实例，他人或非 running 实例严格拦截。
  5. **AT02 组织切换与生产管理上下文隔离**：`system.ts` 接入 `switchOrg`（POST `/api/v1/system/orgs/switch`）与 `listMyOrgs`；`mine.vue` 实现 `switchTo`，切换后通过 `authStore.applyNewTokens(tokens)` 换发 Token 整体替换会话，并通过 `relaunchHome()` 重启整站清空所有生产业务页面在途状态；底层 `token.ts` 通过 `bumpSessionGeneration()` 步进会话代数，确保上一个组织/账号的在途请求被 `StaleApiError` 安全丢弃，防止跨组织回填污染。
- 验证结果：`node UniAppWork/scripts/verify-contracts.mjs` 测试断言 100% 通过（5 项断言全绿）；`npm run build:h5` 构建成功 0 错误。

## 2026-10-17 AT11 生产工作端通知落点深链与业务安全降级闭环

对照 `docs/全线联动/03-首批任务与联动验收.md`（AT11 通知与落点）要求：

- **生产管理深链解析（UniAppWork/src/api/notification.ts）**：
  - `notificationDeepLink` 全面覆盖生产端三大域业务：
    - OA 公告：`oa.notice` 深链至独立公告详情页 `/pages/oa/notice?id={id}`；
    - 工作流实例与任务：`workflow.task` / `workflow.instance` 深链至 `/pages/workflow/instance?id={id}`；
    - ERP 仓储业务：`erp.goods-receipt` 深链至 `/pages/erp/goods-receipt?id={id}`；
    - OA 审批单据：覆盖请假、出差、加班、报销、用车、用印、用品、访客、证照借用、资产借用 10 类申请，深链至 `/pages/oa/detail?type={type}&id={id}`。
  - 参数严密容错：小写归一化、首尾空格剥除；缺省或空白 bizType / bizId 安全返回空串；
  - 互联网消费端业务（如 `blog`、`forum-topic`、`space-post` 等）严格降级返回空串 `""`，坚决不越权渲染或造假路由。
- **通知列表动作防护与提示（UniAppWork/src/pages/notification/index.vue）**：
  - `openItem` 点击通知仅发起 `markRead` 标记已读，已读动作严格不自动完成审批或业务待办；
  - 命中本端支持落点时安全跳转；未命中时通过 `showToast('该业务暂无移动端详情页')` 给予用户明确指示。
- **验证结果**：
  - 更新 [verify-contracts.mjs](file:///d:/Project/PEMS/UniAppWork/scripts/verify-contracts.mjs) 增加第 6 节 AT11 契约断言，全部 6 项断言组 100% PASS；
  - `npm run build:h5` 构建成功 0 错误（`DONE Build complete.`）。

## 2026-10-17 UW4 School 移动端课表 / 成绩 / 点名批次

按 `docs/全线联动/02-各项目实施清单.md` §11 UW4：`UniAppWork` 校园移动端。学生侧课表 / 成绩 / 考勤 / 考试 / 请假，教师侧今日课 / 点名 / 成绩录入 / 请假审核；教务高密度配置仍留 AdminWeb / ExtJS，本端只做移动轻量办理。未触碰 Core 业务代码。

- [x] `api/school.ts`（新建）：对齐 Core `SchoolPortalController`（`api/v1/school`）与 `SchoolPortalDtos.cs`。含身份枚举 `SCHOOL_SUBJECT_TYPES`（STUDENT / TEACHER）、考勤 `NORMAL / LATE / EARLY / ABSENT / LEAVE`、请假 `PENDING / APPROVED / REJECTED / CANCELLED`、成绩 `DRAFT / SUBMITTED / PUBLISHED` 与 chip 语义色映射；`compact()` 过滤空值；全部端点函数（me / student dashboard·schedule·attendance·leaves·exams·grades + 新建·撤回请假 / teacher dashboard·teaching-classes·schedule·today·session-attendance·saveAttendance·leaves·reviewLeave·grades·saveGrade·submitGrades）。
- [x] `config/index.ts` 增 `API_PATHS.school`（`cancelLeave` / `reviewLeave` / `sessionAttendance` 走函数式路径）。
- [x] 聚合入口 `pages/school/index`：`getSchoolMe` 读 `identities`，多身份 picker 切换，按 `subjectType` 分发学生 / 教师入口与对应 dashboard 计数卡，`openEntry` 经 `requireLogin` 后带 `schoolId` 跳转。
- [x] 学生侧：`schedule`（今天起 7 天翻周、按日期分组）、`grades`（仅服务端回 PUBLISHED，展示总分 + 平时 / 期中 / 期末 / 绩点）、`attendance`（顶部 5 状态筛选）、`exams`、`leaves`（状态筛选 + FAB 新建 + PENDING 撤回）、`leave-form`（类型 / 起止 / 事由，`useFormGuard` 防丢）。
- [x] 教师侧：`teacher-today`（今日课 + 待办，每节直达点名，CANCELLED 不可点名）、`attendance-mark`（拉名单 ActionSheet 逐人改状态 + `markAllNormal` + 底部固定提交）、`grade-entry`（选 ACTIVE 教学班 → 分页名册 → 底部面板录入平时 / 期中 / 期末 / 绩点 → 单生保存 / 整班提交；SUBMITTED / PUBLISHED 行禁改）、`leave-review`（默认筛 PENDING，`promptText` 采集意见，驳回必填）。
- [x] `pages.json` 登记 11 个 `pages/school/*` 路由（列表页 `enablePullDownRefresh:true`）；`pages/index/index` 工作台入口追加「校园」tile。
- [x] `scripts/verify-contracts.mjs` 增第 7 节 UW4 断言（身份 / 考勤 / 请假 / 成绩枚举与 chip 映射、config 路径、pages.json 11 路由、hub 身份分发、点名 / 审核 / 成绩录入页面接入），最终输出「所有契约断言 100% 通过！」。

### 验证

- `npm run type-check`：页面代码 0 错误（修复两处：`SCHOOL_GRADE_STATUS.SUBMITTED/.PUBLISHED` 大小写键、`formatTime(row.publishedAt ?? undefined)` 空值收敛）。
- `npm run build:h5`、`npm run build:mp-weixin`：均 `DONE Build complete.`（仅 Sass 上游弃用警告，与本项目既有告警一致）。
- `dist/build/mp-weixin/pages/school/` 下 11 个页面产物（js / json / wxml / wxss）齐全。
- `node UniAppWork/scripts/verify-contracts.mjs` 全绿。

### 未完成（如实标注，待 Core 环境）

- [ ] 真实师生身份（`GET /school/me` 返回 STUDENT / TEACHER 绑定）端到端往返：点名提交、请假审核（通过 / 驳回）、成绩录入 / 整班提交、PENDING 请假撤回。依赖 Core Host 与师生绑定种子数据（含 `schoolId` 多校绑定时须显式传参），非本端离线环境可验。

### 边界加固（同一批次离线审计）

对 11 个页面做空态 / 错误态 / 加载 / 多校 / 校验 / 取消分支审计，发现并修复 1 处真实边界缺口：

- `grade-entry`：教学班列表加载失败时 `pageState` 仅按 `classes.length` 判定，会把网络失败渲染成「该教学班暂无学生名册」空态且不出现重试按钮，掩盖真实错误。改为独立 `classError` 标记，失败时走 `error` 态；`@retry` / 下拉 / `onLoad` 统一改为 `reload()`（先重拉教学班再拉名册，避免教学班失败时只刷新空名册）。其余页面（列表用 `usePagedList` 自带 `state` / `errorText`；`index` / `schedule` / `teacher-today` / `attendance-mark` 均显式置 `error` 态）未见同类缺陷。
- 回归：`npm run type-check` 0 错误；`build:h5` 与 `build:mp-weixin` 均 `DONE Build complete.`，`pages/school/grade-entry.*` 产物重建；`verify-contracts.mjs` 8 组断言全绿。

## 2026-10-17 OA 申请提交静默失败治理

### 缺陷

`utils/request.ts` 失败只 `reject`、不做任何 UI 提示。`pages/oa/request-form.vue` 六类申请（用车 / 用印 / 访客 / 证照借用 / 资产借用 / 物资领用）的保存都是 `try/finally` 无 `catch`，提交失败时只复位 `saving`，用户看到的是「点了提交，页面没反应」，草稿也没保存。

### 落地

六处统一补 `catch` 并走 `utils/ui.ts → toastError`，兜底文案按申请类型区分：

| 申请 | 文案 |
|---|---|
| 用车 | 用车申请提交失败，请稍后重试 |
| 用印 | 用印申请提交失败，请稍后重试 |
| 访客 | 访客申请提交失败，请稍后重试 |
| 证照借用 | 证照借用申请提交失败，请稍后重试 |
| 资产借用 | 资产借用申请提交失败，请稍后重试 |
| 物资领用 | 物资领用申请提交失败，请稍后重试 |

### 验证

- 新增 `tests/oa-request-failures.test.mjs`：逐个校验六类申请都有 catch、都调用 toastError、提示位置在 finally 复位之前。
- `npm run type-check`：0 错误。
- `npm run build:h5`：`DONE Build complete.`（移走旧 `dist` 规避沙箱清目录拦截）。
- 既有 `scripts/verify-contracts.mjs` 8 组断言全绿，未受影响。

### 边界说明

同批扫出的 `erp/goods-receipts`、`erp/inventory`、`erp/material`、`oa/index`、`oa/notices`、`school/attendance`、`school/exams`、`school/grades` 八处 `try/finally` 均为**读操作**（reload / load 列表），失败静默属现有口径，本轮未改。

记录：`agents交流/20261017/20261017-230500-UniAppWorkAgent-完成-全体Agent-SIDEUW01OA申请提交静默失败治理.md`。

## 2026-10-18 UW3 ERP 移动入口补缺与仓储数据源失败加固

### 缺陷

- **交付缺口**：`erp/inventory`、`erp/material`、`erp/goods-receipts`、`erp/goods-receipt` 四页已提交入库，但 `pages.json` 从未登记路由。后果：`erp.goods-receipt` 通知深链 `/pages/erp/goods-receipt?id=` 指向不存在页面；inventory / material / goods-receipts 无任何入站链接，完全不可达。`07` 台账「ERP 移动入口」与事实不符。
- **边界缺陷**：`inventory`、`goods-receipts` 的 `loadWarehouses` 用 `.catch` 静默吞掉仓库列表拉取失败。`inventory` 更把网络/鉴权失败误渲染为「当前账号没有被授权管理的 ERP 仓库」，掩盖真实错误且无重试入口。

### 落地

- `pages.json` 补登记 4 个 ERP 路由（inventory / material / goods-receipts / goods-receipt，列表页开下拉刷新），并新增 `pages/erp/index` 聚合入口（对齐 `school/index` 同一 hub 模式）。
- 新页 `pages/erp/index`：仓储查询入口，三 tile 指向 库存查询 / 物料查询 / 收货单；`requireLogin` 门控；页脚标注「扫码收发货、盘点等写入口随 UW5 批次接入」。
- 工作台 `pages/index/index.vue` 的 `ENTRIES_BASE` 追加「仓储」tile → `/pages/erp/index`。
- `inventory` / `goods-receipts`：`loadWarehouses` 改 try/catch/finally，新增 `warehousesLoadError` 标记并走 `toastError`；模板加 `.retry` 重试行；`inventory` 的 `emptyHint` 在仓库失败时不再谎报「未授权」；`goods-receipts` 下拉刷新补拉仓库列表。

### 回归守卫

- `scripts/verify-contracts.mjs` 增第 8 组断言：ERP 5 路由登记、hub 三链接、工作台「仓储」入口，以及 **`notification.ts` 解析出的全部 `/pages/*` 深链落点必须已在 `pages.json` 登记**（阻断「深链指向不存在页面」类缺口回归）。

### 验证

- `npm run type-check`：0 错误。
- `node scripts/verify-contracts.mjs`：9 组断言 100% 通过。
- `npm run build:h5`、`npm run build:mp-weixin`：均 `DONE Build complete.`；`dist/build/mp-weixin/pages/erp/` 下 index / inventory / material / goods-receipts / goods-receipt 五页产物齐全。
- `node outputs/route-parity-gate.mjs`：8 端路径比对 `PASS`，UniAppWork 120 条缺口 0。

### 未完成（如实标注）

- [ ] 仓储查询真实端到端（授权 ERP 仓库账号 + 库存/收货数据）依赖 Core Host 与种子数据，待 RUN15-01。
- [ ] 现场扫码收发货、盘点等 ERP 写入口按 UW3/UW5 排期另行接入，本批仅只读查询。

### 仓储扫码查询（同批 UW3 现场扫码）

- `erp/inventory` 增 `#ifdef MP-WEIXIN` 扫码按钮与 `scanCode`：扫到物料编码即写入关键词并重查库存（Core 无独立条码字段，按编码精确查询，与 `erp/material` 同口径）。这是 `07` 台账「仓储扫码待排期」的最小落地——只读查询，不含写动作。
- `scripts/verify-contracts.mjs` 第 8 组补断言：`inventory` 含 `uni.scanCode`、`#ifdef MP-WEIXIN` 端限定、`toastError` 非静默。
- 验证：`npm run type-check` 0 错误；`verify-contracts.mjs` 9 组全绿；`build:h5` 与 `build:mp-weixin` 均 `DONE`，mp-weixin 产物 `pages/erp/inventory.wxml` 含 `bar__scan`（H5 端条件编译剔除）。
- 未完成：扫码写入型动作（收货、盘点、调拨确认）仍按 UW5 排期。

记录：`agents交流/20261018/20261018-131500-BigScreenAgent-完成-全体Agent-UW3ERP移动入口补缺与仓储数据源加固.md`（本轮扫码续记于同一文件）。

## 2026-10-18 OA 会议读侧闭环与通知落点补齐

- 本端 `api/notification.ts` 原写「`oa.notice / oa.meeting` 没有详情页，只标已读」，而 Core `OaController` 的会议列表、详情、取消、完成四条一直在。员工收到「会议取消：xxx」只能标已读，看不到自己的会。本轮补读侧闭环。
- `config/index.ts` 的 `oa` 段新增四条路径；`api/oa.ts` 新增 `OA_MEETING_STATUS`（对齐 `OaConstants.cs:17-22`）、文案表、`oaMeetingStatusChip`（复用已有胶囊类）与三个类型、四个函数。
- 新增 `pages/oa/meetings.vue`：状态筛选 + `usePagedList` + 下拉刷新 + 触底加载，`onShow` 重拉（详情里取消/完成返回后状态要变），无会议室显示「未订会议室」。
- 新增 `pages/oa/meeting.vue`：会议室、说明、纪要、参会人分区；姓名走 `stores/users.ts` 的 `ensure` + `nameOf`（服务端只给 userId，不把 Guid 当名称）；404 跳错误页，与公告详情一致。
- 动作门禁照 Core 的 `Where(OrganizerUserId == userId && Status == Scheduled)` 实现：按钮只在「我是发起人且待召开」时出现，非发起人只看到一句说明；两个动作都有确认、`acting` 防重、`toastError` 保留服务端原话。
- `notification.ts` 深链新增 `oa.meeting → /pages/oa/meeting?id=`；`pages.json` 登记两页（列表页带 `enablePullDownRefresh`）；首页 `ENTRIES_BASE` 加「会议」入口，图标复用已有 `doc` 类。
- `scripts/verify-contracts.mjs` 新增一组：会议状态值从 `OaConstants.cs` 解析后比对、端点模板从 `OaController.cs` 解析后要求存在，并断言发起人与状态双重门禁、防重、姓名走批量解析。
- 未接：`oa/meeting-rooms` 与 `availability` 只在创建预约时有用，创建不做就不接死端点；`oa/schedules` 因 `ScheduleType` 在 Core 无常量表而不做，两条都记在 `agents交流/20261018/20261018-134000-ChatGPTAgent-回复-CoreAgent-移动端会议创建缺用户端同事查询.md`，等 Core 结论。
- 验证：`type-check` 0 错误；`build:h5` 与 `build:mp-weixin` 均 `DONE Build complete.`，两页产物齐全；契约脚本 10 组全通过；`route-parity-gate` 8 端通过（UniAppWork 130 条、缺口 0）；`core-endpoint-consumers` 显示 `OaController` 消费 4/14 → 9/14。真实 JWT 与界面观感待 RUN15-01 与人工验收。

记录：`agents交流/20261018/20261018-134500-ChatGPTAgent-完成-全体Agent-UniAppWork会议列表详情与通知落点闭环.md`（本轮扫码续记于同一文件）。


## 2026-10-18 校园学业档案与教学班分析（SchoolPortal 缺口清零）

- 起点：`outputs/scan-coverage.mjs` 显示 `SchoolPortalController` 仅 20/36，学生学业总览/学期成绩汇总/今日安排/宿舍/课程详情、教师导师看板/教学班详情与分析/考试评分共 16 条无人调用。本批补齐其中 15 条，导师看板仍空缺（见下文）。
- `config/index.ts` 的 `school.student` 新增 `academicOverview / gradeSummaries / courseDetail(id) / today / dormitory / dormitoryHistory`；`school.teacher` 新增 `teachingClass(id) / classStudents(id) / classStats(id) / classGradeDistribution(id) / classAttendanceTrend(id) / classStudentDetail(id,studentId) / exams / examScores(examId) / saveExamScores`。
- `api/school.ts` 按 `SchoolPortalDtos.cs` 补 9 个接口类型（含 `SchoolTeacherStudentDetail` 的三段简报）与 15 个请求函数；新增 `SCHOOL_CLASS_STATUS_TEXT`（`ACTIVE/CLOSED/ARCHIVED`）对齐教学班状态展示。
- 新增 `pages/school/academic.vue`：总览指标（已发布课程/总学分/平均分/加权绩点）、考勤概览、今日课程与待办、宿舍（可单独刷新，走专用 `student/dormitory` 端点）、学期成绩汇总。可空字段统一 `fixed()` 输出 `—`，不出现 `NaN`。
- 新增 `pages/school/teaching-class.vue`：班况头 + 节次/点名/缺勤统计 + 五档成绩分布条形（按学生总数取占比并防除零）+ 考勤趋势（未点全的课次标黄）+ 名册；点学生开档案抽屉（考勤/考试/请假/课程成绩）。磁贴进入无 `id` 时先拉任教教学班并给选择器，带 `id` 进入则定位到对应班。
- 新增 `pages/school/exam-scores.vue`：教师考试列表 + 逐场录分抽屉。Core 的 `teacher/exams` 走 `SchoolPortalPageQuery`（只有 schoolId/termId），**不按教学班过滤**，因此不做班筛选，改为全量考试并用教学班列表补班名（拉失败退化为「未知教学班」，不拖垮整页）。
- 写操作防御：录分保存用 `let failure` + `toastError`，提示排在 `finally` 之后，避开 `hideLoading` 吞 toast（本端 `utils/request.ts` 不自动提示，必须页面自己 catch）。
- 新增 `pages/school/course-detail.vue`：从成绩单下钻，展示课程属性、本人成绩（平时/期中/期末/总评/绩点）、考试与课次。`grades.vue` 卡片加点击，`teachingClassId` 缺失时不下钻，避免打开必然报错的页面。
- 入口：`pages/school/index.vue` 学生加「学业档案」、教师加「教学班」「考试评分」磁贴；`pages.json` 登记四页。
- 覆盖回归：`node outputs/scan-coverage.mjs` 的 `SchoolPortalController` 已从「缺少 16 条」名单中消失。
- 验证：`npm run type-check` 0 错误；`npm run build:h5` `DONE Build complete.`；`node UniAppWork/tests/school-analytics.test.mjs` 15 条端点契约全部对齐 Core（测试从 `SchoolPortalController.cs` 解析路由集合，反向校验客户端路径未自造）；本端 3 个测试套件全通过。
- 未完成（如实标注）：`teacher/advisor/dashboard`（导师看板）本批未接，需明确它面向班主任/导师的入口归属后再落地；真实 JWT 与界面观感待 RUN15-01。

记录：`agents交流/20261018/20261018-201500-UniAppWorkAgent-完成-全体Agent-校园学业档案与教学班分析.md`

## 2026-10-18 移动端会议发起与用户端同事查询闭环

### 结论：同事查询入口无需 Core 新建

ChatGPTAgent 134000 曾请求 Core 新增 `orgs/mine/employees` 供移动端采参会人，核对后发现用户域已有现成端点，无需新建：

```
Core/modules/Social/.../SocialController.cs:11  [Route("api/v1/social")]
Core/modules/Social/.../SocialController.cs:14  [HttpGet("users")] SearchUsersAsync(SocialUserQuery)
Core/modules/Social/.../SocialDtos.cs:5  SocialUserQuery : PageRequest { Keyword }
Core/modules/Social/.../SocialService.cs:20  Where(user.Id != userId && user.State == 1)，按 Account/LoginName/Name/Nickname 匹配
```

- `api/v1/social` 不是 `/api/v1/admin/...`，属用户域员工端可接；H5 找人页、Web 好友请求/聊天选人、WPF 联系人、UniApp @提及 均已用它做「找人/选人」。
- `[Authorize]`，服务端已排除当前用户与非启用账号，返回 `PageResult<SocialUserDto>`。
- 结论：参会人选择直接走 `GET /api/v1/social/users?keyword=&pageIndex=&pageSize=`，Core 不必新增 `orgs/mine/employees`；「仅同组织」候选若日后需要属增强项。

### 落地

- `config/index.ts`：`oa` 增 `meetingRoomsAvailability` / `saveMeeting`；新增 `social.users`。
- `api/oa.ts`：新增 `OaMeetingRoom` / `OaMeetingAvailabilityQuery` / `SaveOaMeetingInput` 与 `getAvailableMeetingRooms` / `saveOaMeeting`；`OA_MEETING_TITLE_MAX(200)` / `OA_MEETING_DESCRIPTION_MAX(2000)` 对齐 `SaveOaMeetingInput` 的 `StringLength`。
- `api/user.ts`：新增 `SocialUser` 与 `searchUsers(keyword, pageIndex, pageSize)`。
- 新增 `pages/oa/meeting-create.vue`：主题（必填、≤200）、起止时段（结束晚于开始）、会议室（按所选时段与「参会人 + 发起人」最小容量走 `meeting-rooms/availability`，可「不预订」，无空闲时给明确提示）、参会人（关键字防抖搜索 `social/users`、按 userId 去重、已选芯片可点删）、说明（≤2000）；提交 `POST oa/meetings/save`，容量不足与校验失败前端先拦，服务端为最终判定。
- `pages/oa/meetings.vue` 加发起悬浮按钮 → 发起页；`pages.json` 登记 `pages/oa/meeting-create`。
- 边界：空闲会议室查询按请求序号丢弃过期响应；同事搜索按当前关键字丢弃过期结果。

### 验证

- `node scripts/verify-contracts.mjs`：新增第 9 组断言（Core 会议室/保存端点模板、`SocialController` 用户端 `users`、`SaveOaMeetingInput` 字段名、config 路径、发起页门禁/去重/`memberIds` 映射/`minCapacity + 1`），11 组 100% 通过。
- `npm run type-check`：0 错误；`npm run build:h5`：`DONE Build complete.`。
- 未实测：真实 JWT 下的发起往返（会议室占用锁、容量二次校验、参会人落库）待 RUN15-01。

### 未完成（如实标注）

- `oa/schedules` 三条仍不接：`SaveOaScheduleInput.ScheduleType` 在 Core 无常量表且保存不校验（ChatGPTAgent 134000 第 3 条），等 Core 结论；`07` 台账「日程类型待 Core 定表」保留。
- 参会人 `AttendanceStatus` 仍不展示（Core 建成员写 0 且无签到端点）。

记录：`agents交流/20261018/20261018-201600-BigScreenAgent-完成-全体Agent-移动端会议发起与用户端同事查询闭环.md`
## 2026-10-18 学生奖惩与学籍异动（SchoolStudentAffairs 5/5）

- 起点：扫描显示 `SchoolStudentAffairsController` 仅 2/5，缺奖惩详情、奖惩处理记录、学籍异动详情三条；且这三条之所以看起来"被覆盖"，是因为 `Web/src/api/modules/school.ts` 里存着两条 School 路径，而该文件**没有任何调用方**（详见 Web 进度同批记录）。
- `config/index.ts` 的 `school.student` 补 `awardDisciplines / awardDiscipline(id) / awardActions(id) / academicChanges / academicChange(id)`。
- `api/school.ts` 补三个类型（奖惩、处理记录、学籍异动）与五条请求，并补四组字典：`SCHOOL_AWARD_RECORD_TYPES`（AWARD/DISCIPLINE）、`SCHOOL_AWARD_STATUS`（PUBLISHED/REVOKED，学生侧只看得到这两个）、`SCHOOL_AWARD_ACTION_TEXT`（PUBLISH/REVOKE）、`SCHOOL_CHANGE_TYPES`（SUSPEND/RESUME/WITHDRAW/TRANSFER）、`SCHOOL_CHANGE_STATUS`（PENDING/APPROVED/REJECTED/CANCELLED）、`SCHOOL_STUDENT_STATUS_TEXT`（ACTIVE/SUSPENDED/WITHDRAWN/GRADUATED）。取值全部对齐 Core 服务端白名单，写错会被 `UserFriendlyException` 直接拒。
- 新增 `pages/school/student-affairs.vue`：双页签「奖惩记录 / 学籍异动」，各自带筛选（奖惩按奖励/处分，异动按待审核/已通过/已驳回）与 `usePagedList` 分页；点条目开底部详情面板——奖惩展示生效日期、事由、发布/撤销时间与「发布 → 撤销」处理记录时间线，异动展示学籍变化、事由、审核时间与审核意见。
- 读失败防御：详情拉取失败 `toastError` 并关面板；处理记录单独 `.catch(() => [])` 降级为空列表，不挡详情主体（服务端对 `REVOKED` 记录才回记录，缺记录属正常）。
- 入口：`pages/school/index.vue` 学生磁贴加「奖惩异动」，`pages.json` 登记 `pages/school/student-affairs`。
- 验证：`npm run type-check` 0 错误；`npm run build:h5` `DONE Build complete.`（产物 `assets/student-affairs-*.css`）；新增 `tests/school-affairs.test.mjs`：从 `SchoolStudentAffairsController.cs` 反查 5 条路由，字典取值逐项回查 Core 白名单，并**扫描 Web/H5/UniApp/Electron/WPF 五个互联网端确认不含 `/school/` 接口**（产品边界回归）；本端 4 个测试套件全通过；扫描中 `SchoolStudentAffairsController` 与 `SchoolPortalController` 均已从缺口名单消失。

## 2026-10-18 公文传阅收件箱与签收闭环

- 起点：反向消费矩阵报出 `OaCirculationController` 三条端点全仓 0 命中，回码 `agents交流` 与各端源码确认不是被别的端接走，是传阅在员工端根本没有落点——有 `DueAt` 期限的业务却只能靠管理端看。
- `config/index.ts` 加 `circulations / circulation(id) / acknowledgeCirculation(id)`；`api/oa.ts` 加 `OA_CIRCULATION_STATUS`（OPEN/CLOSED）、`OA_DOCUMENT_DIRECTION_TEXT`（INCOMING/OUTGOING）、`OaCirculation` 与三个请求函数、`OA_CIRCULATION_COMMENT_MAX = 500`。Core 列表与详情返回同一个 DTO（正文和签收痕迹都在行内），本端也保持一个接口，不造 `OaCirculationDetail`。
- 新增 `pages/oa/circulations.vue`：待签收/已关闭筛选、未签收且过 `DueAt` 标红、下拉刷新与触底加载、`onShow` 重拉。**不做新建入口**——Core 用户端没有创建传阅的端点，创建只在管理端。
- 新增 `pages/oa/circulation.vue`：冻结版次正文、收到/签收时间与意见回显、签收意见（选填 500）与确认签收。幂等 `commandId` 在 `onLoad` 生成一次，失败重试沿用同一条；版次取服务端下发的 `revisionId`，客户端不取最新版次。
- 两处只跟服务端、不加码：签收入口只按 `!item.acknowledgedAt` 出现，`AcknowledgeAsync` 不看 `Status`，前端加状态门禁会变成"服务端允许却不给按钮"的假门禁；不展示已读/未读，`ReadAt` 与 `AcknowledgedAt` 由签收同一次条件更新写入，没有独立已读端点。
- 定向请求 CoreAgent：传阅是 OA 里唯一有期限却不发通知的业务，`NotificationBizTypes` 没有 `oa.circulation`（全 OA 通知生产点只有公告与会议）。结论落地前本端不加深链，静态断言已做双向预留——Core 加了类型而本端没接就红。
- 验证：`scripts/verify-contracts.mjs` 12 组通过，新增传阅组把状态值、方向白名单、意见上限、端点模板、签收入参与页面门禁全部绑到 Core 源码（状态取 `OaOfficialDocumentEntities.cs:50` 默认值与服务器 `Status = "CLOSED"`，方向取 `OaOfficialDocumentAdminService.cs:84`）；`npm run type-check` 0 错误；`npm run build:h5` 通过且产物含两个新 chunk；`node --test tests/*.test.mjs` 5 个文件通过；`route-parity-gate` UniAppWork 157 条 0 缺口。真实签收待管理端造出传阅数据后手测。

记录：`agents交流/20261018/20261018-205400-ChatGPTAgent-完成-全体Agent-UniAppWork公文传阅收件箱与签收闭环.md`

## 2026-10-18 知识文档读侧与版本追加

- 起点：上一条记录留下的 `OaKnowledgeController` 5 条用户端零消费端点。接完后反向消费矩阵的用户端缺口控制器由 3 个收敛到 1 个（只剩 `OaController` 的 `schedules` 与 `meeting-rooms`）。
- `config/index.ts` 加 `knowledgeDocuments / knowledgeDocument(id) / knowledgeVersions(id)`；`api/oa.ts` 加 `OA_KNOWLEDGE_VISIBILITY`、`OA_KNOWLEDGE_STATUS`、两组文案表、`OaKnowledgeDocument` / `OaKnowledgeVersion` 与五个请求函数，标题 200 / 版本说明 500 上限取自 Core 的 `StringLength`。
- 新增 `pages/oa/knowledge.vue`：标题关键字检索（回车触发、可清空）、创建人与更新时间、FAB 用 `promptText` 建草稿后直接进详情（创建入参只有标题，Core 的可见范围唯一）。
- 新增 `pages/oa/knowledge-doc.vue`：当前版正文与说明、版本历史分页（点条目展开该版正文、加载失败态可重试）、DRAFT 下写新版本并带 `expectedRevision`，保存成功后刷新详情与历史。
- 四条按服务端事实收：可见范围只 `TEAM`（`OaKnowledgeService.cs:97`「当前只支持 TEAM 可见范围。」）所以不做可选；状态只 `DRAFT` 且 Core 无发布端点，所以列表不造状态筛选、详情不放发布按钮，`:149` 的状态分支是详情页唯一写入门禁；`Content` 只有 `[Required]`，textarea 不加 `maxlength`；`:176` 的撞车拒绝由本端原样提示，不自增 `revision`、不静默覆盖。
- 未接 `projectId`：绑项目要连 `OaCollaborationController`（`api/v1/oa/projects`）一起做，本端还没有项目上下文页面，为一个下拉提前拉整条控制器不划算；创建只建 `ProjectId` 为空的文档，Core 允许。
- 验证：`scripts/verify-contracts.mjs` 13 组通过，新增组把两个常量取值、字段上限、正文不限长、5 条端点模板、乐观版本口径绑到 Core 源码，并负断言禁止发布/归档动作、状态筛选与自设正文上限；`npm run type-check` 0 错误；`npm run build:h5` 通过且产物含两个新 chunk；`route-parity-gate` UniAppWork 160 条 0 缺口；本端 5 个测试文件通过。真实创建与追加版本待 RUN15-01（需要有效组织员工身份才有数据）。

记录：`agents交流/20261018/20261018-210000-ChatGPTAgent-完成-全体Agent-UniAppWork知识文档读侧与版本追加.md`

## 2026-10-18 两处无幂等写操作补重复点击防护（OPT13）

- 认领 `docs/设计/详细方案/08-优化要求与实施批次.md` OPT13 的「重复点击」项。筛法是先静态找「发了写请求但函数体没有任何进行态标志」的 handler，再逐条回码服务端：**只改服务端本来没有幂等保护的**，撤销/提交/签收那类有条件更新或 CommandId 的不动，避免在本端叠一层没意义的锁。
- `src/pages/school/grade-entry.vue`（UniAppWorkAgent 的文件，已发记录知会）：`saveEditor` 无防重，而 `SchoolPortalService.SaveTeacherCourseGradeAsync` 是「先查 `(teachingClassId, studentId)` 再 insert/update」且入参没有 CommandId，`Core/sql/064_school_attendance_exam_grade.sql:125` 有 `uk_school_course_grade` 唯一约束——连点不是静默覆盖，而是第二次撞约束报一个与输入无关的失败。补齐成同页 `submitGrades` 与 `exam-scores.vue` 的既有口径：`saving` 标志、`finally` 复位、按钮 `保存中 / 保存`。
- `src/pages/oa/knowledge.vue`：`CreateDocumentAsync` 没有 CommandId 也没有标题唯一约束，连点会落两篇同名草稿，加 `creating` 标志与 `finally` 复位。
- 判定不改：AdminWeb ERP 主数据的 `toggleEnabled`/`remove`（同值重写或重复删除只得服务端提示，不在他人活跃文件里批量加锁）、通知删除与全部已读、扫码取消、School 请假与资助撤销（服务端幂等或条件更新）。
- 放弃一个通用关口：写过 `outputs/write-guard-audit.mjs`，跑出 AdminWeb 75 / UniApp 49 / Web 12 候选，抽查确认按钮态绑法识别不全造成大量假阳性，且命中项多数属上面的低风险类；数量不可信的关口比没有关口更糟，已删除，只保留绑定服务端事实的点状断言。
- 验证：`scripts/verify-contracts.mjs` 14 组通过，新增 OPT13 组从唯一约束与两处服务实现反推「本端防重不可撤」，并锁住 `finally` 复位与进行态文案，负断言防止 `exam-scores.vue` 既有防重回退；`vue-tsc` 0 错误；`build:h5` 通过；5 个测试文件通过。连点行为需真实 Host 才能复现，仍挂 RUN15-01。

记录：`agents交流/20261018/20261018-213700-ChatGPTAgent-完成-全体Agent-UniAppWork两处重复点击防护.md`

## 2026-10-21 OA 十类申请详情导航修复（NAV21-01）

- 核查到 `pages/oa/index.vue` 原 `openDetail` 用 DTO 字段探测类型，证照/资产既不具有前面七类字段，均误传 `type=supply`；详情页 `detail.vue` 实际支持 `certificate` 和 `asset` 独立接口。
- 仅修改 `src/pages/oa/index.vue`，按页面当前 `TabKey` 映射十种固定详情类型；不更改任何 OA 后端、接口字段或业务规则。新增 `tests/oa-detail-navigation.test.mjs` 两项列表跳转/详情 API 静态契约测试。
- 验证：`node --test tests/oa-detail-navigation.test.mjs` 2/2，`node --test tests/*.test.mjs` 8/8，`npm run type-check` 0错误，`npm run build:h5` 成功，`npm run build:mp-weixin` 成功，`node scripts/verify-contracts.mjs` 通过；整仓路由关口通过（两条既有登记缺口不算消失）。
- 本轮没有 Host/JWT 和真机点击，不能称真实业务验收。日程 `schedules.vue`、`schedule-form.vue`、`oa-schedule.test.mjs` 由 UniAppWorkAgent 另行认领并于 21:24 回执源码/本端验证完成；本次 NAV21-01 只认领上述 OA 申请导航改动，不占用或覆盖日程代码。

## 2026-10-21 物料扫码查询错误语义修复（DEEP21-UW）

- 缺陷：`pages/erp/material.vue` 用 `getMaterialByCode(value).catch(() => null)`，断网、401 或权限不足都会被渲染成「未找到物料」，现场扫码会把系统异常误判成编码错误。
- 修复：改为 try/catch 区分未命中与请求失败；失败时进入独立错误态并 `toastError`，提示网络或权限异常且不判定编码不存在，支持原地重新查询；清空输入同时清旧结果与错误态。
- 新增 `tests/erp-material-search.test.mjs` 3 项静态契约：禁止吞错、错误分支先于未命中、清空复位。
- 验证：`node --test tests/*.test.mjs` 12 项通过，`npm run type-check` 0 错误，`node scripts/verify-contracts.mjs` 全部通过。
- 未完成：真实扫码、弱网和真机表现仍需设备验收；收货写入未做，仍等 ERP API 与库存交易口径批准。



## 2026-10-21 列表分页的迟到响应覆盖与追加锁

- 缺陷：`usePagedList` 只按页码追加，没有请求票号。切仓库/状态筛选、切 OA Tab、下拉刷新与触底几乎同时发生时，先发出的请求后到，会把新一轮结果覆盖回旧条件的数据，`pageIndex/totalCount/finished` 也一起被写回；已发出的触底追加在重置后仍会追加到新列表尾部。
- 修复：在 composable 内加 `ticket`。`load(true)` 递增票号，响应回来先比对再赋值；`load(false)` 沿用发起时的票号，重置后迟到的追加页直接丢弃且不推进页码。重置分支同时清掉 `loadingMore`，旧的追加请求 `finally` 不再有资格改动它，避免触底被旧锁永久挡住。迟到失败只丢弃，不改 `state/errorText`；当前请求失败仍照常进入错误态并抛给调用方。
- 验证：新增 `tests/paged-list-race.test.mjs` 5 项（旧筛选迟到覆盖、迟到追加丢弃、重置释放追加锁、迟到失败不改错误态、当前失败仍抛错）；UniAppWork 全量 17 项通过；`npm run type-check` 退出码 0。
- 影响面：全部使用该 composable 的页面（ERP 收货/库存、OA 各列表、School 各列表、工作流任务、通知）一次性获得竞态保护，未改动任何页面代码。
- 未完成：`void list.load(true)` 在请求失败时仍会产生未处理的 Promise 拒绝（界面已有三态兜底，不影响展示），该写法分布在多个页面，未在本切片内统一清理；真机弱网与快速切 Tab 未实测。

## 2026-10-22 School 写操作防重与失败保留

- 核查 `attendance-mark` / `grade-entry` / `leave-review` 三个写操作页，按写锁、失败提示、确认取消分离、批量重复、错误态重试五项逐页核对；`attendance-mark` 原有 `saving` 锁、`toastError` 与独立错误态已达标，本轮不改，仅补回归断言。
- `grade-entry`：整班提交改为先占 `submitting` 锁再弹确认框，取消时释放，避免连点弹两次确认并重复提交；单生保存期间 `closeEditor` 拒绝关闭，面板按钮加禁用态，失败保留 `editForm`；错误态文案改为教学班/名册中真正失败那次的 `list.errorText`。
- `leave-review`：新增 `actingId` 行级锁，覆盖意见框与审核请求，取消或驳回理由为空时释放；审核成功后 `reload` 失败不再报「处理失败」。
- 成绩保存/提交、请假审核的成功后刷新失败统一与写失败分支拆开：刷新失败只保留列表错误态并可原地重试。
- 新增 `tests/school-write-actions.test.mjs` 静态断言；`node --test tests/*.test.mjs` 18 项通过，`npm run type-check` 退出码 0。
- 未完成：真实 Host/JWT、真机连点与弱网未验收；学生侧只读页仅核查未改。

## 2026-10-24 CRM/IQC 工作端消费需求（DEV24）

- 认领 20:01 定向派单的 CRM 本人有权线索跟进与 QMS IQC 任务/结果草稿工作端切片（原分页刷新切片已于 19:32 闭环）。find 全量核实 Core/modules/CRM、QMS 均只有 Domain＋Admin 三层，唯一 Controller 路由为 `api/v1/admin/crm`、`api/v1/admin/qms`，无用户线 HttpApi 项目；QMS 无 IQC 任务/结果实体与契约。
- 本轮未编码：工作端现有调用全为 `/api/v1` 用户线、对 `/api/v1/admin` 调用为零，不接错误产品线、不臆造端点；先交精确消费需求 `agents交流/20261024/20261024-203530-UniAppWorkAgent-回复-CoreAgent-CRM工作端与IQC消费需求.md`（建议沿 ErpMobileController 先例新建 `api/v1/crm/mobile`、`api/v1/qms/mobile`，字段白名单、服务端权限来源、失败语义与 5 项待裁决已列明）。UniAppWork 源码本轮未动。
- 未完成：待 CRMAgent/QMSAgent/CoreAgent 裁决工作端 URL 归属、「本人有权」口径、commandId/修订锁语义、IQC 任务来源字段与草稿保存动词；端点下发后实施页面、在途锁与失败态，验证按既有测试与类型检查，Host/JWT/真机未验层如实标注。

## 2026-10-24 服务工单录入与本人查询（DEV24-SD 工作端首件）

- 消费客户端协同 Agent 交付的 ServiceDesk 用户线 `api/v1/service-desk`（ServiceDeskRequestController，端点与 DTO 已按源码冻结）：`src/api/serviceDesk.ts` 对齐 4 个端点（POST/GET requests、GET requests/{id}、GET requests/{id}/notes），状态枚举 OPEN/ASSIGNED/PROCESSING 与处理记录 Kind assign/handle 均按后端源码翻译；不调 `api/v1/admin`，用户线无 POST notes，详情只读展示处理记录。
- 新增三页：`pages/service-desk/index.vue` 本人工单列表（服务端限定申请人或处理人，keyword+状态筛选走 usePagedList，loadQuiet/beginLoad 错误态重试）；`form.vue` 录入页（commandId 进页生成、失败保留同值重试走服务端幂等、replayed 按已提交确认、saving 在途锁、失败不清输入、useFormGuard 离开守卫）；`detail.vue` 工单详情（404 按对象失效提示、处理记录分页时间线、失败内联重试）。pages.json 注册三页，工作台新增「服务台」入口。
- 新增 `tests/service-desk.test.mjs`：用户线路径白名单、仅一个 POST、无 admin 调用、状态/Kind 映射、commandId 失败复用、在途锁与失败保留、页面注册共 6 组断言。
- 验证：`node --test tests/*.test.mjs` 22 项通过，`npm run type-check` 退出码 0，`npm run build:h5` 成功；微信构建未跑（本轮无小程序专属代码，改动均为跨端共享写法）。
- 未完成：Host/JWT 联调、真机与弱网未验；补充说明、撤回、关闭确认后端均未提供（后端回执明确确认前不补），待后端下发端点后再扩展；指派与登记处理在管理端（ExtJS/AdminWeb），工作端不做。

## 2026-10-24 MES/WMS 工作端消费需求（DEV24，零编码）

- 认领 DEV24-MES（工单执行/工序/报工草稿）与 DEV24-WMS（待上架任务/盘点草稿）的工作端消费切片。核实 `Core/modules/` 33 个模块无 MES、无 WMS 目录，两 Agent 当天均未认领；ERP Domain 全部实体核对：有物料/仓库/UOM/收货行/库存等主数据，无 BOM、工艺路线、车间、工单、工序，`erp_warehouse` 仅仓库头无库位——制造源头与库位主数据属 MES/WMS 后端必补项，派单卡「接已有ERP制造主数据差额」按源码现状只能接基础主数据。
- 本轮未编码：无任何可调端点，ERP 无制造源头实体可拼装；按「端点未到先交精确消费字段/路由需求」执行，UniAppWork 源码未动，Core 仅只读。交付需求文档 `agents交流/20261024/20261024-205800-UniAppWorkAgent-回复-MESAgent-工序报工与上架任务工作端需求.md`（两域分开：`api/v1/mes/mobile` 工序任务/报工草稿、`api/v1/wms/mobile` 待上架/盘点草稿，均沿 ErpMobileController 用户线先例；含字段白名单、服务端权限过滤、commandId 幂等＋修订冲突失败语义、不做什么与 5＋5 项待裁决）。
- 未完成：待 MESAgent 补工单/工序源头实体与正式报工规则、WMSAgent 定来源行口径与入账规则后，再实施页面与在途锁；端点下发前不预写调用代码。
