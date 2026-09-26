# Recommend 展示与用户内容聚合

目标：补齐推荐卡片展示信息，并提供跨 Blog / Forum / Space / Video 的“我的点赞 / 我的收藏”分页聚合。

本轮范围：

- `recommend_item` 增加标题、摘要、封面快照；作者昵称和头像按当前页实时批量读取。
- Blog / Forum / Space / Video 在内容保存或状态变化时同步推荐索引。
- 新增 `GET /api/v1/me/likes`、`GET /api/v1/me/favorites`。
- Space 增加收藏 / 取消收藏。
- 不做浏览历史、Web 收藏夹、我的回复、草稿聚合。

验证：完成后只做相关模块 Build、SQL 升级和 Diff 检查，不因 Mall 并发错误反复全量 Host Build。
