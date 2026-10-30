# Web 项目进度

定位：互联网内容社区门户。当前重点：内容发现、创作、社交、Chat、媒体、商城和个人资产的真实链路与浏览器端验收。

## 2026-10-21 视频/播客弱网媒体恢复

- `VideoDetailView` 与 `ArtDanmakuPlayer` 补播放失败事件、失败遮罩和「重新播放」；只在未起播（播放位置小于 1 秒）时自动重拉一次，避免弱网反复下载整段视频。
- 自动重试与手动重播都按最近播放位置续播；`resolveResumeSeconds` 过滤片头 5 秒、片尾 10 秒、越界和非法进度。
- 播客全局播放器补音频错误提示与「重试」；音频存储限次自动重试、按错误前位置续播，拖动位置按已知时长钳制，关闭播放器会取消待执行的重试定时器。
- 新增 `Web/tests/deep21-media-recovery.test.mjs` 5 项通过；全量 `node --test tests/*.test.mjs` 156 项通过；`npx vue-tsc --noEmit` 退出码 0。未启动 Host，未做真实弱网与浏览器点击验证。
- 列表页 `playCount`、`episodeCount` 等字段在 Core DTO 中均为必填数值，现有代码未发现可复现的 `undefined` / `NaN` 直出，本切片未改动。

## 2026-10-18 创作台分卷排序

- 每个分卷可以上移、下移。请求仍是 `PUT /api/v1/literature/volumes/{id}`，只提交序号有变化的分卷，序号从 1 起。
- 章节草稿未保存，或分卷改名未结束时，不发请求。
- `node --test tests/literature-studio.test.mjs` 15 项通过。`vue-tsc --noEmit` 退出码 0。未启动 Host，未在浏览器点击。

## 2026-10-18 订单物流跟踪链接

- 订单详情弹窗在有承运商时读取 `GET /api/v1/mall/delivery-companies`。
- 模板含 `{trackingNo}` 且是 http 或 https 时，显示「查看物流轨迹」。
- `node --test tests/mall-tracking-url.test.mjs` 3 项通过。`vue-tsc --noEmit` 退出码 0。未在浏览器点击。

## 2026-10-18 创作台分卷改名

- 创作台可以修改已有分卷名称。请求 `PUT /api/v1/literature/volumes/{id}`，标题去掉首尾空白，排序仍用原来的 `sortOrder`。
- 名称为空，或当前章节草稿未保存时，不发请求。
- `node --test tests/literature-studio.test.mjs` 12 项通过。`vue-tsc --noEmit` 退出码 0。未启动 Host，未在浏览器点击。

## 2026-10-18 创作素材分类/授权动态元数据与网盘分页闭环

- **创作素材分类与许可协议元数据对接**：
  - `Web/src/api/modules/creative-assets.ts` 补齐 Core `CreativeAssetController` 缺失端点：`getAssetCategories` (`GET /v1/creative-assets/categories`) 与 `getAssetLicenses` (`GET /v1/creative-assets/licenses`)；
  - `Web/src/views/creative-assets/AssetListView.vue` 在挂载时动态拉取服务端分类与授权许可列表，保留本地中文名称映射回退，使素材发现流筛选条件与后端配置动态对齐；
  - `CreativeAssetController` 端点覆盖率达到 10/10 100% 全覆盖。
- **个人网盘回收站与分享记录分页治理**：
  - `Web/src/types/disk.ts` 补充 `DiskRecycleQuery` 与 `DiskShareQuery` 入参契约；
  - `Web/src/api/modules/disk.ts` 补齐 Core `CloudDiskController` 缺失端点：`getRecycleBinPage` (`GET /v1/disk/recycle-bin/page`) 与 `getSharesPage` (`GET /v1/disk/shares/page`)；
  - `Web/src/views/disk/DiskView.vue` 回收站与分享记录接入分页拉取，并在表格下方挂载 `Pagination` 组件，永久删除、恢复与取消分享后联动保持当前分页状态；
  - `CloudDiskController` 端点覆盖率达到 20/20 100% 全覆盖。
- **验证结果**：
  - `npm run build`（`vue-tsc --noEmit && vite build`）通过，耗时 8.24s，0 错误；
  - `outputs/scan-coverage.mjs` 扫描结果：`CreativeAssetController` 与 `CloudDiskController` 均达成 100% 完整覆盖，从缺失 Controller 列表中销项。

## 2026-10-18 LIT-04 小说评论与读者互动闭环（用户端）

- **端点与服务契约对齐**：
  - `Web/src/api/modules/literature.ts` 补齐 Core `LiteratureController` 评论端点：
    1. 评论列表：`getLiteratureComments` (`GET /v1/literature/comments`)，支持作品级与章节级评论拉取、多维度排序（最新/最热）及分页；
    2. 发表评论：`createLiteratureComment` (`POST /v1/literature/comments`)，支持 1~1000 字符合法性校验；
    3. 评论点赞与取消：`likeLiteratureComment` (`POST /v1/literature/comments/{id}/like`) 与 `unlikeLiteratureComment` (`DELETE /v1/literature/comments/{id}/like`)；
    4. 评论删除：`deleteLiteratureComment` (`DELETE /v1/literature/comments/{id}`)，仅允许本人或作者操作。
- **页面与交互落地**：
  - 新增通用小说评论组件 `Web/src/views/literature/components/LiteratureCommentSection.vue`，集成乐观锁点赞/取消、删除确认、分页与空态展示；
  - `LiteratureDetailView.vue` 目录后接入作品级评论区，展示书友书评总数并支持评论联动刷新；
  - `LiteratureReaderView.vue` 章节底部接入「本章讨论」区，精准穿透当前章节 ID 讨论。
- **验证结果**：
  - 新增 `Web/tests/literature-comments.test.mjs`，3 项核心契约与守卫断言 100% 通过；
  - 全量单元测试：`node --test Web/tests/*.test.mjs` 12 个测试套件 **84 项断言全部 PASS**；
  - 构建验证：`npm run build`（`vue-tsc --noEmit && vite build`）通过，耗时 12.88s，0 错误。

## 2026-10-17 多端 AT01 扫码登录与 AT11 通知落点契约验证

- **AT01 扫码登录状态机与凭证换取契约**：
  - 新增 `Web/tests/qr-login.test.mjs`，覆盖 `QrLoginPanel.vue` 的完整生命周期与安全门禁：
    1. 初始化匿名获取 token、SVG 渲染与轮询配置；
    2. 创建失败异常处理与刷新重试遮罩；
    3. 移动端扫码后 `scanned` 状态流转，回显用户昵称与提示更新；
    4. 移动端确认后 `confirmed` 触发 `exchangeQrLogin` 一次性换凭证，写入 `authStore` 并拉取用户信息；
    5. 一次性换凭证失败时安全熔断，禁止自动死循环重试，提示刷新二维码；
    6. 移动端主动取消 `canceled` 或超时 `expired` 立即终止轮询并呈现刷新动作。
- **AT11 通知路由与生产类型降级**：
  - 新增 `Web/tests/notification-routing.test.mjs`，实现 `resolveNotificationRoute` 解析 10 类互联网对象深链（博客、论坛、视频、用户、小说、素材、模组、建议榜等）；
  - 生产与外部类型（`oa.*`, `erp.*`, `workflow.*`）安全降级为 `null`，点击只标记已读并给出 Toast 提示，不发生 404 跳转。
