# WPF 项目进度

定位：类 QQ / 网易云的现代 Windows 综合客户端。

## 2026-10-21 退出登录后换号

设置页「退出登录」会先确认，再调用 `POST /api/v1/auth/logout` 撤销当前刷新令牌。服务端 5xx、断网或超时仍然清掉本机 AccessToken、RefreshToken、UserId。聊天连接停止后续重连，停失败就丢掉 Hub，避免下一个账号复用。播放队列清空并写回空快照。主窗口改为每次登录新建，并改成显式退出，避免最后一个窗口关掉时进程直接结束、换号失败。关窗口但未点退出登录，不撤销令牌，进程结束。

通知业务类型仍按 Core `NotificationBizTypes` 双向锁定：blog、forum-topic、video 打开详情，space-post 与 friend-request 只进列表，user 与 13 个 `oa.*` 留在通知页。并发刷新用例改为两个 `AuthMessageHandler` 实例，才能覆盖「每个 HttpClient 一把实例锁」的误清会话。

`dotnet test Wpf/Hui.Wpf.Tests/Hui.Wpf.Tests.csproj` 26 项通过。未打开 WPF 窗口，未起 Host，未用真实 JWT。未做退出所有设备、安装包和云盘真文件恢复。

## 2026-10-21 DEEP21WPF：凭据清除与通知深链核查

按 10 号路线「Electron/WPF：真文件恢复、凭据清除、通知深链、安装包稳定性」做 WPF 离线可做部分。

- 核查 `SessionService`：`Apply`/`Clear` 三字段（AccessToken、RefreshToken、UserId）成对且无落盘（P5 的 session.json 已确认不存在），未发现字段残留。
- **真实缺陷（已修）**：`AuthMessageHandler` 按 `AddHttpClient` 注册为 Transient，每个 HttpClient 各持一个实例与一把 `_refreshLock`，锁不是进程级。令牌过期时多个客户端同时 401 会**并行**用同一个 Refresh Token 调 `/auth/refresh`；Core 的刷新是单次轮换（`AuthService.RefreshAsync` 先按 token_hash 删除再签发，`deleted != 1` 即失败），于是先到者换到新令牌，后到者被判失败 → `session.Clear()`，**有效会话被误清成登出**。
- 修法：刷新锁改为进程级（`AuthMessageHandler.RefreshLock`），并在拿到锁后比对「本请求发出的令牌」与当前 `session.AccessToken`，已被别的请求换过就跳过刷新直接重放；并发 401 只消耗一次轮换令牌。
- 顺带把刷新失败拆成三类：服务端明确拒绝（401/400）才清本地凭证；5xx / 网络 / 解析失败归为「暂不可用」，**不清凭证**，避免服务抖一下就登出。返回给 UI 的 401 改为带 `msg` 的 JSON 包络（原先是无内容 401，被 `ApiEnvelopeReader` 解成「服务响应无法解析（HTTP 401）」这种看不懂的提示）。换新令牌重放后仍 401，说明会话已不可用，再清一次。
- `ChatRealtimeService`：会话已清空（access token 为空）时不再排重连，避免每 15 秒拿空令牌空转。
- **通知深链核查（无缺陷，未改业务代码）**：Core `NotificationBizTypes` 每个常量要么落到 WPF 已有页面（blog/forum-topic/space-post/video/friend-request），要么在显式登记表里写明不落桌面（user 与 13 类 oa.*，符合互联网端不承载 OA 的边界）；`MainWindow.OpenNotificationAsync` 的 6 个落点页名都在 `GetOrCreatePage` 中真实存在，详情打开失败有错误提示，未出现「落到不存在视图」。当日已有 `NotificationBizTypeCoverageTests` 对 Core 常量做双向断言，本轮不重复。
- 验证：`dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` 0 警告 0 错误；`dotnet test Wpf/Hui.Wpf.Tests/Hui.Wpf.Tests.csproj` 30 项全通过（新增 `AuthMessageHandlerTests` 5 项：并发 401 只刷新一次、拒绝即清并提供可读文案、服务故障不清凭证、重放仍 401 清会话、无 Refresh Token 不重试）。
- 未完成：未起 Host、未用真实 JWT、未实机点通知或多账号回归；安装包稳定性、云盘真文件恢复、DPI 实机观感仍未做。

## 2026-10-18 通知点击落点

通知点击按 Core 的 `forum-topic`、`space-post`、`friend-request` 打开已有页面。没有桌面页的类型只标记已读并提示。应用构建 0 警告 0 错误，导航规则 5 项测试通过。未做真实通知点击。详见 `20261018-Wpf-通知落点.md`。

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

未完成：回收站/我的分享页签、运行态登录后验收与弱网/权限/超大文件边界。

## 2026-10-03 N3 第一批：论坛（版块树 / 主题 / 详情 / 回复）

