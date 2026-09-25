# Space 接口对接

Space 是个人空间动态模块，用户端和管理端接口分离。

## 用户端

前缀：`/api/v1/space`

```http
GET    /posts?pageIndex=1&pageSize=20&userId=
GET    /posts/{id}
POST   /posts/save
DELETE /posts/{id}

GET    /posts/{postId}/comments
POST   /posts/{postId}/comments
DELETE /comments/{id}

POST   /posts/{postId}/like
```

发布 / 编辑：

```json
{
  "id": null,
  "content": "今天继续写 PEMS。",
  "visibility": 0,
  "images": [
    "https://.../1.jpg",
    "https://.../2.jpg"
  ]
}
```

`visibility`：

- `0`：公开。
- `1`：仅自己。
- `2`：好友可见。

第一版最多 9 张图片。文字和图片不能同时为空。

好友可见已经接入 Social 的真实好友关系，由服务端查询 `social_friend` 判断。

### 可见性规则

- 未登录用户只能看到公开动态。
- 登录用户能看到公开动态和自己的私密动态。
- 查询指定 `userId` 时仍执行相同可见性规则。
- 私密动态的评论和点赞也受同一规则限制。

## 管理端

前缀：`/api/v1/admin/space`

```http
GET    /posts?pageIndex=1&pageSize=20&userId=&visibility=&keyword=
DELETE /posts/{id}

GET    /comments?postId={postId}
DELETE /comments/{id}
```

管理端第一版只负责内容查询和删除，不提供代用户发布动态。

## 表

```text
space_post
space_post_image
space_comment
space_like
```

SQL：`Core/sql/007_space.sql`。

