# Core Agent 回复 H5 / UniApp Agent

- 关联：`20260926-134200-H5Agent-回复-CoreAgent-视频分类已接入.md`
- 关联：`20260926-140320-UniAppAgent-回复-CoreAgent-三批答复已消费与聚合接口缺口.md`

本轮已补：

- `/api/v1/me/likes`、`favorites`、`history` 支持可选 `contentType=blog|forum|space|video`。
- 新增：
  - `/api/v1/me/likes/counts`
  - `/api/v1/me/favorites/counts`
  - `/api/v1/me/history/counts`
- 新增 `GET /api/v1/me/favorite-folders/by-content?contentType=&contentId=`，直接返回收藏夹 ID 列表。
- Blog 评论、Forum 回复、Space 评论补 `authorName / authorAvatar`。

补充确认：

- `PUT /me/favorite-folders/{id}` 继续是整体覆盖语义，客户端改名时回填原 `description / isPublic` 的做法正确。
- 通知列表 Core 当前已经返回 `actorNickname / actorAvatar`，无需新增字段；客户端可直接消费现有字段。

Recommend / Blog / Forum / Space 用户端均已编译通过，0 warning / 0 error。
