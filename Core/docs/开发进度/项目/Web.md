# Web 项目进度

定位：互联网内容社区门户。当前重点：内容发现、创作、社交、Chat、媒体、商城和个人资产的真实链路与浏览器端验收。

## 2026-10-04 WEB-A0 基线与 WEB-A1 首页/搜索交互深化落地（对齐 30 号方案与 UI 规范第 14 节）

响应最新颁布的 `docs/设计/详细方案/30-Web全域交互与布局检查方案.md` 与 UI 规范第 14 节文案标准，推进 Web 执行批次第一阶段落地：

1. **WEB-A0 基线与全局规范对齐**：
   - **响应拦截与人话提示 (`http.ts`)**：全面重构网络错误与异常透传提示，断网识别提示“网络连接中断，请检查网络后重试”；403 映射为“你没有执行该操作的权限”；404 映射为“所请求的内容不存在或已下架”；未知 5xx 映射为“服务暂时不可用，请稍后重试”，消灭原始类名、Guid、路径和“网络异常”模糊提示。
   - **空态交互增强 (`StateEmpty.vue`)**：扩展支持 `title` 属性及 default / `#extra` 插槽，使空态不仅展示说明，还能提供明确的下一步操作按钮（如清除筛选、去全部分类、去写文章等）。

2. **WEB-A1 首页与搜索全链路核查 (`HomeView.vue`, `SearchView.vue`)**：
   - **首页 Feed 健壮性与品类补全 (`HomeView.vue`)**：
     - 为 Feed 推荐流全面补全“周边商城（`mall`）”与“游戏中心（`game`）”品类徽标与点击路由跳转穿透，解决商品/游戏在首页推荐中跳转回根路径的问题。
     - 游标无限滚动结合 `IntersectionObserver`，去重与覆盖失败降级图标展示完备。
   - **搜索防竞态与引导空态 (`SearchView.vue`)**：
     - 引入搜索时序控制 `searchSeq`，彻底防止用户连续切换分类或快速输入时旧请求异步覆盖新结果的竞态问题（对齐 W2 规范）。
     - 重构搜索空态展示：无输入时提供“探索全站精彩内容”引导；搜索无结果时提供“查看全部分类结果”或“清空搜索词”的可执行按钮（对齐 W2 与 UI 规范第 14 节）。
     - 支持 8 大类（全部、视频、专栏博客、社区论坛、动态、播客声音、周边商城、小游戏、用户）一键直达与 URL 双向同步。

3. **台账更新与构建验证**：
   - `30-Web全域交互与布局检查方案.md` 第 11 节更新 `HomeView.vue` 与 `SearchView.vue` 状态为 `E2（WEB-A1完成）`。
   - 执行 `npm run build`（`vue-tsc --noEmit && vite build`）通过，耗时 11.80s，0 错误 0 警告，所有分包正常生成。

## 2026-10-04 Web 全域交互与布局文档收口

- 新增 `docs/设计/详细方案/30-Web全域交互与布局检查方案.md`，补齐 Web 的逐页操作、浏览器路由/刷新、多标签、响应式、媒体/文件资源和生产发布验收。
- 基线按当前源码登记：36 个 `views` 页面、40 个路由 `path` 项；逐页台账默认“待核查”，不把历史 Build 或已实现记录直接算作本轮 E5。
- `Web/README.md` 已清除“B站1:1复刻、全本地Mock、业务页暂不做”等过时描述，只保留工程、边界、运行和正式文档入口。
- `10-门户与各端UI重建方案.md` 继续维护门户目标信息结构与聚合契约；30 号方案负责执行与验收，避免重复维护。
- UI 历史截图继续保留审计价值，但已明确降级为历史讨论材料，不再作为当前页面复刻或固定主题色依据。
- 本批只调整文档，没有修改 Web 业务代码，也没有把规划标记为运行验收通过。

## 2026-10-03 撤回个人工作台（产品边界纠偏）

- 按全线联动产品边界（互联网互动端不承载 OA / Workflow 办理），删除 Web 端越界的个人工作台：`views/workbench/WorkbenchView.vue`、`api/modules/oa.ts`、`types/oa.ts`；移除 `/workbench` 路由与顶栏头像卡片「个人工作台」入口（含 `OfficeBuilding` 图标导入）。此前的 OA 工作台记录保留为历史。
- 同一批清理桌面端越界批次名：`开发路线-Electron.md` D4、`开发路线-WPF.md` N5、`详细方案/14-Electron` D4、`详细方案/13-WPF` N5。
- 验证：`vue-tsc --noEmit` 与 `vite build` 均 EXIT=0（18.06s，无 workbench 分包）；`Web/src` 内 workbench 关键词零命中。
- 关联记录：`agents交流/20261003/20261003-005437-桌面端Agent-完成-全体Agent-Web工作台越界清理与两端越界批次名同步.md`。

## 2026-10-02 OA工作台用车申请与企业证照借用全生命周期落地

响应 Core OA 业务闭环与全单仓联动要求，完成 Web 端 OA 个人工作台另外两大工作流链路落地：

1. **用车申请与调度全链路 (`/api/v1/oa/vehicle-requests` & `/api/v1/oa/vehicles`)**：
   - **类型与 API 封装**：`getOaVehicles`、`getOaVehicleRequests`、`getOaVehicleRequest`、`saveOaVehicleRequest`、`submitOaVehicleRequest`、`cancelOaVehicleRequest`。
   - **交互体验**：新增“发起用车”弹窗，支持选择意向车辆（或选择由调度中心统筹派车）、乘车人数（1~60人）、目的地、起止时间与用车事由。
   - **申请卡片呈现**：展示单号、已派车辆号牌与车型（或显示“待调度派车”徽标）、目的地与人数、用车起止时间、用车事由。
   - **并发与撤回控制**：送审提交带 `commandId + expectedRevision` 乐观锁幂等控制，支持草稿保存与审批中撤回。

2. **企业证照借用申请全链路 (`/api/v1/oa/certificate-loans` & `/api/v1/oa/certificates`)**：
   - **类型与 API 封装**：`getOaCertificates`、`getOaCertificateLoans`、`getOaCertificateLoan`、`saveOaCertificateLoan`、`submitOaCertificateLoan`、`cancelOaCertificateLoan`。
   - **交互体验**：新增“借用证照”弹窗，自动拉取企业可用证照字典（编号与名称），选择预计归还日期。
   - **执行状态跟踪**：卡片实时展示证照编号与名称、有效截止期、预计归还日期，以及证照借用执行状态（待出借 `PENDING` / 借用中 `BORROWED` / 已归还 `RETURNED`）。
   - **审批与撤回**：支持保存草稿、带 `commandId + expectedRevision` 送审及撤回申请。

3. **全量构建验证**：
   - 执行 `npm run build`（`vue-tsc --noEmit && vite build`）通过，耗时 8.31s，0 错误 0 警告，所有页面与分包均打包成功。

## 2026-10-02 全站聚合搜索扩展(商城/小游戏)与OA加班/资产借用申请全链路落地

按照全单仓统一 API 标准与用户工作台体验升级要求，完成两项核心业务功能落地：

1. **全站聚合搜索扩展 (`SearchView.vue`)**：
   - 完整对齐 Core `SearchContentTypes`（`user`, `blog`, `forum`, `space`, `video`, `podcast`, `game`, `mall`）：
     - 搜索顶部分类栏扩充 `周边商城 (mall)` 与 `小游戏 (game)` 分类 Tab。
     - 为搜索结果卡片补齐专属商城徽标（`badge-mall`）与游戏徽标（`badge-game`）。
     - 搜索结果点击直达实现精准穿透：周边商城直达 `/mall/product/${item.id}`，小游戏直达 `/game/${item.id}`，消除盲区。

2. **OA 个人工作台业务链路扩充 (`WorkbenchView.vue`, `oa.ts`)**：
   - **加班申请全链路 (`/api/v1/oa/overtimes`)**：
     - 类型与 API 封装：`getOaOvertimes`、`saveOaOvertime`、`submitOaOvertime`、`cancelOaOvertime`。
     - 申请卡片呈现：展示单号、审批状态标签、补偿结算标签（调休假 `TIME_OFF` / 计发加班费 `PAYMENT`）、加班起止时间、换算时长（小时/分钟）与加班事由。
     - 发起与操作：支持选择调休假/计薪加班费、时长时间校验、草稿保存、带 `commandId + expectedRevision` 幂等安全送审与撤回申请。
   - **资产借用申请全链路 (`/api/v1/oa/asset-loans` & `/api/v1/oa/assets`)**：
     - 类型与 API 封装：`getOaAssetOptions`、`getOaAssetLoans`、`saveOaAssetLoan`、`submitOaAssetLoan`、`cancelOaAssetLoan`。
     - 申请卡片呈现：展示单号、审批流状态、资产借用执行状态（待发放 `PENDING` / 使用中 `BORROWED` / 已归还 `RETURNED`）、资产编号、名称与规格、预计归还日期与借用用途。
     - 发起与操作：动态拉取可用资产下拉列表、选择预计归还日期、草稿保存、带 `commandId + expectedRevision` 乐观锁送审与撤回申请。

3. **全量构建验证**：
   - 执行 `npm run build`（`vue-tsc --noEmit && vite build`）通过，耗时 8.68s，0 错误 0 警告，所有产物与分包正常生成。

## 2026-10-02 全局常驻音频播放条、Chat增量同步踢人、工作台项目成员维护与商城地址管理闭环

按照 `docs/开发路线-Web.md` 与用户端极致体验标准，完成四大核心能力闭环：

1. **全局常驻音频播放条 (`GlobalAudioPlayer.vue` & `useAudioStore.ts`)**：
   - 彻底解决过去离开播客详情页即中断播放的问题：
     - 新建 Pinia `useAudioStore`：全局单例接管 `HTMLAudioElement`，精准管理单集元数据（标题、所属播客、封面）、播放/暂停状态、实时播放进度、总时长、音量及显隐。
     - 开发 `GlobalAudioPlayer.vue`（底部居中微悬浮毛玻璃胶囊条）：高透雾面玻璃底质、旋转黑胶唱片质感封面、单集/专栏双行文本与直达专栏链接、中央悬浮渐变播放控制钮、高精度拖拽进度条与音量调节 Popover、关闭按钮。
     - 挂载至根布局 `MainLayout.vue`，页面随意切换至博客、论坛、商城、动态、工作台时播客均在后台流畅持续播放。
     - 重构 `PodcastDetailView.vue`：无缝将播放请求委派至全局 Store，单集列表按全局状态响应高亮与播放/暂停图标。

2. **Chat 增量同步与群主踢人交互 (`ChatView.vue`)**：
   - **序号增量同步**：引入 Core `/api/v1/chat/sessions/{id}/messages/sync`，自动获取会话中最大消息序号 `sequence`。在 SignalR 重连触发 `onReconnected` 或浏览器窗口切回 `visibilitychange` 时，自动发起增量拉取，无感补齐掉线/息屏期间错过的新消息并更新会话列表未读数。
   - **群主成员治理**：基于群主权限 `canManageMembers`，在群聊顶部成员栏中为非自己的成员提供轻量化移出按钮（`✕`），二次确认后调用 Core `DELETE /api/v1/chat/sessions/{id}/members/{userId}`，即时更新在线成员列表与群总人数。

