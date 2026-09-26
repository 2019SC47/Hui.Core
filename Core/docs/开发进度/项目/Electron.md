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