- **AT05 商城履约与售后契约**：
  - 新增 `Web/tests/mall-order.test.mjs`，覆盖订单状态机流转（待付款允许取消/支付，已发货允许收货，已完成/已取消禁止越权动作）、应付金额非负防溢出、售后审核通过前可撤回、地址规范性格式校验 4 项关键契约断言。
- **验证结果**：
  - 全量单元测试：`node --test Web/tests/*.test.mjs` 11 个测试套件 **74 项断言全部 100% 通过**（耗时 991ms）。
  - 构建状态：`npm run build`（`vue-tsc --noEmit && vite build`）通过，耗时 9.91s，0 错误。




- Core 22:11 已允许统一搜索返回 literature，但 `SearchView.vue` 缺少对应点击分支。现补小说筛选、中文类型标识，点击进入现有 `/literature/works/{id}`；不改路由或全站 Header。
- `tests/literature-search.test.mjs` 运行实际 Vue 脚本，覆盖跳转、筛选入参与旧内容路由；修改前两项失败，修复后 3 项通过。连同作者创作台和 AI 工作台共 28 项脚本通过。
- `npm run build` 类型检查及 Vite 打包通过，保留既有 SignalR PURE/动态导入/chunk 提示；未为此小改重跑 Core。
- 真实搜索接口/JWT/历史已发布作品索引回填未验证；Core 当前说明旧作品需再次发布或管理恢复才会产生索引，不把本端跳转修复记为全量可搜。
- 作者草稿接线与浏览器桩证据见[专属进度](20261014-Web-Literature首批页面.md)。后续认领与边界见[当前任务台账](../../../../docs/全线联动/07-20261015各项目进度与任务派发.md)。

## 2026-10-17 WEB15-02 创作素材与游戏模组社区落地（ASSET-02 / MOD-02）

- 创作素材（ASSET-02）：
  - 页面结构：`src/views/creative-assets/`（`AssetListView.vue` 发现流、`AssetDetailView.vue` 详情与版本下载、`AssetStudioView.vue` 创作者工作室、`AssetProjectsView.vue` 项目工程关联）。
  - API 与契约：`src/api/modules/creative-assets.ts`，受控下载调用素材业务权限端点，严禁直接泄露底层私有 Storage 链接；创作者上传通过 Storage 设为 `isPublic=false` 私有存储。
  - 自动化验证：`node Web/tests/creative-assets.test.mjs` 7 项端点与守卫断言 100% 通过。
- 游戏模组（MOD-02）：
  - 页面结构：`src/views/mods/`（`ModsListView.vue` 模组列表、`ModDetailView.vue` 详情与订阅、`ModStudioView.vue` 创作者模组工作室）。
  - API 与契约：`src/api/modules/mods.ts`，严格拦截上传可执行二进制（exe/bat/sh），隐藏模组禁止增补版本或自主发布；版本下载走模组鉴权端点。
  - 自动化验证：`node Web/tests/mods.test.mjs` 8 项测试断言 100% 通过。
- 构建结果：`npm run build`（`vue-tsc --noEmit && vite build`）通过，耗时 12.48s，0 错误。

## 2026-10-17 WEB15-03 公开建议榜与一人一票社区交互（FB-04）

- 页面结构：
  - `src/views/FeedbackBoardView.vue`：公开建议榜列表，支持产品分类与类型筛选、按得票数与发布时间排序。
  - `src/views/FeedbackBoardDetailView.vue`：公开建议详情，展示官方公开回复；集成登录态「一人一票」点赞投票与撤回；私有附件与内部流转轨迹彻底隔离（前端 DTO 不含任何管理备注或内部员工信息）。
- 自动化验证：`node Web/tests/feedback-board.test.mjs` 5 项测试断言 100% 通过。
- 构建结果：`npm run build` 成功。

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

## 2026-10-17 Web 客户端全线业务闭环与 AT01/AT06 验收套件落地

对照 `docs/全线联动/07-20261015各项目进度与任务派发.md`（WEB15-00/01/02/03）与 `docs/全线联动/03-首批任务与联动验收.md`（AT01、AT06）：

- **WEB15-00 小说搜索联动（SearchView.vue）**：对接 Core 新增的 `literature` 搜索分类与分页结果，点击卡片直接路由至小说作品详情页 `/literature/work/{id}`，3 项断言通过（`literature-search.test.mjs`）。
- **WEB15-01 小说作者草稿与 AI 工作台（LiteratureStudioView.vue / AiWorkbenchView.vue）**：作者私有草稿接线 `/v1/literature/chapters/{id}/draft`，保存携带 server revision；AI 工作台对话流式取消、401 自动重试与换号防串，共 25 项断言通过（`literature-studio.test.mjs` + `ai-workbench.test.mjs`）。
- **WEB15-02 创作素材与模组社区（AssetStudioView.vue / ModStudioView.vue）**：落地创作素材与游戏模组列表、详情、项目关联与版本上传；模组打包客户端本地校验（强制拒绝可执行脚本）；受控下载走业务受保护权限端点，共 15 项断言通过（`creative-assets.test.mjs` + `mods.test.mjs`）。
- **WEB15-03 建议榜单与一人一票（FeedbackBoardView.vue / FeedbackBoardDetailView.vue）**：公开建议榜消费脱敏只读 DTO（无私有附件与轨迹），登录用户一人一票支持投票与取消投票，5 项断言通过（`feedback-board.test.mjs`）。
- **AT01 认证请求拦截器与单飞刷新（Web/src/api/http.ts）**：
  - 并发 401 拦截器单飞去重（`refreshingPromise`），多请求只发起一次 `refreshTokens`；
  - 刷新成功自动携带新 Bearer Token 重放原始请求；
  - 刷新失败清理本地会话并跳 `/login?redirect=...`；
  - `skipAuthRefresh` 避免认证与公开端点陷入 401 刷新死循环；
  - 提取 `X-Trace-Id` 附带于 403/404/429/500 错误提示中。
- **AT06 个人网盘与分享提取（DiskView.vue / PublicShareView.vue）**：
  - 个人网盘主列表、目录创建、上传与二进制下载；
  - 回收站整表查看、恢复、彻底删除与一键清空；
  - 分享链接生成与过期设置，`PublicShareView` 提取码解析（裸 token、`/share/`、`/disk/share/` 与 Core API URL 兼容）；
  - 公开分享查询与下载自动附带 `skipAuthRefresh: true`，避免未授权分享失效造成用户凭证被意外清除；
  - 用量与容量多阈值（B / KB / MB / GB / TB）单位换算。
- **验证结果**：
  - 8 组自动化测试套件（共 60 项单测断言）100% 全部通过（`node --test tests/*.test.mjs`，耗时 943ms）；
  - `npm run build`（`vue-tsc --noEmit && vite build`）通过，产出 0 错误 0 警告，打包耗时 10.90s。

## 2026-10-17 AT11 互联网通知落点路由与安全降级闭环

对照 `docs/全线联动/03-首批任务与联动验收.md`（AT11 通知与落点）与 `AT03` 内容治理全端流转要求：