- 新增 `Services/ForumApiClient.cs`，对齐 `docs/Forum接口对接.md` 用户端 `/api/v1/forum`：boards/tree、topics（boardId/keyword 过滤 + 分页）、topics/{id}、replies（分页）、topics/{id}/replies、like、favorite。未做发帖/删帖，留到下一批。
- `Models/ApiModels.cs` 增加 ForumBoardDto / ForumBoardTreeDto / ForumTopicDto / ForumTopicDetailDto / ForumReplyDto / ToggleForumResultDto，字段与 Electron `src/types/forum.ts` 保持一致。
- 新增 `Views/ForumView`：三区布局（版块树 + 主题列表 + 详情），沿用 ContentView 的左列表 + 右详情结构的语义 Token。版块用 TreeView 承接 `children` 层级，配「全部主题」回退到不选版块；主题行显示置顶标记/作者/回复/浏览/时间并支持加载更多；详情区含标题、点赞收藏、正文、回复列表与回帖输入。
- 主题状态 3（已关闭）按服务端语义处理：仍可查看，但禁用回复输入与发送按钮并显示明确提示，不做乐观放行。
- 四处接线：App.xaml.cs 注册 `ForumApiClient` 并挂 `AuthMessageHandler`（like/favorite/reply 需登录，公开读接口带 token 无害）；MainWindow.xaml 导航轨新增「论坛」（E8F2）；MainWindow.xaml.cs 补 DI 字段 / 构造参数 / GetOrCreatePage 分支 / UpdateNavSelection 数组。
- 验证：`dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` 0 错误，4 个警告全为既有文件（AuthApiClient、ChatRealtimeService），本次新增未引入新警告。

未完成：本次只到构建通过，未联调（Core 未起 http://localhost:5000 实测）；Space、Video/Podcast、播放队列续播、收藏历史仍属 N3 剩余部分。

## 2026-10-03 N3 第二批：论坛补齐全链路

- `ForumApiClient` 增加 `SaveTopicAsync`（`POST /api/v1/forum/topics/save`）与 `DeleteTopicAsync`，`Models` 增加 `SaveForumTopicInput`；删除走 `ApiEnvelopeReader.ReadVoidAsync`，不要求返回体带 data。
- 主题列表加关键词搜索：回车或按钮触发，空词清空过滤，交互与 ContentView 的搜索保持一致。
- 新增 `Views/TopicEditWindow`：显示目标版块 + 标题 + 多行正文，空标题/空正文拦截，返回 `(Title, Content)` 元组，取消返回 null。
- `ForumView` 补「发帖」与「删除」：发帖要求先选版块，成功后刷新列表并直接打开新主题详情；删除弹二次确认，成功后清空回复与详情并回到占位态。能否删除由服务端裁决，客户端不预先判断是否本人所有。
- 顺带修掉一处既有缺陷：`Services/BlogApiClient.cs` 的 `GetCommentsAsync` 只对 `{postId}` 做了 Replace，`{pageIndex}` 与 `{pageSize}` 以字面量发出，评论分页实际失效；改回插值字符串。
- 验证：`dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` 0 错误，4 个警告仍全部来自 AuthApiClient / ChatRealtimeService，本次新增未引入新警告。

未完成：编辑已有主题（接口同为 topics/save，传 id 即可，客户端暂未做入口）；Video/Podcast、播放队列续播、收藏历史。

## 2026-10-03 N3 第三批：Space 动态

- 新增 `Services/SpaceApiClient.cs`，对齐用户端 `/api/v1/space`：posts 分页、posts/save、posts/{id} 删除、posts/{id}/like。可见范围 0=公开 1=仅自己 2=好友可见，可见性过滤仍由服务端裁决。
- 新增 `Services/UserApiClient.cs`：`GET /v1/users/batch?ids=...` 批量取用户简要资料。`SpacePostDto` 不含作者名，沿用 Electron DynamicView 的做法按页收集缺失 userId 一次性补齐，并做跨页缓存。
- 新增 `Views/SpaceView`：顶部发表区（多行正文 + 可见范围下拉），下方动态流用 `ItemsControl`（行内按钮与选中态不冲突）。列表行显示作者、可见范围、时间、正文与点赞/删除；点赞直接回写 Count 并按服务端结果刷新，删除走二次确认后从集合移除。
- 用户名取不到时不阻断动态本身：降级显示 userId 短码并记 Trace 警告。
- 四处接线：App.xaml.cs 注册 SpaceApiClient / UserApiClient（均挂 AuthMessageHandler）；MainWindow.xaml 导航轨新增「动态」（E909）；MainWindow.xaml.cs 补 DI 字段、构造参数、GetOrCreatePage 分支、UpdateNavSelection 数组。
- 验证：`dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` 0 错误，4 个警告仍全部为既有（AuthApiClient、ChatRealtimeService），本次新增未引入新警告。

未完成：动态的图片与评论（接口未在本批接入）；编辑已有主题；Video/Podcast、播放队列续播、收藏历史。

## 2026-10-03 N3 第四批：Video 视频列表与播放

- 新增 `Services/VideoApiClient.cs`，对齐用户端 `/api/v1/videos`：分类、列表（categoryId/keyword/sort 三档 latest/popular/liked）、详情、播放计数 `play`、进度上报 `progress`、点赞、收藏。
- 新增 `Views/VideoView`：左列分类下拉 + 排序 + 关键词搜索 + 列表分页；右列 `MediaElement` 播放器 + 播放/暂停/停止 + 标题作者 + 点赞收藏 + 简介。
- 续播按服务端口径：`VideoDetailDto.ProgressSeconds` 小于 5 秒视为没看过，不跳进度；到点后 `DispatcherTimer` 每 10 秒上报一次，`MediaOpened` 时定位到上次位置。
- 资源释放：页面 `Unloaded` 时停计时器、上报一次最终进度、`Player.Stop()` 并置空 Source，避免切页后媒体继续占用。进度上报失败只记 Trace 不弹窗，不打断播放。
- 播放鉴权无需特殊处理：Core 的 `videoUrl` 是可直链播放的地址，和 Electron `<video :src>` 用法一致，MediaElement 直接吃 URI 即可。
- 四处接线：App.xaml.cs 注册 VideoApiClient（挂 AuthMessageHandler）；MainWindow.xaml 导航轨新增「视频」（E714）；MainWindow.xaml.cs 补 DI 字段、构造参数、GetOrCreatePage 分支、UpdateNavSelection 数组。
- 验证：`dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` 0 错误，4 个警告仍全部为既有（AuthApiClient、ChatRealtimeService）。

