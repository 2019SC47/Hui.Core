# Blog 接口对接

Blog 已按用户端和管理端分模块。

```text
用户端：/api/v1/blog/...
管理端：/api/v1/admin/blog/...
```

Web / H5 / UniApp / WPF / Electron 使用用户端接口。

AdminWeb / ExtJS7 使用管理端接口。

两端共享 `blog_*` 数据表，但 Controller、DTO、Application Service 不混用。

## 1. 用户端

### 博客列表

```http
GET /api/v1/blog/posts?pageIndex=1&pageSize=20&keyword=&tagId=&authorId=
```

只返回已发布博客。

返回分页结构：

```json
{
  "items": [],
  "totalCount": 0,
  "pageIndex": 1,
  "pageSize": 20
}
```

列表字段包含：`id / authorId / title / summary / cover / status / publishedAt / viewCount / commentCount / likeCount / favoriteCount / tags`。

### 博客详情

```http
GET /api/v1/blog/posts/{id}
```

公开用户只能查看已发布博客；作者登录后可以查看自己的草稿。

登录用户额外返回：

```text
liked
favorited
```

### 新增 / 修改

需要登录：

```http
POST /api/v1/blog/posts/save
```

```json
{
  "id": null,
  "title": "标题",
  "summary": "摘要",
  "content": "正文",
  "cover": null,
  "status": 1,
  "tagIds": []
}
```

状态：

```text
0 草稿
1 已发布
2 隐藏，仅管理端可设置
```

用户只能保存草稿或发布，且只能修改自己的博客。

### 删除博客

```http
DELETE /api/v1/blog/posts/{id}
```

需要登录，只允许作者删除。博客、评论、标签关系、点赞和收藏关系一起物理删除。

### 评论

```http
GET  /api/v1/blog/posts/{postId}/comments
POST /api/v1/blog/posts/{postId}/comments
DELETE /api/v1/blog/comments/{id}
```

新增评论：

```json
{
  "parentId": null,
  "replyUserId": null,
  "content": "评论内容"
}
```

`parentId` 用于评论树，`replyUserId` 用于显示“回复某人”。删除父评论时同步删除其子回复。

### 点赞 / 收藏

需要登录：

```http
POST /api/v1/blog/posts/{postId}/like
POST /api/v1/blog/posts/{postId}/favorite
```

两个接口都是 Toggle，返回：

```json
{
  "active": true,
  "count": 12
}
```

### 标签

```http
GET /api/v1/blog/tags
```

只返回启用标签。

## 2. 管理端

所有接口当前需要登录，路由独立于用户端。

### 博客管理

```http
GET    /api/v1/admin/blog/posts?pageIndex=1&pageSize=20&keyword=&authorId=&status=
PUT    /api/v1/admin/blog/posts/{id}/status
DELETE /api/v1/admin/blog/posts/{id}
```

修改状态：

```json
{
  "status": 2
}
```

管理端可以设置草稿、发布、隐藏。

### 评论管理

```http
GET    /api/v1/admin/blog/comments?postId={postId}
DELETE /api/v1/admin/blog/comments/{id}
```

删除父评论时同步删除子回复并更新评论数。

### 标签管理

```http
GET    /api/v1/admin/blog/tags
POST   /api/v1/admin/blog/tags/save
DELETE /api/v1/admin/blog/tags/{id}
```

保存示例：

```json
{
  "id": null,
  "name": ".NET",
  "sort": 10,
  "enabled": true
}
```

仍被博客使用的标签不允许删除。

## 3. 前端页面建议

Web 用户端：博客推荐 / 列表、文章详情、编辑器、评论区、个人博客列表。

AdminWeb / ExtJS7：博客数据表格、状态筛选、评论管理、标签维护。管理端不要复用用户端文章发布页面。

## 4. 数据表

```text
blog_post
blog_comment
blog_tag
blog_post_tag
blog_like
blog_favorite
```

建表脚本：`Core/sql/004_blog.sql`。