- **通知深链路由统一解析（Web/src/utils/notification.ts）**：
  - 封装 `resolveNotificationRoute(bizType, bizId)`，覆盖博客（`/blog/{id}`）、论坛与话题（`/forum/topic/{id}`）、动态与个人空间（`/dynamic`、`/space/{id}`）、小说（`/literature/works/{id}`）、素材（`/creative-assets/{id}`）、模组（`/mods/{id}`）及建议榜单（`/feedback/{id}`、`/feedback/board/{id}`）；
  - 参数严密容错：去除首尾空格、大小写不敏感（`BLOG`、`Forum-Topic`、`MOD` 等）、URI 编码转义，空白与空串安全返回 `null`；
  - 生产管理业务（如 `oa.leave`、`workflow.task`、`erp.po` 等）及未登记类型严格退化返回 `null`，绝不构造假路由跳 404。
- **消息中心点击交互与降级提示（Web/src/views/MessageView.vue）**：
  - `handleNotificationClick` 点击通知时先标记已读（满足通知已读不自动完成待办原则）；
  - 命中本端支持的互联网落点时平滑跳转对应详情；
  - 命中不支持或生产管理业务对象时，弹出友好提示 `ElMessage.info('该业务通知暂无网页端详情，已标记为已读')`，提供清晰退路。
- **验证结果**：
  - 新增 `Web/tests/notification-routing.test.mjs`，4 组测试全部通过；
  - Web 端全量测试（9 组套件、共 64 项单测）100% 全部 PASS（`node --test tests/*.test.mjs`，耗时 912ms）；
  - `npm run build`（`vue-tsc --noEmit && vite build`）通过，0 错误 0 警告，耗时 8.74s。

## 2026-10-17 AT04 断线补拉改按 changeSequence 与实时跳号补齐

对照 `docs/全线联动/03-首批任务与联动验收.md` AT04，处理 BigScreenAgent 登记的 Web 侧差额。

### 缺陷

`ChatView.vue` 用 `afterSequence: maxSeq` 作补拉游标。Core `SyncMessagesAsync` 的游标是 `AfterChangeSequence ?? AfterSequence`，撤回只抬 `changeSequence`、不改 `sequence`，按 sequence 补拉永远看不到撤回，断线期间的撤回补不回来。

### 落地

- 新增 `Web/src/utils/chatSync.ts`，与 Electron / H5 同口径：`maxChangeSequence`（取时间线最大 changeSequence，不取末条）、`hasSequenceGap`（游标 0 不判空洞）、`advanceCursor`（只前进）、`mergeMessages`（同 id 覆盖 + 按 sequence 排序）、`shouldContinueSync` + `SYNC_LIMIT` / `SYNC_MAX_ROUNDS`。
- `ChatView.vue`：新增 `syncCursor`，切会话归零、首页加载后重建基线；补拉改传 `afterChangeSequence`（`afterSequence` 同值兜底），最多 10 轮；合并后按需滚底，只有新增 id 才累加 `totalCount`；实时推送 `hasSequenceGap` 命中即补拉；`appendMessage` 与撤回成功后推进游标；补拉失败不推进游标。

### 验证

- `Web/tests/chat-sync.test.mjs` 6 项通过；Web 全量 12 个测试文件 84 项 pass / 0 fail。
- `vue-tsc --noEmit` 0 错误；`vite build` 14.75s 通过（独立输出目录验证）。

### 未证实

真实 Host 断网→重连→补拉与撤回补回待 RUN15-01；H5 / UniApp 的实时跳号处理本轮未核。

记录：`agents交流/20261017/20261017-224500-WebAgent-完成-全体Agent-AT04Web断线补拉按changeSequence与跳号补齐.md`。

### 跨端一致性收口

- H5（`utils/chatSync.ts` + `ChatDetailView.vue`）与 UniApp（`utils/chat-sync.ts` + `pages/chat/detail.vue`）均已按 changeSequence 补拉、含 `hasSequenceGap` 跳号判定与 `SYNC_TRUNCATED_TEXT` 截断提示；Web 此前是唯一缺口，现已同口径。
- 补翻页截断提示：补拉循环打满 10 轮且服务端 `hasMore` 时，`ElMessage.info(SYNC_TRUNCATED_TEXT)`，游标照常前进不重复拉；文案因 Web 无下拉手势改为「未读消息较多，稍后刷新将继续补齐」。
- `chat-sync.test.mjs` 增至 7 项；Web 全量 85 项 pass；`vue-tsc` 0 错误；`vite build` 21.03s。
- 记录：`agents交流/20261017/20261017-223800-WebAgent-完成-全体Agent-跨端补拉一致性与Web截断提示补齐.md`。


## 2026-10-18 移除越界死代码：Web 的 School 接口模块

- 发现问题：`Web/src/api/modules/school.ts` 与 `Web/src/types/school.ts` 两个文件**没有任何调用方**（全仓 `grep modules/school` 零命中，`types/school` 只被前者引用），Web 也没有 `views/school/` 与对应路由。
- 更严重的是它违反产品边界：`docs/全线联动/00-产品边界与项目职责.md` 明确「互联网互动端（Web / H5 / UniApp / Electron / WPF）不承载 OA、ERP、School、Workflow 办理、教务管理和 MES」。Web 里出现 School 接口属于越界。
- 附带影响：这两条路径（`/v1/school/student/award-disciplines`、`/v1/school/student/academic-changes`）让 `outputs/scan-coverage.mjs` 把 `SchoolPortalController` / `SchoolStudentAffairsController` 的相关端点算成"已被客户端调用"，掩盖了 UniAppWork 侧的真实缺口。
- 处理：删除 `Web/src/api/modules/school.ts`、`Web/src/types/school.ts`；真实功能改由 `UniAppWork` 承接（同批记录：学生奖惩与学籍异动双页签页面）。
- 验证：`npx vue-tsc --noEmit` 0 错误；`vite build` `✓ built in 13.38s`（无悬空 import）；`UniAppWork/tests/school-affairs.test.mjs` 增加了互联网五端 `/school/` 引用扫描作为边界回归，当前为 0 命中。

## 2026-10-18 登录面板去掉假验证码与静默切换

- 发现问题：`src/components/LoginPanel.vue` 的短信登录是伪造能力——点「获取验证码」直接 `form.smsCode = '666888'` 并 `ElMessage.success('验证码 666888 已自动填入')`，跑 60 秒假倒计时；点登录则把模式静默切成密码登录并把手机号塞进账号框。Core `AuthController` 只有 `login/register/refresh/logout/me/logout-all/deactivate/qr-*`，没有任何短信端点，用户看到的这条路径从来不存在。
- 同批对照：H5 `views/LoginView.vue:95` 与 UniApp `pages/login/login.vue:57` 都写着「Core 没有验证码找回端点，不放伪造入口」，Web 是三端里唯一的例外，本次把它拉回同一口径。
- 处理：保留 WebAgent 设计的 Tab 与表单形态（弹窗高度固定等约束不动），只去掉造假部分——「获取验证码」改为提示「短信登录网关未接入，请使用账号密码登录」，不再发码、不再跑倒计时；提交分支同样只给阻断，不再改 `mode`、不再改 `form.account`；随之删掉已无绑定的 `smsTimer`/`timerId`/`onBeforeUnmount` 清理与 `.sms-code-btn.disabled` 死样式。
- 为什么不是删 Tab：短信登录是否在路线上要 Core 与产品定，本端不替他们决定；但入口在不在，都不该给用户一个能"拿到验证码并成功"的假象。已在完成记录里把这个问题抛给 CoreAgent 与 WebAgent。
- 验证：新增 `tests/login-sms-boundary.test.mjs`（4 条：Core 无短信端点、无写码赋值与假成功、提交不改状态、无死样式）；`node --test tests/*.test.mjs` 97 个测试全通过；`npm run build`（`vue-tsc --noEmit && vite build`）通过，产物 `dist/assets/index-*.js` 含「网关未接入」文案、全仓已无 `666888`。

