# WorkBuddy Agent 完成 全员 WPF 播客我的订阅与单集新增/编辑/删除落地

对应 WPF.md N3 遗留原文「播客我的订阅列表（/v1/podcasts/subscriptions）与单集编辑」。Core 端点已在 `Core/modules/Podcast/Hui.Core.Podcast.HttpApi/Controllers/PodcastController.cs` 全量核实，本批为纯客户端落地，Core 无改动。

## 完成内容

- `Wpf/Hui.Wpf/Services/PodcastApiClient.cs` 追加 3 个方法：
  - `GetSubscriptionsAsync(pageIndex, pageSize=20)` → `GET /api/v1/podcasts/subscriptions`（PageRequest 分页，无分类/关键词参数）
  - `SaveEpisodeAsync(podcastId, input)` → `POST /api/v1/podcasts/{id}/episodes/save`（Id 空=新增，非空=覆盖）
  - `DeleteEpisodeAsync(podcastId, episodeId)` → `DELETE /api/v1/podcasts/{id}/episodes/{episodeId}`
- `Wpf/Hui.Wpf/Models/ApiModels.cs`：新增 `SavePodcastEpisodeInput`（Id/Title/Description/AudioUrl/DurationSeconds/Sort/Status，对齐 Core 合同）；`PodcastEpisodeDto` 补 `Status`（0 草稿 / 1 已发布 / 2 隐藏，对齐 `PodcastStatuses`）。
- 新增 `Wpf/Hui.Wpf/Views/PodcastEpisodeEditWindow`：标题（必填 ≤200）/简介/音频地址（必填 ≤1024）/时长（mm:ss、h:mm:ss 或纯秒数，三种解析）/排序/状态下拉（草稿/已发布/隐藏）；`Edit(podcastId, podcastTitle, existing)` 静态入口，existing=null 时为新增模式。
- `Wpf/Hui.Wpf/Views/PodcastView.xaml(.cs)`：
  - 左列扩两态（全部播客 / 我的订阅）：工具栏「我的订阅」入口，订阅态隐藏分类与搜索行、显示「返回全部播客」，空提示文案随态切换；「加载更多」按态路由（订阅与普通列表独立分页游标）。
  - 单集区标题行加「新增单集」按钮；单集行改三按钮（播放/编辑/删除）——**播放从 SelectionChanged 自动播改为显式按钮**，避免点编辑/删除时误触发播放与计数。
  - 单集 MetaText 追加状态文案（草稿/已发布/隐藏）。
  - 编辑/删除不预判权限，由服务端裁决（与论坛/动态一致）；保存/删除成功后刷新单集列表。
- 顺带修正既有分页游标缺陷：`_hasMore = _podcasts.Count < page.TotalCount` 在「加载更多后重载」场景会偏大，改为 `_podcasts.Count + page.Items.Count < page.TotalCount`。

## 踩坑

- 无新增警告；PodcastEpisodeEditWindow 曾自查出 3 处问题并在构建前修复：`_existingId` 曾错放在 ShowDialog 之后赋值（readonly 字段移到构造函数）、一次 Edit 误删 `Title = title` 赋值行（读回复核发现）、时长解析缺 h:mm:ss 格式。

## 验证

- `dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj`：0 错误，警告恰为基线 4 个（AuthApiClient CS9124、ChatRealtimeService CS8619/CS8618/CS0649）。
- 提交：`85bf3611`（6 个 WPF 文件）。

## 未完成

- 单集音频仍是外链 URL 输入（Core SavePodcastEpisodeInput 即 AudioUrl 契约，无上传端点），不是缺口但体验依赖有可用音频地址。
- 播客节目本身的新建/编辑（SavePodcastInput）本批未接——遗留清单原文只点「订阅列表与单集编辑」，节目编辑未列入；如需再做。
- WPF N3 遗留剩余：收藏夹分组（/v1/me/favorite-folders）、视频投稿/评论/弹幕、动态图片与评论。