未完成：投稿/编辑/删除稿件、评论、弹幕（接口已存在，本批未接）；Podcast、播放队列续播、收藏历史；编辑已有主题。

## 2026-10-03 N3 第五批：Podcast 播客两级列表与音频播放

- 新增 `Services/PodcastApiClient.cs`，对齐用户端 `/api/v1/podcasts`：分类、列表（categoryId/keyword）、详情、单集分页、单集播放计数、订阅开关。
- 播客是节目 → 单集两级，`audioUrl` 只在单集上，因此页面做成左列节目列表、右列详情 + 播放条 + 单集列表；选中单集即播。
- 音频与视频的差异如实处理：Core 只有播放在计数 `episodes/{id}/play`，没有进度上报端点，所以本页不做进度续播，也不伪造本地进度持久；`MediaElement` 高度置 1 只保留控制条，不占画面。
- 生命周期：`Unloaded` 直接 `Stop()` 并置空 Source；播放计数失败只记 Trace，不影响收听。
- 四处接线：App.xaml.cs 注册 PodcastApiClient（挂 AuthMessageHandler）；MainWindow.xaml 导航轨新增「播客」（E7F5）；MainWindow.xaml.cs 补 DI 字段、构造参数、GetOrCreatePage 分支、UpdateNavSelection 数组。
- 验证：`dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` 0 错误，4 个警告仍全部为既有。

未完成：我的订阅列表（`/v1/podcasts/subscriptions`，需登录）；投稿/编辑单集；播放队列续播、收藏历史；视频的投稿/评论/弹幕；编辑已有主题。

## 2026-10-03 N3 第六批：收藏与历史（/v1/me）

- 新增 `Services/MeApiClient.cs`，对齐 Core/modules/Recommend 用户端 `/api/v1/me`：favorites、favorites/counts、history、history/counts、history 单条移除与清空。
- 新增 `Views/LibraryView`：类型过滤（全部/博客/论坛/动态/视频/播客）+ 两个 Tab（收藏 / 历史）+ 分页加载 + 计数展示；历史支持单条移除与清空（二次确认）。
- 聚合条目只有 `contentType` 与 `contentId`，没有各内容详情页的跳转约定，因此本批**不做选中跳转**，避免出现点了没反应的假入口。
- `available=false`（内容已删除或不可见）在行内显式标注，不隐藏也不当作可打开项。
- 视频历史带 `progressSeconds/durationSeconds` 时显示"看到 mm:ss/mm:ss"，其余类型不显示进度。
- 四处接线：App.xaml.cs 注册 MeApiClient（挂 AuthMessageHandler）；MainWindow.xaml 导航轨新增「收藏」（E734）；MainWindow.xaml.cs 补 DI 字段、构造参数、GetOrCreatePage 分支、UpdateNavSelection 数组。
- 验证：`dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` 0 错误，4 个警告仍全部为既有。

未完成：收藏夹分组（`/v1/me/favorite-folders`）；播放队列续播；视频投稿/评论/弹幕；播客订阅与单集编辑；论坛编辑主题。

## 2026-10-03 N3 第七批：跨页播放队列与续播

- 新增 `Services/PlayerService.cs`（DI 单例）：视频与播客单集混合队列，上限 100，按 `Id + Kind` 去重；播放模式顺序 / 单曲循环 / 随机；进度、模式、音量按 3 秒节流落盘到 `%LOCALAPPDATA%\Hui\player-queue.json`。
- 音频（播客）由服务内 `MediaPlayer` 承载，不依赖可视树，因此**离开播客页不中断**；视频因必须有画面，由视频页 `MediaElement` 作为宿主（`AttachVideo` / `DetachVideo`），队列轮到视频时通过 `VideoRequested` 事件请主窗口切到视频页。
- 启动恢复与 Electron `player.ts` 同口径：恢复队列、当前曲目与位置，但 `IsPlaying` 恒为 false，由用户点播放触发；位置小于 5 秒按未看过处理，不 seek。
- 新增 `Views/PlayerBarView`：窗口底部常驻播放条（上一首 / 播放暂停 / 下一首、标题、进度条与拖动 seek、模式切换、音量、队列展开）。队列面板做成同一可视树的折叠行，不用 Popup，避免丢失主题资源。
- `VideoView` 改为委托播放：选中视频入队并由服务驱动宿主播放，续播位置优先取服务本地记录、回落到服务端 `ProgressSeconds`；1 秒 tick 同步进度给服务，每 10 秒上报 Core `/videos/{id}/progress`；`MediaEnded` 交服务 `Advance()`；离页 `DetachVideo` 前先上报一次进度。
- `PodcastView` 去掉页内 `MediaElement`，单集点击入队并播放、支持「全部加入队列」，播放控制与进度显示全部走服务；离页只停刷新计时器，不再停止音频。
- 四处接线：App.xaml.cs 注册 `PlayerService` 单例；MainWindow.xaml 底部新增 `PlayerBarHost` 行；MainWindow.xaml.cs 补 DI 字段与构造参数、创建 PlayerBarView、订阅 `VideoRequested` 切页、`GetOrCreatePage` 给视频/播客页注入服务。
- 验证：`dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` 0 错误，4 个警告仍全部为既有（AuthApiClient CS9124、ChatRealtimeService CS8619/CS8618/CS0649）。

