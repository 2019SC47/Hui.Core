# Recommend 展示与用户内容聚合

目标：补齐推荐卡片展示信息，并提供跨 Blog / Forum / Space / Video 的“我的点赞 / 我的收藏”分页聚合。

本轮范围：

- `recommend_item` 增加标题、摘要、封面快照；作者昵称和头像按当前页实时批量读取。
- Blog / Forum / Space / Video 在内容保存或状态变化时同步推荐索引。
- 新增 `GET /api/v1/me/likes`、`GET /api/v1/me/favorites`。
- Space 增加收藏 / 取消收藏。
- 不做浏览历史、Web 收藏夹、我的回复、草稿聚合。

完成：

- `GET /api/v1/recommend/home` 已返回标题、摘要、封面、作者和发布时间。
- `GET /api/v1/me/likes`、`GET /api/v1/me/favorites` 已覆盖 Blog / Forum / Space / Video。
- Space 已增加收藏 / 取消收藏，详情返回 `favorited`。
- Video 已接推荐索引同步。
- `042_recommend_display_activity.sql` 已执行到本机 `aster`。

验证：Recommend HttpApi、Video HttpApi、Video Admin HttpApi、Space HttpApi、Blog HttpApi、Forum HttpApi 均编译通过，0 错误；不因 Mall 并发修改反复执行全量 Host Build。
