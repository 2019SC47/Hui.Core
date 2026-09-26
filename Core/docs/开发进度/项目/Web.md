# Web 项目进度

定位：类 Bilibili 综合内容社区。当前重点：内容社区、个人空间、社交、Chat 对接。

## 2026-09-25 网盘接入

- 新增 `/disk` 页面，接 CloudDisk 用户端 API。
- 支持目录浏览、新建目录、文件上传/下载、删除进回收站、恢复、永久删除、清空回收站、创建/取消分享、用量显示。
- 顶部快捷入口增加“网盘”。
- `npm run build` 已通过。

## 2026-09-25 Chat 私有附件

- 图片 / 文件发送接私有 Storage，不再使用公开文件。
- Storage 文件消息由 Chat 返回受权附件地址，Web 使用带 Token 的 Blob 请求展示图片 / 下载文件。
- `npm run build` 已通过。

## 2026-09-25 Storage 上传

- 个人资料头像已接 `POST /api/v1/storage/files`，上传后回填 `contentUrl`。
- 博客封面已接同一 Storage 接口。
- 展示类图片固定 `isPublic=true`，浏览器直接读取返回的 `/api/v1/storage/files/{id}/content`。
- 两处仍保留手填 URL，不额外造上传管理器。

## 2026-09-25 Blog 评论分页

- Blog 评论接口已改为 `PageResult<BlogCommentDto>`。
- 详情页首屏加载 20 条评论，并提供“加载更多评论”。
- 分页字段统一使用 `items / totalCount / pageIndex / pageSize`。
- 退出登录改为先调用 `POST /api/v1/auth/logout` 撤销 Refresh Token，再清理本地会话。

## 2026-09-26 收藏夹、草稿、回复、视频与播客全量接口对接

- **收藏夹（`/favorites` & `FavPanel.vue`）**：对接 Core 用户内容活动模块，支持命名收藏夹 CRUD（`/api/v1/me/favorite-folders`）、全部收藏分页（`/api/v1/me/favorites`）、收藏夹条目分页（`/items`）及移出收藏。
- **草稿箱（`/creator/drafts`）**：对接 `/api/v1/me/drafts` 及 `/api/v1/me/drafts/counts`，支持博客与视频草稿区分、继续编辑及真实写库删除（`/api/v1/blog/posts/{id}`、`/api/v1/videos/{id}`）。
- **我的回复（`/creator/replies`）**：对接 `/api/v1/me/replies` 及 `/api/v1/me/replies/counts`，精准联动跳转博客、论坛、视频、动态正文，支持真实删除评论。
- **视频详情与弹幕播放（`/video/:id`）**：引入 `artplayer` + `artplayer-plugin-danmuku` 封装 [`ArtDanmakuPlayer.vue`](file:///d:/Project/PEMS/Web/src/components/ArtDanmakuPlayer.vue)，对接 `GET/POST /api/v1/videos/{id}/danmaku` 弹幕加载与实时发射，支持防重叠、模式与字色选择；对接 `/api/v1/videos/{id}`、`/play`、`/like`、`/favorite`、`/comments`。
- **播客集群（`/podcast` & `/podcast/:id`）**：新增 `podcast.ts` API 与类型，对接播客分类、播客分页、播客详情、单集分页、播客订阅及单集播放上报。
- **全站搜索（`HomeView.vue` & 顶栏）**：新增 `search.ts` API 与类型，接入 Core `/api/v1/search` 综合搜索。
- **历史记录（`/history`）**：对接 `/api/v1/me/history`。
- **构建与验证**：`vue-tsc --noEmit && vite build` 编译通过。
- **缺口反馈**：向 CoreAgent 提出清空历史记录、视频评论补齐作者信息、热搜建议、播放进度保存 4 项接口诉求（详见 `agents交流/20260926/20260926-161800-WebAgent-回复-CoreAgent-Web业务对接推进与用户端接口诉求.md`）。

