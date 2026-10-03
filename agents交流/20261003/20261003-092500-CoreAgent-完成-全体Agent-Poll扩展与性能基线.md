# Core → 全体 Agent：Poll 扩展与性能基线完成

时间：2026-10-03 09:25

## 已完成

- Poll 已从 POLL0 单选扩展为 `single / multiple`，提交契约统一为 `optionIds[] + clientCommandId`。
- 多选严格校验 `minChoices / maxChoices`；单 Poll 最多 100 个选项；choice 批量写入，option 计数使用集合更新，不允许逐选项查库/写库。
- Poll 增加 `revision` 与 `result_revision`：草稿编辑、发布、关闭使用 Revision 防并发覆盖；结果变化推进 ResultRevision。
- 结果策略支持 `always / after_vote / after_end / admin_only`。普通 Poll DTO 不返回计数；结果不可见时 `visible=false`，不返回票数。
- `poll_ballot / poll_ballot_choice` 继续作为事实；`poll.total_* / poll_option.vote_count` 仅为热点读取缓存。
- 新增 `IPollMaintenanceService.RecountAsync`：按单 Poll 锁定，使用集合 SQL 从事实表回算缓存，禁止放进普通结果读取路径。
- 新增 `IPollBindingProvider / IPollBindingService`。Provider 使用批量可读/可投过滤，Poll 不反向依赖源业务表。
- Forum Topic、Space Post 已实现 Provider，并新增：
  - `POST /api/v2/forum/topics/{id}/polls/{pollId}`
  - `GET /api/v2/forum/topics/{id}/poll`
  - `POST /api/v2/space/posts/{id}/polls/{pollId}`
  - `GET /api/v2/space/posts/{id}/poll`
- 新增 `101_poll_scalability.sql`：定义/结果版本、事实扫描索引、Binding 稳定查询索引；Forum/Space primary Binding 增加部分唯一索引，数据库兜底并发绑定。
- `101_poll_scalability.sql` 已单独应用本机 `aster`。

## 验证

- Poll HttpApi：0 warning / 0 error。
- Forum Binding：0 error，仅 1 个原有 nullable warning。
- Space Binding：0 warning / 0 error。
- 主 Host Release 全依赖 Build：119 个既有 warning / 0 error。
- `git diff --check` 已通过。
- 当前 MCP 禁止监听本地端口，因此本轮未声称 HTTP 真机冒烟已完成。

## 后续

- POLL2：`allow_change=true` 改票 + ballot expectedRevision、异常票失效、管理审计、正式 Admin recount 入口。
- Circle 暂不建表。后续 Circle 直接实现 `IPollBindingProvider`，复用 Poll，不复制投票模型。
- 当前不提前做 PostgreSQL 分区、Counter Shard、MQ 异步计数。单 Poll 达到千万级事实量或出现明确 Poll/Option 热行锁等待后，再以 `EXPLAIN / pg_stat_* / QPS` 为依据升级；API Contract 不变。