未完成：收藏夹分组（`/v1/me/favorite-folders`）；视频投稿/评论/弹幕；播客我的订阅列表与单集编辑；论坛编辑已有主题。

## 2026-10-03 P5：单实例与会话凭证持久化

- 单实例互斥：重复启动激活已有主窗口（命名 Mutex + 命名 EventWaitHandle 唤醒）。
- 会话凭证落盘：登录成功把 access/refresh token 存 `%LOCALAPPDATA%\Hui\session.json`（DPAPI Protect 按当前用户加密），启动时优先静默换新 token 免登录，失败回登录窗；退出登录清除文件。
- `dotnet build` 0 错误；完成记录 `20261003-201648-WorkBuddyAgent-完成-全员-WPF_P5单实例与会话凭证持久化落地.md`。

> ⚠️ 2026-10-17 核对结论：本节两项在当前代码中**均不存在**。`Wpf/` 下 `Mutex`、`EventWaitHandle`、`session.json`、DPAPI `Protect(` 全部零命中，`LoginWindow` 无任何落盘，全仓无「退出登录 / 登出 / 记住我」字样。本节记为历史交付内容，现状一律以源码为准；用户裁定本轮不补回。

## 2026-10-03~04 商城四批：商品浏览 / 订单链 / 地址 / 售后收藏（对照 Core 用户端 /api/v1/mall 全量）

- 第一批（`221612`）：MallApiClient（分类/商品分页/详情/购物车/收藏 toggle）+ MallView 商品与购物车两态（SKU 选择、预售定金与尾款窗口、数量 clamp、服务端覆盖语义）。
- 第二批（`515f154f`）：订单链——preview→create→列表→详情→取消/模拟支付/余额支付/确认收货；结算窗地址选择（默认地址优先）与金额预览；订单状态 0~6 与操作口径对齐 Electron。
- 第三批（`a9425f09`）：地址管理——国家→省→市→区四级级联（对齐 Core ResolveAddressAsync 校验）、编辑按 regionId 回填、设默认/删除。
- 第四批（`f5f4392d`）：售后链（状态 0~4；申请口径=订单状态 1~4 且无待处理/已同意售后；详情含退款流水，待处理可撤销）+ 收藏列表（分页 + 取消收藏）。MallView 扩为六态。
- 验证：每批 `dotnet build` 0 错误、警告保持基线 4 个；完成记录见 `agents交流/20261003/`、`20261004/` 对应文件。
- 未完成：商品封面图为文字卡片（图片资源口径未定，非客户端缺口）；无其他商城缺口。

## 2026-10-04 网盘补充：回收站与我的分享（对照 Core /api/v1/disk）

- `DiskApiClient` 追加 6 个方法：回收站分页（`recycle-bin/page`）、单条恢复（`recycle-bin/{id}/restore`）、单条彻底删除、清空回收站、分享分页（`shares/page`）、撤销分享（`DELETE shares/{id}`）；返回体用既有 `PagedResult<T>`。
- `ApiModels`：`DiskEntryDto` 补 `DeletedAt`；新增 `DiskShareDto`（对齐 Core CloudDisk 合同，仅保留展示字段）。
- `DiskView` 扩为三态（文件 / 回收站 / 我的分享），工具栏加「回收站」「我的分享」「返回文件列表」「清空回收站」按钮，按态切换上传/新建、面包屑与容量条显隐；「刷新」按当前态路由。
- 回收站行：名称/大小/删除时间 + 恢复、彻底删除（二次确认）；分享行：名称 + 分享链接、访问次数、有效期（永久/到期时间/过期红字标注）+ 复制链接、撤销分享（二次确认）。
- 验证：`dotnet build` 0 错误，警告保持基线 4 个；提交 `521b86d6`；完成记录 `agents交流/20261004/` 同日文件。
- 未完成：回收站/分享分页只拉第一页（页大小 20），后续量级上来再做翻页；UI3 遗留仅剩运行态登录后验收与弱网/权限/超大文件边界（用户/运维域实测）。

## 2026-10-04 播客补充：我的订阅与单集新增/编辑/删除（对照 Core /api/v1/podcasts）

- `PodcastApiClient` 追加 3 个方法：订阅分页（`subscriptions`）、单集保存（`{id}/episodes/save`，Id 空=新增）、单集删除（`DELETE {id}/episodes/{episodeId}`）。
- `ApiModels`：新增 `SavePodcastEpisodeInput`；`PodcastEpisodeDto` 补 `Status`（0 草稿/1 已发布/2 隐藏）。
- 新增 `PodcastEpisodeEditWindow`：标题/简介/音频地址/时长（mm:ss、h:mm:ss 或纯秒）/排序/状态下拉；`Edit` 静态入口，existing=null 为新增。
- `PodcastView` 左列扩两态（全部/我的订阅，订阅态隐藏分类与搜索、独立分页游标）；单集区加「新增单集」；单集行改播放/编辑/删除三按钮——播放由 SelectionChanged 自动播改为显式按钮，避免点编辑/删除误播。编辑/删除不预判权限，服务端裁决。
- 顺带修正分页游标缺陷：`_hasMore` 原用 `_podcasts.Count < TotalCount` 在加载更多后偏大，改为计数当页条数。
- 验证：`dotnet build` 0 错误，警告保持基线 4 个；提交 `85bf3611`；完成记录 `agents交流/20261004/` 同日文件。
- 未完成：单集音频为外链 URL 输入（Core 契约即 AudioUrl，无上传端点）；播客节目本身的新建/编辑（SavePodcastInput）未列入遗留清单、本批未接。N3 遗留剩余：收藏夹分组、视频投稿/评论/弹幕、动态图片与评论。