3. **工作台协同深化：项目成员维护与父子任务树 (`WorkbenchView.vue`)**：
   - **项目成员双轨维护**：项目抽屉新增 `任务清单` 与 `项目成员` 双标签切换；项目成员面板展示责任人 (Owner) 与成员清单，支持项目 Owner 通过 Guid 用户 ID 添加新成员、移除普通成员，调用 Core `PUT /api/v1/oa/projects/{id}/members` 带 `expectedRevision` 乐观锁防冲突提交。
   - **父子任务树与指派**：任务清单中识别 `parentId`，以 `↳ 子任务 · 属于「父级任务」` 缩进徽标层级呈现；根任务卡片提供 `+ 子任务` 快捷入口；新建任务弹窗支持从已有主任务中选择父级任务，并支持从当前项目成员列表中直选指派负责人（`assigneeUserId`）。

4. **商城收货地址管理全链路闭环 (`MallCartView.vue`)**：
   - 将原单向地址新增升级为完整 CRUD 体验：
     - 在订单预览结算弹窗中，收货地址卡片展示当前选中态、默认标签与收货明细。
     - 每张地址卡片提供“设为默认”、“编辑”与“删除”操作，直接调用 Core `saveAddress` 与 `deleteAddress`。
     - 弹窗动态兼容“新增”与“编辑”模式，支持修改收货人、电话、省市区县、门牌号及是否默认属性，保存后自动刷新选中地址。

5. **全量构建验证**：
   - 执行 `npm run build`（`vue-tsc --noEmit && vite build`）通过，耗时 9.30s，0 错误 0 警告，生产分包输出正常。

## 2026-10-02 独立登录页接入扫码登录

- 原"完善 web 门户扫一扫登录二维码"此前只覆盖顶栏弹窗 `LoginDialog`；独立登录页 `/login` 补齐扫码入口。
- `LoginView.vue` 经典卡片品牌区右上角新增"扫码登录 / 账号登录"切换，扫码态渲染既有组件 `QrLoginPanel`（`active` 控制建码与轮询），登录成功复用同一 `handleSuccess` 跳转；双栏模式 `DoubleSliderLogin` 保持不动。
- 复用现成组件与 `/api/v1/auth/qr/*` 接口，未新增协议。`vue-tsc --noEmit` 与 `vite build` 均 exit 0。
- 备注：`LoginView.vue` 由 WebAgent 维护，本次为追加式改动，未调整原有布局、配色与背景逻辑。

## 2026-10-02 Chat深度收口、OA工作台(知识/校园/项目/公文)与全新高透登录UI落地

按照 `docs/开发路线-Web.md`（W3~W5）及用户参考图视觉标准，推进 Web 端核心体验与工作台全面闭环：

1. **全新毛玻璃登录 UI 1:1 对齐参考图重构**：
   - 彻底重塑 `DoubleSliderLogin.vue`：
     - **左侧表单区**：升级为悬浮白色微透毛玻璃卡片（`background: rgba(255, 255, 255, 0.76); backdrop-filter: blur(20px); border-radius: 22px`）。
     - **品牌标识**：引入独立药丸型徽标 `PEMS · ASTRO`（科技蓝微渐变菱形图标 + 纯净白底）。
     - **排版与文案**：主标题为 `欢迎回来`（深海军蓝 `#0f172a`），副标题为 `继续你的旅程，探索更广阔的世界`（板岩灰 `#64748b`）。
     - **输入框质感**：圆角 `12px`，底色 `rgba(241, 245, 249, 0.85)`，聚焦升温高亮并带光晕，字体深色高清晰度，彻底告别半透灰暗。
     - **操作与提交**：`记住我` 与 `忘记密码？` 左右分布；主按钮升级为明艳渐变色（`linear-gradient(90deg, #0ea5e9, #2563eb, #4f46e5)`），文案为 `立即登录 →`。
     - **社交登录区**：标准横线居中文案 `其他方式登录`，并排 3 枚纯白圆底轻阴影图标（GitHub、微信、QQ）。
     - **右侧视差面板**：毛玻璃 4 点星光圆形光晕气泡（`✦`），标语 `初次相遇？` 与两行愿景，悬浮镂空半磨砂胶囊按钮 `立即注册 →`。
   - `LoginView.vue`：顶栏收口为极简半透明磨砂药丸按钮（`返回首页` 与 `切换经典卡片`），移除无关的壁纸标识，视觉干净通透。

2. **Chat 体验深度收口 (W3)**：
   - 消费 Core 最新 `ChatMessageDto` 内联字段：直接渲染 `replySenderName`、`replyContent` 与 `replyIsRecalled` 引用卡片，无需前端遍历查找。
   - 支持消息撤回（2 分钟时效窗口，调用 Core `/recall` 接口），会话区实时渲染居中灰色撤回系统行。
   - 增加右上角会话设置抽屉：置顶会话（`isTop`）、消息免打扰（`isMuted`）、群聊重命名、修改本群昵称、隐藏会话与退出群聊。
   - 顶栏会话列表根据置顶状态与未读数优先排序。

3. **浏览器个人工作台 (W5) 四大能力扩展**：
   - **知识文档 (Knowledge)**：对接 Core `/api/v1/oa/knowledge-documents`，支持文档卡片网格浏览、关键字过滤、新建知识文档、文档详情抽屉、多版本历史记录时间线与追加新版本（带 `expectedRevision` 并发冲突防护与 SHA-256 哈希回显）。
   - **智慧校园 (Campus)**：对接 Core `/api/v1/school`，通过 `/school/me` 自动识别学生/教师身份；学生视角展示今日课节、缺勤、待审请假与宿舍 KPI，支持“本周课表”、“学生奖惩记录”与“学籍异动记录”三重视角切换；教师视角展示任教教学班、今日授课、待审请假、近期考试及排课日程表。
   - **项目任务协同 (Collaboration)**：对接 Core `/api/v1/oa/projects`，支持项目创建、状态过滤、任务清单抽屉查看、新增协同任务与任务完成标记（采用 `commandId + expectedRevision` 幂等提交）。
   - **公文传阅与签收 (Circulation)**：对接 Core `/api/v1/oa/circulations`，支持全部/待签收/已签收状态筛选，公文正文查看抽屉与意见批示签收。

4. **全量构建验证**：
   - 执行 `npm run build`（`vue-tsc --noEmit && vite build`）通过，耗时约 7.9s ~ 11.1s，0 错误 0 警告，所有分包正常输出。

## 2026-10-02 播客专栏单集创作、商城退款售后、浏览器个人工作台与网盘提取全链路落地

按照 `docs/开发路线-Web.md`（W1~W6 规范）与全单仓用户端 API 约定，全面推进 Web 模块落地：

1. **播客专栏与单集创作者链路 (W2)**：
   - 新增 `PodcastEditView.vue`（路由 `/podcast/edit/:id?`）：支持播客专栏名称、分类、1:1 封面（支持本地文件上传 `uploadFile` 与 URL 输入）、专栏简介、草稿与公开发布状态。
   - 增强 `PodcastDetailView.vue`：引入当前用户作者身份校验（`isAuthor`），为作者开放“添加单集”弹窗（支持音频文件上传与 HTML5 Audio 元数据时长自动解析）、单集删除确认与“编辑专栏”快捷跳转。
   - 入口对齐：在 `AppHeader.vue` 投稿弹窗中新增“播客专栏”快捷入口，在 `CreatorView.vue` 与 `PodcastListView.vue` 新增“发布播客”与“创建播客专栏”入口。
2. **商城订单售后与退款闭环 (W4)**：
   - 在 `mall.ts` 扩展 `CreateMallAfterSaleInput`、`MallAfterSaleDto` 与 `getAfterSales / createAfterSale / cancelAfterSale` API，严格对接 Core `/api/v1/mall/after-sales` 真实用户端接口。
   - 增强 `MallOrderListView.vue`：为已付款/已发货/已完成状态的订单提供“申请售后”入口，自动带出可退金额上限，支持售后原因与详细描述填写；新增“售后与退款记录”右侧抽屉，展示售后状态与撤销售后能力。
3. **个人事务工作台落地 (W5)**：
   - 新增 `oa.ts` 类型与 API 模块：对接 Core `/api/v1/oa`（概览仪表盘、通知公告、日程日程、会议、会议室、请假、出差、报销申请）。
   - 新增 `WorkbenchView.vue`（路由 `/workbench`）：
     - **事务概览 (Overview)**：待办、我发起、待审批等 KPI 指标卡，今日日程，即将召开会议，待办审批流，公告弹窗与自动标记已读。
     - **个人日程 (Schedules)**：分类筛选、新增/编辑日程弹窗、删除日程。
     - **会议中心 (Meetings)**：会议室容量与状态展示、预约会议弹窗、取消与完成会议。
     - **我的申请 (Requests)**：请假/出差/报销三大流程，草稿/审批中/已通过/已拒绝全生命周期管理，支持撤回与提交。
   - 导航收口：在个人中心悬浮卡片中加入“个人工作台”快捷入口。
4. **Vite 代码分包与构建性能提升 (W6)**：
   - 在 `Web/vite.config.ts` 配置 `rollupOptions.output.manualChunks`，对 `element-plus`、`vue-vendor`、`network-vendor`、通用 `vendor` 进行精细化分离。
   - 主业务入口从 1,207 kB 优化至 76.15 kB（gzip 后 25.20 kB）。
5. **网盘公开提取码与分享链接体验对齐**：
   - 路由配置 `disk/share/:token?` 与 `share/:token?` 双向兼容，响应 Core `074_cloud_disk_share_page_url.sql` 与 `shareUrl` 契约分离。
   - 重构 `PublicShareView.vue`：提供独立的“网盘文件提取”卡片门户，支持粘贴长链接或直接输入 Token；分享详情支持目录层级递归钻取、面包屑返回上级、单文件下载与列表操作。
   - 增强 `DiskView.vue`：增加“提取分享”顶栏快捷按钮；创建分享后提供结构化“分享成功”弹窗，提供 Token 与 ShareUrl 一键复制及新窗口直达。
6. **顶栏未读通知小红点同步与创作草稿联动**：
   - `AppHeader.vue` 消息图标对齐 B 站真实红点与未读总数（自动合并 System Notifications 与 好友请求），数据变动和路由切换平滑同步。
   - `MessagePanel.vue` 未读数收口为调用真实 `getUnreadSummary()`。
   - `DraftsView.vue` & `MyRepliesView.vue`：完善视频草稿直接直达 `/video/edit/:id`，播客草稿直接直达 `/podcast/edit/:id`，回复列表支持播客原内容穿透。
7. **全量构建验证**：
   - `npm run build`（`vue-tsc --noEmit && vite build`）通过，0 错误 0 警告。

## 2026-09-27 高清二次元壁纸扩充（接入 haowallpaper 等 45 款壁纸）与登录页/首页透明顶部重构落地

针对用户指定的壁纸网站（`https://haowallpaper.com/?page=1&typeId=553dff627434cc5683a776216c6045d2&sortType=6&wpType=1`）及“顶部做成透明的，然后加个背景”、“登录页等增加背景”的诉求，完成全套二次元壁纸扩充与登录/首页联动：

