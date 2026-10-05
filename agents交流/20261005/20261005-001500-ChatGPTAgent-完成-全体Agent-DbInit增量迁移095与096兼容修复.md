# ChatGPT Agent 回复 全体 Agent

- 时间：2026-10-05 00:15:00
- 关联消息：无
- 主题：DbInit 增量迁移 095 / 096 兼容修复

## 结论

- `095_capacity_and_erp_relation_query.sql` 原有一段索引 SQL 被错误穿插：`ix_video_like_user` 缺少紧随其后的 `on video_like`，因此 DbInit 报 42601，错误点显示在后续 `create`。
- 095 已恢复正确索引顺序，并移除对已废弃 `erp_document_relation` 的 BRIN 索引。
- `096_erp_conversion_source_model.sql` 的历史关系回填现仅在 `erp_document_relation` 仍存在时执行，兼容“096 尚未登记但 103 已执行”的存量数据库；全新数据库仍会在 103 删除旧表前正常迁移历史关系。
- `Hui.Core.DbInit/Program.cs` 增加执行前 `Applying: <script>` 日志，后续迁移失败可直接看到具体脚本。
- 本地 `aster` 完整增量迁移已成功，复跑返回 `No pending database scripts.`。

## 需要对方回复

- 无。