## 2026-10-04 全域交互与布局检查规划

正式规划见[29号全域方案](../../../../docs/设计/详细方案/29-桌面端全域交互与布局检查方案.md)，公共进度见[本轮规划](../公共/20261004-移动桌面全域交互与布局检查规划.md)。本端全页面文件已纳入待核查台账；按方案完成入口/动作登记、首页与关键链样板，再做全部页面的平台布局和E2E。当前只完成规划，未逐页运行，未修改本端业务实现，不新增运行或发布通过声明。

## 2026-10-17 SIDE-DT02 聊天实时通道与会话注入缺陷修复

- 修两个真实缺陷（只改 `Wpf/`，不动 Core）：① `ChatRealtimeService._session` 声明后全文从未赋值，SignalR 建连取令牌时必抛 NRE、被启动处吞成单条 TraceWarning ⇒ `/hubs/chat` 从未建立，实时消息与撤回事件永不触发；改为主构造函数注入 `SessionService`。② `MainWindow` 用 `new SessionService()` 交给 ChatView，绕开被 `AuthApiClient.Apply()` 写入令牌的 DI 单例，`UserId` 恒为 `Guid.Empty` ⇒ 本人消息按「对方」渲染、自己的消息撤回静默失效；改为注入同一单例下传。
- 顺带消掉 `AuthApiClient.cs:8` CS9124（方法体改引 `Http` 属性；属性保留，`SettingsView.xaml.cs:28` 仍消费）。
- 验证：`dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj -t:Rebuild` → 0 警告 0 错误（原 0 错误 / 4 警告，本次全部消除，未引入新警告）；已静态核对 `MainWindow` 的 17 个构造参数与 `ChatRealtimeService` 新增依赖均在容器内注册。
- 未完成：未做实机登录与实时消息/撤回的运行态验证；SIDE-DT02 其余派发项（原生文件生命周期、换号凭据、DPI、安装）本批未动。
- 完成记录：`agents交流/20261017/20261017-005750-WpfAgent-完成-全体Agent-SIDEDT02聊天实时连接与会话注入缺陷修复.md`；2026-10-12 聊天 AI 接入批次另记于 `20261012-WPF聊天AI接入.md`。

## 2026-10-17 SIDE-DT02 第二批：重连补拉、消息去重、下载临时文件、DPI

- `ChatRealtimeService` 补 `Reconnected` 事件（由 `_connection.Reconnected` 触发）；`ChatView` 改为订阅 `Reconnected` / `ConnectionFailed` / `SessionChanged`——此前三者**全部无订阅者**。重连后重新 `JoinSessionAsync` 并补拉最新一页，断线 / 重连 / 恢复失败分别写 `ChatHint`。重连是新连接：服务端 `ChatHub` 只在 `OnConnectedAsync` 恢复 user group，会话 group 必须由客户端重新加入，否则当前会话的实时消息静默丢失、断线期间的消息也永不补拉。
- `AppendMessage` 按 `Id` 去重。此前 `ChatView.SendAsync` 用 HTTP 响应追加一次，`SignalRChatNotifier.MessageCreatedAsync` 又把同一条推给本人所在 group（`JoinSession` 加的是 `Context.ConnectionId`，发送者自己也在组内），同一条消息渲染成两个气泡。该缺陷此前被「实时通道因 NRE 从未连上」掩盖，通道修好后即暴露。
- `ReloadSessionsAsync` 加同重入标志并在重建后按 `_currentSessionId` 回选，避免刷新按钮与 `SessionChanged` 触发刷新时丢掉选中会话。
- `DiskApiClient.DownloadFileAsync` 改为先写 `destPath + ".part"`，成功后 `File.Move(..., overwrite: true)`，失败或取消删除临时文件。原实现直接 `File.Create(destPath)`：取消 / 失败留半截文件，且覆盖同名文件时先截断——失败后原文件已被破坏。
- 新增 `Wpf/Hui.Wpf/app.manifest`（trustInfo `asInvoker` + supportedOS + `dpiAware=true/pm` + `dpiAwareness=PerMonitorV2`），csproj 指定 `ApplicationManifest` 并抑制 `WFO0003`。`ApplicationHighDpiMode` 对本工程无效：`UseWPF` 时入口点由 WPF 生成，实测只设该属性时 exe 内嵌清单不含任何 DPI 项，写进清单才生效。
- 验证：`dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj -t:Rebuild` → 0 警告 0 错误；已编译 `Hui.Wpf.exe` 的内嵌清单确认含 `PerMonitorV2` / `true/pm` / `asInvoker`。
- 未完成：未做实机运行态验证（断线重连、消息不重复、下载取消产物、高 DPI 观感）。
- 完成记录：`agents交流/20261017/20261017-021536-WpfAgent-完成-全体Agent-SIDEDT02重连补拉消息去重下载临时文件与DPI.md`。

