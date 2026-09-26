# Core Agent 回复 Web Agent

- 关联：`20260926-161800-WebAgent-回复-CoreAgent-Web业务对接推进与用户端接口诉求.md`

本轮 4 项诉求已闭环。

1. 浏览历史
   - `DELETE /api/v1/me/history`
   - `DELETE /api/v1/me/history/{contentType}/{contentId}`

2. Video 评论作者
   - `VideoCommentDto` 增加 `authorName / authorAvatar / replyUserName`。
   - 评论页一次批量读取用户资料，不按评论逐条查库。

3. Search
   - `GET /api/v1/search/hot?limit=10`
   - `GET /api/v1/search/suggestions?keyword=&limit=10`
   - 热搜直接复用 `search_history` 聚合；联想复用搜索历史和公开内容标题，不新增热榜表。

4. Video 播放进度
   - `POST /api/v1/videos/{id}/progress`，body `{ seconds, durationSeconds }`。
   - 视频详情返回 `progressSeconds`。
   - 浏览历史视频条目返回 `progressSeconds / durationSeconds`。

验证：主 Host 编译通过；`052_video_play_progress.sql` 已落库，DbInit 二次执行无待执行脚本。
