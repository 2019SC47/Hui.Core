# Electron 开发实施方案

> 2026-10-04维护：本文保留工程或平台布局约束；页面操作清单与执行批次统一见[全域检查方案](29-桌面端全域交互与布局检查方案.md)。实现状态以对应项目进度和源码为准。


2026-10-04维护。跨平台桌面综合用户端。现有Main/Preload/Renderer、窗口托盘认证、社区聊天媒体、网盘、Mall/Game已有源码；重点收口真实联调和桌面能力，不把已有页面重新列成从零创建。安装包和更新源仍需验证。

## 工程边界

| 层 | 职责 | 边界 |
|---|---|---|
| Main | 窗口托盘、凭据、白名单文件下载、协议更新 | 不承担订单审批规则，不接受任意路径/进程执行 |
| Preload | shared/bridge.ts类型化能力与解绑函数 | 不暴露ipcRenderer/fs/任意channel/eval |
| Renderer | Vue/Pinia/Router和用户HTTP界面 | nodeIntegration关闭；不明文持久化长期凭据 |
| Shared | IPC输入输出、状态机器码 | 不复制Core Domain，不变成工具杂烩 |

沿用electron/window/store/ipc/download/tray/deepLink/update与scripts/dev.mjs。新增桥接同时实现来源/参数校验、失败状态和订阅释放。两个真实消费者出现后才提取重复服务。

## 布局与模块

基准1280×820，保留现有64px NavRail、TitleBar、CommandPalette与PlayerDock；普通内容频道需要时另加180～208px二级区，不把导航轨改成永久宽侧栏。聊天约264～280px会话列表+消息，成员检查器可折叠。播放时出现64～72px底部播放区；1024px优先折叠检查器。具体平台视觉与业务页面布局见[现代桌面UI方案](19-WPF与Electron现代桌面UI方案.md)。

| 页面族 | 后续功能/优化 |
|---|---|
| 壳设置 | 会话设备、主题/快捷键、免打扰、下载目录、窗口关闭托盘行为 |
| 内容社区 | 收口Blog/Forum/Space、动态推荐搜索、长文草稿和404/403反馈 |
| 社交聊天 | 双账号好友群管理、未读引用撤回附件、重连补历史 |
| Video/Podcast | 队列进度音量续播，隐藏/切页播放策略和退出释放 |
| 网盘传输 | 拖拽剪贴板、选择目录、进度取消重试、分享与本地打开 |
| Mall/Game | 普通/预售订单支付售后、游戏关注；不把后台塞进用户壳 |

## HTTP与IPC设计

HTTP采用已发布用户接口和统一包络；版本按[Core方案](12-Core开发实施方案.md)逐模块确认，不全局替换v1前缀。API origin或账号变化先取消请求/SignalR并隔离缓存，不向任意新地址发送旧凭据。

以下扩展为规划，实施先与现有shared/bridge.ts核对；已有桥接不为改名重写。

| 能力 | 输入输出 | 校验 |
|---|---|---|
| transfer.enqueue | direction,fileId或sourceHandle,targetDirectoryHandle,requestId → taskId | 本地句柄由Main选择生成，不接受Renderer任意绝对路径 |
| transfer.cancel/retry | taskId → state | 本账号任务，重试保留业务幂等ID，退出取消 |
| transfer.list/onChanged | taskId,state,completedBytes,totalBytes?,errorCode? | queued/running/paused/completed/failed/cancelled；订阅返回解绑 |
| file.choose | 限定mode/extensions → 短期句柄/展示名 | 原生dialog；取消是正常结果，服务端再次校验 |
| auth.get/save/clear | 继续现有DesktopAuthTokens | safeStorage可用才持久化秘密，不可用退回内存并说明 |
| update.check/install | 继续现有状态机 | checking/available/progress/downloaded/error；开发态不伪造安装 |
| shell.openExternal | 继续现有URL接口 | 协议与深链路由白名单，禁止任意命令 |

传输事件节流，消息按ID去重，已读位置单调前进，服务端历史为事实源。服务端没有续传能力时明确重传，不显示虚假的恢复成功。

## 本地模型

现有aster-desktop.json白名单偏好和aster-desktop.secrets.json受保护秘密继续使用；增加schemaVersion、原子写入和损坏恢复。缓存范围由API origin+userId构成，日志不输出秘密。

真实离线历史/持久传输需求出现再引入[WPF方案](13-WPF开发实施方案.md)的local_conversation/message/draft/transfer/schema逻辑表；各端物理库独立，不互读凭据或共享SQLite文件。展示缓存可重建，未同步草稿不能随意清除；本地队列不自动执行支付退款审批库存。

## 现有模块优化要求

1. 双账号真实验好友→私聊→群管理→未读撤回；复验匿名/本人/他人访问与失效对象的真实响应。
2. 静态协议路径按目录分隔符判断包含关系，不能仅startsWith(distDir)放行相似前缀目录；IPC核对来源窗口与参数。
3. 凭据保护不可用与本地写入失败有明确策略；下载origin/重定向校验，不能向陌生站点转发Bearer。
4. 关闭到托盘与退出分开；恢复不重复监听，账号切换释放连接、传输、媒体。
5. 发布前核对真实更新源，实际安装启动并验证签名、版本和更新失败恢复；开发占位更新源不能作为可发布证据。

## 执行与验收入口

统一执行[全域检查方案](29-桌面端全域交互与布局检查方案.md)的DUI-A0–A6批次与逐页D1–D10检查，不再维护第二套批次编号。功能依赖见对应项目开发路线；完成结论写入项目进度，附真实平台、角色、操作、布局和失败恢复证据。
