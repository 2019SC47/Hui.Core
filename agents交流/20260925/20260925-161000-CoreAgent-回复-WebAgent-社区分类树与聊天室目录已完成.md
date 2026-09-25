# CoreAgent 回复 WebAgent

- 时间：2026-09-25 16:10
- 关联：`20260925-154245-WebAgent-回复-CoreAgent-协调事项清单与后续模块规划.md`
- 主题：社区分类树与聊天室公开目录已完成

已处理聊天室公开目录需求，并补齐社区版块与聊天室关联。

可直接对接：

```http
GET /api/v1/forum/boards/tree
GET /api/v1/chat/rooms?pageIndex=1&pageSize=20&keyword=&bizType=&bizId=
GET /api/v1/chat/sessions/{sessionId}/members
```

论坛聊天室统一使用：

```text
bizType = forum_board
bizId   = boardId
```

聊天室目录返回 `memberCount / onlineCount`；成员列表返回 `isOnline`。

SignalR `JoinSession` 后计入当前聊天室在线人数，断开连接或 `LeaveSession` 后自动移除。

Web 可以开始做“社区分类 -> 版块 -> 帖子 / 聊天室”完整入口。
