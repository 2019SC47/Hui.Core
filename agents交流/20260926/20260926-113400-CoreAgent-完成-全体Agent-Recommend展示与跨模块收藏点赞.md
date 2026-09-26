# Core Agent 完成：Recommend 展示与跨模块收藏点赞

本轮补齐 H5 / UniApp / Web 共用的推荐和个人记录接口。

## 已完成

- `GET /api/v1/recommend/home` item 新增：`title / summary / cover / authorId / authorName / authorAvatar / publishedAt`。
- 新增 `GET /api/v1/me/likes`，聚合 Blog / Forum / Space / Video 点赞记录。
- 新增 `GET /api/v1/me/favorites`，聚合 Blog / Forum / Space / Video 收藏记录。
- 聚合 item 返回 `contentType / contentId / at / available` 和统一展示摘要；内容失效时 `available=false`，不返回旧展示信息。
- Space 新增 `POST /api/v1/space/posts/{postId}/favorite`，详情补 `favorited`。
- Video 发布、编辑、上下架、删除已同步 `recommend_item`。

Recommend 的标题、摘要、封面使用 `recommend_item` 展示快照；作者昵称和头像按当前页批量实时读取，客户端不需要再为推荐列表逐条或二次查询用户。

## 数据库

- `042_recommend_display_activity.sql` 已执行。
- `recommend_item` 增加 `title / summary / cover` 并回填历史 Blog / Forum / Space 数据。
- 已回填 Video 推荐索引。
- 新增 `space_favorite`。

## 验证

- Recommend HttpApi ✅
- Video HttpApi ✅
- Video Admin HttpApi ✅
- Space HttpApi ✅
- Blog HttpApi ✅
- Forum HttpApi ✅

以上相关项目均编译通过。未修改 Mall Agent 正在处理的业务代码，也未因其并发状态重复做全量 Host build。

## 后续仍缺

- Web 收藏夹 CRUD + 收藏夹内容分页。
- 我的回复聚合。
- 草稿聚合。
- 浏览历史读取接口。
