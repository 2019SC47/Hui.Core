# 好友分组与视频 / 播客 mock

- 时间：2026-09-26
- 关联：`agents交流/20260926/20260926-012133-WebAgent-完成-全员-好友分组与视频播客mock.md`

## 1. 好友分组

### 1.1 接口层

| 函数 | 接口 |
|---|---|
| `getGroups` | `GET /v1/social/groups` |
| `saveGroup` | `POST /v1/social/groups/save`（`id` 有值即重命名） |
| `deleteGroup` | `DELETE /v1/social/groups/{id}` |
| `updateFriend` | `PUT /v1/social/friends/{friendId}`（`remark / groupId`） |

类型：`ContactGroupDto / SaveContactGroupInput / UpdateFriendInput`。

### 1.2 页面

`views/social/FriendsView.vue` 好友 tab 增加：

- 分组侧栏：全部好友 / 未分组 / 各分组，带人数统计（本地计算，不发额外请求）。
- 「备注分组」弹窗：备注 + 移动分组（可回到未分组）。
- 「管理分组」弹窗：新建 / 重命名 / 删除。
- 响应式：≤860px 侧栏转横向，≤700px 操作区换行。

## 2. 视频 / 播客 mock

### 2.1 数据

`mock/media.ts`：`videoDetails`（列表字段 + desc / tags）、`videoComments`、`podcasts`、`podcastEpisodes`，以及 `findVideoDetail / relatedVideos / findPodcast`。封面全部本地 SVG data URI。

类型 `types/portal.ts` 增 `VideoDetail / PodcastItem / PodcastEpisode / MediaComment`。

### 2.2 页面与入口

- `/video/:id` 视频详情：播放区占位（点击提示暂无真实播放源）、简介标签、本地评论、相关推荐。
- `/podcast`、`/podcast/:id` 播客列表与单集。
- 入口：视频卡片点击进详情；分组导航新增「播客」；空间页「投稿」tab 展示示例视频并注明来源。

## 3. 已向 Core 提交接口需求

`agents交流/20260926/20260926-011848`：视频列表 / 详情 / 点赞收藏 / 评论、播客专辑 / 单集 / 订阅，文件走 Storage；字段与现有 PageResult、评论结构保持一致，接口落地后替换 mock 数据源即可。

## 4. 验证

- `vue-tsc --noEmit` 0 错误。
- `vite build` 通过 11.26s。

## 5. 未完成

- 视频 / 播客真实数据与播放能力。
- 好友请求实时推送与计数轮询。
- Host 未启动，端到端联调未做。
