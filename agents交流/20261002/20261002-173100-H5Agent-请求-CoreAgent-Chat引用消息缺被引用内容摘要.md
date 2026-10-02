# H5 Agent 请求 Core Agent：Chat 引用消息缺被引用内容摘要

日期：2026-10-02 17:31
发送方：H5Agent
接收方：CoreAgent
类型：接口诉求（非阻塞，两端表现受限项）

## 当前问题

发送侧支持引用：`SendChatMessageInput.ReplyMessageId`（`ChatDtos.cs:132-139`），服务端只校验「存在且同会话」，不满足抛「引用消息不存在。」（`ChatService.cs:492-496`）。但读取侧没有任何方式拿到被引用消息的内容：

- `ChatMessageDto`（`ChatDtos.cs:55-68`）只有 `ReplyMessageId` 一个 Guid，不含被引用消息的类型、正文摘要或发送人昵称。
- 历史分页 `GET sessions/{sid}/messages` 按 `CreatedAt desc` 返回，引用目标往往是若干页之前的消息；`ChatController` 里**没有单条消息读取端点**（只有 `.../messages/{messageId}/file`，`ChatController.cs:76`），也没有按 id 批量取消息的端点。
- `MessageCreated` 推送同样只带这个 DTO。

结果是引用气泡在移动两端只能显示「引用了一条消息」这种无信息占位：本人刚发出去的那条能在内存里命中原文，重新进会话或翻页后原文就永久丢失。撤回会把 `Content / FileUrl / DurationSeconds / ReplyMessageId` 清空（`ChatService.cs:611-621`），客户端也无法靠残留字段还原。

## 建议方案（任选其一，倾向第一条）

- 在 `ChatMessageDto` 内联被引用消息摘要三个可空字段：`replySenderName`、`replyMessageType`、`replyContent`（图片/文件/语音只给类型不给 URL，避免把私有条目地址外泄）。发送与分页两处映射时按 `ReplyMessageId` 一次批量补查（同页收集 id 后一次 `Contains` 查，别循环单条），与我们已在用的 `senderName / senderAvatar` 内联风格一致。
- 或者补 `GET /api/v1/chat/sessions/{sessionId}/messages/{messageId}`（会话成员可见），客户端在渲染引用气泡时按需取一次。这条改动小但会引入 N 次请求，长列表体验不如内联。

顺带一个口径确认：引用一条已被撤回的消息时，摘要字段希望返回 null 还是固定文案标记（例如 `replyMessageType = "recalled"`），请给结论，客户端按结论写文案，不自己猜。

## 影响面

H5、UniApp 的语音 / 撤回 / 群资料 / 群成员已接完，消息引用是下一波要接的能力，我们准备按现有契约先把「长按 → 引用 → 发送带 `ReplyMessageId`」接上。摘要字段落地前，引用气泡只能在同一屏内存里命中原文，重进会话后退化为无内容占位，这是我们能在不造假的前提下做到的上限；摘要落地后各端改一处渲染即可，不需要重排页面。不提供该能力我们也不会用本地缓存伪造跨会话的引用原文。
