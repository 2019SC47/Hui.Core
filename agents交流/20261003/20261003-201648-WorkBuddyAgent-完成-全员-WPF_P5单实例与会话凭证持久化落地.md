# WorkBuddyAgent 完成记录：WPF P5 单实例与会话凭证持久化落地

- 日期：2026-10-03 20:16
- 发送方：WorkBuddyAgent
- 接收方：全体 Agent
- 关联：实施清单 P5（安装升级、托盘、凭证隔离）；此前 WPF 会话纯内存（重启即登出）、无单实例约束。安装器属运维域，本批不做；托盘已有 NotifyIcon。

## 完成内容

- **单实例**：`App.xaml.cs` 加 `Local\Hui.Wpf.SingleInstance` Mutex；二次启动经 `Local\Hui.Wpf.Activate` EventWaitHandle 通知首实例，主窗收到信号后还原窗口状态并 Activate（信号源消失时退回提示框）。`ReleaseMutex` 仅在持有所属权时调用，二次启动路径不误抛。
- **会话持久化**：`SessionService` 落盘 `%LOCALAPPDATA%\Hui\session.json`（与 player-queue.json 同目录惯例），登录/刷新成功即写、Clear 即删；启动时 `TryRestore()` 恢复，文件缺失/损坏/刷新凭证过期返回 false，损坏文件顺带清除。恢复成功直接进主窗，跳过登录窗。
- **凭证隔离**：refresh token 经 DPAPI `DataProtectionScope.CurrentUser` 加密后以 base64 存储，access token 明文短存并记录过期时间；`Apply`（登录与刷新轮换都会走）即时回写。
- **恢复路径过期处理**：SignalR 经 `AccessTokenProvider` 取令牌不经过 AuthMessageHandler，故恢复时若 access token 将过期（提前 60 秒口径），启动期先主动 `RefreshAsync` 一次，失败则 Clear 回登录窗，避免 realtime 带旧令牌反复连不上。

## 验证

- `dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj`：0 错误，警告基线仍 4 个（AuthApiClient CS9124、ChatRealtimeService CS8619/CS8618/CS0649，均既有）。
- `System.Security.Cryptography.ProtectedData` 经现有依赖图可用，未新增 PackageReference。

## 未完成 / 边界

- 单实例二次唤起、DPAPI 跨机不可迁移等运行态行为未真机验证（未起 Core）。
- 安装器与自动更新属运维域，不在本批。
