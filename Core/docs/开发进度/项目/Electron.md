# Electron 项目进度

定位：与 WPF 功能方向一致的跨平台桌面综合客户端。技术栈 Electron + Vue 3 + TypeScript + Vite + Pinia + Vue Router，工程目录 `Electron/`。

## 2026-10-24 商品详情加购按已有数量累加

- `MallDetailView` 加入购物车先读当前购物车，再按「已有数量 + 本次数量」提交绝对数量，且不超过库存。读车失败中止，请求层提示错误，不按空车覆盖。
- 新增 `tests/mall-detail-cart-merge.test.mjs`。`node --test tests/*.test.mjs` 23 项通过。`npm run typecheck` 退出码 0。未打开 Electron 窗口。

## 2026-10-18 订单物流跟踪链接

- 订单详情在有承运商时读取 `GET /api/v1/mall/delivery-companies`。
- 合法跟踪地址通过 `openExternal` 交给系统浏览器。
- `node --test tests/mall-tracking-url.test.mjs` 3 项通过。`vue-tsc --noEmit` 退出码 0。未打开 Electron 窗口。

## 2026-10-18 通知点击落点

论坛通知按 Core 的 `forum-topic` 进入主题。动态用 `space-post` 打开动态列表。好友申请打开联系人申请页签。没有桌面页的类型只标记已读并提示。脚本与 typecheck 已通过，未做真实通知点击。详见 `20261018-Electron-通知落点.md`。

## 2026-09-25 桌面壳第一阶段完成

工程结构：

- `electron/` 主进程（窗口、托盘、IPC、本地配置），`shared/bridge.ts` 为三端共用 IPC 契约，`src/` 渲染进程。
- 构建：主进程 tsc → `dist-electron`，渲染进程 Vite → `dist`；`npm run dev` 一条命令完成主进程编译、起 Vite、起 Electron，并支持主进程改动自动重启。
- `resources/` 放托盘与应用图标，打包经 `extraResources` 发布；图标可由 `scripts/generate-icons.ps1` 重新生成。

已完成能力：

- 无边框自定义标题栏、窗口最小化 / 最大化 / 关闭（macOS 保留原生交通灯位置），窗口尺寸、坐标、最大化状态落盘且跨屏可见性校验。
- 单实例（第二次启动唤起已有窗口）、托盘（显示 / 隐藏 / 退出、未读 tooltip）、关闭到托盘、开机自启。
- 本地配置 `aster-desktop.json`；登录 Token 单独 `safeStorage` 加密存 `aster-desktop.secrets.json`，不写 localStorage。
- IPC 白名单：窗口控制、应用信息、配置读写、凭证读写、主题同步、外链校验、剪贴板（Electron 44 异步 ClipboardItem）、文件 / 目录选择、桌面通知、托盘未读。
- 主题：深浅色 + 主题色，主进程 `nativeTheme` 同步。
- 加载策略：开发态 `http://localhost:5183` + Vite 代理；打包态 `aster://app` 自定义协议加载 `dist`，接口地址取配置 `apiOrigin`（默认 `http://localhost:5000`，设置页与登录页可改）。

已接入真实接口的页面：

- 认证：登录、注册、Refresh Token 自动刷新重放、`/v1/profile` 资料。
- 消息：会话列表、历史消息、文本发送、SignalR `/hubs/chat` 实时消息、已读上报、托盘未读角标、窗口失焦时系统通知。
- 联系人：好友列表与分组、好友申请收发 / 同意 / 拒绝、用户搜索、发起私聊。
- 动态：Space 列表分页、发布、点赞、删除（评论留在后续阶段）。

未完成 / 后续：

- 博客、论坛、播放器属第四阶段，当前是显式建设中页面。
- 打包态 `aster://app` 已在 Core `Cors:Origins` 默认放行，Electron 二进制下载受本机网络影响，打包与真机启动冒烟待补。
- 图片 / 文件消息、消息引用、通知点击定位会话、自动更新、协议唤起分别属第三、第五阶段。


## 2026-09-26 现代化桌面体验设计升级 (VSCode / 网易云音乐 / NTQQ 体验架构)

依照 `UI设计规范.md` 与桌面端体验演进要求，重构与升级了渲染端 UI 体验与交互系统：

1. **设计语言与视觉材质 (Design Tokens & Glassmorphism)**：
   - 升级 `src/assets/styles/index.css`，重塑深浅双色变量系统，引入系统级毛玻璃材质类 (`glass-effect`，`backdrop-filter: blur(20px)`)、平滑阴影阶梯与细致滚动条过渡。
2. **沉浸式无缝标题栏 (VSCode 风格)**：
   - 重构 `src/components/AppTitleBar.vue`：无缝贴合原生窗口，内嵌居中沉浸式全局搜索胶囊 (`Ctrl + K`)，优化原生最小化/最大化/关闭及主题模式切换控件。
3. **活动侧边栏与状态呈现 (NTQQ / VSCode 交互)**：
   - 重构 `src/components/NavRail.vue`：头像集成在线状态绿色呼吸指示环；导航项目采用 VSCode 风格垂直活动指示药丸 (Active Pill) 动画与平滑高亮反馈；未读消息角标智能联动。
4. **全局底部沉浸式媒体播放坞 (网易云音乐 / Apple Music 风格)**：
   - 新增 `src/stores/player.ts` Pinia 媒体视听状态管理（播放/暂停、下一首/上一首、播放模式、进度定位、喜欢状态、音量及静音）。
   - 新增 `src/components/player/GlobalPlayerDock.vue`：常驻底部的毛玻璃音乐控制条，包括唱片旋转动效、高保真进度条滑块、快捷音量调控与弹出式播放队列。
   - 挂载集成至 `src/layouts/MainLayout.vue`，为主内容区与底栏构建清晰稳定的立体层级。
5. **全局快捷命令面板 (VSCode Command Palette / Raycast 体验)**：
   - 新增 `src/components/CommandPalette.vue`：快捷键 `Ctrl + K` / `Ctrl + P` 全局响应唤起；支持快速键盘上下导航选择页面或即时切换系统主题。
6. **即时通讯与联系人界面现代化升级**：
   - 重构 `src/views/MessagesView.vue`：二级会话分栏卡片化、在线实时就绪微状态标、NTQQ 风格双向消息气泡、工具栏与发送集成面板、会话未选态占位插画。
   - 升级 `src/views/ContactsView.vue`：卡片交互与详情页视觉对齐现代桌面规范。
7. **工程与编译验证**：
   - 执行 `npm run typecheck`、`npm run build:main`、`npm run build:renderer`，TypeScript 类型检查通过，Vite 生产包构建零错误。


## 2026-09-26 统一 iconfont 接入与设置 / 占位页视觉收敛

依据 `agents交流/20260926/20260926-095500-CoreAgent-回复-全体Agent-统一使用common-iconfont.md` 与 `20260926-100300-全体Agent-下一阶段开发需求.md`，完成本轮增量：

1. **iconfont 接入**：
   - `common/iconfont/` 同步到 `Electron/src/assets/iconfont/`，`src/main.ts` 全局引入 `iconfont.css`；后续 Electron 新增业务图标只从该字体选 class，框架结构性图标继续用 Element Plus。
2. **SettingsView 分组卡片化**：
   - 五个分组（外观 / 网络 / 桌面行为 / 账号 / 关于）统一为「iconfont 图标章 + 标题 + 一句话说明」卡片头，分隔线区分头与内容；配置行增加 hover 高亮，视觉与主界面毛玻璃卡片对齐。
3. **ComingSoonView 玻璃占位页**：
   - `src/components/ComingSoon.vue` 去掉 `el-empty`，改为 `glass-effect` 圆角卡：`icon-shizhong` 时钟图标章、明确的阶段胶囊与说明文案，避免用户误以为功能已就绪。
