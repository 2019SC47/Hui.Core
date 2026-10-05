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