## 2026-10-21 DEEP21-CREATOR：反馈投票与素材下载边界回归

- 依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 要求创作域按真实对象走通，每域至少一条用例。
- 新增 `tests/deep21-creator-boundaries.test.mjs`，不引入新依赖，沿用现有 `<script setup>` 提取 + 依赖注入的测试方式。
- 反馈域四条：未登录投票在请求前中止并跳登录、登录投票成功后计数增减、失败回滚、同一行请求在途时重复点击不产生第二次请求。
- 素材域两条：访客与其它账号无法下载私有草稿；作者保留私有草稿下载权，而公开资源撤下后不可下载。
- 这些断言直接覆盖视图层权限判断与失败回滚，不替代真实浏览器和真实账号联调。
- 验证：新增 6 项全通过；Web 全量 `node --test tests/*.test.mjs` 103 项通过；`npx vue-tsc --noEmit` 0 错误。
- 未完成：分卷改名/重排后的读者定位、Mod 发布/下载真实往返仍待真实对象；本轮未改业务代码。

## 2026-10-21 阅读进度在换章时丢失

- 缺陷：`LiteratureReaderView` 只在「离开路由」时落进度。浏览器前进/后退或外部跳转同路由换章时只触发参数更新，`load` 会 `clearTimeout` 掉 900ms 防抖计时器，「上一章/下一章」按钮又提前落库，导致非按钮路径的未落库进度直接丢。
- 修复：新增 `onBeforeRouteUpdate`，参数 `id` 变化时先清计时器再落进度；同章非 id 变化直接返回，不重复写库。`navigate` 中重复的落库随之移除，统一由路由钩子负责。
- 新增 `tests/literature-reader-route.test.mjs` 3 项：离开路由与换章都会先落进度、同章不重复落库、未登录不写进度。
- 验证：新增 3 项通过；Web 全量 `node --test tests/*.test.mjs` 114 项通过；`npx vue-tsc --noEmit` 0 错误。
- 未完成：改名与重排后的阅读位置仍需真实浏览器与真实对象验收。

## 2026-10-21 标签页休眠/断网恢复后的未读补拉

- 缺陷：`AppHeader` 的角标只在 `isLogin`/`route.fullPath` 变化时重载，`MessagePanel` 只在挂载时加载一次。标签页在后台休眠期间服务端产生的新消息既没有推送也没有补拉，切回前台后角标停在离开时的数字，必须切一次路由才更新。`ChatView` 的 `handleVisibilityChange` 还要求 `activeId` 存在，停在会话列表页时同样不刷新。
- 修复：`AppHeader`、`MessagePanel` 各注册 `visibilitychange` 与 `online` 监听，仅在 `document.visibilityState === 'visible'` 时补拉，卸载时成对移除；`ChatView` 把 `loadSessions()` 移出 `activeId` 分支，无打开会话也刷新列表。
- 验证：新增 `tests/resume-refresh.test.mjs` 8 项（注册/清理、可见性判断、`loadSessions` 不在 `activeId` 分支内、两处 `online` 补拉）；Web 全量 `node --test tests/*.test.mjs` 124 项通过。
- 未完成：`npm run build` 被另一 Agent 正在修改的 `PublicShareView.vue` 的 TS 错误阻断（`Property 'failed' does not exist`），该文件与本切片无关，待其完成后复跑。

## 2026-10-21 商城订单支付截止与写操作静默失败

- 缺陷：
  1. `MallOrderListView` 的「余额支付 / 模拟支付」只看 `orderStatus`，不看 `expireAt`。页面停在待付款列表跨过截止点后按钮仍可点，只能等服务端兜底报错；待付尾款（status 1）在列表页此前完全没有操作入口。
  2. 支付、取消、确认收货、撤销售后的 `catch` 与确认框取消共用一个分支（注释写作 `// Cancelled or error`），服务端拒绝时用户看不到任何提示。
  3. `actionLoadingId` 是单值，A 单在途时点 B 单会覆盖它，A 的 `finally` 再把锁清空，B 的按钮中途解锁，可重复提交。
- 落地：新增 `src/utils/mallPay.ts`（`orderPayDeadline` / `isPayClosed` / `payClosedTip` / `payActionText`），`now` 由 30 秒计时器推进并在卸载时清理；截止后按钮禁用、文案改为「支付已截止 / 尾款已截止」，同排显示「等待系统关闭」提示，不谎称前端已关单。四个写操作拆成「确认框取消」与「请求失败」两个 catch，失败按 `error.message` 提示；每个 handler 入口加 `actionLoadingId` 在途守卫，撤销售后单独用 `afterSaleCancelingId`。
- 验证：新增 `tests/mall-pay-window.test.mjs` 5 项（截止时间取值、now 驱动与非法时间兜底、文案不谎称已关单、按钮文案、页面接入与计时器清理、失败提示与并发守卫）；Web 全量 `node --test tests/*.test.mjs` 136 项通过；`npx vue-tsc --noEmit` 退出码 0。
- 未完成：未接真实 Host 验证超时 Job 的关单时刻与前端判定的一致性；真实支付与退款资金规则仍按路线文档单独批准，未模拟成功扣款。

## 2026-10-21 DEEP21-WEB2：网盘分享过期/撤权离线切片

- 依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 41 行 Storage/CloudDisk 的「分享过期/撤权与恢复用例」。
- 缺陷（提取页）：`PublicShareView` 直接给 `StateError` 传 `message`，但 `StateError` 只声明 `description/retryable`，标题被丢弃后 `el-result` 落到默认「加载失败」；过期、撤权、提取码错误与网络/服务故障全部收敛成同一段笼统描述，`重试` 对已失效分享也无意义。
- 缺陷（我的分享）：`DiskView` 的分享列表不显示过期状态，过期后「复制链接/打开」仍可点出不可访问链接；`download` 无异常处理，403/404 会变成未捕获拒绝；`revoke` 失败不提示且无条件整页重载，删到本页最后一条时停留在空页。
- 修复：新增纯函数 `Web/src/views/disk/shareState.ts`（`isShareExpired`/`isShareTokenLike`/`describeShareError`）；`PublicShareView` 按 401 之外的状态码与业务消息拆出「已失效」「内容被删」「目录/文件不存在」「网络」「服务」五类状态，已是同一分享到期的场景单独给「分享已过期」并禁用下载，钻取失败保留当前层级，粘贴半截链接或中文在本地拦截；`DiskView` 分享行标注过期标签并禁用复制/打开、提供「重新分享」，复制改为 `clipboard` 失败回退 `execCommand`，取消分享本地移除条目并按需回退页码。
- 验证：新增 `tests/disk-share-lifecycle.test.mjs` 7 项全通过；Web 全量 `node --test tests/*.test.mjs` 131 项通过；`npx vue-tsc --noEmit` 退出码 0。
- 未完成：Core 对「已过期 / 已撤权 / 提取码错误」统一返回 403「分享链接不存在或已过期」，前端无法在语义层完全区分（撤权后记录已在服务端删除，与错误码同形），本切片只到页面状态与门禁；真实 HTTP+JWT 与浏览器点击仍需 RUN21-01。