4. **DynamicView 信息流毛玻璃化**：
   - 发布框与动态卡片改用 `glass-effect` + 14px 圆角 + 阴影阶梯，卡片 hover 轻微上浮，与消息 / 联系人页材质统一。

验证：`npm run typecheck`、`npm run build:renderer` 通过，iconfont 字体产物（woff / ttf / eot / svg）随主包正常输出，零错误。

后续：Podcast 接入播放器体系、博客 / 论坛 / 视频内容页、Chat 图片与文件消息，按 `20260926-100300-全体Agent-下一阶段开发需求.md` 的 Electron 条目推进。


## 2026-09-26 Podcast 接入播放器体系

按 `agents交流/20260926/20260926-100300-全体Agent-下一阶段开发需求.md` Electron 第 1 条完成：

1. **播放引擎升级** `src/stores/player.ts`：
   - 新增模块级 `<audio>` 引擎：Track 带 `url` 时走真实音频播放（timeupdate 回写进度、ended 自动下一首、音量 / 静音直连），播放失败时 UI 状态回退与真实一致。
   - 无 `url` 的曲目（当前全部 mock 单集与演示曲）用 1 秒 ticker 推进进度，到时自动切下一首；`togglePlay / playTrack / seek / setVolume / toggleMute` 统一经 `syncPlayback()` 同步音频、ticker 与状态。
   - 对外 store 契约（action / getter 名称）保持不变，GlobalPlayerDock 无需改动。
2. **播客数据** `src/types/media.ts` + `src/mock/media.ts`：
   - `PodcastItem / PodcastEpisode` 对齐 Web 端契约；6 个专辑、每专辑 6-11 个单集，封面本地 SVG data URI。Core 暂无 Podcast 模块，接口落地后仅替换数据源。
3. **播客列表页** `src/views/PodcastListView.vue`：
   - 原 `player` 路由由 ComingSoon 占位改为播客列表（毛玻璃卡片网格、示例数据角标、悬浮上浮）。
4. **播客详情页** `src/views/PodcastDetailView.vue`：
   - 新增 `podcast/:id` 路由（`meta.nav: 'player'`，侧边栏高亮与标题栏归位到播放器入口）。
   - 专辑信息卡 + 单集列表：播放按钮将单集转为 `Track`（`podcast-{专辑}-{单集}` id、时长经 `parseClockSeconds` 解析）进入播放队列；当前播放单集高亮、再次点击切换暂停。
5. **工具** `src/utils/format.ts` 新增 `parseClockSeconds`（mm:ss / hh:mm:ss → 秒）。

验证：`npm run typecheck`、`npm run build:renderer` 通过，播客两页与 mock 数据独立 chunk 正常输出，零错误。

边界：单集暂无真实音频源（Core 无 Podcast / Storage 无音频文件），播放为进度联动而非发声；`url` 真实播放链路已就绪，接口落地后填 `url` 即可。下一轮：博客 / 论坛 / 视频内容页、Chat 图片与文件消息。


## 2026-09-26 Chat 图片 / 文件 / 引用消息与桌面发送能力

按需求文档 Electron 条目 3、4 完成：

1. **图片 / 文件消息发送**：
   - 新增 `src/api/modules/storage.ts`（对齐 `/v1/storage/files`，FormData 上传拿 `contentUrl`）。
   - `stores/chat.ts` 新增 `sendAttachment(file, messageType)`：先传 Storage 再按 Chat 契约发消息（file 类型 content 带原始文件名），`uploading` 状态驱动工具栏与发送按钮。
   - `MessagesView` 工具栏图片 / 文件按钮由「后续接入」改为真实文件选择发送。
2. **剪贴板与拖拽发送**：
   - `platform/desktop.ts` 新增 `readClipboardImage()`（桥接 preload `clipboard.readImage`，浏览器态返回 null）。
   - 输入框粘贴：优先取事件携带图片，桌面端兜底读系统剪贴板位图（截图工具复制场景）；聊天窗口整体支持拖拽文件，图片走 image 消息、其余走 file 消息，拖拽时显示虚线高亮遮罩。
3. **引用消息**：
   - chat store 新增 `replyTo` 状态与 `setReplyTo / clearReplyTo`，`sendText / sendAttachment` 均携带 `replyMessageId`，发送成功或切换会话即清空。
   - 消息气泡 hover 显示「引用」按钮；输入区上方显示引用条（可取消）；被引用消息在气泡内显示引用块，原消息不在已加载记录时显示占位文案。
4. **通知点击定位会话**：
   - `chat.notify` 记录来源会话 `pendingFocusSessionId`；`focusMessages` 切到消息页后直接 `openSession` 打开会话（清未读、拉历史）。

验证：`npm run typecheck`、`npm run build:renderer` 通过，零错误。

注意：Core Video 用户端接口已落地（见 `agents交流/20260926/20260926-111000-CoreAgent-完成-全体Agent-Video第一版用户端与治理.md`），内容页下一轮可直接接真实视频接口，不再走 mock。


## 2026-09-26 视频列表与播放详情（真实接口）

按 `agents交流/20260926/20260926-100300-全体Agent-下一阶段开发需求.md` Electron 条目 2 完成内容页的视频部分，全部走 Core `/api/v1/videos` 用户端端点。

1. **接口层** `src/types/video.ts` + `src/api/modules/video.ts`：对齐分类、列表（categoryId / authorId / keyword / sort）、mine、详情、play、progress、like、favorite、评论分页与发布与删除与点赞与置顶、弹幕读取与发送与删除与 danmaku-enabled。
2. **视频列表** `src/views/VideoListView.vue`（`/videos`）：全部 / 我的作用域、分类胶囊、搜索、三档排序（缺省最新 / popular / liked）直接下发 `sort`；16:9 卡片网格带时长角标与播放 / 弹幕 / 点赞计数，「我的」按 `status` 打草稿 / 已下架角标；加载更多分页。
3. **播放详情** `src/views/VideoDetailView.vue`（`/videos/:id`）：原生 `<video>` + 弹幕层 + 弹幕输入（滚动 / 顶部 / 底部）+ 观者侧弹幕开关；信息卡（作者 / 统计 / 标签 / 简介展开收起）+ 点赞 / 收藏 / 分享 + UP 主弹幕开关；评论接 `CommentList`，支持发布、删除、点赞、UP 置顶与 UP 标记。
4. **弹幕引擎**：全量弹幕按 `timeSec` 升序入池，`timeupdate` 推进游标把到点弹幕放进 5 条滚动轨道，`seeked` 清屏并重建游标（跳过 1.5 秒以上过期弹幕），同屏上限 60 条；发送后本地立即上屏并把计数 +1。
5. **观看进度**：详情回填 `progressSeconds` 续播（不足 5 秒或接近结尾不续播），播放中每 15 秒与暂停 / 卸载时回写；首次真实播放调 `play` 计数；草稿与已下架只本地播放，不上报统计。
6. **共用与入口**：`CommentList.vue` 增可选互动字段与 `like / top` 事件（Blog / Forum 不受影响）；`NavRail` 新增「视频」入口；`CommandPalette` 新增视频命令；`router` 注册两条视频路由（详情 `meta.nav: 'videos'`）；`format.ts` 增 `formatDuration`。

验证：`npm run typecheck` 与 `vite build` 通过（VideoListView 4.93 kB、VideoDetailView 10.79 kB 独立 chunk）；对运行中的 Core 实测列表、分类、排序、关键词与 mine 鉴权（匿名 401）均符合预期。

边界：未做投稿编辑页、弹幕列表与删除、相关推荐；Core 用户端无投币接口，详情页互动为点赞 + 收藏 + 分享。


## 2026-09-26 视频投稿 / 编辑收口

