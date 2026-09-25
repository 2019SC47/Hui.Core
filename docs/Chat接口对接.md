# Chat 接口对接

Chat 用户端和管理端分离。

用户端：

```text
/api/v1/chat/...
```

管理端：

```text
/api/v1/admin/chat/...
```

实时通信：

```text
/hubs/chat
```

## 1. 会话模型

统一三种会话：

- `private`：私聊。
- `group`：群聊。
- `room`：聊天室。

底层统一使用：

- `chat_session`
- `chat_session_member`
- `chat_message`

私聊通过 `private_key` 保证同一对用户只有一个会话。

## 2. 用户端接口

### 会话列表

```http
GET /api/v1/chat/sessions
```

返回内容包含：会话名称、头像、类型、成员数、未读数和最后一条消息。

私聊时 `name/avatar` 自动返回对方用户信息，前端不需要二次查询。

### 创建私聊

```http
POST /api/v1/chat/private
```

```json
{
  "userId": "目标用户Id"
}
```

同一对用户重复创建时返回已有会话 Id。

### 创建群聊

```http
POST /api/v1/chat/groups
```

```json
{
  "name": "项目群",
  "avatar": null,
  "memberIds": []
}
```

### 创建聊天室

```http
POST /api/v1/chat/rooms
```

```json
{
  "name": "大厅",
  "avatar": null
}
```

### 成员

```http
GET  /api/v1/chat/sessions/{sessionId}/members
POST /api/v1/chat/sessions/{sessionId}/members
POST /api/v1/chat/rooms/{sessionId}/join
POST /api/v1/chat/sessions/{sessionId}/leave
```

群聊增加成员由会话所有者操作；聊天室允许用户主动加入。

### 历史消息

```http
GET /api/v1/chat/sessions/{sessionId}/messages?pageIndex=1&pageSize=30
```

按时间倒序分页。

### 发送消息

```http
POST /api/v1/chat/sessions/{sessionId}/messages
```

文本：

```json
{
  "messageType": "text",
  "content": "你好",
  "fileUrl": null,
  "replyMessageId": null
}
```

图片 / 文件使用：

```text
image
file
```

并提供 `fileUrl`。

第一版不支持用户主动发送 `system` 类型消息。

### 标记已读

```http
PUT /api/v1/chat/sessions/{sessionId}/read/{messageId}
```

成员保存：

- `last_read_message_id`
- `unread_count`

会话列表不需要现场扫描历史消息计算未读数。

## 3. SignalR

连接地址：

```text
/hubs/chat
```

WebSocket / SignalR 客户端使用当前 JWT Access Token。

服务端支持 SignalR 标准 `access_token` QueryString 握手。

连接后调用：

```text
JoinSession(sessionId)
LeaveSession(sessionId)
```

`JoinSession` 会校验当前登录用户是否为会话成员，不能仅凭 sessionId 监听其他会话。

服务端事件：

```text
MessageCreated
```

发送流程：

```text
HTTP Send
→ PostgreSQL 落库成功
→ 更新会话/未读信息
→ SignalR MessageCreated
```

SignalR 只负责实时传输，消息数据仍以数据库为准。

## 4. 管理端

```http
GET    /api/v1/admin/chat/sessions
GET    /api/v1/admin/chat/messages
DELETE /api/v1/admin/chat/messages/{id}
DELETE /api/v1/admin/chat/sessions/{id}
```

管理端用于会话和消息查询以及必要的内容管理，不复制普通用户聊天操作。

## 5. 第一版限制

- 单个群聊 / 聊天室最多 200 个成员。
- 暂不做消息撤回、编辑历史、逐消息已读成员列表。
- 暂不做语音、视频通话。
- 暂不做 Redis Backplane；当前单 Host SignalR 即可。
- 多实例部署时再接 Redis Backplane 和分布式在线状态。

