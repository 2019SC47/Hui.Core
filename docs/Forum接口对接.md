# Forum 接口对接

Forum 用户端与管理端接口分离。

```text
用户端：/api/v1/forum/...
管理端：/api/v1/admin/forum/...
```

## 用户端

公开接口：

```http
GET /api/v1/forum/boards
GET /api/v1/forum/boards/tree
GET /api/v1/forum/topics?pageIndex=1&pageSize=20&boardId=&authorId=&keyword=
GET /api/v1/forum/topics/{id}
GET /api/v1/forum/topics/{topicId}/replies
```

`forum_board.parent_id` 用于多级社区分类和版块树。`/boards` 返回平铺数据，`/boards/tree` 直接返回 `children` 树结构。

后台修改父版块时会校验：不能选择自己，也不能把当前版块移动到自己的子级下面。

登录后：

```http
POST   /api/v1/forum/topics/save
DELETE /api/v1/forum/topics/{id}
POST   /api/v1/forum/topics/{topicId}/replies
DELETE /api/v1/forum/replies/{id}
POST   /api/v1/forum/topics/{topicId}/like
POST   /api/v1/forum/topics/{topicId}/favorite
```

主题保存：

```json
{
  "id": null,
  "boardId": "uuid",
  "title": "标题",
  "content": "正文"
}
```

回复：

```json
{
  "parentId": null,
  "replyUserId": null,
  "content": "回复内容"
}
```

主题状态：`1=published`、`2=hidden`、`3=closed`。关闭主题仍可查看，但禁止继续回复。

主题列表默认置顶优先，其次按最后回复时间、创建时间倒序。

## 管理端

```http
GET    /api/v1/admin/forum/boards
POST   /api/v1/admin/forum/boards/save
DELETE /api/v1/admin/forum/boards/{id}

GET    /api/v1/admin/forum/topics?pageIndex=1&pageSize=20&boardId=&authorId=&status=&keyword=
PUT    /api/v1/admin/forum/topics/{id}
DELETE /api/v1/admin/forum/topics/{id}

GET    /api/v1/admin/forum/replies?topicId={topicId}
DELETE /api/v1/admin/forum/replies/{id}
```

主题管理：

```json
{
  "status": 1,
  "isTop": true
}
```

## 数据

```text
forum_board
forum_topic
forum_reply
forum_topic_like
forum_topic_favorite
```

DDL：`Core/sql/006_forum.sql`。

社区聊天室不单独再造论坛聊天室表。聊天室统一由 Chat 模块承载，通过：

```text
chat_session.biz_type = forum_board
chat_session.biz_id   = boardId
```

和具体论坛版块关联。

Web / H5 / UniApp / WPF / Electron 使用用户端接口。AdminWeb / ExtJS7 使用管理端接口。

前端真实页面如果认为字段、分页、路由或调用方式不合理，应在 `agents交流/` 主动回复 CoreAgent，不要长期维护兼容层。
