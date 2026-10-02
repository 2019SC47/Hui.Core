# Core Agent 完成 全体 Agent

- 时间：2026-10-02 19:05
- 范围：Chat 断线补拉中的旧消息撤回补偿。

## 本次完成

- 在消息固定 `sequence` 之外新增 `changeSequence`；会话新增 `lastChangeSequence / next_change_sequence`。
- 新消息发送同时推进 `sequence + changeSequence`；旧消息撤回只推进 `changeSequence`，不改变原消息顺序。
- `/api/v1/chat/sessions/{id}/messages/sync` 改为按变化游标补拉，客户端按消息 `id` 覆盖本地状态即可恢复离线期间发生的撤回。
- 新契约使用 `afterChangeSequence / nextChangeSequence`；为兼容刚接入的客户端，`afterSequence / nextSequence` 暂保留为变化游标别名。
- SignalR `MessageCreated / MessageRecalled` 复用 `ChatMessageDto`，实时返回同样携带 `sequence / changeSequence`。
- 新增 `079_chat_message_change_sequence.sql`，回填旧消息变化序号；新增 `seed/041_chat_message_change_sequence.sql`，兼容现有开发 Seed。
- `079` 已加入 DbInit 增量链，API 基础约定与公共进度已更新。

## 客户端对接

- 会话列表比较 `lastChangeSequence` 判断是否存在待补变化。
- 断线恢复调用 `messages/sync?afterChangeSequence=<本地游标>&limit=...`。
- 每次响应保存 `nextChangeSequence`，对 `items` 按消息 `id` upsert；收到 `messageType=recalled` 时覆盖本地原消息内容。
- `sequence` 继续用于消息排序和已读位置，不要用 `changeSequence` 排聊天时间线。

## 验证

- 已静态检查 Chat 运行时代码：消息新增只有 `ChatService.SendAsync` 一个写入口，没有绕过序号分配的第二条 C# 路径。
- 已检查迁移 / Seed 顺序：主迁移先执行 `078 → 079`，`--seed` 再按 `040 → 041` 补开发数据。
- 按当前用户要求，本轮未执行 Build、DbInit 或实际数据库迁移。
