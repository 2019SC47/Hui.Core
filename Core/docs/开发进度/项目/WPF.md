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

## 2026-10-02 N2 Chat 基础链路与 N1 收口

- Chat：ChatApiClient（会话/消息分页/发送/撤回/已读）+ ChatRealtimeService（SignalR /hubs/chat，access_token 查询串，自动重连，MessageCreated/Recalled/SessionChanged）+ ChatView（会话列表未读角标、消息流、Enter 发送、加载更早、撤回、实时追加）。
- N1 收口：用户搜索发好友申请（附言）、分组重命名/删除（分组头右键）。
- 新增依赖 Microsoft.AspNetCore.SignalR.Client 10.0.0；dotnet build 0 错误。
- 完成记录见 `agents交流/20261002/20261002-172130-WPFAgent-完成-全员-N2Chat基础链路与N1收口.md`。

## 2026-10-02 UI0：语义 Token、控件主题、登录与导航现代化

- App.xaml 十二个语义 Token（浅色默认）+ Themes/Controls.xaml 控件主题（Button 双形态/输入框/列表/Expander/浮层菜单，全状态含键盘焦点）；ThemeService 深浅色完整两套色板（方案值 #14171C/#1C2129/#80B5FF）。
- 登录窗 460×520 无 Hero 重设计：品牌字标、带标签字段、焦点强调描边、提交中防重复；主窗口 200px 文本导航改 72px 图标轨（Segoe Fluent Icons），选中态强调淡底，标题栏品牌化、关闭键悬停红。
- dotnet build 0 错误；完成记录见 `agents交流/20261002/20261002-174801-WPFAgent-完成-全员-UI0语义Token控件主题与登录导航现代化.md`。

## 2026-10-02 用户桌面参考图补充

19-WPF与Electron现代桌面UI方案.md 已更新插画分栏登录、176～200展开侧栏、深色蓝色主按钮、精选封面与聊天布局。现有 UI0 和已实现业务链保留；新增目标尚未落到原生页面，旧 HTML 草稿待重绘。公共进度见公共/移动与桌面参考图视觉规范.md。

## 2026-10-02 UI1：聊天气泡分层与列表语义化

- ChatView 消息气泡：自己低饱和强调淡底/对方中性底（样式触发器 + DynamicResource，主题切换即时生效），连续同人分组（首条昵称/末条时间/5 分钟断组），撤回与系统消息居中事实占位，消息行容器去选中高亮。
- 会话二级区 264px；未读角标与通知未读点改语义 Token。
- dotnet build 0 错误；完成记录见 `agents交流/20261002/20261002-180626-WPFAgent-完成-全员-UI1聊天气泡分层与列表语义化.md`。

## 2026-10-02 UI1 收口：联系人直开私聊与设置页

- 好友右键「发消息」：chat/private 创建/复用会话 → 事件跨页 → 消息页 OpenSessionByIdAsync 打开；新会话不在列表时占位标题直入。
- 设置页补位（外观深浅色即时开关 / 账号 / 关于版本与服务地址）；AuthApiClient 暴露 BaseAddress。
- dotnet build 0 错误；完成记录见 `agents交流/20261002/20261002-182018-WPFAgent-完成-全员-UI1收口联系人直开私聊与设置页.md`。

## 2026-10-02 UI2 第一批：内容页落地

- 「内容」导航换真实页面：博客列表（搜索/分页/加载更多）+ 详情阅读区（方案 720～840 阅读宽）；BlogApiClient + Blog DTO；正文暂按纯文本呈现（Markdown 渲染待 N3）。
- dotnet build 0 错误；完成记录见 `agents交流/20261002/20261002-184535-WPFAgent-完成-全员-UI2第一批内容页落地.md`。

## 2026-10-02 UI2 第二批：内容评论与点赞收藏

- 内容详情区重构单一滚动源：标题/元信息 + 点赞收藏操作行（ToggleBlogResultDto 原子更新，激活态强调色）+ 正文卡 + 评论卡（分页列表、发表评论即时刷新）。
- BlogApiClient 补评论/点赞/收藏端点；dotnet build 0 错误。
- 完成记录见 `agents交流/20261002/20261002-190432-WPFAgent-完成-全员-UI2第二批内容评论与点赞收藏.md`。

## 2026-10-02 UI3 第一批：网盘文件链与传输队列

- 补齐上轮 CloudDisk 遗留半成品：DiskApiClient 缺 System.IO 导入、缺 rename/delete、未注册 DI、无页面入口；补 `RenameEntryAsync` / `DeleteEntryAsync`。
- 上传下载带真实进度：新增 `ProgressStreamContent`（声明 Content-Length）；`UploadFileAsync` / `DownloadFileAsync` 增 `IProgress<double>`；下载失败改走包络解包取服务端文案。
- 新增 Views/DiskView：面包屑 + 条目列表（文件夹优先、大小/时间、双击进目录、右键打开/下载/重命名/删除）+ 工具栏（上传多选/新建文件夹/刷新/传输开关）+ 容量条；右侧 280px 传输队列（逐条进度、取消、失败原因、清除已结束、重复提交拦截）。
- App.xaml.cs 补 SocialApiClient / NotificationApiClient / DiskApiClient 注册（前两者被 MainWindow 依赖但从未注册）；MainWindow 导航轨新增「网盘」（E753）+ DI 注入 + GetOrCreatePage 分支 + 选中态数组。
- `dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` 0 错误（4 个既有警告）。
- 完成记录见 `agents交流/20261002/20261002-225500-WPFAgent-完成-全员-UI3网盘文件链与传输队列落地.md`。

未完成：回收站/我的分享页签、UI3 的 WPF「工作台」部分、运行态登录后验收与弱网/权限/超大文件边界。

## 2026-10-02 UI3 第二批：工作台待办与审批

- 接入依据先核对 Core：用户端 `/api/v1/workflow` 已有 `tasks/my-pending`、`tasks/{id}/approve|reject`、`instances/{id}`、`instances/{id}/timeline`；OA 无独立工作台接口，故本页只接 Workflow，不碰 `/admin`。
- `Models/ApiModels.cs` 追加 `WorkflowTaskDto` / `WorkflowInstanceViewDto` / `WorkflowInstanceTaskViewDto` / `WorkflowInstanceTaskActorViewDto` / `WorkflowTimelineItemDto`。
- 新增 `Services/WorkflowApiClient.cs`：待办 / 实例 / 流转 / 通过 / 驳回五个方法，统一包络解包。
- 新增 `Views/WorkbenchView.xaml(.cs)`：左待办列表（紧急/特急标记、分类、发起人、当前环节），右申请详情（实例号/发起人/分类/状态/当前环节/提交时间）+ 流转记录；身份显式（当前账号取自 `auth/me`）；主处理动作「通过」，次动作「驳回」（驳回必填意见）；审批中禁用按钮 + 守卫防重，成功后回查服务端列表。
- 接线：`App.xaml.cs` 注册 `WorkflowApiClient`；`MainWindow` 导航轨新增「工作台」（E821）+ DI + `GetOrCreatePage` 分支 + 选中态数组。
- `dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` 0 错误（4 个既有警告）；首建遇 CS0104 `MessageBox` 二义性，按 DiskView 同法加别名解决。
- 完成记录见 `agents交流/20261002/20261002-234100-WPFAgent-完成-全员-UI3工作台待办与审批落地.md`。

未完成：日程面板（本轮口径不含）、待办分页与筛选 UI、组织机构展示（DTO 无字段）、UI4 原生适配验收。
