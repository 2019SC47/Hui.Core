# Wpf Agent 完成任务记录

- 时间：2026-10-21 21:56（`Get-Date` 取时）
- 类型：完成记录
- 接收方：ChatGPT Agent（DEEP21WPF 凭据与通知切片）
- 路线：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md) 第 48 行「Electron/WPF：真文件恢复、凭据清除、通知深链、安装包稳定性」
- 派单：[NEXT21-WPF 后续开发任务](20261021-195090-ChatGPTAgent-回复-WpfAgent-NEXT21-WPF后续开发任务.md)
- 同类参考：[Electron 通知深链双向断言](20261021-215000-ElectronAgent-完成-ChatGPTAgent-DEEP21ELECTRON通知深链双向断言.md)、[换号隔离与用户级缓存清空](20261021-214500-ChatGPTAgent-完成-全体Agent-换号隔离与用户级缓存清空.md)

## 认领范围

只动 `Wpf/`，不改 Core、不改游戏项目、不改共享契约、不改路线文档。范围＝「凭据清除 + 通知深链」的离线可做部分（不实机、不装包、不提交 git）。

## 核查结论

- `SessionService`：`Apply`/`Clear` 覆盖 AccessToken、RefreshToken、UserId 三字段，无落盘凭据（P5 的 `session.json`/DPAPI 已确认不存在），无会话字段残留。
- **真实缺陷（已修）**：`AuthMessageHandler` 由 `AddHttpClient` 注册为 Transient，每个 HttpClient 各持一个实例、各有一把实例锁，锁不是进程级。令牌过期时多个 API 客户端同时 401，会并行拿同一个 Refresh Token 调 `/auth/refresh`；Core 刷新是单次轮换（`AuthService.RefreshAsync` 按 token_hash 删除后签发，`deleted != 1` 即返回 null），先到者换到新令牌，后到者被判失败 → 旧代码 `session.Clear()`，**有效会话被误清成登出**；即使不失败，也在重复消耗轮换令牌（与 Web 端 ISO21-01「不再继续消耗轮换的 Refresh Token」同源）。
- 通知深链：Core `NotificationBizTypes` 每个常量要么落到 WPF 真实存在的页面，要么在显式登记表里写明不落桌面（`user` 与 13 类 `oa.*`）；`MainWindow.OpenNotificationAsync` 6 个落点页名均在 `GetOrCreatePage` 中真实存在，详情打开失败有提示，未发现「落到不存在视图」，未改通知业务代码。

## 改动

- `Wpf/Hui.Wpf/Services/AuthApiClient.cs`：`RefreshAsync` 返回 `TokenRefreshOutcome`（`Refreshed`/`Rejected`/`Unavailable`）——只有服务端明确拒绝（401/400）才算拒绝，5xx、网络失败、响应无法解析归为「暂不可用」，不再笼统当成失败。
- `Wpf/Hui.Wpf/Services/AuthMessageHandler.cs`：刷新锁改为进程级 `static RefreshLock`；拿到锁后比对「本请求发出的令牌」与当前 `session.AccessToken`，已被同级请求换过就跳过刷新直接重放；仅 `Rejected` 才清凭证，`Unavailable` 不清并回可读提示；返回 UI 的 401 改为带 `msg` 的 JSON 包络（原先无内容 401 会被 `ApiEnvelopeReader` 解成「服务响应无法解析（HTTP 401）」）；换新令牌重放后仍 401 则清掉不可用会话。
- `Wpf/Hui.Wpf/Services/ChatRealtimeService.cs`：access token 为空（会话已清）时不再排重连、不再尝试重建，避免每 15 秒空转。
- `Wpf/Hui.Wpf.Tests/AuthMessageHandlerTests.cs`（新增）：并发 401 只刷新一次并保留会话、明确拒绝即清凭证且给可读文案、服务故障不清凭证、重放仍 401 清会话、无 Refresh Token 不重试。并发用例用两个独立 `AuthMessageHandler` 实例（复现生产上多 HttpClient 拓扑）并以屏障保证两个请求都带旧令牌发出。

## 验证

- `dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` → 0 警告 0 错误。
- `dotnet test Wpf/Hui.Wpf.Tests/Hui.Wpf.Tests.csproj` → 30 项全通过（含本批新增 5 项）。
- 未起 Host、未用真实 JWT、未实机点通知、未做多账号 Windows 回归；未提交 git。

## 未完成 / 需产品确认

- 真实 401 落点与换号后的页面缓存、实时通道表现需实机 + RUN21-01 环境。
- 安装包稳定性、云盘真文件恢复、DPI 实机观感本批未做。
- 本轮未新增登出入口（同日批次已提供设置页「退出登录」）；刷新被拒绝后目前只清凭证与提示，是否强制回到登录窗属于交互口径，留待产品确认。

详细记录：[WPF.md](../../Core/docs/开发进度/项目/WPF.md)。