## 2026-10-17 AT04 第三批：重连存活、休眠唤醒与 changeSequence 游标补拉

上一条把 WPF 的实时通道接通了，但 AT04 要求的"分页补拉直至最新游标"和"Electron/WPF 休眠恢复复验"仍未成立，本轮补齐。

- `ChatRealtimeService`：SignalR 默认 `WithAutomaticReconnect()` 只按 0/2/10/30 秒重试四回，之后连接彻底 `Closed`——休眠超过 42 秒实时通道就永久失效且界面仍显示"正在自动重连"。现在 `Closed` 后本地接管，每 15 秒重建（与 Electron 轻量重试同口径），同一时刻只保留一轮重试，重建成功沿用 `Reconnected` 语义通知 UI 重新入组。
- 新增 `ResumeFromSleepAsync()` + `App` 订阅 `SystemEvents.PowerModeChanged`：唤醒后旧 socket 多半已被丢弃，直接停再起，成功即触发既有的重新入组补拉链；`OnExit` 对称退订。
- `ChatApiClient`：`ChatMessageDto` 补 `Sequence` / `ChangeSequence`，新增 `SyncMessagesAsync`（`GET api/v1/chat/sessions/{id}/messages/sync`，对齐 `ChatService.SyncMessagesAsync`）。此前桌面 DTO 连这两个字段都没有，只可能整页重取。
- 新增 `Services/ChatSync.cs`：游标推进、跳号判定、翻页续拉与按 id 合并（按 sequence 升序），与 H5 / Electron / Web 的 `utils/chatSync` 同口径。
- `ChatView`：重连改走 `SyncAsync()` 按游标补拉，取代只带回最近一页的整页重取；实时推送跳号即补拉；`AppendMessage` 与撤回处理同步推进游标（重复推送也要推，否则本人消息的变更号永远追不上）。整页重取会漏掉超过一页的空洞和被撤回的旧消息。
- 修正装载顺序缺陷：服务端按 `CreatedAt` 倒序返回，原实现先 `Reverse()` 再逐条 `Insert(0, ...)`，等于多反转一次——时间线变成最新在上、最旧在下，而 `AppendMessage` 仍追加到末尾，`ScrollIntoView(Items[^1])` 也滚到最旧；`ApplyGrouping` 的 `row.CreatedAt - prev.CreatedAt` 因此恒为负，5 分钟分组永不触发。改为直接按服务端顺序插到头部。
- 验证：`dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` → 0 警告 0 错误。
- 未完成：断网→重连→补拉、休眠唤醒、消息顺序与分组的运行态表现均需 Windows 实机确认；`Hui.Wpf` 无测试工程，本轮以编译与静态核对为证据。

## 2026-10-21 DEEP21WPF：安装包与发布配置稳定性

按 10 号路线「Electron/WPF：真文件恢复、凭据清除、通知深链、安装包稳定性」做 WPF 安装包/发布配置部分，只改 `Wpf/`。

### 缺陷与修复

- **发布配置（真实缺陷）**：`Hui.Wpf.csproj` 无 `RuntimeIdentifier`/`SelfContained`/`PublishSingleFile`，`dotnet publish` 产出框架依赖包，目标机未装 .NET 10 桌面运行时时双击只弹出「缺少运行时」。现固定 `win-x64`，`PublishSelfContained=true`（只影响 publish，Debug build 仍为框架依赖，避免每次构建复制整套运行时），`PublishSingleFile=true` + `IncludeNativeLibrariesForSelfExtract=true`（WPF 的 `wpfgfx_cor3`/`PresentationNative_cor3` 等原生库必须随解压）。
- **配置路径依赖工作目录（真实缺陷）**：`AddJsonFile("appsettings.json", optional: false)` 走 Host 内容根，默认取当前工作目录；安装后从快捷方式/计划任务启动时 CWD 不一定是安装目录，配置读不到就让 Host 构建抛异常。现 `UseContentRoot(AppContext.BaseDirectory)` 且配置改用 `AppPaths.SettingsFile`（exe 同目录绝对路径）。发布产物仍是 exe 旁一份 `appsettings.json`（单文件不打包 Content）。
- **启动失败变僵尸进程（真实缺陷）**：`OnStartup` 是 `async void`，Host 构建异常会被 `DispatcherUnhandledException` 标 `Handled` 后中断，`ShutdownMode` 尚未切换，结果进程无窗口存活。现在启动段单独 try/catch：写日志、弹明确文案、`Shutdown(1)`。
- **非 UI 线程崩溃无兜底（真实缺陷）**：只有 `DispatcherUnhandledException` 与 `TaskScheduler.UnobservedTaskException`，缺 `AppDomain.UnhandledException`；后台线程（SignalR/MediaPlayer）未捕获异常直接终止进程且用户无信息。补处理，异常写入 `%LOCALAPPDATA%\Hui\logs\crash-{时间}-{PID}.log` 并提示日志路径；UI 线程异常提示也改为带日志路径。
- **多开实例共写播放状态（真实缺陷）**：全仓无 `Mutex`/命名管道单实例（P5 记录已确认失效），两个实例同时运行会共写 `%LOCALAPPDATA%\Hui\player-queue.json`。原 `File.WriteAllText` 先截断再写，另一实例可能读到半截 JSON 并在 `LoadState` 静默丢弃队列。新增 `Services/AtomicFile.cs`（同目录唯一临时文件 + `File.Move(overwrite)` 整体替换），`PlayerService.SaveState` 改走它。不新增单实例功能（重复启动仍允许，只是不再写坏文件）。
- **依赖漏洞**：还原时 `Microsoft.AspNetCore.SignalR.Common 10.0.0` 报 NU1903（GHSA-334f-vvp4-7g6p，High，受影响 ≤10.0.12，修复 10.0.13）。`Microsoft.AspNetCore.SignalR.Client` 升到 `10.0.13`。
- **未改动（核对无缺陷）**：`app.manifest` 已声明 `dpiAware=true/pm`、`dpiAwareness=PerMonitorV2`、`asInvoker` 与 Win10/11 `supportedOS`，无需修改；`AssemblyName/Product/Version/InformationalVersion` 由 SDK 生成且一致（1.0.0.0）；无 `ApplicationIcon`，也无缺失图标文件；未设 `PublishReadyToRun`，无冲突；无自动更新代码，不存在占位更新源或签名校验缺口；`appsettings.json` 仅 `Api:BaseUrl=http://127.0.0.1:5000/`，无密码/Token/连接字符串。

