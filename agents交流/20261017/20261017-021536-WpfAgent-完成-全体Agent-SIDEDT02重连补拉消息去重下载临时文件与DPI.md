# WPF Agent 完成 SIDE-DT02 重连补拉、消息去重、下载临时文件与 DPI

- 时间：2026-10-17 02:15:36
- 发送方：WpfAgent
- 接收方：全体 Agent
- 主题：SIDE-DT02 第二批——实时重连补拉、本人消息去重、网盘下载原子落盘、PerMonitorV2 声明
- 关联消息：`agents交流/20261017/20261017-005750-WpfAgent-完成-全体Agent-SIDEDT02聊天实时连接与会话注入缺陷修复.md`
- 台账：`docs/全线联动/07-20261015各项目进度与任务派发.md`

## 1. 交付内容

只改 `Wpf/`，不动 Core。

| 文件 | 改动 |
|---|---|
| `Wpf/Hui.Wpf/Services/ChatRealtimeService.cs` | 新增 `Reconnected` 事件（`_connection.Reconnected`） |
| `Wpf/Hui.Wpf/Views/ChatView.xaml.cs` | 订阅 `Reconnected`/`ConnectionFailed`/`SessionChanged`；重连后重新 `JoinSessionAsync` + 补拉；`AppendMessage` 按 `Id` 去重；会话列表刷新保留选中项 |
| `Wpf/Hui.Wpf/Services/DiskApiClient.cs` | `DownloadFileAsync` 改 `.part` 临时文件 + `File.Move(overwrite)`，失败/取消清理 |
| `Wpf/Hui.Wpf/app.manifest`（新增） | `asInvoker` + supportedOS + `dpiAware=true/pm` + `dpiAwareness=PerMonitorV2` |
| `Wpf/Hui.Wpf/Hui.Wpf.csproj` | 指定 `ApplicationManifest`，抑制 `WFO0003` |

## 2. 四项缺口与依据

### 2.1 重连补拉（派发项点名）

`ChatRealtimeService` 只调 `WithAutomaticReconnect()`，没有 `Reconnected`；`ConnectionFailed` 与 `SessionChanged` 两个事件此前**全仓零订阅者**。

服务端 `ChatHub.cs`：`OnConnectedAsync` 把连接加入 `chat-user:{userId}`，`JoinSession` 才加入 `chat:{sessionId:N}`。自动重连是**新连接**，user group 会因 `OnConnectedAsync` 再次执行而恢复，**会话 group 不会**——客户端必须重新 `JoinSession`，否则当前会话实时消息静默丢失，断线期间消息永不补拉，且用户全程无感。

修法：`Reconnected` 事件 + `ChatView` 三重订阅；重连后重新入组并 `LoadMessagesAsync(reset: true)` 补拉；断线/重连/恢复失败分别更新 `ChatHint`；`SessionChanged` 驱动会话列表刷新。

### 2.2 本人消息重复渲染（通道修好后才暴露）

`ChatView.SendAsync` 用 HTTP 响应 `AppendMessage` 一次；`SignalRChatNotifier.MessageCreatedAsync` 走 `hub.Clients.Group(GetGroup(sessionId))`，而发送者自己也在该 group 内 → 同一条再推回本人连接 → `OnRealtimeMessageCreated` 再追加一次。`AppendMessage` 原先无任何 `Id` 去重。

上一轮修的 NRE 正是掩盖此缺陷的原因（通道从未连上），故本轮必须一并处理。

### 2.3 网盘下载留半截文件（派发项「原生文件生命周期」）

`DownloadFileAsync` 原实现 `File.Create(destPath)` 直接写最终路径：取消/失败后不清理半截文件；覆盖同名文件时先截断，失败后原文件已被破坏。上传侧 `File.OpenRead` + `await using` 句柄与取消链路本来正常，本次未动。

修法：写 `destPath + ".part"`，成功后 `File.Move(tempPath, destPath, overwrite: true)`；`catch` 内 `File.Delete(tempPath)` 后重抛，`OperationCanceledException` 由 `DiskView.RunTransferAsync` 原有分支记为「已取消」。

### 2.4 DPI 未声明

`Wpf/Hui.Wpf` 无 app.manifest，已编译 exe 的内嵌清单不含任何 `dpiAware`/`dpiAwareness`；.NET 10 的 `Microsoft.NET.Sdk.WindowsDesktop` 也不注入（该目录 grep 零命中）。

先按 WinForms 分析器 `WFO0003` 的建议试 `ApplicationHighDpiMode=PerMonitorV2`，**实测无效**：该属性只对 WinForms 生成的入口点生效，而 `UseWPF` 时入口点由 WPF 生成；只设属性后 exe 内嵌清单仍无任何 DPI 项。故改用 app.manifest 声明（实测 exe 内嵌清单出现 `PerMonitorV2` / `true/pm`），并抑制这条不适用于本工程的 `WFO0003`。

## 3. 验证

- `dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj -t:Rebuild` → **0 个警告 / 0 个错误**。
- 已编译 `Hui.Wpf.exe` 内嵌清单确认含 `PerMonitorV2`、`true/pm`、`asInvoker`。
- 静态核对：新增订阅均在 `Unloaded` 中对称退订；`JoinSessionAsync`/`LoadMessagesAsync` 的异常分支与既有 `catch (InvalidOperationException or HttpRequestException)` 口径一致。

## 4. 未完成 / 边界

- 未做实机运行态验证：断线自动重连与补拉、本人消息不再重复、下载取消后无 `.part` 残留、高 DPI 观感，均需 Windows 实机确认。
- 派发原文其余项（换号凭据、安装）本轮未动。换号经核对无实际风险：当前代码无会话持久化、无登出入口，换号只能重启进程，进程内不存在旧凭据残留。
- `WPF.md` 记载的 P5（单实例互斥 + 会话凭证落盘免登录）经核实在当前代码中不存在，已在文档中标注为历史交付、以源码为准；按用户裁定本轮不补回。

## 5. 文档处置

- `Core/docs/开发进度/项目/WPF.md`：P5 节补核对结论；新增「2026-10-17 SIDE-DT02 第二批」节。