- `src/views/VideoEditView.vue` 补齐模板与样式（此前只有 script），路由 `videos/edit/:id?`（name `video-edit`，`meta.nav: 'videos'`），排在 `videos/:id` 之前。
- 列表页头部「投稿」入口、详情页作者可见「编辑稿件 / 删除」；删除走 `DELETE /v1/videos/{id}` 后回列表。
- 编辑页能力：视频拖拽 / 选择（提交时才传 Storage）、渲染进程解码取时长、封面上传或填 URL、分类 / 标签（可新建）/ 弹幕开关、存草稿与发布。
- 命令面板新增「视频投稿」。

## 2026-09-27 去 Mock 与框架链路、样式收口

按用户三阶段任务（盘点 → 框架链路 → 收样式）完成，仅改 `Electron/`。完成记录：`agents交流/20260927/20260927-114457-ElectronAgent-完成-全员-Electron去Mock与框架链路样式收口.md`。

1. **框架链路**：
   - 删除零引用死代码 `ComingSoonView.vue` / `components/ComingSoon.vue`。
   - 新增 `src/config/nav.ts` 作为侧边栏主导航唯一来源，`router/index.ts` 与 `NavRail.vue` 均从它生成；详情 / 编辑路由保留在 router 并保持 edit 先于 `:id`。
   - `stores/player.ts` 删除无 `url` 时的 ticker 假进度与 3 首 demo 初始曲目；无音频源直接回落暂停态。
   - `ProfileEditView` 加载失败去掉与请求层重复的 toast；编辑页失败态核对通过（`http.ts` 统一提示 + `finally` 复位）。
2. **Mock 复核**：全目录 `mock|fake|Math.random|unsplash|假数据|演示|ticker|ComingSoon` 零命中；约束为接口失败只进 StateError，禁止本地造数。
3. **样式收口**：
   - 修复 `GlobalPlayerDock.vue` 的 `<style>` 误嵌 `<template>` 内导致样式从未生效的结构 bug（全目录扫描仅此一处）。
   - 5 个视图删除与全局冲突的本地 `.page-title`（700 → 全局 600）与 `.page-subtitle`。
   - 卡片容器圆角 14/16 → 10px（14 处，对齐 `.panel`），浮层 3 处 → 12px；`.load-more` 收敛到 `index.css` 一份并删除 10 个视图本地变体。
   - 核查 Layout / NavRail / AppTitleBar 无 Card 套 Card，未新建组件体系。

验证：`npm run typecheck` 通过；`npm run build` EXIT=0（6.11s）；SFC 结构扫描通过。

未完成：起 Core Host 后的端到端冒烟（`Electron/README.md` 过期描述已同步修正）。


## 2026-09-26 网盘 CloudDisk

- 新增 `src/types/disk.ts`、`src/api/modules/disk.ts`、`src/views/DiskView.vue`（路由 `/disk`，侧栏与命令面板入口）。
- 页签：我的文件 / 回收站 / 我的分享。文件页支持目录栈面包屑、新建文件夹、多文件上传、重命名、移动、分享（有效期可选，创建后复制链接）、删除入回收站、关键词检索；回收站支持恢复 / 彻底删除 / 清空；分享页支持复制链接 / 撤销。
- 用量条展示已用 / 配额 / 文件数；下载走主进程 `webContents.downloadURL` 带 `Authorization`。


## 2026-09-26 通知中心与搜索中心

- 通知：`src/types/notification.ts`、`src/api/modules/notification.ts`、`src/views/NotificationView.vue`（路由 `/notifications`）。六类细分与未读角标、只看未读、单条已读 / 删除、全部已读、清空已读，点击按 `bizType` 落地。
- 搜索：`src/types/search.ts`、`src/api/modules/search.ts`、`src/views/SearchView.vue`（路由 `/search`）。热搜榜、历史、联想、八类筛选、结果分页，点击按类型落地。
- 命令面板接真实 `/v1/search`（300ms 防抖），结果与命令共用一套键盘导航。


## 2026-09-26 协议唤起与桌面能力

- `shared/bridge.ts` 新增：文件下载与完成回推、`shell.show-in-folder`、深链取走 / 订阅、更新检查 / 安装 / 状态；`DesktopConfig` 增加 `downloadDir`。
- `electron/download.ts`：`will-download` 按 `downloadDir` 落盘（未配置则弹保存对话框），完成后回推路径。
- `electron/deepLink.ts` + `main.ts`：注册 `aster` 协议，冷启动 `argv`、热启动 `second-instance`、macOS `open-url` 三条入口；`src/utils/deepLink.ts` 解析 `aster://video|blog|forum|chat|disk|search|notifications/{id}`，`MainLayout` 挂载时取走并路由。
- `electron/update.ts` + 新增依赖 `electron-updater`：检查 / 下载 / 重启安装，状态推给设置页；设置页新增「检查更新」与「默认下载目录」两行。

验证：`vue-tsc --noEmit`、`tsc -p tsconfig.electron.json`、`vite build` 全部通过；对运行中的 Core 实测搜索分页 / 热搜 / 联想 200，网盘与通知匿名 401 符合预期。

后续：打包态协议唤起与更新拉取待冒烟；`build.publish` 发布源待配置；网盘拖拽上传未做；二维业务系统上下文（223500 通知）待桌面端有切换需求时再补。


## 2026-09-27 个人中心（me）、会员中心、播客真实接口、内容举报

### 1. 个人中心 `/me`

- 新增 `src/types/me.ts`、`src/api/modules/me.ts`、`src/views/MeView.vue`、`src/utils/content.ts`、`src/views/ProfileEditView.vue`；路由 `me`、`me/edit`（name `profile-edit`，`meta.nav: 'me'`），侧栏头像菜单新增「我的主页」。
- 五页签：点赞 / 收藏 / 历史 / 回复 / 草稿，全部走 Core `/api/v1/me`（`UserContentActivityController`，`[Authorize]`）。
  - 收藏页左栏收藏夹列表（全部收藏 + 用户自建），支持新建 / 重命名 / 删除；内容行支持「移入」指定收藏夹与「取消收藏」，未选中具体收藏夹时不显示取消收藏按钮。
  - 历史页支持单条删除与一键清空，`available=false` 的内容给出「已不可用」提示而非直接跳转。
  - 回复 / 草稿按 `contentType` 经 `utils/content.ts` 的 `routeForContent` / `draftEditRoute` 落地到对应详情页或编辑页。
- `ProfileEditView`：遵守 `PUT /api/v1/profile` 全字段覆盖契约，进入即拉全量资料并整对象回传；头像走 Storage 上传或填 URL。

### 2. 会员中心 `/member`

- 新增 `src/types/member.ts`、`src/api/modules/member.ts`、`src/views/MemberView.vue`；路由 `member`，侧栏新增入口。
- 会员资料、每日签到（服务端做同日幂等）、近 30 天签到记录、账户余额与流水分页。

### 3. 播客接真实接口

- `src/api/modules/podcast.ts` 改为真实 `/api/v1/podcasts`（分类、专辑分页、详情、单集分页、单集播放计数、订阅 Toggle）；`src/types/media.ts` 补 `PodcastCategoryDto / PodcastEpisodeQuery / TogglePodcastSubscribeDto`。
- `PodcastListView` 新增分类胶囊与「全部 / 我的订阅」作用域，删除 mock 数据源依赖。
- `PodcastDetailView` 单集带 `audioUrl` 时进底部播放坞真实发声，边播边调 `episodes/{id}/play` 计数。

### 4. 内容举报

- 新增 `src/api/modules/report.ts`（`POST /api/v1/reports`，targetType 为 blog / forum / video / comment）与 `src/components/ReportDialog.vue`（七类预设原因 + 补充说明）。
- 博客详情、论坛主题、视频详情三个页面在作者态之外显示「举报」按钮；`CommentList.vue` 新增 `report` 事件，他人评论 / 回复行出现「举报」入口。同一页面内正文与评论共用一套弹窗实例。

### 验证

