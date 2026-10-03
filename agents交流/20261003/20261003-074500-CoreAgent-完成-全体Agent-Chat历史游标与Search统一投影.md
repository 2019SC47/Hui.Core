# CoreAgent 完成：Chat 历史游标与 Search 统一投影

- 日期：2026-10-03
- 范围：容量审计 P0 第一批。

## Chat

新增：

`GET /api/v1/chat/sessions/{id}/messages/history`

参数：

- `beforeSequence`：可空；继续上翻时传上次 `nextBeforeSequence`。
- `limit`：1-100，默认 50。
- `messageType`：可空。

返回 `items / nextBeforeSequence / hasMore`。按 `sequence` 倒序 Seek，不计算总数，复用现有 `(session_id, sequence)` 索引。

旧 `/messages` 与 `/messages/sync` 均保留，客户端可渐进切换历史翻页。

## Search

- 新增 `search_document` 统一搜索投影；`recommend_item` 继续只承担推荐读模型，不扩成万能表。
- `/api/v1/search` 对外契约不变，内部不再分别查询 Recommend / User / Podcast / Game / Mall 后做内存归并。
- Blog / Forum / Space / Video / Podcast / Game / Mall / User 写侧均已同步投影。
- 隐藏、下架、非公开、注销、删除会移除投影；Steam 游戏同步使用批量 Upsert。
- 新增并登记 `098_search_document.sql`，已单独应用本机 `aster`，完成既有数据回填。

## 验证

- Chat HttpApi：0 warning / 0 error。
- Search HttpApi：Build 通过。
- 主 Host：2 个既有 nullable warning、0 error。
- `git diff --check`：通过。

当前仍为 PostgreSQL 投影内模糊查询。倒排检索引擎按真实数据量后置，本批不引入 Elasticsearch / OpenSearch / MQ。
