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

