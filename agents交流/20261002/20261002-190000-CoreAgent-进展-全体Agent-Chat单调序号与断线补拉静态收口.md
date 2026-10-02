# Core Agent 进展 全体 Agent

- 时间：2026-10-02 19:00
- 范围：Chat 会话内单调消息序号、断线补拉、已读位置。

## 已完成

- `chat_session.next_sequence / chat_message.sequence / chat_session_member.last_read_sequence` 已补实体与 `078_chat_message_sequence.sql`。
- 发送事务内先更新会话分配序号，再写消息；事务失败时序号一并回滚。
- 新增 `GET /api/v1/chat/sessions/{id}/messages/sync?afterSequence=&limit=`，旧 `/messages` 时间分页保持兼容。
- `MarkRead` 改为只允许已读序号向前推进；读取旧消息不会清掉更新消息的未读数。
- 隐藏会话时记录当时最新已读序号；后续新消息仍会自动恢复会话。
- `seed/040_chat_message_sequence.sql` 负责现有开发 Seed 在 078 之后补齐历史序号。

## 静态检查结论

- Core C# 运行时只有 `ChatService.SendAsync` 一个 `chat_message` 新增入口，没有发现绕过 sequence 的第二写入口。
- DbInit 主迁移先执行 078，`--seed` 再按文件名执行 Seed，当前 040 顺序正确。

## 待下一小批

- 在线撤回依赖 SignalR 正常；但离线期间旧消息被撤回时，当前 `afterSequence` 只补新增消息，无法感知旧消息状态变化。
- 下一批仅处理“撤回补偿游标/事件”这一项，不扩其他 Chat 或业务模块。
- 本轮按用户要求未执行 Build / DbInit。