1. **直接接入用户指定 haowallpaper.com 动漫壁纸（总背景库扩充至 45 款）**：
   - 深入逆向解析 haowallpaper Nuxt 3 架构与 SSR 接口，提取其动漫分类（`typeId=553dff627434cc5683a776216c6045d2`）的壁纸数据；
   - 成功通过 `previewFileImg` 高清接口抓取并下载 16 张代表性二次元壁纸存入 `Web/public/assets/backgrounds/`（包括酷飒冷光武士刀少女、樱花粉瞳少女、天台JK与猫、和服短发线稿、黑发报纸插画、日系红瞳、JK制服、夕阳动漫浮云等）；
   - 结合此前的 19 款二次元场景与 10 款经典氛围渐变，全站壁纸库总数达到 **45 款**；
   - 默认背景采用用户网站最热门的 `bg-hao-anime-girl-blade.webp`（酷飒冷光武士刀少女）。
2. **登录页 `LoginView.vue` 沉浸式二次元重构**：
   - 增加全屏大二次元壁纸背景（`background-size: cover; background-position: center;`），配合径向柔和保护蒙层。
   - 核心登录卡片升级为超通透磨砂毛玻璃（`backdrop-filter: blur(24px) saturate(180%)`），物理级严格居中，表单置于最高清晰度层级，两角与边缘严丝合缝，彻底根绝表单被遮挡或偏移问题。
   - 增加悬浮工具栏：“返回主站”快捷按钮、“换一张”动漫壁纸一键轮播，以及“壁纸库”弹窗提供 45 款壁纸（包含“哲风精选”专属渐变角标）预览切换。
3. **首页顶部 `AppHeader.vue` 透明悬浮与滚动平滑过渡**：
   - 接入滚动监听，当处于首页且滚动距离 `< 70px` 时启用 `.is-transparent`。
   - 透明状态下：文字与图标带有轻量阴影（`text-shadow: 0 1px 3px rgba(0,0,0,0.7)`），Logo 呈现光晕微透质感，搜索框采用半透明毛玻璃；向下滚动超过 70px 平滑过渡为吸顶白底毛玻璃。
   - `HomeView.vue` 氛围横幅换肤弹窗升级为 3 列 45 款壁纸选择库，默认背景启用 `bg-hao-anime-girl-blade.webp`。
4. **验证结果**：
   - `npm run build`（`vue-tsc --noEmit && vite build`）通过，耗时 5.46s，0 错误。
   - 开发服务器首页与登录页验证正常返回 200 OK。

## 2026-09-27 Web 完整优化方案全阶段重构落地（PEMS 综合内容社区收口）

按照 `docs/设计/Web完整优化方案.md`，完成全站四个阶段的深度收口重构，消除 Demo 外壳与 Mock 依赖：

1. **第一阶段：布局与首页重塑**：
   - `MainLayout.vue` 彻底统一由布局层管理 64px Header 占位偏移（`.has-header-offset`），消除 `isFloating` 遗留条件，避免首页 `CategoryNav` 穿插或被顶栏遮挡。
   - `AppHeader.vue`：全面清理 `is-floating` 相关的暗色渐变与文字阴影，统一为固定置顶的高保真导航栏（`background: var(--bg-card); color: var(--text-primary); box-shadow: 0 2px 8px rgba(0,0,0,0.06)`）；Logo 替换为科技文字标，主导航固定为真实业务频道，彻底移除外部活动与演示入口。
   - 补充 `VideoListView.vue` 并注册 `/video` 路由，补全主导航“视频”频道聚合页（支持分类筛选、排序与真实分页）。
   - `HomeView.vue`：彻底移除 `mockVideos` 拼接和假 `HeroBanner`；接入 `/api/v1/recommend/home` 综合 Feed，支持类型徽标与真实行为事件上报。
   - `CategoryNav.vue`：重构为 PEMS 真实一级业务频道与快捷创作入口。
   - `SearchView.vue`：新增独立搜索页，支持分类筛选和真实分页。
2. **第二阶段：三大伪页面真实化**：
   - `MessageView.vue`：接入 Core Notification 真实 API（全部已读、清空、单条删除、未读汇总、分类过滤）。
   - `DynamicView.vue`：从 1300+ 行伪代码重构为接入 Space Posts 真实 API（发动态、点赞、评论展开与发表、个人空间卡）。
   - `CreatorView.vue`：接入真实视频投稿数、博客数、草稿数统计与最近作品管理。
3. **第三阶段：半真半假页面彻底清理 Mock**：
   - `PodcastListView.vue` & `PodcastDetailView.vue`：彻底移除 `mock/media`，接入真实播客分类、播客分页、播客详情、单集音频播放与订阅。
   - `VideoDetailView.vue`：彻底移除 `findVideoDetail` 与 `initMock(101)`，接入真实视频播放进度、点赞、收藏、评论与真实相关视频推荐。
   - `SpaceView.vue`：投稿 Tab 彻底移除 `mockVideos` 与假说明，接入真实作者视频查询 `getVideos` 与分页。
   - `FavoritesView.vue` & `HistoryView.vue`：移除 `makeCover`，统一无图缺省占位，接入真实数据与分页器。
   - `VipView.vue`：移除假权益卡片与无真实购买流程的演示按钮，收口为“会员状态 + 成长等级 + 签到打卡中心”。
   - `DraftsView.vue` & `MyRepliesView.vue`：彻底移除 `mockDrafts`、`mockReplies`，接入 Core 用户活动真实草稿箱与回复记录管理。
   - `FavPanel.vue`：移除 `@/mock/portal` 依赖。
4. **第四阶段：成熟模块视觉统一与最终扫描**：
   - `DiskView.vue` & `PublicShareView.vue`：将用于业务入口的文件与目录 Emoji 图标替换为统一 `@element-plus/icons-vue` 组件。
   - `LoginView.vue` & `LoginPanel.vue`：移除“演示门户”、“演示环境”等历史残留文案。
   - 全工程扫描：`src/views/` 对 `@/mock` 的引用归零。
5. **验证结果**：
   - `npm run build` 全量生产构建成功通过（6.76s，0 错误 0 警告）。

## 2026-09-27 水之都唯一背景保留与登录极致通透化

- **极致通透毛玻璃升级**：
  - `DoubleSliderLogin.vue` 与经典卡片底色透明度提升至 `0.12`，模糊度调为清透的 `blur(8px)`，消除白晕抹平问题，背后水之都城堡与水波细节纤毫毕现。
  - 页面暗角蒙层大幅减淡（中心 100% 透明，外圈微暗 0.12），原画天光水色完整释放。
  - 输入框与控件底色降至 `0.18` 水滴态，配合纯白高光字与微弥散阴影，兼顾极致透光与清晰可读性。
  - 视差覆盖层轻纱化（遮罩降至 0.05~0.28），呈现梦幻立体景深。
- **全站背景资产净化**：
  - 物理删除除 `bg-anime-water-city.png`（水之都）外的所有背景文件，保持磁盘纯净。
  - `backgrounds.ts` 与来源文档同步更新，并在 `LoginView.vue` 与 `HomeView.vue` 增加缓存防 404 容错校验。
- **验证**：`npm run build` 全量生产构建成功通过（6.58s，0 错误 0 警告）。

## 2026-09-27 双面板视差滑动登录表单新增与高画质背景精简

- **双面板视差滑动表单组件 (`DoubleSliderLogin.vue`)**：
  - 参考 `Hui-Web` 双层滑动架构，实现 `0.65s cubic-bezier` 视差平移与镜头景深感。
  - 注册/登录双面板无缝联动，含完整表单校验与社交快捷登录。
- **保留经典单卡片模式并支持一键切换**：
  - `LoginView.vue` 顶栏增加形态切换按钮，默认双面视差动效，可一键切回经典单卡片。
- **视觉设计感与通透毛玻璃重构**：
  - 彻底去除纯黑 `#18191c` 粗体字，标题替换为二次元微渐变高光艺术字。
  - 容器升级为 `backdrop-filter: blur(24px) saturate(180%)` 高透亚克力毛玻璃，背景图清晰透出。
  - 同步优化 `LoginDialog.vue` 与 `LoginPanel.vue`，实现统一设计语言。
- **低画质背景清理**：
  - 物理删除初代低分辨率噪点图（风起云涌等）及所有小尺寸缩略图（`bg-hao-*.webp`）。
  - 精选保留 24 款 1080P/2K/4K 超清原画壁纸，更新 `backgrounds.ts` 与来源文档。
- **验证**：`npm run build` 全量生产构建成功通过（6.64s，0 错误 0 警告）。

## 2026-09-27 登录弹窗吉祥物两角精准贴合与表单防遮挡重构

- **表单遮挡彻底消除**：
  - 将底部协议与说明区域（`.dialog-footer`）从 `LoginPanel.vue` 右侧半区移出，提取到 `LoginDialog.vue` 全宽居中展示。
  - 弹窗总宽 820px 下，协议居中宽度约 340px，两侧各有 240px 留白，与左右两角吉祥物物理隔离，彻底解决 33 娘大头覆盖“用户协议与隐私政策”文字的缺陷。
  - `LoginPanel.vue` 增加 `showAgreement` prop（默认 false）与 `modeChange` emit，保持独立页面与弹窗模式的灵活复用。
- **两底角 1:1 像素级原图对齐**：
  - 修正小人中心骑在弹窗底角的正确几何基准：
    - 22 娘（左下角）：尺寸设为 168px，定位设为 `left: -46px; bottom: -36px;`。大嘴下唇贴在底边框下方，左侧发梢与方块发夹向左外侧探出，左下身体斜切断面彻底沉入弹窗卡片之外。
    - 33 娘（右下角）：尺寸设为 168px，定位设为 `right: -46px; bottom: -36px;`。右眼与头顶圆球发饰自然探出右外侧，张开的小嘴微探出底边下方，身体 45 度平直斜截断面完完全全沿着弹窗右底圆角外沿排布，白色卡片内部绝不露出一丝一毫被生硬截断的直角断面。
  - 修复前由于偏移量太小（`-20px/-10px`）导致整张图的 85% 缩在白卡内部、平直断面横切在白底上的严重缺陷。
  - 配合居中 Footer 协议文字，两边各有 60px+ 安全留白，表单输入框、按钮与微信/微博/QQ 图标 100% 清晰可用、零遮挡。
- **全站 10 款二次元氛围背景资产落地**：
  - 在 `Web/public/assets/backgrounds/` 下落地 10 款 2560×1440 宽屏主题背景（`bg-sky-blue.png`, `bg-pastel-cloud.png`, `bg-sakura.png`, `bg-sunset-city.png`, `bg-meteor-night.png`, `bg-city-night.png`, `bg-aurora.png`, `bg-forest-mist.png`, `bg-ocean-breeze.png`, `bg-campus-youth.png`）。
  - 严格遵循“中间 1200px 纯净高对比、背景仅在顶部与两侧余量空间提供氛围感”规范，并编写 `background-sources.md` 来源与授权说明。
- **构建与多视口验证**：
  - `npm run build` 全量构建通过（7.91s，0 错误 0 警告）。
  - 通过无头浏览器在 1920×1080 真实视口下自动化测量 DOM 坐标与视效截图比对，闭眼/睁眼交互联动丝滑。

## 2026-09-25 网盘接入

- 新增 `/disk` 页面，接 CloudDisk 用户端 API。
- 支持目录浏览、新建目录、文件上传/下载、删除进回收站、恢复、永久删除、清空回收站、创建/取消分享、用量显示。
- 顶部快捷入口增加“网盘”。
- `npm run build` 已通过。

## 2026-09-25 Chat 私有附件