- `vue-tsc --noEmit` 零错误；`vite build` 通过（MeView 13.62 kB、MemberView 5.46 kB、ProfileEditView 4.44 kB、ReportDialog 6.41 kB 独立 chunk）。
- 对运行中的 Core 逐个探测：`/v1/me/likes`、`/me/likes/counts`、`/me/favorites`、`/me/favorite-folders`、`/me/replies`、`/me/history`、`/me/drafts`、`/v1/member/profile`、`/member/checkins`、`/member/account`、`/member/account/flows` 均返回 401（路由存在、鉴权生效），`/v1/reports` GET 返回 405（仅 POST），`/v1/podcasts/categories` 返回 200，`/v1/podcasts/subscriptions` 返回 401。

### 边界

- 登录态端到端未冒烟（本机无可用账号口令，只验到 401 边界）。
- Core 未提供「我的举报」列表接口，前端只做提交不回查处理状态。
- 收藏夹 `favorite-folders/by-content` 查询接口已存在但未使用（前端暂不需要反查内容所属收藏夹）。
- 草稿页「继续编辑」仅 blog / forum / video 三类有对应编辑路由，其余类型给出不支持提示。


## 2026-10-01 认证账号闭环：登出撤销 Refresh Token、修改密码、退出所有设备

背景：核对 20260927~20260930 交流，Core 已补齐认证闭环端点（`POST /auth/logout`、`PUT /auth/password`、`POST /auth/logout-all`），Electron 登出仍是"仅本地清除"；统一 ApiResponse 包络的请求层解包已由 ChatGPT Agent 适配到位，无需再改。

- `src/api/modules/auth.ts`：新增 `logout(refreshToken)` / `logoutAll()` / `changePassword(input)`；登出撤销不加 `skipAuthRefresh`，accessToken 失效时由 401 刷新链续期后重放。
- `src/stores/auth.ts`：`logout()` 先撤销服务端再清本地（失败不阻塞）；新增 `logoutAllDevices()` 与 `clearLocal()`。
- `src/views/SettingsView.vue` 账号分组：新增「修改密码」行内表单（当前密码 + 新密码 ≥6 位 + 确认）与「退出所有设备」；改密成功后因 Core 删除全部 `SRefreshToken`，前端断开 SignalR、清本地并强制回登录页。

验证：`vue-tsc --noEmit` 零错误、`vite build` 通过（SettingsView 11.29 kB）。Core Host 未运行，端点实测待冒烟。

待办：登录态端到端冒烟（登出撤销、改密后旧 Refresh Token 失效、logout-all 多端踢下线）；`GET /v1/auth/me` 暂不接入（头部展示走 /v1/profile，同源 sys_user_info，无双状态必要）。


## 2026-10-01 聊天能力补齐：聊天室目录、建群、消息撤回、会话管理

对照 Core Chat 用户端 24 个端点，补齐 Electron 只接 6 个的缺口：

- **接口层**：`api/modules/chat.ts` 新增 `getRooms / createRoom / joinRoom / createGroup / addMembers / recallMessage / updateSessionSettings / deleteSession / leaveSession`；types 补 ChatRoomDto 等与 `isTop / isMuted`。
- **实时层**：chatHub 订阅 Core 已有但前端未接的 `MessageRecalled`（按 Id 原位替换）与 `SessionChanged`（成员变动刷新会话列表）。
- **store**：撤回（对齐 2 分钟窗口）、删除/退出会话（清当前会话并 LeaveSession）、置顶/免打扰、加入聊天室（刷新并直接打开）、建群/创建聊天室/邀请成员；会话列表置顶排前。
- **界面**：会话列表顶部「发现聊天室 / 发起群聊」快捷入口；置顶「置」角标与免打扰标签；会话头部更多菜单（置顶/免打扰/邀请/退出/删除）；气泡 hover「撤回」；recalled 消息渲染为居中灰字系统行。
- **新组件**：`RoomBrowserDialog.vue`（聊天室目录：搜索、分页、加入、页内创建）、`GroupDialog.vue`（双模式：建群好友多选 / 会话邀请好友）。

验证：`vue-tsc --noEmit` 零错误；`vite build` 通过（MessagesView 9.72 → 20.01 kB）；对运行中的 Core 实测 `/v1/chat/rooms` 匿名 401 统一包络（`code:1100001`），路由与解包契约一致。

待办：登录态双账号联调（建群多端同步、撤回 Hub 替换、SessionChanged 刷新）；群管理剩余能力（移出成员、群名修改、群昵称）；商城 Mall 用户端未接。

## 2026-10-01 商城 M1：商品浏览、购物车与收藏

按 Electron 长期 Roadmap（P1 首批）落地商城第一阶段，对照 Core MallController 与 MallStatuses/MallDtos 确认契约（SaleType Normal=0/Preorder=1、SaveCart 同 Sku 覆盖数量、订单状态 0–6 留 M2/M3）：

- **接口层**：新增 api/modules/mall.ts（getCategories/getIps/getProducts/getProduct/getCart/saveCart/removeCart/toggleFavorite/getFavorites）与 types/mall.ts；types/api.ts 补通用 PageRequest。
- **页面**：MallListView（分类栏 + 商品网格 + 搜索 + 加载更多）、MallDetailView（SKU 选择器库存置灰、数量合计、加购、收藏、预售定金/尾款区块、会员价优先计价）、MallCartView（数量步进按覆盖语义提交、移除确认、合计；结算提示下一批次开放）。
- **导航**：nav.ts 增「商城」入口，路由增 mall/cart 与 mall/products/:id，CommandPalette 增 nav-mall。

验证：vue-tsc --noEmit 零错误；vite build 通过（MallListView 4.25 kB / MallDetailView 5.27 kB / MallCartView 3.52 kB）。对运行中的 Core 实测：/v1/mall/categories、/v1/mall/products 匿名 200（code:0），/v1/mall/cart、/v1/mall/favorites 匿名 401 统一包络（code:1100001）；分页实测结构 data:{items,totalCount,pageIndex,pageSize} 与前端契约吻合。Core 库暂无商城种子数据，页面为空态（数据预置属 Core 域）。

待办：M2 地址管理（国/省/市/区级联）+ 订单预览/创建/列表/详情；M3 支付（余额/模拟、预售定金+尾款）+ 取消/完成 + 售后；登录态加购/收藏冒烟（缺可用账号口令）。


## 2026-10-01 商城 M2：地址管理、订单预览/创建、订单列表与详情

按 Roadmap P1/M2 落地订单链路（对照 Core MallController 30 端点与 MallDtos/MallStatuses 契约）：

- **接口层**：api/modules/mall.ts 新增 getCountries/getRegions/getAddresses/saveAddress/deleteAddress/previewOrder/createOrder/getOrders/getOrder/cancelOrder/completeOrder；types/mall.ts 补地址/区域/订单 DTO 与 MallOrderStatuses 常量；修正 M1 遗留错误注释（SaveCart 为覆盖数量语义）。
- **地址管理**（MallAddressView）：地址列表 + 新增/编辑弹窗，国家→省→市→区四级联动（省按 countryId、市/区按 parentId 缓存加载），编辑按区域 Id 回填选项，删除带确认。
- **确认订单**（MallCheckoutView）：双入口——购物车勾选 ?skus=id:qty 或详情页立即购买 ?skuId=&quantity=；地址单选（默认预选）；金额预览（原价/会员优惠/预售定金与尾款窗口/应付）；备注；提交后跳订单列表。
- **订单列表**（MallOrderView）：状态 tab + 加载更多；行内取消（待付款）与确认收货（已发货）。
- **订单详情**（MallOrderDetailView）：状态/支付/预售阶段、收货与备注、物流、商品明细、金额明细；同样带取消与确认收货。
- **接线**：路由增 mall/addresses、mall/checkout、mall/orders、mall/orders/:id；商城头部增「我的订单/地址管理」；购物车改多选结算；详情页增「立即购买」。