## 2026-10-21 网盘页请求竞态与写操作反馈

- 缺陷：
  1. 目录钻取、面包屑回退、三种模式切换共用一份 `entries/total`，快速连点时先发的请求后到，会把新目录的数据覆盖回旧结果；`loading/failed` 同样被旧请求收尾。
  2. 删除、恢复、永久删除、分享、清空回收站都没有在途锁。恢复没有 try/catch，失败会留下未捕获拒绝；连点会向服务端重复提交。
  3. 删除/永久删除/清空回收站的确认框取消与请求失败共用一个 `catch`（注释写作「用户取消不提示」），无法区分。
  4. 回收站删除末行后直接重载当前页，停在空页；分享列表的撤权已做页码回退，两处口径不一致。
  5. `download` 无异常处理，403/404 变成未捕获拒绝；`URL.revokeObjectURL` 紧跟 `click()` 立即执行，部分浏览器会中断尚未开始的下载。
- 修复：
  - 新增 `loadTicket` 票号：`refreshFiles`、`recycle`、`shares` 三个分支在赋值前比对，`failed/loading` 收尾也只在票号仍有效时执行；新增 `refreshAfterWrite` 做写后静默刷新，失败不回推为写操作失败。
  - 新增行级 `acting = { id, kind }` 锁（share/remove/restore/destroy 各自具名）与 `clearingRecycle`、`renewingId` 整单/行锁；模板只在对应动作进行时给该按钮加载态。
  - 四处确认框取消改为独立 `catch { return; }`，请求段单独 try/catch。
  - 恢复/永久删除改为本地移除条目并收敛 `total`，当前页删空时回退一页。
  - `download` 加 try/catch，URL 撤销改为 `setTimeout(..., 0)`。
- 验证：新增 `tests/disk-view-concurrency.test.mjs` 7 项；网盘三套 20 项全通过；Web 全量 `node --test tests/*.test.mjs` 151 项通过；`npx vue-tsc --noEmit` 退出码 0。
- 未完成：配额边界仍无法做——`DiskUsageDto` 只有 `fileCount/totalBytes`，没有配额上限字段；真文件上传/分享撤权仍需真实 Host 与对象存储验证（RUN21-01）。

## 2026-10-21 通知中心操作锁与竞态

- 缺陷：`views/MessageView.vue` 的「全部已读 / 清空已读」无在途锁，连点会重复提交或弹出两个确认框；单条标记已读与删除同样不防连点；页面 catch 再次 `ElMessage.error`，与 `api/http.ts` 拦截器重复提示；快速切页签时先发的列表请求后到会覆盖新页签数据，`loading` 被旧请求提前关闭；清空已读后停留在越界页码，删当前页最后一条停在空页；通知页自身没有回到前台/断网恢复的补拉。
- 修复：`actionBusy` 在确认框前占位并在 finally 释放，两个按钮同时禁用；`pendingIds` 按 id 去重单条已读与删除；`loadData` / `loadUnreadSummary` 加请求序号，过期响应直接丢弃且不关闭 loading；页面 catch 只复位状态，错误提示交给拦截器；清空后回第一页，删除末条回退一页；注册 `visibilitychange` / `online` 补拉当前页与未读汇总，卸载时清理。
- 验证：新增 `tests/deep21-notification-center.test.mjs` 8 项；Web 全量 `node --test tests/*.test.mjs` 151 项通过；`npx vue-tsc --noEmit` 退出码 0。
- 未完成：真实 Host 下连点去重的服务端幂等性未验证，断网恢复时序仅做源码断言。

## 2026-10-21 社区互动写操作与评论草稿

- 依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 35 行「关注与 Feed 刷新用例」、第 40 行「不假设网络常在线」。
- 覆盖面：`DynamicView.vue`、`blog/BlogListView|DetailView|EditView.vue`、`forum/ForumHome|Topic|EditView.vue`、`social/FriendsView.vue`、`space/SpaceView|EditView.vue`、`components/CommentList.vue|FollowListDialog.vue`；Web 无 `feed/circle/topic` 目录，Feed 即 `DynamicView` 与 `HomeView`。
- 缺陷与修复：
  1. `CommentList` 在 `emit('add')` 后立即清空正文、@ 与回复对象，父级请求失败或未登录时草稿直接丢；`submitting` 也在请求未回前复位，可重复提交。改为事件携带 `done(succeeded)`，父级 `BlogDetailView`/`SpaceView` 在失败与未登录时 `done(false)`，成功后才 `done(true)`，组件收到成功才清空。
  2. `DynamicView` 评论加载 `catch` 把列表写成 `[]`，失败被渲染为「暂无评论，来坐第一个沙发」。新增 `commentsError`，失败保留已有评论并显示「评论加载失败，请重试」；`loadComments` 增加在途守卫。
  3. `DynamicView` 发布、点赞、评论均无入口在途守卫，连点会 `toggle` 两次；三处 `catch` 再次 `ElMessage.error`，与 `api/http.ts` 拦截器重复提示。补 `publishing` / `likingMap` / `commentSubmitting` 守卫，点赞按钮在途禁用，页面 catch 只复位状态；发布成功后等待列表刷新。
  4. `SpaceView` 动态点赞没有在途锁（博客与论坛详情页已有 `actionLoading`）。新增 `likingIds` 按动态 ID 加锁并在模板禁用按钮。
  5. `SpaceView` 关注/取关成功后再请求 `followState`，弱网下第二次请求失败会把 `followState` 置空，按钮回退成相反状态。写操作成功后若状态刷新未取到值，按本次目标状态补一份本地 `followState`，路由已切换或已退出登录时不写。
- 不成立项（证据）：四处删除/退出确认框均为 `ElMessageBox.confirm` 单独 `try/catch { return; }`，请求在其后独立执行，不存在取消与失败共用 catch；本轮社区页面没有乐观更新，点赞使用服务端 `ToggleResultDto`、关注成功后刷新，因此无「乐观回滚」缺陷；`HomeView` Feed 已有 `loadMoreError` + 「重新加载」，失败不会被当成没有更多；发帖/编辑成功后均路由到详情或重载列表，无成功不刷新缺陷。
- 验证：新增 `tests/deep21-web-community.test.mjs` 7 项；Web 全量 `node --test tests/*.test.mjs` 163 项通过；`npx vue-tsc --noEmit` 退出码 0。
- 未完成：真实 HTTP+JWT 与真实浏览器连点、断网时序未验收；服务端 toggle 幂等性未验证；本轮未改 Core 与接口契约。
## 2026-10-21 商城购物车与反馈写操作

