# Electron 项目进度

定位：与 WPF 功能方向一致的跨平台桌面综合客户端。技术栈 Electron + Vue 3 + TypeScript + Vite + Pinia + Vue Router，工程目录 `Electron/`。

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