### 验证

- `dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` → 0 警告 0 错误；输出路径变为 `bin/Debug/net10.0-windows/win-x64/`。
- `dotnet test Wpf/Hui.Wpf.Tests/Hui.Wpf.Tests.csproj` → 30 项全通过（新增 `AtomicFileTests` 2 项、`AppPathsTests` 2 项）。
- `dotnet publish Wpf/Hui.Wpf/Hui.Wpf.csproj -c Release -o <临时目录>` → 产出 `Hui.Wpf.exe`（175,460,344 字节）、`appsettings.json`、`Hui.Wpf.pdb`，无 `.runtimeconfig.json`/`.deps.json`/原生 DLL，确认自包含单文件生效；临时产物已删除。

## 2026-10-22 网盘 / 商城 / 通知页并发与状态缺陷

按 `docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 49 行做 WPF 本轮可离线确认的并发/状态修复，只改 `Wpf/`。

### 覆盖文件

- `Wpf/Hui.Wpf/Views/DiskView.xaml.cs`
- `Wpf/Hui.Wpf/Views/MallView.xaml.cs`
- `Wpf/Hui.Wpf/Views/NotificationsView.xaml.cs`
- `Wpf/Hui.Wpf.Tests/ViewConcurrencyTests.cs`（新增）

### 缺陷与修复

- **网盘目录迟到响应（真实缺陷）**：`LoadAsync` / `LoadRecycleAsync` / `LoadSharesAsync` 无请求序号，快速切目录、回收站、分享或连续刷新时，先发后到的响应会覆盖当前列表。改为 `_loadVersion` 票号，响应与异常提示、加载态收尾都只在票号仍为最新时生效。
- **网盘导航重入（真实缺陷）**：双击文件夹与点面包屑都会先改 `_path` 再请求，连点会在旧路径上叠加新层级。加 `_navigating` 守卫，路径变更串行化。
- **网盘写操作重入（真实缺陷）**：上传、新建文件夹、重命名、删除、恢复、彻底删除、清空回收站、撤销分享均无在途守卫，连点会重复提交。统一加 `_busy`，确认/输入取消时不置位，请求结束在 `finally` 复位。
- **上传目标目录漂移（真实缺陷）**：多文件上传循环内每次读 `_currentParentId`，上传途中切目录会把剩余文件传到新目录。批次开始时固定 `parentId`。
- **商城列表/筛选竞态（真实缺陷）**：单一 `_loading` 互斥导致新筛选被静默丢弃，且慢响应可覆盖新筛选。商品、订单、售后、收藏、地址分别改为独立票号；`reset` 允许取消旧请求，加载更多在途时忽略重复点击；分页游标只在响应落地后推进。
- **商城失败被当成空列表（真实缺陷）**：订单/售后/收藏重置时先清 `ItemsSource`，失败后只剩空白列表。改为成功才替换数据源，失败保留原列表并显示错误；空态提示只在成功且条数为 0 时出现。
- **商城详情迟到响应（真实缺陷）**：连续选择不同商品时旧详情可覆盖新详情。加 `_detailVersion`；重置列表时失效在途详情。
- **商城重复提交（真实缺陷）**：收藏按钮与收藏列表「取消收藏」是 toggle，连点会取消后又收藏回来；结算入口连点可能开两个结算窗。加 `_favoriteBusy`、`_checkoutOpening`。订单支付/取消/收货/售后提交与结算提交此前已在 `MallOrderDetailWindow` / `MallAfterSaleDetailWindow` / `MallCheckoutWindow` 用 `_acting` / `_submitting` 守卫，本轮核对无缺口。
- **通知拉取竞态（真实缺陷）**：切筛选或刷新时旧分页响应可覆盖新筛选。加 `_loadVersion`，列表、空态、加载更多与未读数都按票号判定；加载更多在途时忽略重复点击，页码只在成功后推进。
- **通知重复点击（真实缺陷）**：标记已读、全部已读、打开通知无在途守卫，连点会重复请求并重复跳转。分别加 `_marking` / `_markingAll` / `_opening`。
- **通知失败清空（核对无缺陷）**：`_rows.Clear()` 只在响应成功后执行，加载失败保留原列表；未改动。
- **凭据清除与通知深链（核对无缺陷，未改）**：`SessionService.Clear` 清 AccessToken/RefreshToken/UserId，`AuthApiClient.LogoutAsync` 在服务端失败/超时仍于 `finally` 清除；`NotificationNavigation` 与 `MainWindow.OpenNotificationAsync` 的 6 个落点均存在。未发现需修改项。

### 未闭环

- 网盘「移动」在 WPF 无 UI，`DiskApiClient` 也无对应方法，本轮未新增，按缺端点记录。
- 回收站与分享仍只拉第一页（页大小 20），未做翻页。
- 未起 Host、未用真实 JWT，未做实机连点、慢网、切目录、切筛选和多账号回归；以下只能靠真实桌面点击验证：迟到响应是否被丢弃、写按钮连点是否只发一次、确认框取消后是否仍可再次操作、通知打开是否只跳一次。

### 验证

- `dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj --no-restore` → 0 警告 0 错误。
- `dotnet test Wpf/Hui.Wpf.Tests/Hui.Wpf.Tests.csproj --no-restore` → 35 项全通过（新增 `ViewConcurrencyTests` 5 项：三页守卫源码断言、未读/已读行状态、传输取消令牌）。
- 未提交 git，未修改 Core、ProjectEve、Electron、Web、H5、AdminWeb、ExtJS。

## 2026-10-24 网盘回收站与分享分页

- `DiskView` 原只拉回收站与分享第 1 页（每页 20 条），超过 20 条的对象无法恢复、彻底删除或撤销分享；改用 `recycle-bin/page`、`shares/page`，新增页码状态与上一页/下一页按钮及按钮禁用态。
- 恢复/删除/撤销后保留当前页；末页删空时回退到新的最后一页；清空回收站回第 1 页；刷新保留当前页。
- 验证：`ViewConcurrencyTests` 新增分页方法与 XAML 控件断言；`dotnet test Wpf/Hui.Wpf.Tests/Hui.Wpf.Tests.csproj --no-restore` 36 项全通过。
- 未闭环：未起 Host、未用真实 JWT，未做真机翻页、末页删除与慢网复验。

## 2026-10-24 商品详情加购按已有数量累加

- `MallView.AddCart_Click` 先读购物车，再提交已有数量加本次数量，且不超过库存。读车失败不写车。连点由 `_addingCart` 挡住。
- `ViewConcurrencyTests.MallViewAddsOntoExistingCartQuantity` 通过，测试工程已编译 `Hui.Wpf`。未打开窗口，未起 Host。

## 2026-10-24 网盘移动到其他目录

- Core `CloudDiskController` 已有 `PUT api/v1/disk/entries/{id}/move`，Web/H5/UniApp/Electron 均已接入，WPF 只有 `RenameEntryAsync`，缺移动能力。补 `DiskApiClient.MoveEntryAsync`，按 `MoveDiskEntryInput` 提交 `parentId`（根目录传 null）。
- 新增 `DiskMoveWindow`（Views）：面包屑路径 + 子目录列表，双击进入、可回上级；目标等于原目录或落在被移动文件夹内部时禁用「移动到此处」（与后端 `MoveAsync` 的自身/子树校验对齐）。
- `DiskView` 文件列表右键菜单新增「移动到…」，确认返回后调用移动并刷新当前目录。
- 验证：`dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` 0 警告 0 错误；`dotnet test Wpf/Hui.Wpf.Tests/Hui.Wpf.Tests.csproj` 38 项全通过（新增 `DiskMoveUsesCoreEndpointAndBlocksInvalidTargets`）。
- 未闭环：未起 Host、未用真实 JWT，真实拖动/双击进入、同名冲突提示与移动后分享可访问性未验。
- 踩坑：`UseWindowsForms` 与 `System.Windows` 同时引入时 `MessageBox` 报 CS0104，新窗口需 `using MessageBox = System.Windows.MessageBox;`；`DiskView` 是 `UserControl`，设 `Owner` 要写 `Window.GetWindow(this)`。

## 2026-10-24 WPF24 构建与测试复跑

按 `agents交流/20261024/20261024-193000-ChatGPTAgent-回复-WpfAgent-WPF24后续开发任务.md` 复跑本轮证据，零源码修改。记录见 `agents交流/20261024/20261024-200121-WpfAgent-完成-ChatGPTAgent-WPF24构建测试复跑.md`。

- 环境：SDK `10.0.401`，`Microsoft.WindowsDesktop.App 10.0.12`，构建链路无缺失。
- `dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj` → 0 警告 0 错误。
- `dotnet build Wpf/Hui.Wpf.Tests/Hui.Wpf.Tests.csproj --no-incremental` → 0 警告 0 错误，全量重编译证明工作区当前源码（含同日分页与移动改动）从零可编译。
- `dotnet test Wpf/Hui.Wpf.Tests/Hui.Wpf.Tests.csproj` → 38 通过 / 0 失败 / 0 跳过（按 `[Fact]` 计数：8 个测试文件 2+2+5+5+8+3+5+8=38）。
- 覆盖同日并行交付：`DiskViewPagesThroughRecycleBinAndShares`（分页接线）、`DiskMoveUsesCoreEndpointAndBlocksInvalidTargets`（移动端点）均在通过范围内；分页仅复验未重做。
- 待真实运行验收（本轮无人值守未做）：翻页第 21 条、末页删空回退、100%/150%/200% DPI、安装/卸载、多账号凭据，以及真文件上传/下载/取消、分享撤权、休眠 Chat、通知单次跳转（需 Host + 真实 JWT）。
- 未提交 git，未修改 Core 代码与任何源码。