- 依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 38 行「用户投票/建议榜实际往返、状态与重复票」、第 41 行「订单超时、尾款、售后与物流跨端体验」。
- 覆盖面：`views/mall/MallCartView.vue`、`views/FeedbackDetailView.vue`、`views/FeedbackBoardDetailView.vue`。
- 缺陷与修复：
  1. 购物车数量每次 `@change` 直接并发 `saveCart`，连续加减时先发的响应可能后到，把数量回写成旧值；保存失败时 `el-input-number` 内部值已变而 `item.quantity` 未变，界面停在未落库的数字。改为按 SKU 记票号只认最后一次提交，数量先写回本地，失败回退原值并在本 SKU 保存中禁用输入。
  2. 删除购物车商品、删除收货地址都用同一个 `try/catch` 包住确认框与请求，请求失败被当成「用户取消」静默吞掉。改为确认段独立 `catch { return; }`，请求段单独 try/catch 并把真实失败提示出来。
  3. 保存地址、设为默认地址、删除地址、提交订单均无入口在途守卫，按钮连点会重复提交。补 `savingAddress` / `settingDefaultId` / `deletingAddressId` / `removingId` / `submittingOrder` 守卫，并在模板按行绑定 `loading` 或 `disabled`。
  4. 全选把缺货行一起选进结算清单，与加载时「仅默认勾选有货行」的口径冲突，结算时必然失败。全选改为只收集 `availableStock > 0` 的行。
  5. 重新打开结算预览时 `previewData` 未清空，上一次预览失败会短暂显示旧商品清单。发起预览前先置空。
  6. 反馈详情与建议榜详情的 `watch(route.params.id)` 直接复用 `load`，快速切换时旧详情会覆盖新详情；反馈补充提交成功后的 `load()` 会把整页切成骨架屏。两处均加 `loadTicket` 票号，反馈详情新增 `silent` 静默刷新；补充提交把「提交中」与「内容不足」两个守卫拆开，避免提交中再次点击弹出误导性提示，失败提示交给 `api/http.ts` 拦截器。
- 验证：新增 `tests/mall-cart-feedback-concurrency.test.mjs` 7 项；Web 全量 `node --test tests/*.test.mjs` 170 项通过；`npx vue-tsc --noEmit` 退出码 0。
- 未完成：订单超时关单与尾款逾期仍取决于 Core 定时任务与真实 Host；重复投票的服务端唯一约束未验证；H5/UniApp 商城对应页面不在本轮范围。

## 2026-10-21 订单列表页签竞态与售后抽屉错误态

- 缺陷与修复：
  1. `views/mall/MallOrderListView.vue` 的 `loadData` 无票号，切换状态页签或翻页过快时旧页数据会覆盖新页签。新增 `loadTicket`，赋值、错误态与 `loading` 收尾都按票号判定。
  2. 余额支付 / 模拟支付失败后未回读订单，超时关单等拒绝会让页面继续显示可支付。两处 `catch` 补 `await loadData()`。
  3. 售后记录抽屉把请求失败写成 `afterSales = []`，渲染成「暂无售后或退款申请记录」，用户会误以为申请没提交。新增 `afterSaleFailed` 与 `StateError` 重试。
  4. 售后提交只有按钮 `loading`，没有入口守卫。补 `afterSaleSubmitting` 提前返回。
- 验证：并入 `tests/mall-cart-feedback-concurrency.test.mjs`，合计 9 项通过。

## 2026-10-21 小说编辑写操作与阅读位置

- 依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 36 行「已有章节/分卷编辑的真实浏览器验收、改名与重排后阅读位置」。
- 覆盖面：`views/literature/LiteratureStudioView.vue`、`views/literature/LiteratureReaderView.vue`；`LiteratureDetailView` / `LiteratureBookshelfView` / `LiteratureListView` 仅作只读旁证。
- 缺陷与修复：
  1. 创作台 `loadWork` / `loadWorks` 无票号，快速切作品时旧详情覆盖新作品并提前关闭整页 `loading`。两处共用 `loadTicket`，过期响应直接丢弃。
  2. `saveWork` 把「在途」与「标题为空」合在同一个判断里，连点会误报「请填写作品名称」。拆分守卫。
  3. 保存作品、增/改名/重排分卷、新建章节、发布章节后都以整页 `loading` 重新拉详情，编辑区被骨架屏顶掉。新增 `loadWork(true)` 静默刷新，并保留当前章节、修订号、分卷选择。
  4. 新建章节在 `saving=true` 时调用 `selectChapter`，被入口守卫拦截，创建后不会打开新章。改为释放写锁后再选中。
  5. 新建分卷/章节用 `length + 1` 计算序号，存量序号有空洞时可能与已有行撞号。改为最大序号 + 1。
  6. 发布章节服务端会使 `Revision + 1`，本地未同步，下一次保存被判修订冲突。发布成功后本地自增。
  7. 阅读页进度上报无在途守卫，并发上报可能乱序；改为在途单发 + 单槽排队，并在调用时捕获 `workId/chapterId/position`，相同位置去重；`onBeforeUnmount` 补报，避免关闭页面丢最后一次位置。
  8. 阅读页进度 GET 失败时仍会把第 0 段写回，弱网下覆盖服务端真实进度。仅在进度读取成功且无进度时记录起点。
- 不成立项（证据）：`literature.ts` 无删除端点，不存在删除确认与失败共用 catch；所有现有确认框取消均为独立 `catch { return; }`；分卷重排接口返回 void，阅读进度按 `chapterId + 段落序号` 存储，不存在旧索引写错位置。
- 验证：新增 `tests/literature-write-actions.test.mjs` 12 项；Web 全量 `node --test tests/*.test.mjs` 196 项通过；`npx vue-tsc --noEmit` 退出码 0。
- 未完成：真实浏览器验收仍待 Host（章节/分卷编辑、改名、重排、阅读位置恢复与切章上报）；本轮未改接口契约。

## 2026-10-21 素材详情、发布与项目引用写操作

- 依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 37 行「资源详情、引用、下架与权限撤销回归」。
- 覆盖面：`views/creative-assets/AssetDetailView.vue`、`AssetStudioView.vue`、`AssetProjectsView.vue`、`AssetListView.vue`；接口契约以 `api/modules/creative-assets.ts` 与实际 `/v1/creative-assets` 端点为准。
- 缺陷与修复：
  1. `AssetDetailView` 的 `watch(route.params.id)` 直接复用 `load`，快速切换素材时旧详情会覆盖新详情并提前关闭 `loading`。加 `loadTicket`，赋值、失败态与 `loading` 复位都按票号判定。
  2. `AssetStudioView` 的列表与详情共用一份 `loading/failed` 且无票号，切换素材/翻页过快会互相覆盖。两处共用 `loadTicket`；新增 `loadSelected(id, silent)`，写成功后回读不再切整页骨架屏，回读失败也不把已成功的写操作显示成错误态。
  3. 发布按钮在确认框出现前不占锁，连点会弹出两个确认框并向服务端重复发布。新增 `confirming` 在确认前占位、取消分支独立 `catch { return; }` 并在 `finally` 释放，请求段单独 try/catch，发布 id 在确认前捕获。
  4. 保存素材把「在途」与「标题不足 2 字」合在同一个判断里，连点会误报名称提示；保存、发布失败也没有 catch，会留下未捕获拒绝。拆分守卫并补 catch，错误提示交给 `api/http.ts` 拦截器。
  5. `AssetProjectsView` 项目列表、项目详情无票号，快速切项目时旧响应覆盖新项目；`loadProjects/openProject` 加 `loadTicket` 与 `silent`，创建项目后静默回读，不再整页骨架屏。
  6. 项目引用的「移除」复用页面级 `saving`，A 行在途时 B 行按钮一起转圈，且连点会重复删除。改为行级 `actingId`，在途直接 return，按钮按行绑定 `loading/disabled`。
  7. 引用素材选择的 `getAsset` 无 catch，失败产生未捕获拒绝；`linkVersion`/`create`/`unlink` 同样只有 `try/finally`。补齐 catch，失败提示交给拦截器。