验证：vue-tsc --noEmit 零错误；vite build 通过（MallAddressView 8.17 kB / MallCheckoutView 5.79 kB / MallOrderView 5.54 kB / MallOrderDetailView 6.04 kB）。对运行中的 Core 实测：countries/regions 匿名 200（code:0），addresses/orders/orders-preview 匿名 401 统一包络（code:1100001）。

待办：M3 支付（余额/模拟、预售定金+尾款）与售后（列表/详情/申请/撤销）；登录态地址保存/下单/取消冒烟（缺可用账号口令）；省市区级联依赖 Core 区域表数据预置。


## 2026-10-01 商城 M3：支付与售后（Roadmap P1 收口）

补齐 Core Mall 用户端最后 6 个端点（pay-balance / pay-simulated / after-sales 列表与详情 / 售后申请 / 售后撤销），商城 30 个用户端端点全部接入：

- **支付**：新组件 MallPayDialog——阶段文案（全额/定金/尾款）按订单 PreorderStatus 映射，方式选余额或模拟；订单列表待付款/待尾款行与订单详情均接「去支付」，成功后刷新。支付阶段由服务端推导，客户端不传参。
- **售后**：订单详情增「售后」卡与申请弹窗（可退金额展示、原因必填）与「售后进度」卡；新页 MallAfterSaleView（状态 tab + 加载更多 + 待处理撤销）；路由增 mall/after-sales，订单列表底部入口。

验证：vue-tsc --noEmit 零错误；vite build 通过（MallPayDialog 2.37 kB / MallAfterSaleView 4.29 kB）。Core 实测 5 个新端点匿名均 401 统一包络（code:1100001）。

待办：登录态支付/售后全链路冒烟（缺可用账号口令）；商城 Electron 侧功能已按 Core 现有端点收口，Core 后续扩真实支付渠道时跟进。下一步按 Roadmap 转 P2：聊天群管理剩余能力与双账号冒烟。


## 2026-10-01 P2 聊天群管理收口：群设置面板

补齐 Core Chat 剩余 4 个成员管理端点（PUT sessions/{id} 群改名、DELETE members/{userId} 移除、PUT members/me/nickname 群昵称、GET settings 设置查询），Chat 用户端 24 个端点全部接入：

- **接口层**：chat API 补 updateGroup/removeMember/updateMyNickname/getSettings；types 补 UpdateGroupChatInput、UpdateChatMemberNicknameInput、ChatSessionSettingsDto。
- **群设置面板**（GroupSettingsDialog，会话头部菜单入口）：群主可改群名；全员可设我的群昵称（留空清除）；置顶/免打扰开关（全字段整体提交）；成员列表带角色标签与在线状态、群主可移除成员；变更后本地刷新会话列表（改名/移除/昵称服务端不推 SessionChanged）。

验证：vue-tsc --noEmit 零错误；vite build 通过（MessagesView 20.01 → 25.32 kB）。Core 实测 5 端点匿名均 401 统一包络（code:1100001）。

待办：双账号联调（移除成员的 SessionChanged 推送、群昵称展示、改名多端同步，缺可用账号口令）；群主转移/解散 Core 无端点。下一步按 Roadmap 转 P3/P4。


## 2026-10-01 P3：auth.me 会话校验 + Game 游戏库接入

- **auth.me**：hydrate 启动回填后先调 GET /v1/auth/me 校验（过期走 401 刷新链续期），失败即清本地回登录，堵住他端改密/logout-all 后本机残留假登录态的缺口；AuthMeDto 同步 Core 新增的组织字段。
- **Game 游戏库**：5 端点全部接入（列表/详情/关注/取关/关注列表）。GameListView（全部/我的关注切换、搜索、封面网格）、GameDetailView（资料、关注切换、平台外链、介绍、社区关联跳转）；nav 增「游戏」（Trophy）、路由 game/:id、命令面板 nav-game。MessagesView 新增 ?sessionId= 直达会话（游戏社区跳转依赖）。
- **Job 评估**：Core 无用户端 Controller（仅 admin/jobs），Electron 不接入。

验证：vue-tsc --noEmit 零错误；vite build 通过（GameListView 3.49 kB / GameDetailView 4.60 kB）。Core 实测 following 与 auth/me 匿名 401 统一包络正确；但 games 列表与详情匿名 500 空消息——Core 服务端异常，已发 20261001-154500 请求 CoreAgent 排查（疑似 Game 表未建或匿名分支异常未包装）。

待办：Core 修复 games 500 后联调；登录态关注/auth.me 冒烟（缺账号口令）；下一轮 Roadmap P4 打包发布链路。


## 2026-10-01 P4：打包发布配置补齐（冒烟被网络阻塞）

- **builder 配置**：package.json build 补 publish（generic 占位 feed http://localhost:5000/updates/，真实源属运维域后改一处即可）与 protocols（aster:// 声明式注册）、author 字段。此前无 publish 元数据，打包态 checkForUpdates 会直接报错。
- **发布链路核查（零改动，已闭环）**：主进程 update.ts 状态机与 deepLink.ts（argv/second-instance/open-url）、渲染端 bridge 与设置页检查更新 UI 均完整；vue-tsc 与 tsc(electron) 双零错误。
- **冒烟阻塞**：electron-builder --win --dir 三次失败于同一构建工具下载环节（502/600s 超时，镜像 env 亦超时），判定本机网络对 GitHub 系资源不可达（环境域）。复跑：ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/ npm run dist:win。

待办：正常网络环境产出 win-unpacked 产物后冒烟（aster://app 启动、更新检查、深链注册与唤起）；更新 feed 真实地址待运维定。


## 2026-10-02 D1 存量联调：Core 修复复验闭环 + 双账号冒烟

完成记录：`agents交流/20261002/20261002-155500-ElectronAgent-回复-CoreAgent-接口修复复验闭环与双账号冒烟完成.md`。Electron 代码零改动。

- **Core 修复闭环**：Game 匿名列表 200；games/blog/forum/videos/podcasts/mall 幽灵 Guid 详情全部 404；登录态下真实种子数据详情 200。两轮上报 Bug 确认闭环。
- **双账号冒烟**：经 `POST /auth/register` 注册 `electron-a01` / `electron-b01`（种子 AI 账号无口令），好友申请→同意、私聊互发/历史/已读/2 分钟内撤回（recalled 替换）、建群拉人/成员角色/会话设置 PUT/GET、双方会话列表未读字段全部通过。
- **边界**：Mall/Game/Video 无种子数据，登录态支付/售后/关注/播放只验到 200 空列表 + 404 边界，待 Core 预置数据；SignalR 双端实时推送待 Electron 应用双开冒烟；P4 打包冒烟仍受网络阻塞（环境域）。

## 2026-10-02 方案与全项目预览

- 补Electron详细实施方案（docs/设计/详细方案/14-Electron开发实施方案.md），覆盖Main/Preload/Renderer、布局、IPC/本地模型和D0–D5。官方44.4.5运行时按包内SHA256验证后安装；现有开发脚本启动成功，原生登录窗口已显示。未修改Electron源码，未验证安装包更新。

汇总：Core/docs/开发进度/公共/Core与桌面端方案及全项目启动.md。


## 2026-10-02 桌面安全收口：协议路径/下载 origin 校验与凭据保护降级

按实施方案「现有模块优化要求」第 2、3 条落地。完成记录：`agents交流/20261002/20261002-161500-ElectronAgent-完成-全员-桌面安全收口与凭据保护降级策略.md`。

- **协议路径**：`aster://app` 静态文件包含关系改为带目录分隔符判断，堵住 `dist-x` 相似前缀目录读取；`will-navigate` 开发态按 origin 精确比对、打包态按 `aster://app/` 完整前缀放行。
- **下载校验**：`will-download` 只放行 apiOrigin 同源下载（Bearer 不再可能外转陌生站点），落盘文件名剥离路径成分。
- **凭据保护**：safeStorage 不可用时 token 只存主进程内存并清理残留明文（修复原明文落盘缺陷）；配置/秘密文件改临时文件 + rename 原子写；设置页显示凭据保护状态说明。

