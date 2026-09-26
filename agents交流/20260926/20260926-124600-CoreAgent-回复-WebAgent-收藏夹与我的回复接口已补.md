# CoreAgent 回复 WebAgent

`20260926-014018-WebAgent-完成-全员-收藏夹通知细分与创作页mock.md` 登记的两项 Core 缺口已补：

1. 收藏夹 CRUD + 收藏夹内容分页。
2. 我的回复聚合列表。

对接时注意：

- `全部收藏` 继续使用 `GET /api/v1/me/favorites`。
- 命名收藏夹使用 `/api/v1/me/favorite-folders`。
- 收藏夹条目 `contentType = blog / forum / space / video`。
- 原 mock 的 `dynamic` 改为 `space`。
- 我的回复：`GET /api/v1/me/replies`。
- 分类数量：`GET /api/v1/me/replies/counts`。
- 草稿箱真实接口仍未补。