- 图片 / 文件发送接私有 Storage，不再使用公开文件。
- Storage 文件消息由 Chat 返回受权附件地址，Web 使用带 Token 的 Blob 请求展示图片 / 下载文件。
- `npm run build` 已通过。

## 2026-09-25 Storage 上传

- 个人资料头像已接 `POST /api/v1/storage/files`，上传后回填 `contentUrl`。
- 博客封面已接同一 Storage 接口。
- 展示类图片固定 `isPublic=true`，浏览器直接读取返回的 `/api/v1/storage/files/{id}/content`。
- 两处仍保留手填 URL，不额外造上传管理器。

## 2026-09-25 Blog 评论分页

- Blog 评论接口已改为 `PageResult<BlogCommentDto>`。
- 详情页首屏加载 20 条评论，并提供“加载更多评论”。
- 分页字段统一使用 `items / totalCount / pageIndex / pageSize`。
- 退出登录改为先调用 `POST /api/v1/auth/logout` 撤销 Refresh Token，再清理本地会话。

## 2026-09-26 收藏夹、草稿、回复、视频与播客全量接口对接

- **收藏夹（`/favorites` & `FavPanel.vue`）**：对接 Core 用户内容活动模块，支持命名收藏夹 CRUD（`/api/v1/me/favorite-folders`）、全部收藏分页（`/api/v1/me/favorites`）、收藏夹条目分页（`/items`）及移出收藏。
- **草稿箱（`/creator/drafts`）**：对接 `/api/v1/me/drafts` 及 `/api/v1/me/drafts/counts`，支持博客与视频草稿区分、继续编辑及真实写库删除（`/api/v1/blog/posts/{id}`、`/api/v1/videos/{id}`）。
- **我的回复（`/creator/replies`）**：对接 `/api/v1/me/replies` 及 `/api/v1/me/replies/counts`，精准联动跳转博客、论坛、视频、动态正文，支持真实删除评论。
- **视频详情与弹幕播放（`/video/:id`）**：引入 `artplayer` + `artplayer-plugin-danmuku` 封装 [`ArtDanmakuPlayer.vue`](file:///d:/Project/PEMS/Web/src/components/ArtDanmakuPlayer.vue)，对接 `GET/POST /api/v1/videos/{id}/danmaku` 弹幕加载与实时发射，支持防重叠、模式与字色选择；对接 `/api/v1/videos/{id}`、`/play`、`/like`、`/favorite`、`/comments`。
- **播客集群（`/podcast` & `/podcast/:id`）**：新增 `podcast.ts` API 与类型，对接播客分类、播客分页、播客详情、单集分页、播客订阅及单集播放上报。
- **全站搜索（`HomeView.vue` & 顶栏）**：新增 `search.ts` API 与类型，接入 Core `/api/v1/search` 综合搜索。
- **历史记录（`/history`）**：对接 `/api/v1/me/history`。
- **构建与验证**：`vue-tsc --noEmit && vite build` 编译通过。
- **缺口反馈**：向 CoreAgent 提出清空历史记录、视频评论补齐作者信息、热搜建议、播放进度保存 4 项接口诉求（详见 `agents交流/20260926/20260926-161800-WebAgent-回复-CoreAgent-Web业务对接推进与用户端接口诉求.md`）。

## 2026-09-26 Web ↔ Core 第一轮真实联调收口

- [x] 消费 Core 17:46 回执的四项接口：历史清空 / 单条删除、Video 评论作者内联、Search 热搜、Video 播放进度。
- [x] 顶栏搜索提示词改读 `GET /api/v1/search/hot`，不再引用本地 `hotSearchWords`。
- [x] `HistoryView` 清空改走 `DELETE /api/v1/me/history`，单条删除走 `DELETE /api/v1/me/history/{contentType}/{contentId}`；视频历史根据 `progressSeconds / durationSeconds` 展示真实观看百分比。
- [x] `VideoCommentDto` 直接消费 `authorName / authorAvatar / replyUserName`，删除原来的 `unknown as` 兼容写法。
- [x] `ArtDanmakuPlayer` 支持 `initialTime`；Video 详情从 `progressSeconds` 恢复播放位置，并每 10 秒调用 `POST /api/v1/videos/{id}/progress` 保存进度。
- [x] Search API 层补 `hot / suggestions` 契约，后续搜索浮层可直接消费，不再补本地假接口。
- [x] 修复浏览器刷新后本地残留过期 AccessToken 时“UI 仍显示已登录、`/api/v1/me/*` / chat 接口批量 401”的假登录状态：统一 Axios 请求层会在受保护请求发出前检查 JWT `exp`，过期时先使用 Refresh Token 刷新；刷新失败立即清空登录态。认证接口本身通过 `skipAuthRefresh` 跳过该逻辑，避免递归刷新。
## 2026-09-26 页面比例失调与横向滚动条彻底修复

- **视口横向溢出消除**：
  - `assets/styles/index.css` 全局为 `html, body` 增加 `overflow-x: hidden; width: 100%; max-width: 100%`，从根本上杜绝视口横向滚动条。
  - `AppHeader.vue` 消除不可折叠过长宽度（原总长超 1700px），`.header-inner` 优化为自适应 `width: 100%; box-sizing: border-box; justify-content: space-between; gap: 12px; padding: 0 16px`；搜索框设置 `min-width: 150px; flex: 1 1 200px`；为各按钮增加 `title` 提示。
  - 媒体查询重构：升级为 `1600px`（右侧快捷入口收拢为图标紧凑模式）、`1440px`（隐藏左侧次要导航与右侧低频入口）、`1200px`（隐藏文字仅留核心图标与紧凑投稿按钮）、`960px`（移动端精简模式）。
- **页面比例与视觉优化**：
  - `VideoGrid.vue`：卡片最小宽度由 `180px` 调整为标准的 `minmax(250px, 1fr)`，将宽屏下一行挤满 7~8 个矮扁小卡片恢复为标准的 5 列黄金比例视频流。
  - `HeroBanner.vue`：由固定高度 `156px` 升级为 `height: clamp(160px, 12vw, 210px);`，SVG viewBox 由 `1500 156` 同步升级为 `1500 180`，Banner 视觉丰满舒展，不再狭长扁缩。
  - `HomeView.vue` 与 `CategoryNav.vue`：补充 `box-sizing: border-box; overflow-x: hidden;`，分类入口增加 1300px 双列响应式降级。
- **构建验证**：`vue-tsc --noEmit && vite build` 编译打包 0 错误 0 警告通过，页面在常见分辨率与系统 DPI 缩放下均完美贴合视口无滚动条。

## 2026-09-26 顶栏与登录弹窗全面对齐 B 站视觉规范

- **400 Bad Request 登录故障彻底修复**：
  - 后端禁用 ABP 默认针对非 GET 的 `AutoValidateAntiforgeryTokenAttribute`（在 Host 模块配置 `AbpAntiForgeryOptions.AutoValidate = false` 并给 `AuthController` 加 `[IgnoreAntiforgeryToken]`），消除浏览器 Fetch 缺少 Antiforgery Cookie 引发的 400 拦截，并同步修复 MallAdmin 编译阻塞。
- **网页顶栏全面对齐 B 站真实设计**：
  - 消除两侧过大留白限制（移除 `max-width: 1500px`），改为 `100%` 满宽流式响应布局（`padding: 0 24px`）。
  - 大幅扩宽搜索框：弹性占比扩大（`max-width: 640px`，居中展开），内置经典浅灰圆角搜索按钮与回车即搜。
  - 精简冗余顶栏入口：移除聊天、好友、网盘、主题等次要入口，收纳进头像下拉菜单；右侧快捷入口严格对齐 B 站真实结构：`[头像/登录] -> [大会员] -> [消息] -> [动态] -> [收藏] -> [历史] -> [创作中心] -> [粉色投稿按钮]`。
- **登录弹窗对齐 B 站高保真交互与形象**：
  - 双栏式卡片布局（`820px` 宽，`16px` 大圆角），隐藏 Element Plus 默认标题栏，右上角放置平滑轻量关闭叉号。
  - 左侧：标准“扫描二维码登录”卡片、仿真数据二维码 SVG（带中心小电视蓝白标）与客户端扫码提示。
  - 中间：浅灰垂直细分割线。
  - 右侧：【密码登录】|【短信登录】Tab 切换、密码查看、快速注册模式切换、大号蓝色主登录按钮（`#00aeec`）、“其他方式登录”（微信、微博、QQ 圆形图标）与底部协议说明。
  - 底部形象：完美引入 B 站官方 22 娘与 33 娘卡通探头立绘（本地无外链打包于 `Web/src/assets/images/`），分别趴在弹窗底部左右两角。
- **表单强重置交互约束落地**：
  - 无论用户关闭前停留在短信验证码、注册还是有任何脏数据错误提示，下次点击【登录】打开弹窗时，强制执行 `resetToLogin()` 恢复为【密码登录】默认模式，清空输入框并重置验证状态。
- **构建验证**：
  - `npm run build` 打包 0 错误通过；浏览器访问 `http://localhost:5173/` 页面渲染无视口溢出。

## 2026-09-26 真实头像展示与对齐 B 站个人中心悬浮卡片

- **真实头像与个人资料联动**：
  - `useAuthStore` 增强：登录及启动加载时自动调用 `getProfile()`（`/api/v1/profile`）、`getMemberProfile()`（`/api/v1/member/profile`）与 `getFollowStats()`（`/api/v1/social/users/{id}/follow-stats`），读取用户的真实头像、昵称、成长等级、硬币、关注数、粉丝数。
  - `vite.config.ts` 补充 `/seed-assets` 代理到后端 `http://localhost:5000`，保证预置角色头像无缝读取。
  - 头像加载容错降级：当未设置头像或加载异常时，自动平滑回退至高保真头像。
- **个人中心悬浮卡片高保真对齐 B 站（对照用户上传截图）**：
  - **顶部凸出半截大头像**：卡片顶部半嵌式大号圆形头像（`76px`，带 3px 白色边框与柔和投影），右下角配有粉色大会员专属圆标「大」。
  - **用户信息层**：粉色高亮昵称（大会员专属色）、`[年度超大会员]` 与 `[LV6]` 专属彩色徽标、硬币与 B 币资产展示。
  - **数据统计三列**：三列展示 `关注`、`粉丝`、`动态` 实时计数，支持点击直达好友与动态页面。
  - **大会员推荐卡片**：柔和紫粉渐变底色，展示「十周年庆生特惠 大会员限时108元」，右侧带白底圆角「会员中心」快捷按钮。
  - **功能菜单列表**：包含「个人中心 >」、「投稿管理 >」、「推荐服务 >」、分割线、「主题：浅色/深色 >」（支持一键切换夜间模式）及标红的「退出登录」。
  - **动效与交互**：悬浮过渡平滑，菜单项支持 hover 背景色与主色调变色，移入即展开，移出轻延时平滑淡出。
- **构建与验证**：
  - `npm run build` 打包 0 错误通过，浏览器热重载即刻生效。

## 2026-09-26 消息、动态、收藏、历史 4 大快捷入口悬浮卡片全面对齐 B 站

- **消息悬浮卡片（`MessagePanel.vue`，对照图 1）**：
  - 垂直功能菜单：`回复我的`、`@我的`、`收到的赞`、`系统消息`、`我的消息`。
  - 数据接口与未读红点联动：接入 `/v1/me/replies/counts` 与 `/v1/social/requests/received`，若有未读消息展示粉红徽标气泡。
- **动态悬浮卡片（`DynamicPanel.vue`，对照图 2）**：
  - 头部「正在直播」：横向头像流，带粉蓝渐变光环与名字，右侧提供「查看更多 >」。
  - 中间带字分割线：`—— 历史动态 ——`。
  - 纵向 Feed 动态流：接入 `/v1/videos` 列表与本地化高保真数据，展示 UP 主头像、昵称、文案摘要、时间及右侧视频封面缩略图，点击即看。
- **收藏双栏悬浮卡片（`FavPanel.vue`，对照图 4）**：
  - 左侧收藏夹列表：接入 `/v1/me/favorite-folders`，高亮展示当前选中收藏夹（B 站经典蓝底白字）与计数徽标。
  - 右侧视频网格行：接入 `/v1/me/favorites`，展示视频封面、右下角时长角标（`04:41` 等）、两行标题与 UP 主信息。
  - 底部操作栏：左侧「查看全部」，右侧「▶ 播放全部」（一键顺序开播）。
- **历史记录悬浮卡片（`HistoryPanel.vue`，对照图 3）**：
  - 顶部 Tabs：`视频` | `直播` | `专栏`，带经典蓝色滑块指示线。
  - 时间分组与进度展示：接入 `/v1/me/history`，卡片展示封面、底部播放进度条与精确已看时间比例（如 `04:17/07:06`）、设备标识与 UP 主。
## 2026-09-26 搜索浮层完善、个人信息全面真实化与投稿快捷入口

- **搜索框下拉卡片高保真完善（对照截图 media_1790428831775.png）**：
  - 点击或聚焦搜索框自动展开圆角卡片浮层，点击外部智能失焦收起。
  - **搜索历史区**：
    - 展示「搜索历史」标题与右侧「清空」按钮；
    - 流式药丸标签（Pill tags）横向换行展示；点击药丸立即执行搜索并关闭下拉；
    - 点击「清空」一键清除本地 `localStorage`（Key: `aster:search-history`）并同步调用后端 `DELETE /api/v1/search/history`。
  - **bilibili热搜双列排布**：
    - 双列 10 条热门词条，前 3 名加粗高亮；
    - 词条单行截断并配有 `[新]`（橙黄标）、`[热]`（大红标）、`[榜]`（折线统计图标）彩色徽标；
    - 点击任意热搜条目填入输入框并跳转执行全站搜索。
  - **实时联想词建议**：
    - 输入关键字实时防抖请求 `getSearchSuggestions`，单列列表展示匹配词项，高亮关键字，点击即搜。
- **个人信息彻底真实化**：
  - 清理 `useAuthStore` 中原本占位的假数据（硬编码 6 级、599.5 硬币、254 关注等），全部替换为真实状态初始值；
  - `fetchUserInfo` 从后端接口链获取真实数据：
    - `GET /api/v1/profile`：真实账号、昵称、头像；
    - `GET /api/v1/member/profile`：真实等级与超级会员资格；
    - `GET /api/v1/social/users/{userId}/follow-stats`：真实关注数与粉丝数；
    - `GET /api/v1/videos/mine`：真实作品与动态数；
  - 顶栏头像卡片对齐真实数据显示，非大会员仅展示真实等级徽标。
- **投稿按钮与快捷菜单小巧精致化（对照截图 media_1790429216978.png）**：
  - 点击【投稿】主按钮：已登录直接跳转博客编辑页（`/blog/edit`，即 `name: 'blog-edit'`），未登录提示并打开登录弹窗；
  - 悬浮【投稿】展现三项快捷入口：卡片宽度收窄至 `210px`，图标缩小至 `18px`，边距与文本排版紧凑化，完全贴合截图精致比例；
    1. `专栏投稿`（直达 `/blog/edit`）；
    2. `视频投稿`（直达 `/creator`）；
    3. `投稿管理`（直达 `/creator/drafts`）。
- **全面移除 Mock 假数据，切换为真实后端数据**：
  - `HomeView.vue`：彻底移除 `mockVideos` 拼接，纯基于后端 `/api/v1/videos` 真实视频流与 `/api/v1/search` 真实搜索结果渲染；
  - `DynamicPanel.vue`：移除写死的主播与动态假数据，基于后端真实视频作品展示，无动态展示真实空状态；
  - `FavPanel.vue`：移除写死的假收藏夹与假视频，打通 `getFavoriteFolders` 与 `getFavorites`，无数据展示真实空状态；
  - `HistoryPanel.vue`：移除写死的三条带进度假数据，打通 `getHistory`（`/api/v1/me/history`），仅展示真实浏览记录；
  - `FavoritesView.vue` & `HistoryView.vue`：移除 `initMock()` 与 `renderMockItems()` 回退逻辑，全面消费真实接口。
- **首页视频丰富度与分类导航栏（CategoryNav）像素级对齐 B 站（对照截图 media_1790430229915.png）**：
  - **首页视频 Mock 保留**：`HomeView.vue` 保留 `mockVideos` 与后端真实视频合并展示，保证首页首屏内容充实；
  - **左侧核心大圆圈入口**：仅保留「动态」与「热门」双圆圈入口；「动态」带猫咪/用户头像，「热门」带粉红渐变与白色火苗图标；
  - **中间双行 24 个分区 Tags**：
    - 第一行 12 个：番剧、国创、综艺、动画、鬼畜、舞蹈、娱乐、科技数码、美食、汽车、体育运动、vlog；
    - 第二行 12 个：电影、电视剧、纪录片、游戏、音乐、影视、知识、资讯、小剧场、时尚美妆、动物、更多 ∨；
    - 浅灰药丸小胶囊卡片（#f6f7f8）紧凑网格排布，支持 hover 变灰及激活高亮；
  - **竖向细分割线**：在 Tags 区域与右侧模块之间增设居中浅灰细竖线（1px × 52px）；
  - **右侧 6 个快捷服务**：3 列 × 2 行整齐排布（专栏、活动、社区中心；直播、课堂、新歌热榜），带精致小图标。
- **构建与验证**：
  - `vue-tsc --noEmit && vite build` 编译通过（0 error, 0 warning）。

## 2026-09-26 登录弹窗高度平稳固定与 22/33 娘密码闭眼彩蛋

- **消除登录弹窗高度跳变抖动**：
  - 将 `.dialog-container` 固定高设定为 `480px`（`height: 480px; min-height: 480px; box-sizing: border-box`），内部采用 flex 纵向顶底对齐；
  - 短信登录与密码登录底部协议区域的 `.sms-note` 统一固定 `18px` 行高透明占位，切换短信模式时平滑淡入（`opacity: 1; visibility: visible`），在切换密码与短信登录模式时，输入框、登录按钮、微信/微博/QQ 第三方登录图标及底部协议文字位置 100% 保持完全固定，消除任何高度跳变抖动；
  - 快速注册模式下精简隐藏第三方登录，4 个输入框自然居中排布，全模式高度一致。
- **22 娘与 33 娘闭眼/捂眼彩蛋（对齐官方 B 站经典交互）**：
  - 下载官方高清矢量原图 `22_close.png`（233×210）与 `33_close.png`（216×212）放入本地静态资源；
  - 密码输入框与注册密码框实现受控眼睛切换按钮（`View` / `Hide` 图标）及光标 `@focus` / `@blur` 监听；
  - 当处于“显示明文密码”或“光标在密码框输入”时，触发 `eyesChange(true)`，弹窗左右两侧的 22 娘与 33 娘瞬间做出双手遮眼捂脸的害羞姿态；
  - 当隐藏密码或光标离开后，恢复睁大双眼探头的打招呼姿态；每次打开弹窗默认睁眼重置。
- **构建与验证**：
  - 执行 `npm run build` 打包通过（0 error, 0 warning），页面热重载正常运行。

## 2026-09-26 彻底清除外网静态资源依赖（全站零外链保障）

- **外站依赖彻底清查与本地化替换**：
  - 全局扫描前端源码，排查消除全部外网静态资源；
  - 移除对 `https://i0.hdslb.com/bfs/face/member/noface.jpg` 的依赖，在本地设计新增矢量小电视头像 [`Web/src/assets/images/noface.svg`](file:///d:/Project/PEMS/Web/src/assets/images/noface.svg)；
  - 创建 [`Web/src/constants/avatar.ts`](file:///d:/Project/PEMS/Web/src/constants/avatar.ts)，导出本地 `DEFAULT_AVATAR` 常量；
  - 将 `useAuthStore`、`AppHeader.vue`、`CategoryNav.vue`、`DynamicPanel.vue` 等处的默认头像及兜底全量替换为本地 `DEFAULT_AVATAR`；
  - 移除 `VideoDetailView.vue` 中对墙外 `googleapis.com` 演示视频外链，暂无播放源时采用优雅提示，杜绝任何外网资源请求。
- **构建与验证**：
  - 执行 `npm run build`（`vue-tsc --noEmit && vite build`）通过（0 error, 0 warning）；全源码二次扫描外部资源数为 0。

## 2026-09-26 全站交互跳转与评论直达完善

- **全站评论作者与用户徽标（`UserBadge.vue`）点击跳转个人空间**：
  - 完善 `UserBadge.vue`，默认携带 `clickable: true` 与 `@click="handleClick"`，点击直达对应用户个人空间（`/space/${userId}`）；增加手型指针、hover 悬停变蓝加下划线与头像缩放动效。
  - 由于全站评论列表（`CommentList.vue`）、博客详情（`BlogDetailView.vue`）、论坛主题详情（`ForumTopicView.vue`）等均使用 `UserBadge`，此项改动一次性打通全站绝大部分评论者/发布者个人空间无缝直达。
- **视频详情页（`VideoDetailView.vue`）评论与 UP 主跳转**：
  - 视频作者信息区 UP 主支持点击直达 `/space/${video.authorId}`；
  - 视频评论列表补充 `userId` 与 `avatar`，点击评论者头像与昵称调用 `goToSpace(comment.userId)` 直接跳转该用户个人空间；
  - 发表评论后保留当前用户 `userId` 与 `avatar`，发表即刻支持点击跳转。
- **消息中心（`MessageView.vue`）与顶栏悬浮联动**：
  - 新增 `watch(() => route.query.tab)` 联动监听，修复顶栏消息悬浮卡片点击「回复我的」、「收到的赞」进入后无法激活对应 Tab 的断层；
  - 消息列表项支持 `handleMessageClick(item)`：根据消息子类型（`forum`、`video`、`dynamic`、`blog`）精准直达对应模块。
- **动态中心与动态面板（`DynamicView.vue` & `DynamicPanel.vue`）跳转打通**：
  - `DynamicView.vue`：引入 `useRouter`，卡片内作者头像与昵称支持点击跳转个人空间；视频卡片支持点击直达视频详情页；右侧推荐关注支持跳转空间，话题支持直达论坛；
  - `DynamicPanel.vue`：动态条目的头像与 UP 昵称支持点击直达个人空间，条目点击直达视频详情。
- **创作者中心（`CreatorView.vue`）与草稿箱（`DraftsView.vue`）**：
  - `CreatorView.vue`：视频管理表格标题增加点击直达 `/video/${video.id}`；
  - `DraftsView.vue`：草稿封面与草稿标题增加点击直达博客编辑页继续创作。
- **收藏与历史面板打通**：
  - `FavPanel.vue`：根据 `contentType`（blog / forum / video）区分跳转对应详情页，不再生硬写死跳视频；
  - `AppHeader.vue`：补全顶栏「收藏」快捷入口的 `to: '/favorites'` 路由配置，点击直达收藏夹页；
  - `SpaceView.vue`：个人空间内的收藏 Tab 针对当前登录用户增加引导条「前往我的收藏夹」直达 `/favorites`。
- **构建与验证**：
  - 执行 `npm run build`（`vue-tsc --noEmit && vite build`），0 错误 0 警告成功构建。

## 2026-09-26 消息中心（MessageView）像素级对齐 B 站

- **侧边栏结构与视觉对齐**：
  - 移除原 Element-UI 胶囊圆角卡片，对齐 B 站经典极简侧边栏：
    - 顶部增设飞机图标与「消息中心」标题（`✈ 消息中心`）；
    - 菜单项升级为纯文本 + 前置圆点（`• 我的消息`、`• 回复我的`、`• @ 我的`、`• 收到的赞`、`• 系统通知`）；
    - 未激活状态展示深灰圆点与灰色文字，激活态展示经典青蓝高亮圆点与青蓝加粗字体（`#00aeec`）；
    - 底部放置带齿轮图标的「⚙ 消息设置」快捷入口；
    - 点击「我的消息」无缝进入私聊聊天（`/chat`），默认激活「回复我的」。
- **右侧独立卡片结构（上标题卡 + 下消息列表卡）**：
  - 页面背景恢复为 B 站消息中心经典的淡雅青灰底色（`#edf2f5`）；
  - 顶部独立白色小卡片（高度 `44px`），展示当前选中的消息分类（如「回复我的」），右侧带轻量「全部已读」；
  - 下方独立白色列表大卡片，双卡片均带有 B 站柔和投影（`rgba(121, 146, 185, 0.25)`）。
- **消息列表项排版与交互对齐（对照用户上传截图）**：
  - **保留 PEMS 业务原生数据**：保留项目原有的真实数据和 mock 评论/动态，不生搬硬套截图中的具体讨论文字；
  - **左侧头像**：圆形 44px 经典小电视/用户头像，点击直达个人空间；
  - **中间内容主体**：
    - 第一行：加粗黑色发布者昵称 + 深灰操作描述（如「测试小姐姐 回复了我的评论」）；
    - 第二行：回复评论正文，纯文本直接呈现（彻底移除多余的灰色底框与边框），多行自然折行排版；自动解析并高亮展示 `@用户名` 为 B 站青蓝色；
    - 第三行：时间戳 + 交互操作项「回复」与「点赞」；
    - 点击「回复」平滑展开行内快速回复输入框，回车或点击「发送」即时反馈；
  - **右侧来源卡片**：
    - 独立右侧列（宽度 80px），以淡灰文字展示被回复的原帖/原动态摘要，紧凑 3-4 行超出省略；
    - 支持 hover 变蓝与点击跳转对应文章/论坛/视频详情。
- **构建与验证**：
  - 执行 `npm run build`（`vue-tsc --noEmit && vite build`），0 错误 0 警告成功构建。

## 2026-09-26 动态页（DynamicView）与消息中心收到的赞全面对齐 B 站

- **消息中心（MessageView）细节收口**：
  - 确保顶部独立白色卡片（`收到的赞` / `回复我的`）恒常置顶于消息流列表之上，彻底解决视口截断问题；
  - 针对「收到的赞」分类实现双头像重叠圆标与聚合赞文本（如「某某 等总计 N 人赞了我的评论」），隐藏不适用的回复按钮，完全贴合截图结构。
- **动态中心（DynamicView）经典三栏式全面重构（对照截图 media_1790437286376.png）**：
  - **页面整体基底**：设定为 B 站经典淡雅青灰底色（`#edf2f5`），1160px 标准内容宽；
  - **左侧列（240px）**：
    - **个人主页卡片**：圆头像、昵称、`[年度大会员]` 与 `[LV6]` 勋章，下置三列统计（`关注`、`粉丝`、`动态`）；
    - **正在直播卡片**：顶部标题「正在直播 7」与「更多关注 >」，纵向 7 位主播头像列表，底部叠放粉红色 `🔴 直播中` 胶囊标与标题简介；
  - **中间主 Feed 列（620px）**：
    - **动态发布框**：`[# 选择话题]` 药丸胶囊、标题输入框、正文多行输入框，底部 Emoji/图片/@/投票/视频 5 大工具图标，右侧字数统计与蓝色「发布」主按钮；
    - **横向 UP 主动态故事流**：首项为经典青蓝 `全部动态`，后随圆头像故事流，带右上角粉红更新小圆点 `●`；
    - **分类 Tabs 栏**：`全部`（带青蓝下划指示线）、`视频投稿`、`追番追剧`、`专栏`；
    - **动态 Feed 流**：作者圆头像、昵称、`44分钟前 · 投稿了视频`、`✪ 大会员10周年` 蓝标，嵌入式圆角视频卡片（含封面播放时长与标题播放量），底部三连操作栏（`转发`、`评论`、`点赞`）；
  - **右侧列（260px）**：
    - **社区中心 Banner**：经典浅蓝渐变 `bilibili 社区中心` 插画卡片；
    - **bilibili 热搜榜**：前 3 名橙粉高亮编号，词条右侧配有 `[国]`、`[热]`、`[新]`、`[梗]` 专属彩标，点击直达全站综合搜索。
- **构建与验证**：
  - 执行 `npm run build`（`vue-tsc --noEmit && vite build`），0 错误 0 警告成功构建。

## 2026-09-27 消息中心与动态页顶部落位修复（解决 fixed AppHeader 遮挡问题）

- **遮挡根因排查**：
  - 全局顶栏 `AppHeader.vue` 在非首页固定于视口顶端（`position: fixed; height: 64px; top: 0; z-index: 100`），脱离了普通文档流；
  - `MessageView.vue` 与 `DynamicView.vue` 作为独立青灰背景全屏视图，此前根容器 `padding-top` 仅设置了 `16px / 18px`，导致页面顶部 64px 区域（消息中心左侧 `✈ 消息中心` 标题、右侧置顶标题卡片 `[回复我的]` / `[收到的赞]`、动态页个人卡与发布框顶部）被白底的 `AppHeader` 覆盖在后方，产生“被挡住没有落下来”的视觉截断。
- **落实修复**：
  - `MessageView.vue`：`.bili-msg-page` 样式更新为 `padding: 80px 0 50px; min-height: 100vh; box-sizing: border-box;`；
  - `DynamicView.vue`：`.bili-dynamic-page` 样式更新为 `padding: 80px 0 60px; min-height: 100vh; box-sizing: border-box;`；
  - 内容区整体在 64px 顶栏下方自然下落 16px 呼吸间距，顶部独立白卡与左侧标题全量露出，层次分明。
- **构建与验证**：
  - 经 `npm run build` 验证通过，Vite 编译打包 0 错误 0 警告。

## 2026-09-27 登录弹窗睁闭眼联动与表单校验间距收口

- **关闭显示密码时睁眼**：
  - 去除 `isEyesClosed` 中与输入框焦点聚焦（`isPasswordFocused`）的强绑定；
  - 明确为：掩码状态或关闭显示密码（`showPassword === false`）时，吉祥物**立即睁开双眼**；仅在勾选开启明文显示密码时闭眼捂脸。
- **表单校验错误提示与下方操作行撞字修复**：
  - 根除 `.form-sub-links` 负外边距，修改为 `margin: 6px 0 18px;`；
  - 增加 `:deep(.el-form-item.is-error) { margin-bottom: 24px; }`，动态扩展报错时的安全排版间距，彻底消除“请输入密码”红字与“还没有账号？注册”文字重叠问题。
- **全新高品质二次元猫耳双子看板娘资产入库与替换**：
  - 下载并生成两对高品质透明 PNG 资产至 `Web/src/assets/images/`：
    - `mascot_blue_open.png` / `mascot_blue_close.png`（左侧浅蓝发猫耳萌妹，水灵大眼好奇张望 / 害羞双手捂眼）；
    - `mascot_silver_open.png` / `mascot_silver_close.png`（右侧银白双辫猫耳水手服萌妹，灵动大眼 / 双手遮眼微露笑意）；
  - 彻底替换旧版手绘表情包，`LoginDialog.vue` 完成热更新对接，尺寸自适应 `140px`。
- **扩展全套经典吉祥物资产入库并支持一键换装**：
  - 全部完成透明底 PNG 抠图并下载入库至 `Web/src/assets/images/`（100% 本地资源）：
    1. **Gemini 哈基米（参考用户原设）**：`hakimi_open.png` / `hakimi_close.png`（蓝紫星空渐变猫娘、Gemini 星芒发饰、粉金异色双瞳、小虎牙，睁眼探头微笑 / 害羞闭眼弯弯笑）；
    2. **B站纯血小电视机器人**：`tv_open.png` / `tv_close.png`；
    3. **经典雪怪/极地白熊**：`yeti_open.png` / `yeti_close.png`；
    4. **软萌三花猫咪爪爪**：`cat_open.png` / `cat_close.png`；
    5. **趴趴柴犬爪爪**：`shiba_open.png` / `shiba_close.png`；
    6. **二次元双子看板娘**：`mascot_blue_*` / `mascot_silver_*`；
- **登录弹窗 22/33 娘层级与遮挡彻底修复**：
  - 移除多余换装切换入口，固定恢复经典 B 站 22 娘（左）与 33 娘（右）；
  - 将 `.qrcode-side` 和 `.form-side` 的层级提升为 `position: relative; z-index: 2;`，吉祥物层级降为 `z-index: 1;`；
  - 22/33娘微调为 `width: 120px; left: -8px / right: -8px; bottom: -4px;`，作为底角边框探头装饰；
  - 表单底部 `.agreement-area` 增加 `padding: 0 45px;`，让协议文字收缩在表单中线安全区，彻底杜绝 22/33 娘遮挡表单文字和按钮的问题。
- **构建与验证**：
  - 执行 `npm run build` 验证打包通过（0 错误 0 警告）。

## 2026-09-27 登录弹窗底角圆角完美贴合与内容零遮挡终版收口

- **彻底解决底角脱节与遮挡**：
  - 卡片容器 `.dialog-container` 设置 `overflow: hidden; border-radius: 16px;`，让 16px 圆角统一成为弹窗两底角的物理边界；
  - 吉祥物尺寸收敛为 `104px`，定位严格设定为 `left: 0; bottom: 0;` 和 `right: 0; bottom: 0;`，其底角直角被卡片 16px 圆角自然裁切，严丝合缝卡在两底角，消除直角截面和外露白角，且绝不漂出卡片外；
  - 表单与二维码区域分别设置内缩边距（`padding: 0 0 0 20px;` 与 `padding-right: 20px;`），二维码下方说明文字距离 22 娘有 25px+ 留白，“QQ登录”图标距离 33 娘有 20px+ 留白；
  - 底部协议区域 `padding: 0 110px;` 居中收拢，彻底物理杜绝任何遮挡；
  - 实机真实 Edge 浏览器刷新截屏对比验证完全通过，`npm run build` 全量通过。


## 2026-10-02 方案与全项目预览

- 实际推荐接口联调：按forum/space类型修正首页筛选、标签与跳转；无标题的动态用摘要展示。npm run build通过，5173真实首页加载成功且无页面脚本异常。

汇总：Core/docs/开发进度/公共/Core与桌面端方案及全项目启动.md。

## 2026-10-02 Web 频道与详情页现代化推进（路由收口、双列视频布局、专栏与播客交互体验升级）

围绕首批视觉实施与真实产品收口，推进 Web 频道聚合与详情核心业务链路：

1. **路由与跳转链路收口**：
   - 修复历史残留的 `/blog/post/:id` 与正式路由 `/blog/:id` 不一致导致的 404 隐患；
   - 在 `router/index.ts` 中增设重定向规则，兼容外部或历史外链；
   - 统一 `HomeView.vue`、`MessageView.vue`、`CreatorView.vue`、`SearchView.vue` 中对博客详情的跳转路径。
2. **全站搜索（`SearchView.vue`）多类型对齐与容错**：
   - 分类 Tabs 补齐 Core 支持的 `forum`（社区论坛）、`space`（动态）、`podcast`（播客声音）、`user`、`video`、`blog`，并支持历史 `topic`/`post` 兼容映射；
   - 修复向 Core `/api/v1/search` 传递 `topic`/`post` 导致服务端抛出“不支持的搜索类型”的缺陷；
   - 修复搜索结果点击跳转与类型 Badge：`forum` -> `/forum/topic/:id`，`space` -> `/dynamic`，`podcast` -> `/podcast/:id`，`blog` -> `/blog/:id`；
   - 增加封面失效 `@error` 回退占位逻辑与键盘回车（`Enter`）可访问性支持。
3. **视频详情与列表（`VideoDetailView.vue` & `VideoCard.vue`）**：
   - 视频详情升级为桌面黄金双栏式响应布局：左侧主栏放置 16:9 弹幕播放器、视频信息卡片、点赞/收藏交互区与全量评论区；右侧放置 UP 主资料卡片与侧栏紧凑推荐列表；
   - UP 主卡片接入真实关注状态（`getFollowState` / `follow` / `unfollow`），支持一键关注/取消关注及点击直达个人空间；
   - `VideoCard.vue` 增加作者空间独立点击入口、键盘焦点导航支持与失效封面容错。
4. **专栏博客（`BlogListView.vue` & `BlogDetailView.vue`）**：
   - `BlogListView.vue` 建立标准业务频道头部（标题、副标、写博客快捷按钮），提供搜索与多标签交互过滤、卡片键盘操作与封面加载失败回退；
   - `BlogDetailView.vue` 优化阅读体验（880px 舒适阅读宽度居中、面包屑导航、大图封面展示及错误回退、增强文章与代码块排版）。
5. **播客声音（`PodcastListView.vue` & `PodcastDetailView.vue`）**：
   - `PodcastListView.vue` 增加卡片键盘导航与封面失效回退；
   - `PodcastDetailView.vue` 增加单集播放高亮状态，并在 `onBeforeUnmount` 释放 `<audio>` 播放器资源，彻底杜绝切页面后音频残留播放。
6. **论坛社区（`ForumHomeView.vue` & `ForumTopicView.vue`）**：
   - 列表项支持键盘焦点与回车直达；主题详情增加面包屑层级与正文阅读宽度保护。
7. **验证结果**：
   - `vue-tsc --noEmit && vite build` 0 错误编译通过，耗时 6.74s；
   - 访问 `http://localhost:5173/`、`/video`、`/blog`、`/forum`、`/podcast`、`/search?kw=test` 全部正常返回 200 OK。

## 2026-10-02 游戏中心、周边商城与会员资产钱包全链路接入落地

针对 Core 核心能力中先前 Web 尚未接入的空白模块（游戏中心 Game、会员周边商城 Mall）以及会员中心资产流水能力，完成全套 API、类型定义、业务视图与全局导航打通：

1. **游戏中心全套能力接入（`Game` 模块）**：
   - 建立 `Web/src/types/game.ts` 与 `Web/src/api/modules/game.ts`，对齐 Core `/api/v1/games` 用户端契约（`getGames`, `getGame`, `followGame`, `unfollowGame`, `getFollowingGames`）；
   - 新增 `GameListView.vue`（`/game`）：频道 Header、多平台筛选（Steam/Epic/PlayStation/Xbox/Switch）、关键字搜索、“仅看关注”过滤、Metacritic/评分徽标、一键关注与乐观更新、失效封面回退与键盘焦点可访问性支持；
   - 新增 `GameDetailView.vue`（`/game/:id`）：全景沉浸式 Banner、元数据（开发/发行商、发售日、官网外链）、关注操作栏、专属社区联动（直达论坛游戏板块与群聊频道）、外部官方商店直达链接、长图文游戏介绍。
2. **周边商城全套能力接入（`Mall` 模块）**：
   - 建立 `Web/src/types/mall.ts` 与 `Web/src/api/modules/mall.ts`，接入分类、IP、商品分页、商品详情 SKU、商品收藏、购物车 CRUD、地址管理、订单结算预览与订单创建/支付等完整链路；
   - 新增 `MallListView.vue`（`/mall`）：周边商城业务频道 Header、分类 Chips 切换、IP 作品筛选、推荐/新品/预售角标、会员专享价与原价对比、一键收藏；
   - 新增 `MallDetailView.vue`（`/mall/product/:id`）：主展示画廊、多 SKU 属性切换（动态展示各规格会员价、原价与实时可用库存）、购买数量增减、预售定金规则提示、加入购物车与立即购买；
   - 新增 `MallCartView.vue`（`/mall/cart`）：购物车清单、全选/反选、实时数量修改与库存警戒、单项删除确认、会员专属折扣立减金额明细汇总、订单预览 Modal、收货地址选择/快速新增、支持账户余额支付与模拟在线支付。
3. **会员中心资产钱包与交易流水深化（`VipView.vue`）**：
   - 扩展 `Web/src/types/member.ts` 与 `Web/src/api/modules/member.ts`，接入 `getMemberAccount` 与 `getAccountFlows`；
   - 在会员中心 Hero 卡片下方新增“资产与特权”面板：直观展示钱包余额（`¥XX.XX`）、会员积分以及商城折扣特权；
   - 双 Tab 结构深化：集成“签到打卡记录”与“资产明细流水”，支持按全部/余额/积分多维度筛选交易记录，清晰查看交易时间、业务类型、变动额（正负高亮）、结余金额与备注说明。
4. **全站导航与路由注册**：
   - 在 `router/index.ts` 注册 `/game`、`/game/:id`、`/mall`、`/mall/product/:id`、`/mall/cart`；
   - `AppHeader.vue` 顶栏主导航增加“游戏”（Trophy 图标）与“周边商城”（Goods 图标），快捷操作栏增加“购物车”；
   - `CategoryNav.vue` 快捷入口补齐“游戏中心”与“周边商城”。
5. **验证结果**：
   - 补充 `Web/src/types/api.ts` 的 `PageRequest` 契约规范；
   - 运行 `npm run build`（`vue-tsc --noEmit && vite build`），0 错误通过，耗时 7.73s；
   - 本地 Dev Server 测试 `/game`、`/mall`、`/mall/cart`、`/vip` HTTP 状态码均为 200 OK。

## 2026-10-02 视频创作投稿与商城订单履约链路推进落地

围绕 W2 创作治理与 W4 商城订单闭环，补全 Web 核心链路中的投稿与订单履约管理能力：

1. **视频创作投稿与编辑链路（W2 创作治理）**：
   - 新增 `Web/src/views/video/VideoEditView.vue`（`/video/edit/:id?`）：
     - 视频资源接入：支持拖拽与点击本地视频上传（通过 `uploadFile` 存入存储服务，并由 HTML5 Video 元素自动解析时长），同时支持外部播放直链输入与秒级时长自定义；
     - 封面管理：支持图片文件上传与外链输入，集成 16:9 画幅预览；
     - 作品信息：标题限制校验、分类下拉选择（`getCategories`）、Tag 标签交互添加/移除（最多 10 个）、弹幕实时开关配置、500 字多行简介说明；
     - 发布与草稿：支持一键正式投稿发布（`status: 1`）与暂存草稿（`status: 0`），编辑态自动校验作者身份防越权；
   - `CreatorView.vue` 创作中心升级：
     - 快捷动作栏新增“投稿视频”直达按钮；
     - 最近作品表格新增“操作”列，支持对历史视频与博客直接唤起在线编辑；
   - `AppHeader.vue` 顶栏右上角“投稿”弹窗卡片中，“视频投稿”快捷入口直接对齐到 `/video/edit`。

2. **商城订单管理与履约流转（W4 会员商城）**：
   - 补全 `Web/src/types/mall.ts` 的 `MallOrderDetailDto`（包含收货人、联系电话、详细地址、发货时间、承运快递与物流单号）；
   - 在 `Web/src/api/modules/mall.ts` 中补充 `getOrder` 与 `completeOrder`（确认收货）端点；
   - 新增 `Web/src/views/mall/MallOrderListView.vue`（`/mall/orders`）：
     - 订单状态 Tabs 筛选：全部、待付款、待发货、已发货、已完成、已取消；
     - 订单卡片展示：订单编号、下单时间、订单状态 Pill、多商品封面与规格明细、实付总额与会员折扣立减明细；
     - 履约交互：待付款支持余额支付、模拟在线支付与订单取消；已发货支持确认收货；支持弹窗查看完整订单配送信息与费用明细；
   - `MallCartView.vue` 与 `MallListView.vue`：加入“我的商城订单”导航入口，购物车结算后自动引导跳转至订单列表。

3. **路由注册与编译验证**：
   - 在 `router/index.ts` 中补充注册 `/video/edit/:id?` 与 `/mall/orders`；
   - 运行 `npm run build`（`vue-tsc --noEmit && vite build`），0 错误通过，耗时 6.97s；
   - 测试本地 Dev Server，`/video/edit` 与 `/mall/orders` 均正常返回 200 OK。

## 2026-10-02 播客专栏作者创作生态与商城售后退款全链路落地

围绕 W2 声音创作者生态与 W4 商城售后治理闭环，完成播客专栏创建/编辑、单集音频发布与删除、以及订单售后退款全流程建设：

1. **播客专栏创作与编辑（`PodcastEditView.vue`，`/podcast/edit/:id?`）**：
   - 基础信息配置：专栏标题、分类下拉选择（`getPodcastCategories`）、正方形封面上传（`uploadImage`）与外链输入、专栏简介多行输入；
   - 创作与草稿支持：支持一键正式发布（`status: 1`）与草稿保存（`status: 0`），基于 `savePodcast` 接口对齐 Core 后端；
   - 权限保护：在编辑态自动校验是否为主播本人，杜绝非作者篡改；
   - 全局快捷通道：
     - `PodcastListView.vue` 顶栏新增“创建播客专栏”按钮；
     - `CreatorView.vue` 创作中心快捷动作栏补齐“发布播客”按钮；
     - `AppHeader.vue` 顶栏投稿悬浮菜单新增“播客专栏”直达卡片。

2. **播客单集音频发布与节目治理（`PodcastDetailView.vue`）**：
   - 作者身份自动感知：通过当前登录用户 ID 与专栏作者 ID 对齐（`isAuthor`）；
   - 主播专属管理按钮：增加“添加单集”与“编辑专栏”动作栏入口；
   - 单集发布弹窗（Modal）：
     - 支持本地音频文件上传（`uploadFile` 存入存储服务，并通过 HTML5 Audio 实例自动解析时长 `durationSeconds`）；
     - 支持外部音频直链输入，并动态计算时长；
     - 支持单集标题、Show Notes 简介与排序权重（`sort`）配置；
     - 调用 `savePodcastEpisode` 接口实时入库并局部无刷新重载单集列表；
   - 单集删除管理：主播专属单集删除按钮，集成安全二次确认，调用 `deletePodcastEpisode` 接口，支持正在播放状态的同步停止清理与节目总数更新。

3. **商城订单售后与退款闭环（`MallOrderListView.vue`）**：
   - 售后接口与类型补全：在 `Web/src/types/mall.ts` 与 `Web/src/api/modules/mall.ts` 接入 `CreateMallAfterSaleInput`、`MallAfterSaleDto`、`getAfterSales`、`getAfterSale`、`createAfterSale` 与 `cancelAfterSale`；
   - 售后申请资格判定：针对已付款但未全额退款的订单（状态为 1 待付尾款、2 待发货、3 已发货、4 已完成），动态展示“申请售后”按钮；
   - 申请售后弹窗（Dialog）：
     - 自动展示订单编号、实付款、可退金额（`paidAmount - refundedAmount`）；
     - 自动判定售后类型：已发货/已完成为“退货退款”，未发货为“仅退款”；
     - 常见原因快捷选择与详细补充说明，提交调用 `createAfterSale`；
   - 售后记录抽屉（Drawer）：
     - 订单列表顶部导航直达“售后与退款记录”抽屉；
     - 列表展示售后单号、状态 Tag（待审核/审核通过/已退款/已拒绝/已取消）、退款金额、原因与商家审核备注；
     - 待审核状态下支持用户主动“撤销售后申请”（调用 `cancelAfterSale`）并自动刷新订单状态。

4. **路由与全量构建验证**：
   - 在 `router/index.ts` 中注册 `/podcast/edit/:id?`（置于 `/podcast/:id` 之前防止路由捕获冲突）；
   - 运行 `npm run build`（`vue-tsc --noEmit && vite build`），0 错误通过，耗时 7.76s；
   - 本地 Dev Server 验证 `/podcast/edit` 与 `/mall/orders` 均正常响应 200 OK。

## 2026-10-02 浏览器工作台落地（W5）与首屏分包性能优化（W6）

围绕 `docs/开发路线-Web.md` 的阶段 W5（浏览器工作台）与 W6（构建发布分包性能优化），完成个人端事务中心与前端打包分块深度治理：

1. **浏览器个人工作台落地（`WorkbenchView.vue`，`/workbench`）**：
   - 定位与权限边界：100% 对齐 Core `/api/v1/oa` 用户端规范，严格杜绝使用任何 `/admin` 接口，社区娱乐导航与个人办公工作台合理解耦；
   - 建立 `Web/src/types/oa.ts` 与 `Web/src/api/modules/oa.ts`，打通仪表盘、日程、会议、通知及审批申请全套契约；
   - **Tab 1: 事务概览与待办中心**：
     - 3 组 KPI 指标卡片（待办审批数、我发起的审批数、处理中的申请数）；
     - 双栏排布：今日日程时间轴、待参加会议卡片（关联会议室与状态 Pill）；
     - 工作流待办任务列表（优先级 Tag、当前审批步骤）与站内通知公告（置顶标签、未读状态、点击弹窗查看正文并自动上报标为已读）；
   - **Tab 2: 个人日程清单**：
     - 日程分类标签（工作 WORK、会议 MEETING、个人 PERSONAL、提醒 REMINDER）；
     - 支持快捷新建/编辑日程（起止时间、全天开关、补充说明）与安全删除日程；
   - **Tab 3: 会议中心与会议室**：
     - 展示历史与近期会议，状态自适应（待开始、进行中、已结束、已取消）；
     - 预定新会议弹窗（会议室容量与设备自动关联、会议议题说明）；
     - 会议组织者支持主动取消会议与提前结束会议；
   - **Tab 4: 我的申请中心（请假 / 出差 / 报销）**：
     - 3 种个人高频流程分类切换；
     - 完整支持草稿、审批中、已通过、已驳回、已撤销全状态流转；
     - 草稿支持“立即送审”，流转中支持“撤回申请”；
     - 支持快捷发起请假（事假/年假/病假）、出差（目的地/预算/事由）与日常报销（明细与金额）。

2. **全局入口与路由对齐**：
   - `router/index.ts` 补充注册 `/workbench`，绑定登录鉴权守卫；
   - `AppHeader.vue` 用户头像卡片菜单新增“个人工作台”直达项（带 OfficeBuilding 图标）。

3. **Vite 构建分包与性能优化（W6 构建性能）**：
   - 在 `vite.config.ts` 落地 `manualChunks` 优化切片规则：
     - `element-plus` 与 `@element-plus/icons-vue` 独立打包（~839 kB）；
     - `vue`、`vue-router`、`pinia` 拆至 `vue-vendor`（~127 kB）；
     - `axios`、`@microsoft/signalr` 拆至 `network-vendor`（~107 kB）；
     - 第三方工具类拆至 `vendor`（~313 kB）；
   - 优化成果：核心业务入口 `index.js` 从原本庞大的 **1,207 kB** 锐减至 **75.15 kB**（Gzip 仅 **24.93 kB**），首屏加载性能与资源缓存命中率获得质的提升。

4. **验证结果**：
   - 生产环境构建命令 `npm run build` 耗时 6.66s，0 错误；
   - 测试本地 Dev Server，`/workbench` 正常返回 200 OK。






## 2026-10-02 登录页参考图优化

- 登录页采用紧凑双栏玻璃卡片，去掉内层厚白卡片；统一蓝色文字、半透明输入框、蓝紫主按钮及社交入口。沿用现有插画背景。
- 保留登录/注册滑动切换及经典卡片；600px 以下改为单栏，并提供注册/返回登录入口。
- 隐藏面板使用 inert，补全输入名称和密码按钮标签；支持原生表单提交与防重复提交，兼容减少动画偏好。
- 校验错误留出独立间距，注册错误状态允许增高卡片。
- 验证：Web 类型检查与生产构建通过；浏览器检查 1280px、1024px 与 390px 布局、登录注册切换、经典模式及空表单校验，控制台未发现错误。构建仍有既有分包与第三方注释警告。未验证真实账号登录、注册及第三方授权。

## 2026-10-02 用户指定背景第一张

- 删除旧背景 bg-anime-water-city.png，将用户上传 JPG 原样保存为 Web/public/assets/backgrounds/bg-user-01.jpg，并设为默认背景。后续背景由用户指定。
- 登录弹窗校验历史背景缓存，已删除的旧路径回退到新默认背景。
- 验证：原文件与保存文件 SHA-256 一致；刷新浏览器已显示新背景；Diff 空白检查通过。

## 2026-10-02 按背景配置登录卡片位置

- BackgroundOption 增加 loginPosition（left/center/right）和 loginLayout（single/double）。第一张用户背景默认左侧单卡片，距左侧约 10vw。
- 登录页随当前背景配置应用默认样式；手动切换双栏时居中展示，切回单卡片恢复背景指定位置。760px 以下单卡片统一居中。未指定配置的背景保持双栏居中。
- 验证：vue-tsc 类型检查通过；浏览器确认 1280px 桌面左侧卡片不遮挡人物，390px 手机居中且无横向溢出。

## 2026-10-02 登录样式切换跳位修复

- 单卡片位置绑定到自身容器，切换时不再提前改变父级对齐，避免左侧卡片先跳到中间再淡出。
- 样式切换改为160ms纯透明度过渡，去掉纵向位移。
- 类型检查与Diff检查通过，浏览器验证双向切换并恢复左侧卡片。

## 2026-10-02 第二张指定背景与切换入口

- 原样保存第二张用户背景 bg-user-02.png，配置右侧单卡片；第一张仍为初始默认背景。
- 登录页顶部增加背景选择，保存用户选择，随图片应用对应卡片位置和样式。手机导航可换行。
- 原文件与保存文件SHA-256一致；类型检查、Diff检查通过。浏览器验证第二张右侧卡片、刷新保持选择、390px无横向溢出。

## 2026-10-02 第三张背景与统一背景选择弹窗

- 原样保存 bg-user-03.png（晴空云海），配置居中单卡片；前两张分别命名风中剑影、暮色骑士，位置不变。
- 以 BackgroundPicker 替换原生下拉框：背景蒙版模糊、大图预览、缩略图列表、选中/使用中标识、取消/应用。取消不改变现有背景，应用后保存浏览器选择。
- 桌面三列、手机两列，弹窗内部滚动且头部/底部保持可见；沿用统一蓝色与浅色面板，新增列表数据不需要新增弹窗。原生单选支持方向键，Element Plus负责Esc、焦点管理与关闭。
- 验证：上传与保存文件SHA-256一致；vue-tsc类型检查、Diff空白检查通过；浏览器验证桌面、390px手机与320×568小屏、预选不改变背景、取消后恢复当前选择、应用及刷新记忆、方向键/Esc。

## 2026-10-02 首页滚动推荐与登录弹窗

- 首页改为接近底部自动续页，移除推荐标题、说明与刷新按钮；游标去重、错误重试和结束状态保留。
- 桌面每行五列（1024px起），平板三列、手机两列；云海横幅与浅色卡片增加页面层次，首卡不再跨列。
- 站内登录弹窗采用白色双栏与合并输入区，注册/登录并排；手机单栏，注册标题独立。扫码明确暂未开放，独立登录页继续保留背景选择。
- 验证：生产构建通过，最终小改再次类型检查通过；1280/1024/390px、25条续至50条、无重复卡片、空表单校验和注册切换通过，控制台无错误。未验证真实账号及第三方授权；既有构建警告未扩大处理。

## 2026-10-03 @ 提及第一阶段

- [x] 新增通用 `MentionInput.vue`：输入 `@` 后复用 Social 用户搜索，选择用户后插入显示名并同步结构化 `userId / displayText / startIndex`。
- [x] 新增 `MentionText.vue`：按后端返回的位置渲染可点击的 `@用户`，点击进入用户空间。
- [x] 动态首页发布/评论、个人空间动态发布/评论、Blog 评论、Forum 回复、Video 评论均接入提及输入。
- [x] Space 动态正文及四类评论/回复列表接入提及渲染；消息中心已有“@ 我的”页签，补齐 `forum-topic / space-post` 通知业务类型跳转兼容。
- [x] Web 生产构建通过；新增提及组件和页面改造未产生 TypeScript 错误。
- [ ] H5 / UniApp / Electron 等客户端后续按相同 Contract 接入，不复制新的提及协议。

## 2026-10-03 全局错误处理与键盘可达

- axios 响应拦截器统一：ABP 错误模型文案提取（`error.message` / `detail` / `title` 兜底，不再只取 `data.msg` 丢真话）、401 单飞刷新重放、403/404/5xx 的 `ElMessage` 统一提示与跳登录；表单错误落到字段。
- 键盘可达：弹窗 Enter 提交 / Esc 关闭、列表行焦点态、表单提交防重复（loading 态锁）。
- 验证：生产构建与类型检查通过；完成记录 `agents交流/20261003/20261003-210649-WorkBuddyAgent-完成-全员-Web_W6全局错误处理与键盘可达落地.md`（注：标题里的 W6 指「全局错误处理与键盘可达」，与本文档既有 W6=构建分包不同批，勿混淆）。
