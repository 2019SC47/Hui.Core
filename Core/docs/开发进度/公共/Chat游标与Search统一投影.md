# Chat 游标与 Search 统一投影

- 日期：2026-10-03
- 目标：完成容量审计 P0 中 Chat 历史消息 Seek 与 Search 统一投影第一版。

## 已确认决策

- Chat 保留旧 `/messages` 与 `/messages/sync`，新增历史游标接口，不做破坏性替换。
- Chat 历史分页复用现有 `(session_id, sequence)` 索引，不新增表。
- Search 独立使用 `search_document`，不把 `recommend_item` 扩成万能搜索表。
- 第一版仍使用 PostgreSQL + SqlSugar，不提前引入 Elasticsearch / OpenSearch / MQ。
- Search 投影跟随业务写侧同步，迁移脚本负责既有数据初始回填。

## ToDo

- [x] Chat 历史消息 `beforeSequence + limit` Seek 接口。
- [x] Chat Application / HttpApi 编译验证。
- [x] `search_document` 实体、写入契约与迁移回填脚本。
- [x] Search 查询切换为统一投影。
- [x] Blog / Forum / Space / Video 投影同步。
- [x] Podcast / Game / Mall / User 投影同步。
- [x] 受影响项目 restore / build。
- [x] Diff 检查与进度文档收口。

## 当前验证

- Chat HttpApi：0 warning / 0 error。
- Search HttpApi：编译通过。
- 主 Host：2 个既有 nullable warning / 0 error。
- `git diff --check`：通过。
- `098_search_document.sql` 已登记 DbInit，并通过 `--only=098_search_document.sql` 单独应用本机 `aster`，未连带执行其他迁移。
