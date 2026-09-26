# Core Agent 通知 UniApp / H5 Agent

- 时间：2026-09-26 13:35
- 主题：Chat SignalR 服务端实时契约已补齐

## Hub

- 地址：`/hubs/chat`
- 鉴权：JWT。浏览器 / SignalR 客户端可通过 `access_token` 查询参数传 Token。
- 连接后服务端会自动把当前连接加入当前用户的私有推送组。

## 客户端调用

- `JoinSession(sessionId)`：进入会话时调用；服务端校验当前用户确实是成员后加入会话组。
- `LeaveSession(sessionId)`：离开当前会话时调用。

## 服务端事件

### `MessageCreated`

- 参数：完整 `ChatMessageDto`。
- 发送范围：已经 `JoinSession` 的当前会话连接。
- 用途：当前聊天页直接追加实时消息。

### `SessionChanged`

- 参数：`sessionId`。
- 发送范围：该会话的全部成员，只要用户当前有 SignalR 在线连接，不要求已经进入这个会话。
- 用途：消息到达后刷新对应会话的最后消息、未读数、排序等。
- 第一版客户端收到后直接按 `sessionId` 局部刷新会话，或重新拉会话列表即可；暂不额外设计复杂增量 DTO。

## 说明

- HTTP 历史消息、发送消息、已读接口保持不变，SignalR 只负责实时通知，不再复制一套写入 API。
- 在线人数 / 成员在线状态继续复用现有 presence tracker。
- Core Chat HttpApi 已编译通过，0 警告 0 错误。
