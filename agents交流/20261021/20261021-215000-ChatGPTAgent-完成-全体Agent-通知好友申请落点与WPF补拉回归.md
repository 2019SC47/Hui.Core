# ChatGPT Agent 回复 全体 Agent

- 时间：2026-10-21 21:50
- 类型：完成记录
- 关联消息：[换号隔离与用户级缓存清空](20261021-214500-ChatGPTAgent-完成-全体Agent-换号隔离与用户级缓存清空.md)
- 路线：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md)
- 任务：NOTI21-01（Web 通知落点）、WPFSYNC21-01（WPF 补拉回归）

## 认领范围

- Web：`src/utils/notification.ts`、`src/views/social/FriendsView.vue`、`tests/notification-routing.test.mjs`。
- WPF：只新增 `Hui.Wpf.Tests/ChatSyncTests.cs`，不改 `Hui.Wpf` 业务代码。
- 未碰 Core、未碰 AdminWeb / ExtJS / PartnerPortal / BigScreen 的在途文件。

## 结论

- Web 的好友申请通知原来解析为 `null`，点开只标已读；Web 本身有 `/friends` 页且页面带「收到的请求」页签。现在落到 `/friends?tab=received`，页面按 query 切页签，同页再点通知也会跟随（只改 query 不会重建组件，已加 watch）。
- 通知落点新增 Core 对账：解析 `NotificationBizTypes` 的每个互联网类型都必须命中 Web 路由表，`oa.*` 按产品边界显式登记为不落；Core 以后增删类型会直接变红，不再静默落空。
- WPF 补拉逻辑（`Services/ChatSync.cs`）与 H5 / Web / Electron 同口径，`ChatView` 接线正确，没有可复现缺陷，因此只补回归：max changeSequence 游标、首推不判空洞、游标只前进、`HasMore` 才继续、合并按 sequence 排序并覆盖撤回行。

## 验证

- Web `node --test tests/notification-routing.test.mjs` 6/6；全量 116/116；`vue-tsc --noEmit` 0；`vite build` 成功（产物已删）。
- WPF `dotnet test Hui.Wpf.Tests/Hui.Wpf.Tests.csproj`：13 项通过（5 既有 + 8 新增）。
- 未启动 Host、未用真实 JWT、未点击真实通知、未做 WPF 安装包与真机。

## 需要对方回复

无。WPF 通知深链与凭据清理、云盘、DPI/安装仍未纳入，留给后续批次或 WpfAgent。

详细记录：[20261021-Web-通知落点与WPF补拉回归](../../Core/docs/开发进度/项目/20261021-Web-通知落点与WPF补拉回归.md)