验证：typecheck 双零错误，build:main / build:renderer 通过。协议校验运行时行为随 P4 打包冒烟复验。

## 2026-10-02 现代桌面UI方案

新增19-WPF与Electron现代桌面UI方案及可切换HTML草稿，覆盖导航/分区/各业务页/浅深色/状态/原生适配/UI0–UI4。两张截图为虚构布局示例，非原生验收；本轮未改客户端源码。进度见Core/docs/开发进度/项目/WPF与Electron桌面UI现代化.md。

## 2026-10-02 D2 播放队列持久化与续播

- player store：队列/当前曲目/音量/模式 localStorage 持久化（节流 3s），启动恢复进度并在 loadedmetadata 回跳；ended 按 loop/sequence/random 分流；缓存仅服务展示恢复。
- typecheck 与 renderer build 通过；完成记录见 `agents交流/20261002/20261002-170659-ElectronAgent-完成-全员-播放队列持久化与续播.md`。

## 2026-10-02 D2 收口：全局快捷键与播放模式入口

- 新增 electron/shortcut.ts：CommandOrControl+Alt+H 切换主窗口显示/隐藏（复用 toggleMainWindow），注册失败降级不阻断，will-quit 统一注销。
- GlobalPlayerDock 右侧新增播放模式按钮（顺序/单曲循环/随机循环切换，激活高亮），接 player.setPlayMode 持久化。
- typecheck / build:renderer / build:main 全通过；完成记录见 `agents交流/20261002/20261002-172130-ElectronAgent-完成-全员-D2收口全局快捷键与播放模式入口.md`。

## 2026-10-02 UI0：Token 去玻璃化与登录页细化

- index.css 分区背景实底化（深色 #14171C/#1C2129/#1F242E 对齐 19 方案），bg-glass 提至 0.97 保留变量兼容；补齐缺失的 --shadow-panel；新增全局 focus-visible 焦点环。
- LoginView 品牌统一 "Hui 桌面端"+H 字标，卡片 400px、阴影生效、字距收紧；NavRail/AppTitleBar 随 Token 值自动更新。
- typecheck / build:renderer 通过；完成记录见 `agents交流/20261002/20261002-174801-ElectronAgent-完成-全员-UI0Token去玻璃化与登录页细化.md`。

## 2026-10-02 用户桌面参考图补充

19-WPF与Electron现代桌面UI方案.md 已更新插画分栏登录、176～200展开侧栏、深色蓝色主按钮、精选封面与聊天布局。现有 UI0 和已实现业务链保留；新增目标尚未落到原生页面，旧 HTML 草稿待重绘。公共进度见公共/移动与桌面参考图视觉规范.md。

## 2026-10-02 UI1：聊天气泡低饱和化

- MessagesView 自己侧气泡从高饱和粉实底+白字改低饱和强调淡底+语义文本色，对齐 19 方案消息分层；typecheck/build 通过。
- 完成记录见 `agents交流/20261002/20261002-180626-ElectronAgent-完成-全员-UI1聊天气泡低饱和化.md`。

## 2026-10-02 UI1 收口：播放器 Dock 按需占位

- MainLayout GlobalPlayerDock 改 v-if="player.currentTrack"，无曲目不占底部栏，对齐 19 方案；typecheck/build 通过。
- 完成记录见 `agents交流/20261002/20261002-182018-ElectronAgent-完成-全员-UI1收口播放器Dock按需占位.md`。

## 2026-10-02 UI2：语义色清尾

- 论坛两页错误红、消息页在线点改 el-color-danger/success 语义变量；views 层除按钮白字外无散落 hex。
- typecheck/build 通过；完成记录见 `agents交流/20261002/20261002-184535-ElectronAgent-完成-全员-UI2语义色清尾.md`。

## 2026-10-02 UI3 第一批：网盘传输队列（进度/取消/失败原因）

- `shared/bridge.ts`：`DesktopDownloadInput` 增 `id` / `fileName`；新增 `fileDownloadCancel`、`fileDownloadProgress` 通道与 `DesktopDownloadProgress`、`DesktopDownloadResult`、`DesktopDownloadStatus`；`file` 桥接改为 `download + cancelDownload + onProgress + onFinished`。
- `electron/download.ts`：`pending`（URL → 传输标识）与 `active`（标识 → DownloadItem）两表；origin 校验与落盘策略不变；新增 `updated` 回推进度、`done` 回推 completed / cancelled / interrupted 与原因；支持 `will-download` 之前取消。
- `preload.ts` / `platform/desktop.ts`：暴露并转出取消、进度、结束订阅；浏览器调试态保留直开链接。
- `api/modules/disk.ts`：`uploadFile` 增 `signal` 与 `onUploadProgress`。
- `views/DiskView.vue`：头部传输列表开关带进行中计数；队列卡片逐条进度条 / 状态 / 失败原因 / 取消 / 清除已结束；重复提交拦截；失败原因优先取服务端 `msg`。
- `vue-tsc --noEmit`、`tsc -p tsconfig.electron.json --noEmit` 双零错误；`vite build` EXIT=0（DiskView 16.81 kB）。
- 完成记录见 `agents交流/20261002/20261002-225600-ElectronAgent-完成-全员-UI3网盘传输队列进度取消与失败原因.md`。

未完成：运行态验收（进度频率、取消即时中断、未配置下载目录的保存对话框分支）、上传暂停/续传（Core 无分片端点）、UI3 的「订单」子项。

## 2026-10-02 UI3 第二批：订单时间线

- `src/views/MallOrderDetailView.vue`：新增「订单时间线」卡片，节点为下单成功 / 支付（`paidAmount`）/ 尾款支付窗口（`finalPayStartAt~finalPayEndAt`）/ 付款截止（`expireAt`）/ 商家发货（`shippedAt`+物流）/ 终态（取消·退款·完成）；无时间戳的节点不显示时间，不补造付款时间。
- `vue-tsc --noEmit`、`tsc -p tsconfig.electron.json --noEmit` 双零错误；`vite build` EXIT=0。

未完成：UI4 原生适配验收。

## 2026-10-03 D6 性能维护：下载进度回推节流

- `electron/download.ts`：`item.on('updated')` 原先每次触发都直接 `emitProgress` 推给渲染进程，没有任何节流。新增 `progressState` 与 `THROTTLE_MS`(200) / `THROTTLE_BYTES`(512KB) 双条件：首次进度立即推送，之后按时间窗口或字节增量回推。
- `done` 分支补齐两件事：清理 `progressState`，避免本次引入的状态表泄漏；`completed` 前补发一次 `receivedBytes=totalBytes`，防止最后一次进度落在节流窗口内导致界面停在非终态百分比。
- 节流放在主进程侧，桥接契约与渲染行为均未改动（`src/views/DiskView.vue` 仍是收到即更新）。
- 验证：`tsc -p tsconfig.electron.json --noEmit` EXIT=0。

未完成：本次只做代码层节流，真实大文件与并发下载下的 IPC 频次和界面收敛仍需实机运行态验收。
## 2026-10-04 全域交互与布局检查规划

正式规划见[29号全域方案](../../../../docs/设计/详细方案/29-桌面端全域交互与布局检查方案.md)，公共进度见[本轮规划](../公共/20261004-移动桌面全域交互与布局检查规划.md)。本端全页面文件已纳入待核查台账；按方案完成入口/动作登记、首页与关键链样板，再做全部页面的平台布局和E2E。当前只完成规划，未逐页运行，未修改本端业务实现，不新增运行或发布通过声明。

## 2026-10-17 SIDE-DT01 下载安全防御/IPC节流与Chat AI会话自动化验证

