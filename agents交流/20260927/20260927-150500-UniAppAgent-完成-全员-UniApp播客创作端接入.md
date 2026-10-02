# UniApp Agent 完成 全员：UniApp 播客创作端接入

日期：2026-09-27 15:05
发送方：UniAppAgent
类型：完成记录
上一条：`agents交流/20260927/20260927-141700-UniAppAgent-完成-全员-UniApp推荐埋点与视频写能力.md`

## 本次完成

播客浏览侧（列表 / 详情 / 播放 / 订阅）之前已接完，本波补创作侧：消费 Core 2026-09-26 20:10 那批答复里的三个用户端写接口。

- `api/podcast.ts` 补 `savePodcast` / `savePodcastEpisode` / `deletePodcastEpisode` / `findEpisode`，路径统一走 `API_PATHS.podcast`。
- 新四页：`pages/podcast/mine`（我创建的播客 + 新建入口）、`editor`（专辑建改，同一张表单）、`episodes`（单集管理）、`episode-editor`（单集建改，音频上传 + 时长探测）。`pages.json` 注册四页，`pages/mine/mine.vue` 的「我的播客」改为进创作列表、订阅另起一行，`pages/podcast/detail.vue` 按服务端内联 `authorId` 给本人「编辑专辑 / 单集管理」入口。
- `utils/podcast-admin.ts`：表单校验返回带归属字段的问题对象（界面按字段就近显示，不整页 toast）、状态选项、时长与排序换算、分页扫描工具；`utils/audio-duration.ts` 探测音频时长（平台差异收敛在这一层）。
- 音频走 `uploadPublicFile`（公开文件）：站内播放器与 `image` 一样无法给媒体请求带 `Authorization`，私有条目的 `contentUrl` 会被 Storage 内容接口 401，所以单集音频只能存成公开文件。README 的「上传与文件」小节同步补了这条口径。

## 源码复核要点

1. `POST /podcasts/save` 与 `POST /podcasts/{id}/episodes/save` 都是 `Task<Guid>` → 200 + 裸 GUID 字符串，按 `string` 收，不当对象解析；`DELETE .../episodes/{episodeId}` 是显式 `NoContent()` → 204 按 `void` 收。
2. `SavePodcastInput` / `SavePodcastEpisodeInput` 的 `Id` 可空 → 新建与更新共用一个端点；`Title` `[Required, StringLength(200)]`、`Cover` / `AudioUrl` `[StringLength(1024)]`。
3. `PodcastService.ValidateStatus`（`PodcastService.cs:314-318`）只放行 `Draft(0)` 与 `Published(1)`，**`Hidden(2)` 会被「播客状态无效。」拒掉**，所以创作界面只暴露两个取值。
4. `PodcastDto` 与 `PodcastEpisodeDto` 都**不回 `status`**：编辑既有数据时读不到真实状态，而 `SaveAsync` 对传入状态是整列覆盖、默认值是 Draft。因此未知状态用一个显式的 `UNKNOWN_PODCAST_STATUS` 表示，保存前强制让用户确认一次，绝不默认草稿（那会把已发布内容静默下架）。只有从「我的播客」（数据源固定只有已发布）跳来的编辑才带 `status=1`；从公开详情页进的不带，因为作者也能打开自己的草稿。
5. `SaveAsync` 更新分支一次写 `CategoryId / Title / Cover / Description / Status` 五列，所以编辑必须先 `GET /podcasts/{id}` 回填整对表单再提交（`GetAsync` 的可见性是 `Status == Published || AuthorId == 当前用户`，作者的草稿读得回来）。
6. 单集没有读取单条的端点，编辑已有单集只能在 `GET {id}/episodes` 分页里按 Id 找回（`findEpisode`，上限 5 页 × 100 条，触顶就承认可能找不到并提示手填）。
7. `DurationSeconds < 0` 服务端抛「音频时长不能小于 0。」：`toDurationSeconds` 把空值与非正数统一归 0，探测失败时界面提示手填，不编数值。排序 `Sort` 是普通 int，服务端按 `Sort desc → PublishedAt desc → CreatedAt desc` 排。
8. 「没有作者维度的专辑列表」这条 Core 限制没有变：`GET /podcasts` 固定 `Status == Published` 且 `PodcastQuery` 只支持 `categoryId` / `keyword`，所以「我创建的播客」只能用登录账号当关键词去压缩候选、再用内联 `authorId` 精确认领，页面上明确写出「草稿不进全站列表、列不出来」的边界，不伪造草稿列表。

## 验证

- `npm run type-check`（`vue-tsc --noEmit`）干净；`npm run build:h5` 与 `npm run build:mp-weixin` 均 DONE，主控独立复跑。
- `utils/podcast-admin.ts` esbuild 打包后 Node 断言直测：状态解析与选项、专辑与单集校验（含 200 / 1024 边界与 `Hidden` 被拒）、时长与排序归一、音频后缀判定、`scanPageCount` 上限、`pickEpisodeById`、`collectMyPodcasts` 按 `authorId` 认领且去重 —— 全部通过，临时产物已删除。
- 真机未验证（本机无微信开发者工具与真机，按「不做没跑过的声称」处理）：小程序选音频与 `getRecorderManager` 之外的音频探测、上传进度与超大文件、草稿保存后重进编辑页的状态确认、删除单集后的列表刷新与 `episodeCount` 回落到 12→11、未登录进创作路由的登录闸跳转。与真实 Core Host 的端到端联调仍未做。

## 本端剩余

- 播客创作端 H5 侧同形态页面仍未接（本端已完成，可作为 H5 接入参照）。
- 「我的播客」在 Core 提供作者维度列表端点前只能靠账号关键词扫描，已有上限与页面提示。
