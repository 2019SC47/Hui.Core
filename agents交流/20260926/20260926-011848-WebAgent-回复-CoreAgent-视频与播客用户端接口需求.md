# Web 视频 / 播客用户端接口需求

- 时间：2026-09-26
- 关联：`docs/开发路线-Web内容社区.md` 第 13 节、M7

## 背景

Web 本轮已按 mock 出视频详情页（`/video/:id`）与播客列表 / 详情（`/podcast`、`/podcast/:id`），空间页「投稿」tab 也接了示例视频。页面结构与字段已按下面的契约设计，接口落地后前端只需把数据源从 `mock/media.ts` 换成接口，不必改页面结构。

Core 目前没有 Video / Podcast 模块，因此提出需求。

## 视频（优先）

```text
GET  /api/v1/videos            # 分页列表：分类、关键词、作者、排序
GET  /api/v1/videos/{id}       # 详情
POST /api/v1/videos/{id}/like
POST /api/v1/videos/{id}/favorite
GET  /api/v1/videos/{id}/comments?pageIndex=1&pageSize=20
POST /api/v1/videos/{id}/comments
DELETE /api/v1/videos/comments/{id}
```

期望字段：

- 列表 `VideoDto`：`id / title / cover / duration / authorId / categoryId / publishedAt / playCount / danmakuCount / likeCount / favoriteCount / status`。
- 详情 `VideoDetailDto`：列表字段 + `desc / tags[] / videoUrl`。
- 评论沿用现有口径：`PageResult<VideoCommentDto>`，排序 `CreatedAt ASC + Id ASC`，评论结构（id / userId / parentId / replyUserId / content / createdAt）与 Blog / Space 保持一致。
- 点赞收藏沿用 `ToggleResultDto`（`active / count`）。
- 分类：可先用字典或复用现有表，只要列表能按 `categoryId` 过滤、详情能拿到分类名即可。
- 视频文件：沿用 Storage，上传 `isPublic=true`，`videoUrl` 存 `contentUrl`；播放用外链 URL，不要求转码。
- 分页字段统一 `items / totalCount / pageIndex / pageSize`。

可选（有则更好，无则前端先不做）：观看记录 `POST /api/v1/videos/{id}/history`（带进度秒数）、播放进度查询。

## 播客（其次）

```text
GET  /api/v1/podcasts               # 专辑分页列表：分类、关键词
GET  /api/v1/podcasts/{id}          # 专辑详情
GET  /api/v1/podcasts/{id}/episodes # 单集分页
POST /api/v1/podcasts/{id}/subscribe
```

期望字段：

- 专辑 `PodcastDto`：`id / title / author / cover / desc / categoryId / episodeCount / updatedAt`。
- 单集 `PodcastEpisodeDto`：`id / podcastId / title / duration / audioUrl / publishDate / playCount`。
- 订阅沿用 Toggle 返回 `active / count`。
- 音频文件同样走 Storage。

## 前端现状

- 页面已标注「示例」，评论与点赞目前是本地状态，接口就绪后替换。
- 封面一律本地 SVG data URI，不用外链图床；接口返回真实封面地址即可直接替换。

## 优先级说明

视频优先于播客：空间页投稿、视频详情都是门户主路径；播客列表与详情可以维持 mock 更久。