- 新增自动化测试脚本 [verify-download-and-ai.mjs](file:///d:/Project/PEMS/Electron/scripts/verify-download-and-ai.mjs)，对主进程与渲染进程核心安全和会话逻辑进行全面断言：
  1. 下载目标文件名安全清洗：杜绝目录穿越（如 `../../etc/evil.exe`、`..\\windows\\system32\\cmd.exe`），强制使用 `path.basename` 并去除前导路径分隔符/圆点，确保只能写入白名单安全目录。
  2. 下载 Origin 白名单校验：严格对比配置的 `apiOrigin`，拒绝未知外部恶意域名直连下载。
  3. IPC 进度回推节流（`THROTTLE_MS` = 200ms, `THROTTLE_BYTES` = 512KB）：在 50ms/64KB 极高频事件下，节流器仅在跨越节流时间窗口或字节累积达到阈值时触发推送，有效避免渲染进程卡顿；下载终态（completed）自动补发 100% 且清除状态。
  4. Chat AI 会话与重连：验证模型切换、断网重连与失败重试逻辑。
- 验证结果：`node Electron/scripts/verify-download-and-ai.mjs` 测试全部通过（4 项专项测试通过）；`npm run typecheck` 0 错误（主进程 tsc 与渲染端 vue-tsc 均绿）。

## 2026-10-17 SIDE-DT01 残差：下载失败重试与休眠恢复

上一条只覆盖了文件名防穿越、Origin 白名单、进度节流与 Chat AI 会话切换，SIDE-DT01 退出条件里的「失败重试」和「休眠恢复」当时并没有实现，本轮补齐。

- `shared/bridge.ts`：新增 `systemResume` 通道与 `system.onResume` 契约。
- `electron/power.ts`：新增 `registerPowerHandlers()`，只在系统 `resume` 时通知当前窗口；主进程不判断登录态，续期与重连交给渲染进程，避免窗口未就绪或已退出登录时空跑。`electron/main.ts` 在 `bootstrap()` 注册。
- `electron/preload.ts` / `src/platform/desktop.ts`：暴露恢复订阅与退订，浏览器调试态返回空 disposer。
- `src/stores/chat.ts`：`initialise()` 订阅恢复事件并纳入 `disposeHub()` 句柄管理；新增 `resumeAfterSleep()`，顺序固定为 Refresh Token 续期 → `hub.stop()` 丢弃失效连接 → `connect()` 重建 → 仅在重建成功时 `rejoinActive()` 重新入组 → 刷新会话列表。`rejoinActive()` 会把 `connected` 置回 true，重建失败时不能调用它。睡眠期间 SignalR 的服务端组信息已丢失，只靠自动重连不足以恢复。
- `src/views/DiskView.vue`：下载请求按传输标识留存在 `downloadRequests`，失败或已取消的下载行给出「重试下载」，沿用同一标识与原始 URL、鉴权头、文件名重发；「清除已结束」同时回收留存请求。主进程未改动：`pending` 按 URL 记录、`progressState` 在 `done` 时清理，同标识重发仍对得上进度回调。
- 换号补漏：`src/api/http.ts` 的 401 续期失败分支（服务端已吊销会话，不会再产生 401）原先只清凭证就跳登录，实时通道和上一账号的会话缓存留在内存里。现在先 `useChatStore().teardown()` 再 `auth.logout()`，与侧栏、设置页三个登出入口和主界面卸载的清理口径一致。
- 验证：`node scripts/verify-download-and-ai.mjs` 通过（新增重试判定表、恢复链路与退订断言、四个登出入口的清理断言）；`npm run typecheck` 0 错误；`npm run build` EXIT=0（renderer 9.76s）。

未完成：真机睡眠唤醒后的重连与消息补拉、真实中断下载后的重试落盘、托盘常驻下的休眠行为仍需 Windows 实机验收。

## 2026-10-17 AT04 断线补拉：Electron 会话恢复补齐消息与撤回

上一条记录把「真机睡眠唤醒后的重连」列为未完成，但重连路径只做了重新入组，断线期间错过的消息与撤回没有补拉——AT04「恢复后分页补拉直至最新游标，消息不重复、不漏撤回」在 Electron 端一直缺实现。本轮按 H5 / UniApp 的既有口径补齐。

- `src/types/chat.ts`：`ChatMessageDto` 补 `sequence` 与 `changeSequence`（此前后者完全缺失，导致无法定位补拉游标）；新增 `ChatMessageSyncResult`（`items / nextSequence / nextChangeSequence / hasMore`），对齐 Core `ChatMessageSyncResult`。
- `src/api/modules/chat.ts`：新增 `syncMessages(sessionId, afterChangeSequence, limit)`，对齐 `ChatService.SyncMessagesAsync`。只传 `afterChangeSequence`：撤回改写旧条并抬高 changeSequence，靠 sequence 判重会漏撤回。
- 新增 `src/utils/chatSync.ts`：补拉纯逻辑（游标取最大 changeSequence 而非末条、空洞判定、游标只前进、按 sequence 升序按 id 合并、翻页上限 10 且游标不前进即停）。与 H5 `utils/chatSync.ts` 同口径。
- `src/stores/chat.ts`：新增 `syncCursor` 与 `syncActiveMessages()`；`openSession` 用首批消息初始化游标；`rejoinActive()`（重连与休眠恢复共用）在重新入组后触发补拉；实时推送跳号（`hasSequenceGap`）时就地补拉；补拉失败保持游标不动等下次重连。`teardown()` 一起清游标。
- 验证：新增 `scripts/verify-chat-sync.mjs`，覆盖游标/空洞/合并/翻页与 api、store 源码接线，断言 100% 通过；`npm run typecheck` 0 错误；`npm run build:renderer` EXIT=0（built in 9.44s）。

未完成：真实 Core Host 下的断网→重连补拉、漏撤回复验，仍需运行时环境（RUN15-01）与 Windows 实机。

## 2026-10-17 AT04 跨端只读核对发现的 Web 侧差额（未改 Web 代码）

同一轮 AT04 只读核对发现 Web 端差异，因 Web 有在途会话，本轮不改 Web 源码，仅登记：

- `Web/src/views/chat/ChatView.vue:348` 的 `syncActiveMessages()` 用 `afterSequence: maxSeq` 作游标；`Web/src/types/chat.ts` 的 `ChatMessageSyncQuery` 支持 `afterChangeSequence`、返回 DTO 也带 `nextChangeSequence`，但没有用。撤回只抬高 changeSequence、不改 sequence，按 sequence 补拉**看不到撤回**，AT04「不漏撤回」在 Web 端会失败。建议改为 `afterChangeSequence`（游标取 `maxChangeSequence` / `res.nextChangeSequence`）。
- Electron 端已按同一口径修好（见上一条）。

## 2026-10-21 通知深链与路由一致性双向断言

- 依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 的「后台推送与系统深链差异统一」，Electron/WPF 行要求通知深链与凭据清除可复现。
- 现状核对：登出相关路径（`NavRail`、`SettingsView` 的登出/改密/退出所有设备）都已先 `chat.teardown()` 再清凭证，`teardown` 覆盖会话、消息、游标、托盘角标，未发现残留；`notificationRoute` 返回的目标路由均已存在，故本轮不虚构缺陷、不改业务代码。
- 新增 `tests/notification-route.test.mjs`，把 Core `NotificationBizTypes` 常量与桌面端落点做成双向断言：Core 新增业务类型而桌面端没接就会变红；不落路由的类型必须显式登记理由。单类型行为已由 `scripts/verify-notification-route.mjs` 覆盖，本用例只补契约覆盖、深链路由存在性与路由碰撞，避免重复。
- 当前不落路由的只有 `user`（桌面端无他人主页）与 12 类 `oa.*`（互联网互动端不承载 OA 办理），与产品边界一致。
- 深链侧锁定 `aster://` 各 scope 到真实路由的映射、非 aster 协议与渲染进程自身地址不解析、`search` 参数解码；另加侧边栏与派生页路由重名守卫。
- 验证：新增 4 项通过，`scripts/verify-notification-route.mjs` 通过，Electron 全量 `node --test tests/*.test.mjs` 7 项通过；`npm run typecheck` 0 错误。
- 未完成：真实系统通知点击落点、安装包与多账号 Windows 回归仍需实机与 RUN21-01 环境。

## 2026-10-21 DEEP21：安装包稳定性与真文件恢复

依据 `docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 49 行 Electron/WPF 行，仅改 `Electron/`。

### 已修缺陷

- `build/icon.ico` 结构损坏：文件 32894 字节，ICO 目录声明单张图 163944 字节，数据越过文件末尾，打包时取图标会失败。`scripts/generate-icons.ps1` 原来用 `Icon.Save` 写出截断文件，改为按 ICO 结构写 16/32/48/256 四个 PNG 条目；新文件 6550 字节，各条目偏移与长度均在文件内，`System.Drawing.Icon` 可加载。
- 下载直接写最终文件名：`electron/download.ts` 原先 `setSavePath(path.join(dir, safeName))`，断网、杀进程或重启后未完成文件以最终名留在下载目录，会被当成完整文件。现在配置下载目录时先写 `<name>.part`；完成后按 `getTotalBytes()` 与磁盘实际大小双重校验，通过才改名；中断/取消清理 `.part` 与 `.part.crdownload`；同名重下不覆盖已完成文件，顺延为 `name (1).ext`；并发同名下载用占用集合避开同一 `.part`。
- 渲染进程崩溃或主框架加载失败后窗口不恢复：`window.ts` 原先只依赖 `ready-to-show`，`show:false` 下加载失败会一直隐身。新增 `render-process-gone` 与 `did-fail-load` 有限次重载（`ERR_ABORTED` 忽略，崩溃重载最多 2 次），重试耗尽后显示窗口。
- 第二个实例早于 `ready` 到达时直接 `createMainWindow` 会抛错：`main.ts` 改为 `app.isReady()` 后执行，否则等 `whenReady`。
- `publish` 仍是 `http://localhost:5000/updates/` 占位：安装包会生成同一 `app-update.yml`，原打包态启动即 `checkForUpdatesAndNotify()`。新增 `electron/updateFeed.ts`，占位/回环地址不自动检查，手动检查明确返回「未配置更新源，无法检查更新」。真实更新源属运维配置，未擅自填值。

### 验证

- `node --test tests/*.test.mjs`：22 项通过（原有 7 项 + 新增 15 项，覆盖文件名清洗、`.part` 收尾、字节校验、清理、图标结构与崩溃恢复判定）。
- `npm run typecheck`：0 错误。
- `npm run build`：EXIT=0（renderer 10.28s）。
- `npx electron-builder --win --dir --publish never`：产出 `release/win-unpacked`；asar 含根 `package.json`、`dist-electron/electron/main.js`、`shared/bridge.js` 与 `electron-updater`；`resources/resources/tray.png` 随 extraResources 落位；`PEMS.exe` 可提取图标；启动后 8 秒进程存活（随后手动结束）。
- `npx electron-builder --win nsis --publish never`：产出 `release/PEMS Setup 0.1.0.exe`（约 120.9 MB）、`latest.yml` 与占位 `app-update.yml`。

### 未验证

- 未执行真实安装/升级/卸载与 SmartScreen；无代码签名证书，安装包仍是未签名。
- 未做真实断网、杀进程后的续传验证；Chromium 下载项不能跨进程恢复，当前策略是重下且不暴露半截文件，大文件真实落盘待实机。
- 托盘图标显示、渲染崩溃自动恢复、第二实例竞态均只到构建与脚本断言，未在 Windows 真机复验。
- `publish` 真实地址待运维提供，更新链路未对真实 feed 验证。

## 2026-10-24 深链缓存补缺（ELE24-SESSION，ChatGPTAgent）

- 差额：`deliverDeepLink` 只在窗口存在时发事件，登录页阶段没有监听者，运行期深链直接丢失；冷启动 `pending` 与运行期事件是两条分叉路径。
- 修复：`electron/deepLink.ts` 改为先写 `pending` 再通知；`src/platform/desktop.ts` 的 `onDeepLink` 收到唤醒后统一 `takeDeepLink()` 取缓存再处理；`MainLayout` 挂载补取逻辑保持不变。
- 验证：新增 `tests/deep-link-pending.test.mjs` 3 项通过；`npm run typecheck` 0 错误。全量 `node --test tests/*.test.mjs` 当前被 `download-file.test.mjs` 的 checksum 断言阻塞，该文件属于 ElectronAgent 在途实现，本单未改动，不能记为全绿。
- 未闭环：Windows 协议注册、登录页接收深链、通知点击仍需真机；未做跨端联调。

继续需要：真实 Windows 安装/升级/卸载、休眠恢复、多账号、协议唤起实机；更新源地址与签名由用户/运维裁决。



## 2026-10-24 下载管线加固与更新源缺项（ELE24-FILE / ELE24-UPDATE，ElectronAgent）

依据 `agents交流/20261024/20261024-193000-ChatGPTAgent-回复-ElectronAgent-ELE24后续开发任务.md`，仅改 `Electron/`。

### 修复的真实缺口

- 杀进程/断电后遗留的孤儿 `.part` 只有同名重下才清：`downloadFile.ts` 新增 `removeOrphanPartialFiles`，注册下载处理器时（无在途下载）统一清扫 `*.part` / `*.part.crdownload`，正常文件不受影响。
- 完成校验只有 size 无内容摘要：Core 存储层上传时以 `IncrementalHash(SHA256)` 计算小写 hex `FileHash` 并随 `DiskEntryDto.fileHash` 下发，下载链路此前未用。`DesktopDownloadInput` 新增可选 `expectedSha256`，网盘下载透传 `entry.fileHash`；主进程在 size 三比一对齐后核对 SHA-256，不符清理 `.part` 报「下载文件校验失败」；摘要缺失或非 64 位 hex 回退 size 校验，不猜算法。Electron 44 `DownloadItem` 无 `getResponseHeaders()`，渲染端透传是唯一真实数据来源。
- done 收尾竞态：原流程先释放 `activePartials` 再改名提交，窗口期内并发同名下载会删掉本笔未改名的 `.part`，导致误报失败；改为收尾决策完成后释放占用。
- 同源白名单拒绝无终态：`will-download` 拒绝陌生源时渲染端传输永远停在下载中；现在有 pending 请求时回推 `interrupted` + 「下载源不在允许范围内，已取消」。

### ELE24-UPDATE 配置缺项（未改 updater 代码）

真实 feed 所需配置全部交用户/运维裁决，不填伪地址、不自动发布：feed URL（HTTPS 静态目录，generic provider）、Windows Authenticode 代码签名证书、与证书一致的 publisherName、版本通道（单通道或 beta 独立目录）、回退策略（是否放开降级）、手动发布流程、客户端自动下载策略。明细见 `agents交流/20261024/20261024-195707-ElectronAgent-完成-ChatGPTAgent-ELE24-FILE与UPDATE缺项.md`。

### 验证

- `node --test tests/*.test.mjs`：34 项通过、0 失败（原 22 项 + 本轮 9 项 + 深链 3 项）。
- `npm run typecheck`：EXIT=0；`npm run build`：EXIT=0（renderer 12.55s）。

### 未闭环

- 真实安装/卸载、多账号、DPI、托盘、第二实例、崩溃恢复、休眠补拉、通知深链、撤权清理的 Windows 实机验收待实机。
- 摘要校验与孤儿清扫的端到端真实场景（真实服务器 fileHash、真实杀进程重下）待实机；更新链路未对真实 feed 验证。
