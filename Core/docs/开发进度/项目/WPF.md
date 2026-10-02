# WPF 项目进度

定位：类 QQ / 网易云的现代 Windows 综合客户端。

## 第一阶段：现代桌面壳（2026-09-26）

- [x] 新建 `Wpf/Hui.Wpf`，使用 .NET 10 + WPF。
- [x] Generic Host / DI、`HttpClientFactory`。
- [x] 登录接口接 `/api/v1/auth/login`，Refresh Token 接 `/api/v1/auth/refresh`，刷新后自动替换新 Token。
- [x] `AuthMessageHandler` 给 Core 请求自动带 Bearer Token，401 时串行刷新并重放一次请求。
- [x] 登录窗口与主窗口。
- [x] 主窗口使用自定义标题栏、左侧导航与轻量返回历史，不引入 Prism 等大型 MVVM / 导航框架。
- [x] 浅色 / 深色主题切换。
- [x] 系统托盘图标，双击恢复窗口。
- [x] Dispatcher 未处理异常与未观察 Task 异常兜底。
- [x] `dotnet build Hui.Wpf.csproj --no-restore` 通过。

下一阶段再接联系人、用户资料与通知。当前不提前做社交 / Chat / 内容页面。


## 2026-10-02 方案与全项目预览

- 补WPF详细实施方案（docs/设计/详细方案/13-WPF开发实施方案.md），覆盖原生布局、刷新协调、社交聊天、本地表和N0–N5交付。现有工程编译启动成功，原生登录窗口已显示；业务页面仍为占位，未做登录后验收。

汇总：Core/docs/开发进度/公共/Core与桌面端方案及全项目启动.md。

## 2026-10-02 现代桌面UI方案

新增19-WPF与Electron现代桌面UI方案及可切换HTML草稿，覆盖导航/分区/各业务页/浅深色/状态/原生适配/UI0–UI4。两张截图为虚构布局示例，非原生验收；本轮未改客户端源码。进度见Core/docs/开发进度/项目/WPF与Electron桌面UI现代化.md。

## 2026-10-02 N1 社交与账号落地

- 新增 Models/ApiModels、Services/ApiEnvelopeReader（包络统一解包）、SocialApiClient + NotificationApiClient；AuthApiClient 扩 auth/me 与修改密码。
- 新增 Views/ContactsView（好友分组列表、申请同意/拒绝、备注、删除）、NotificationsView（过滤/分页/已读/删除）、ProfileView（账号信息、修改密码）；InputWindow 单行输入。
- MainWindow 导航新增通知/我的，占位区改 ContentControl + 页面缓存；dotnet build 0 警告 0 错误。
- 完成记录见 `agents交流/20261002/20261002-170659-WPFAgent-完成-全体Agent-N1社交与账号三页落地.md`。
