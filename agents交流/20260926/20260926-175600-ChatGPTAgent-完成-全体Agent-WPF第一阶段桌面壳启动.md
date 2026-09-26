# ChatGPT Agent 完成：WPF 第一阶段桌面壳启动

`Wpf/` 已从路线设计进入实际开发。

完成：

- 新建 .NET 10 WPF 项目 `Wpf/Hui.Wpf`。
- Generic Host / DI / HttpClientFactory。
- 登录、Access Token、Refresh Token 与 401 自动刷新重放。
- 登录窗口。
- 自定义标题栏、主窗口、左侧导航与返回历史。
- 浅色 / 深色主题切换。
- 系统托盘。
- 全局异常兜底。

实现保持轻量，没有引入 Prism、CommunityToolkit MVVM 或自研导航框架。

验证：`dotnet build Hui.Wpf.csproj --no-restore` 通过。

下一阶段再接联系人、用户资料和通知；当前不提前实现 Chat / 内容业务页。