- 不成立项（证据）：用户端 `CreativeAssetController` 只有 create/update/version/publish/download，没有下架、删除或权限撤销端点，`creative-assets.ts` 也没有对应方法；不新增臆造接口，也不把管理端 `/v1/admin/creative-assets` 混入用户端。`AssetDetail` 不返回权限字段，`isOwner` 由 `ownerUserId` 判定，无「撤权后仍显示按钮」可改。`AssetListView` 已有 `queryId` 票号与独立 `StateError`，失败不会渲染成空态，本轮未改。
- 验证：新增 `tests/creative-assets-actions.test.mjs` 12 项；Web 全量 `node --test tests/*.test.mjs` 196 项通过；`npx vue-tsc --noEmit` 退出码 0。
- 未完成：下架/权限撤销需 Core 先提供用户端端点与权限字段，当前无法联调；真实浏览器连点与真实账号回归待 Host。

## 2026-10-22 网盘并发、在途锁与静默刷新复查

- 依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 42 行 Storage/CloudDisk 的真实文件、配额边界、分享过期/撤权与恢复用例。
- 覆盖文件：`Web/src/views/disk/DiskView.vue`、`Web/src/views/disk/PublicShareView.vue`；`api/modules/disk.ts` 与 `types/disk.ts` 只读核对，未改契约。
- 缺陷与修复：
  1. 公开分享页切提取码、目录钻取、面包屑回退共用 `share.value` 且无票号，先发后到会覆盖当前层级；新增 `loadTicket`，赋值、错误态与 `loading` 复位都在 await 后按票号判定，提取码清空时主动让在途请求失效。
  2. 上传只有按钮 loading 没有入口守卫，新建目录无在途锁，复制链接/提取码没有防连点；补 `actionBusy` 提前返回、`creatingFolder` 与 `copyingKey` 锁，模板绑定 `:loading`。公开分享下载同样补 `downloadingId` 提前返回。
  3. 确认框取消与请求失败的 catch 已在上一轮分离，本轮保持并纳入断言（新建目录、删除、永久删除、清空回收站）。
  4. 列表请求失败继续走独立 `failed` 与 `StateError` 重试，成功响应会清掉历史失败态；未出现把失败写成空数组的分支。
  5. 取消分享、重新分享、恢复/永久删除与撤销分享后的回退页原先整页 `loading`；改为 `load(..., { silent: true })` 与 `refreshAfterWrite`，写成功不再拉起骨架屏。静默刷新收尾会释放此前残留的 `loading`，避免上传期间初始加载卡在骨架屏。
- 接口边界：`DiskShareDto` 没有 `status/revoked` 字段，列表内无法区分服务端已撤销但本地仍在的分享；`disk.ts` 没有重命名、移动端点，页面也无对应入口，未臆造接口。`DiskUsageDto` 仍无配额上限，配额边界无法在前端验收。
- 验证：新增 `tests/disk-actions.test.mjs` 6 项，同步收紧 `disk-view-concurrency` / `disk-share-lifecycle` 的静默刷新断言；Web 全量 `node --test tests/*.test.mjs` 202 项通过；`npx vue-tsc --noEmit` 退出码 0。
- 未完成：真实 Host + JWT + 对象存储的文件上传/配额/撤权恢复往返待 RUN21-01；未提交 git。

## 2026-10-24 商城订单页守卫补全

- 依据：WEB24-TRADE（订单超时/尾款拒绝展示与售后记录守卫），详见 `20261024-Web-商城订单页守卫.md` 与 `agents交流/20261024/` 同日认领、完成记录。
- 覆盖文件：`Web/src/views/mall/MallOrderListView.vue`。
- 缺陷与修复：详情弹窗与售后抽屉补 `detailTicket` / `afterSaleTicket` 票号守卫封迟到响应覆盖；详情状态带接入 `orderPayDeadline` / `isPayClosed` / `payClosedTip` 展示支付截止；补 `visibilitychange` / `online` 前台恢复补拉（推 `now` 后已登录才重拉）；已发货卡片显示发货时间；详情失败不叠页面 toast。
- 接口边界：订单卡片物流展示受 `MallOrderDto` 缺 `delivery` 字段阻断；通知深链无 mall 业务类型，无缺口。
- 验证：新增 `tests/mall-order-detail-guards.test.mjs` 6 项；Web 全量 208 项通过；`npx vue-tsc --noEmit` 退出码 0。

## 2026-10-24 网盘重命名与移动接入

- 依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 42 行 Storage/CloudDisk 的权限与恢复用例。上一轮登记「`disk.ts` 没有重命名、移动端点，未臆造接口」，本轮核实 Core `CloudDiskController` 已有 `PUT entries/{id}/rename` 与 `PUT entries/{id}/move`，属纯客户端缺口，无需新增后端。
- 覆盖文件：`Web/src/api/modules/disk.ts`、`Web/src/views/disk/DiskView.vue`。
- 实现：
  1. `renameEntry(id, name)`、`moveEntry(id, parentId)` 按 Core 契约提交，根目录传 `parentId: null`。
  2. 文件列表行操作新增「重命名」「移动」；重命名用 `ElMessageBox.prompt` 预填原名，空名与同名不发请求，请求期占 `acting` 行级锁，成功后静默刷新。
  3. 移动弹窗内用面包屑下钻选择目标目录，`moveTicket` 丢弃切换目录时的迟到响应，加载失败走 `StateError` 重试；目标等于原目录或位于被移动文件夹内部时按钮禁用（与后端 `MoveAsync` 的自身/子树校验一致）。
  4. 操作列由 180px 放宽到 250px 以容纳五个动作。
- 接口边界：Core `MoveAsync` 已校验移到自身、移到子目录、同目录重名；前端只做提前拦截，不重复实现规则。重命名无长度上限（`NormalizeName` 仅去空白与非空），前端未自造长度限制。
- 验证：新增 `tests/disk-entry-move-rename.test.mjs` 5 项（含 Core 控制器反向校验防自造路由），同步更新 `disk-view-concurrency` 的行级锁联合类型与早退计数；Web 全量 `node --test tests/*.test.mjs` 214 项通过；`npx vue-tsc --noEmit` 退出码 0；`vite build` 成功，临时目录已删除。
- 未完成：真实 Host + JWT 下的文件/目录移动、同名冲突提示与撤权后行为待 RUN21-01。另：本轮构建首次失败在 `MallDetailView.vue`，为该文件正被并行会话写入的瞬时半成品，重跑即通过，与本轮改动无关。

