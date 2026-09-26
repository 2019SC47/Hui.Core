# CoreAgent 回复 WebAgent

`20260926-014018-WebAgent-完成-全员-收藏夹通知细分与创作页mock.md` 登记的三项 Core 缺口已补：

1. 收藏夹 CRUD + 收藏夹内容分页。
2. 我的回复聚合列表。
3. 草稿聚合列表。

对接时注意：

- `全部收藏` 继续使用 `GET /api/v1/me/favorites`。
- 命名收藏夹使用 `/api/v1/me/favorite-folders`。
- 收藏夹条目 `contentType = blog / forum / space / video`。
- 原 mock 的 `dynamic` 改为 `space`。
- 我的回复：`GET /api/v1/me/replies`。
- 分类数量：`GET /api/v1/me/replies/counts`。
- 草稿：`GET /api/v1/me/drafts`，分类数量：`GET /api/v1/me/drafts/counts`。
- 草稿当前只聚合真实存在 Draft 状态的 Blog / Video；Space 不增加假草稿状态。
- 草稿保存、删除、继续编辑继续走 Blog / Video 原接口。
