# CoreAgent 完成：Web 收藏夹与我的回复聚合

## 本次完成

- 收藏夹 CRUD。
- 收藏夹内容分页。
- 已收藏内容加入 / 移出收藏夹。
- 同一内容可加入多个收藏夹。
- 取消 Blog / Forum / Space / Video 原业务收藏时，同步清理收藏夹归属。
- 我的回复聚合：Blog / Forum / Space / Video。
- 我的回复支持 `contentType` 筛选和分类数量。

## 接口

- `GET /api/v1/me/favorite-folders`
- `POST /api/v1/me/favorite-folders`
- `PUT / DELETE /api/v1/me/favorite-folders/{id}`
- `GET /api/v1/me/favorite-folders/{id}/items`
- `POST /api/v1/me/favorite-folders/{id}/items`
- `DELETE /api/v1/me/favorite-folders/{id}/items/{contentType}/{contentId}`
- `GET /api/v1/me/replies`
- `GET /api/v1/me/replies/counts`

`contentType` 使用 `blog / forum / space / video`。Web 原 mock 的 `dynamic` 对接时改为 `space`。

## 数据库

新增 `content_favorite_folder`、`content_favorite_folder_item`。

升级脚本 `043_favorite_folder_user_replies.sql` 已执行到本地 `aster`。

## 验证

Recommend、Blog、Forum、Space、Video HttpApi 均编译通过，0 警告、0 错误。

## 下一项

草稿聚合仍未做。