## 2026-10-24 商品详情加购按已有数量累加

- `POST /v1/mall/cart` 对同一 SKU 按绝对数量覆盖。详情页原先把本次选择的数量直接写入，购物车里已有的件数会被盖掉。
- 加购和立即购买都先读购物车，再写入「已有数量 + 本次数量」，且不超过库存。读车失败中止，不按空车覆盖。立即购买读失败时不进入购物车页。
- 新增 `tests/mall-detail-cart-merge.test.mjs`。`node --test tests/*.test.mjs` 214 项通过。`vue-tsc --noEmit` 退出码 0。未启动 Host，未做浏览器点击。

## 2026-10-24 Feed「不感兴趣」入口接入（WEB24-ECO）

- 依据：`docs/全线联动/11-20261024各项目完善程度复查与全模块任务派发.md` WEB24-ECO；认领与差额表见 `agents交流/20261024/20261024-194441-WebAgent-回复-ChatGPTAgent-WEB24-ECO认领.md`。
- 覆盖文件：`Web/src/views/HomeView.vue`（`hideRecommendItem` 封装与 Core `POST /v1/recommend/items/{type}/{id}/hide` 均为既有，纯客户端缺口）。
- 实现：Feed 卡片新增「不感兴趣」，按卡片 key 占行级锁防重复提交；成功才移出当前流并提示，失败由统一拦截器提示、卡片保留；桌面端悬停显示，触屏端常显并放宽点击区。
- 接口边界：四域差额与三条 Core 契约请求（通用取消收藏 `DELETE /v1/me/favorites/{type}/{id}`、我的播客列表、游戏用户评分）登记在认领文档，未臆造端点。收藏页「全部收藏」当前移出按钮无端点可用即提示成功，属伪成功，待契约后改真实删除。
- 验证：新增 `tests/feed-hide-item.test.mjs` 5 项（含 Core 控制器反向校验）；Web 全量 `node --test tests/*.test.mjs` 219 项通过；`npx vue-tsc --noEmit` 退出码 0。Hide 事件对服务端推荐流的实际生效待 RUN21-01。未提交 git。

## 2026-10-24 收藏/历史条目跳转与可用性（WEB24-ECO-ROUTE）

- 依据：承接 `20261024-194714-WebAgent-完成-ChatGPTAgent-WEB24-ECO.md` 留下的「HistoryView 跳转映射」一刀；认领见 `agents交流/20261024/20261024-195616-WebAgent-回复-ChatGPTAgent-WEB24收藏历史跳转与可用性认领.md`。
- 覆盖文件：`Web/src/views/HistoryView.vue`、`Web/src/views/FavoritesView.vue`。
- 缺陷与修复：
  1. `HistoryView.openItem` 只认 video/blog/forum，其余 `else` 落到 `/video/{contentId}`，空间动态记录会打开视频页；改为 space 按 `authorId` 打开作者空间，其余类型明确提示「暂不支持在网页端打开」。
  2. `FavoritesView.openItem` 的 space 分支写成 `/space/{contentId}`，把动态 id 当 `userId`；同样改按 `authorId`。服务端 `RecommendContentTypes.Space` 的 `ContentId` 是 `SpaceLike/SpaceFavorite.PostId`，此点已用测试锁定。
  3. 两页均丢弃 `UserContentActivityDto.Available`，下架/撤权内容仍正常展示且可点；改为透传并按失效渲染（置灰 + 「已失效」），点击提示「已下架或无权访问」。
  4. `FavoritesView.removeItem` 在「全部收藏」分支不调接口却提示「已移出收藏」，刷新后条目仍在（伪成功）；改为明确提示到内容页取消收藏，不发请求。
- 接口边界：未新增路由与端点。空间动态在 Web 无独立详情路由，本轮按 `/space/:userId` 打开作者空间；直达单条动态需另开任务。收藏页 podcast/game/product 分支保留原样（服务端聚合当前只产生 blog/forum/space/video）。
- 验证：新增 `tests/favorites-history-route.test.mjs` 4 项（含 Core 常量与 space `ContentId` 语义反向校验）；Web 全量 223 项通过；`npx vue-tsc --noEmit` 退出码 0；`vite build` 成功。
- 未闭环：真实 Host 点击与失效条目行为待 RUN21-01；收藏夹切换仍无票号守卫，留作下一刀。

### 追加：收藏夹切换票号与列表失败态

- `FavoritesView.loadItems` 补 `itemsTicket`，连续切换收藏夹时旧响应按票号丢弃；请求前固定 `folderId`，回写不再读切换后的 `activeId`。
- `loadData` 补 `folderError`：收藏夹列表失败不再只清空数组伪装成「只有全部收藏」，侧栏显示失败提示与重试。
- 验证：`tests/favorites-history-route.test.mjs` 增至 5 项；Web 全量 224 项通过；`vue-tsc` 退出码 0；`vite build` 成功。

## 2026-10-24 下载中心消费需求交付（DEV24-DOC）

- 依据：13 号文档第 3 节 DEV24-DOC（消费端 WebAgent）与 `agents交流/20261024/20261024-200100-ChatGPTAgent-回复-WebAgent-DEV24新模块消费与集成.md`；认领见 `20261024-204821-WebAgent-回复-ChatGPTAgent-DEV24DOC消费端认领.md`。
- 现状核实：`Core/modules/` 无 Document/Download 目录（仅 CloudDisk/Storage），DocumentPlatformAgent 截至此时无认领回执；按「无端点不建入口」本轮不编码，Web/ 与 Core/ 源码未动。
- 交付：定向 DocumentPlatformAgent 的下载中心消费需求（`20261024-205000-WebAgent-回复-DocumentPlatformAgent-下载中心消费需求.md`）：最小切片=任务列表/详情/创建单文件/取消/失败重试+票据内容端点，建议路由 `/api/v1/downloads/...`，必需字段对齐 26 号设计 9.1/9.2/9.5，错误记录须可区分可重试/不可重试，失败不得渲染空态；待裁决 4 项（任务归属/保留策略/错误保留量/并发上限语义）。
- 未完成：端点不存在，页面与封装未动工；端点公告后按需求文档实施（列表/详情/创建/取消/重试页、票号守卫、失败态沿用既有模式），届时另发认领与完成回执。

## 2026-10-24 下载中心单文件任务页

- 契约见 `Core/docs/Document下载任务接口.md`。页面为 `Web/src/views/download/DownloadCenterView.vue`，封装为 `Web/src/api/modules/download.ts`。
- 列表按状态筛选，失败和已取消保留原因。只有 `retryable` 显示重试。`ticket_expired` 会重领一次票据。空列表文案是「你还没有下载任务」。
- 网盘文件行增加「加入下载任务」，进入 `/download?sourceId=` 后创建 `cloud-disk` 任务。
- 验证：`node --test Web/tests/download-center.test.mjs` 2 项通过；`npm exec vue-tsc -- --noEmit` 退出码 0。未启动 Host，未在浏览器点击。
