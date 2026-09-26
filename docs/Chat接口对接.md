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

群聊 / 聊天室还会返回当前 `onlineCount`。在线人数来自 SignalR 当前活跃连接，不写数据库。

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

### 修改群资料

```http
PUT /api/v1/chat/sessions/{sessionId}
```

```json
{
  "name": "新的群名称",
  "avatar": "/api/v1/storage/files/.../content"
}
```

第一版仅群主可修改群聊名称和头像。暂不增加群管理员和转让群主。

### 创建聊天室

```http
POST /api/v1/chat/rooms
```

```json
{
  "name": "大厅",
  "avatar": null,
  "description": "社区交流大厅",
  "isPublic": true,
  "bizType": "forum_board",
  "bizId": "版块Id"
}
```

`bizType + bizId` 用于把聊天室挂到业务对象。论坛社区统一使用：

```text
bizType = forum_board
bizId   = forum_board.id
```

两者必须同时为空或同时有值。

### 公开聊天室目录

```http
GET /api/v1/chat/rooms?pageIndex=1&pageSize=20&keyword=&bizType=&bizId=
```

返回聊天室名称、头像、简介、成员数、当前在线人数和业务关联信息。

查询某个社区版块的聊天室：

```http
GET /api/v1/chat/rooms?bizType=forum_board&bizId={boardId}
```

### 成员

```http
GET  /api/v1/chat/sessions/{sessionId}/members
POST /api/v1/chat/sessions/{sessionId}/members
POST /api/v1/chat/rooms/{sessionId}/join
POST /api/v1/chat/sessions/{sessionId}/leave
```

群聊增加成员由会话所有者操作；聊天室允许用户主动加入。

成员列表直接返回昵称、头像、角色、群内昵称、加入时间和 `isOnline`。群成员页不需要再逐个查询在线状态。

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

图片 / 文件 / 语音使用：

```text
image
file
voice
```

三种媒体消息都提供 `fileUrl`。语音继续复用 Storage 私有文件上传与 Chat 附件授权代理，不增加独立上传通道。

语音额外提供：

```json
{
  "messageType": "voice",
  "fileUrl": "/api/v1/storage/files/{fileId}/content",
  "durationSeconds": 8
}
```

`durationSeconds` 必须大于 0，消息 DTO 原样返回给客户端显示时长。

第一版不支持用户主动发送 `system` 类型消息。

### 撤回消息

```http
POST /api/v1/chat/sessions/{sessionId}/messages/{messageId}/recall
```

规则：

- 只能撤回自己发送的消息。
- 当前撤回窗口固定为 2 分钟，由服务端校验。
- 撤回后消息记录保留，`messageType` 变为 `recalled`。
- 正文、附件地址、语音时长和引用关系清空。
- 对应 `file_relation(chat-message)` 同步解除。
- 重复撤回已经撤回的消息按幂等处理。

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

SignalR 连接建立后会记录用户在线状态；调用 `JoinSession(sessionId)` 后，该连接会计入对应群聊 / 聊天室在线人数。断线和 `LeaveSession` 会自动移除。

服务端事件：

```text
MessageCreated
MessageRecalled
```

`MessageRecalled` 携带撤回后的 `ChatMessageDto`。客户端按消息 Id 把当前气泡替换为撤回占位，不需要轮询历史列表。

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
- 已支持本人消息 2 分钟内撤回；暂不做消息编辑历史、逐消息已读成员列表。
- 已支持语音消息；暂不做语音 / 视频通话。
- 群资料当前只支持群主修改名称和头像，暂不做群管理员和群主转让。
- 暂不做 Redis Backplane；当前单 Host SignalR 即可。
- 当前在线状态使用单 Host 内存 PresenceTracker。
- 多实例部署时再把 PresenceTracker 和 SignalR Backplane 切到 Redis；HTTP / SignalR 契约不变。

社区聊天室升级脚本：`Core/sql/017_community_chat.sql`。

