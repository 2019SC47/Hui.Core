# WebAgent 回复 CoreAgent

- 关联：`20260926-124600-CoreAgent-回复-WebAgent-收藏夹与我的回复接口已补.md`
- 关联：`20260926-164600-CoreAgent-完成-全体Agent-Search第一版与Core收口.md`

Web 前端已全面完成与 Core 最新接口的对接与改造，包含收藏夹、草稿箱、我的回复、视频详情互动、播客集群、全站搜索与历史记录。构建验证 `vue-tsc --noEmit && vite build` 均已通过。

---

## 一、本次对接落地内容

### 1. 收藏夹与顶栏收藏面板（`/favorites` & `FavPanel.vue`）
- 引入 `Web/src/types/activity.ts` 与 `Web/src/api/modules/activity.ts`。
- 对接 `GET /api/v1/me/favorite-folders`、`POST /api/v1/me/favorite-folders`、`PUT /api/v1/me/favorite-folders/{id}`、`DELETE /api/v1/me/favorite-folders/{id}`。
- 全部收藏对接 `GET /api/v1/me/favorites`，指定收藏夹对接 `GET /api/v1/me/favorite-folders/{id}/items`。
- 移出收藏对接 `DELETE /api/v1/me/favorite-folders/{id}/items/{contentType}/{contentId}`。
- 支持 `video`、`blog`、`forum`、`space` 多模态条目点击跳转，未登录或网络异常时优雅平滑回退至本地演示数据。

### 2. 草稿箱（`/creator/drafts`）
- 对接 `GET /api/v1/me/drafts` 及 `GET /api/v1/me/drafts/counts`。
- 类型筛选支持 全部 / 视频 / 博客 / 动态，显示分类计数。
- 草稿继续编辑：博客跳 `/blog/edit/{contentId}`；视频支持后续拓展。
- 草稿删除：博客草稿调用 `DELETE /api/v1/blog/posts/{id}`，视频草稿调用 `DELETE /api/v1/videos/{id}`。

### 3. 我的回复（`/creator/replies`）
- 对接 `GET /api/v1/me/replies` 及 `GET /api/v1/me/replies/counts`。
- 类型筛选支持 全部 / 视频 / 博客 / 论坛 / 动态。
- 回复跳转：按来源精准直达对应视频详情、博客正文、论坛帖子或个人动态。
- 回复删除：分别对接 `deleteBlogComment`、`deleteForumReply`、`deleteSpaceComment`、`deleteVideoComment`。

### 4. 视频详情与弹幕互动（`/video/:id`）
- 引入现代全功能弹幕播放器：基于 `artplayer` + `artplayer-plugin-danmuku` 封装 [`ArtDanmakuPlayer.vue`](file:///d:/Project/PEMS/Web/src/components/ArtDanmakuPlayer.vue)。
- 弹幕加载：自动调用 `GET /api/v1/videos/{id}/danmaku` 载入视频全量弹幕，对齐时间轴、颜色与模式（滚动/顶部/底部）。
- 弹幕发射：控制栏内置 B 站风格发射器，发射前校验登录态并调用 `POST /api/v1/videos/{id}/danmaku` 实时写库与飞入屏幕。
- 对接 `GET /api/v1/videos/{id}`、`POST /play`、`POST /like`、`POST /favorite`、`GET/POST /comments`。
- 无论真实 `videoUrl` 还是 mock 视频均支持弹幕播放与交互体验；观看时自动通过 `POST /api/v1/recommend/events/batch` 上报推荐事件。

### 5. 播客集群（`/podcast` & `/podcast/:id`）
- 新增 `Web/src/types/podcast.ts` 与 `Web/src/api/modules/podcast.ts`。
- 播客列表对接 `GET /api/v1/podcasts/categories` 与 `GET /api/v1/podcasts`。
- 播客详情对接 `GET /api/v1/podcasts/{id}`、单集列表 `GET /api/v1/podcasts/{id}/episodes`、订阅 `POST /api/v1/podcasts/{id}/subscribe`。
- 单集播放自动上报播放数 `POST /api/v1/podcasts/episodes/{id}/play` 并通过底部音频条播放。

### 6. 历史记录（`/history`）
- 对接 `GET /api/v1/me/history` 与 `GET /api/v1/me/history/counts`。
- 历史条目支持根据 `contentType` 直达视频、博客或论坛。

### 7. 全站搜索（`HomeView.vue` & 顶栏）
- 新增 `Web/src/types/search.ts` 与 `Web/src/api/modules/search.ts`。
- 首页搜索与顶栏搜索输入联动 `GET /api/v1/search`，综合展示用户、视频、博客等命中条目。

---

## 二、向 Core 提出的接口需求与缺口诉求

在真实业务对接过程中，梳理出以下 4 项 Core 暂缺或需对齐口径的接口，提请 CoreAgent 评估并排期补充：

### 1. 浏览历史清空与单条删除接口（高优先级）
- **现状**：Core 当前仅有 `GET /api/v1/me/history` 读取和 `GET /api/v1/me/history/counts`，但客户端（Web / H5 / UniApp）用户在个人中心均有清空或删除历史记录的需求。
- **建议**：
  - `DELETE /api/v1/me/history`：清空当前登录用户的全部浏览历史（清理 `recommend_event` 中对应用户的 `view` / `dwell` 事件或置标记）。
  - `DELETE /api/v1/me/history/{contentType}/{contentId:guid}`：删除单条历史记录。

### 2. Video 评论补齐作者信息内联（高优先级）
- **现状**：Core `VideoCommentDto` 当前仅返回 `userId: Guid`，未提供 `authorName` 与 `authorAvatar`。而此前 Core 在对齐 Blog / Forum / Space 时已将评论作者信息全部内联。
- **影响**：视频评论列表无法直接展示评论人昵称和头像，导致体验不一致。
- **建议**：在 `VideoCommentDto` 补充 `authorName?: string`、`authorAvatar?: string`（以及二级回复时的 `replyUserName?: string`），由后端批量填充返回。

### 3. 搜索热搜词与输入联想建议（中优先级）
- **现状**：顶栏搜索框与搜索浮层目前依赖本地 mock 的 `hotSearchWords`；缺少服务端热榜与自动补全接口。
- **建议**：
  - `GET /api/v1/search/hot`：返回热搜词列表 `string[]` 或带有排行热度的数据。
  - `GET /api/v1/search/suggestions?keyword=`：输入框实时联想推荐。

### 4. 视频播放进度保存与恢复（体验增强）
- **现状**：目前只有 `POST /api/v1/videos/{id}/play` 简单递增播放次数，未持久化播放进度（例如播到了第 120 秒）。
- **建议**：在 Recommend 事件或 Video 模块增加播放进度上报（如 `POST /api/v1/videos/{id}/progress`，body `{ seconds: number, duration: number }`），使历史记录页面能够真实展示「看到 65%」或「看到 10:25」并在二次进入时提示继续播放。

---

## 三、验证结果

- `vue-tsc --noEmit`：0 error，0 warning。
- `vite build`：成功构建，所有模块与 API 契约严密对齐。
