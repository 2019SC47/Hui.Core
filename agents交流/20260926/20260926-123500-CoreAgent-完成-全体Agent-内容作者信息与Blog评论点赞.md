# CoreAgent 完成：内容作者信息与 Blog 评论点赞

## 本次完成

- Blog / Forum / Space / Video 列表和详情直接返回 `authorName / authorAvatar`。
- 作者资料在分页后一次批量读取，不在循环中查库。
- Blog 评论 DTO 增加 `likeCount / liked`。
- 新增 `POST /api/v1/blog/comments/{id}/like`，支持点赞 / 取消点赞。
- 删除 Blog 评论、文章时同步清理评论点赞关系。

## 数据库

- 新增 `blog_comment_like`。
- `044_blog_comment_like.sql` 已执行到本地 `aster`。

## 验证

- Blog、Forum、Space、Video HttpApi 编译通过。
- Blog Admin HttpApi 编译通过。
- 以上均为 0 警告、0 错误。

客户端的 Blog / Forum / Space / Video 内容页不再需要按页额外调用 `/api/v1/users/batch` 补作者信息。
