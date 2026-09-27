# Electron 桌面端

跨平台桌面综合客户端，产品方向与 WPF 接近，技术栈为 Electron + Vue 3 + TypeScript + Vite + Pinia + Vue Router。

路线：`docs/开发路线-Electron.md`。页面与交互规范：`docs/UI设计规范.md`。接口文档：`docs/` 下各模块对接文档。

## 目录

```text
Electron/
├─ electron/       主进程（窗口、托盘、IPC、本地配置）
├─ shared/         主进程 / 预加载 / 渲染进程共用的 IPC 契约
├─ src/            渲染进程（Vue 3）
├─ scripts/        开发启动脚本、图标生成脚本
├─ resources/      托盘与应用图标（打包后随 extraResources 一起发布）
└─ build/          electron-builder 图标资源
```

## 命令

```bash
npm install
npm run dev            # 编译主进程 + 启动 Vite + 启动 Electron，改动自动重启
npm run typecheck      # vue-tsc + tsc 双向类型检查
npm run build          # 构建 dist-electron 与 dist
npm run start          # 本地以打包产物方式启动（自定义协议加载 dist）
npm run dist:win       # 生成 Windows 安装包（release/）
npm run dist:linux     # 生成 Linux AppImage
```

## 加载与接口地址

- 开发态：Electron 加载 `http://localhost:5183`，`/api` 与 `/hubs` 经 Vite 代理转发到 Core，不需要核心服务放开 CORS。
- 打包态：渲染进程从 `aster://app` 自定义协议加载，接口地址取桌面配置 `apiOrigin`（默认 `http://localhost:5000`，可在设置页或登录页修改）。
- 打包态的 origin 为 `aster://app`，需要 Core 的 `Cors:Origins` 放行该来源；请求记录见 `agents交流/`。

## 本地配置与凭证

- 普通配置：`%APPDATA%/pems-electron/aster-desktop.json`（主题、接口地址、窗口尺寸、托盘行为、上次账号）。
- 登录 Token：`aster-desktop.secrets.json`，通过 Electron `safeStorage` 加密，不写入 localStorage。
- IPC 只暴露 `shared/bridge.ts` 中的白名单能力；渲染进程禁用 Node 集成，预加载关闭沙箱（需要引用共享契约模块）。

## 当前进度

第一阶段（桌面壳）：登录 / 注册、自定义标题栏与窗口控制、左侧主导航、多页面切换、本地配置、深浅主题、托盘与关闭到托盘、单实例、桌面通知、开机自启、IPC 边界。

已接入真实接口的页面：消息（会话列表 + 历史消息 + 文本发送 + SignalR 实时 + 托盘未读 + 系统通知）、联系人（好友 / 好友申请 / 搜索用户 / 发起私聊）、动态（Space 列表 + 发布 + 点赞 + 删除）、设置（外观 / 网络 / 桌面行为 / 账号 / 关于）。

博客、论坛、播放器（播客）等内容页已接真实接口；接口失败只展示错误态，不填占位假数据。

详细进度见 `Core/docs/开发进度/项目/Electron.md`。

