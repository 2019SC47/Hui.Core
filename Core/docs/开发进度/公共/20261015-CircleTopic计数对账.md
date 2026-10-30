# OPT11 Circle/Topic 计数对账

更新：2026-10-15。闭合 08 优化清单 OPT11 的 Circle/Topic 计数对账缺口，照 Poll 治理范式。

## 完成

### 治理审计落库

- 迁移 `Core/sql/134_circle_governance_audit.sql`：`circle_governance_audit`(circle_id/action/reason/operator_user_id/before_member_count/after_member_count/created_at + 索引)。
- 迁移 `Core/sql/135_topic_governance_audit.sql`：`topic_governance_audit`(topic_id/action/reason/operator_user_id/before|after_follower_count/before|after_content_count/created_at + 索引)。
- 两条迁移已登记 `tools/Hui.Core.DbInit/Program.cs`。

### 维护服务

- `ICircleMaintenanceService` / `ITopicMaintenanceService`（Contracts，含 `RecountAsync(id, operatorUserId, reason)`）。
- `CircleMaintenanceService` / `TopicMaintenanceService`（Application）：`select ... for update` 锁行 → 从事实表回算 → 写审计 → 提交；`reason` 空/超 500 拒绝。
  - Circle：`member_count = count(circle_member where circle_id and status='active')`
  - Topic：`follower_count = count(topic_follow)`、`content_count = count(topic_binding)`
- 对账不改 `revision`（该列被元数据编辑的乐观锁占用），只改计数与 `updated_at`。

### 管理端点与权限

- `CircleAdminService` / `TopicAdminService` + `CircleAdminController` / `TopicAdminController`：`POST /api/v2/admin/circles/{id}/recount`、`POST /api/v2/admin/topics/{id}/recount`。
- `ApiActionSyncService.ResolveDefaultPermissionCode` 增 `/api/v2/admin/circles` → `content.circle`、`/api/v2/admin/topics` → `content.topic`。
- 种子 `Core/sql/seed/121_circle_topic_governance_permission.sql`：给 CONTENT_ADMIN / COMMUNITY_ADMIN 授权 `content.circle`、`content.topic`，并绑定 `sys_api_action`。

## 验证

- `Hui.Core.Circle.HttpApi`、`Hui.Core.Topic.HttpApi`、`Hui.Core.System.HttpApi`、`Hui.Core.HttpApi.Host` 编译均 0 错误。NU1902/NU1903 与 System.Security.Cryptography.Pkcs 仍是既有告警。
- 新增 `Core/tests/Hui.Core.CircleTopic.UnitTests`。静态 4 项通过。
- `--database` 共 12 项通过。审计表由迁移 134/135 在隔离 schema 内建表（不经 CodeFirst），实体写入对齐，即迁移 DDL 与实体列已一致。
- 覆盖：Circle 计数从事实表恢复、Topic 双计数恢复、两者 `revision` 不被扰动、审计行前后值正确、空 `reason` 拒绝、未知 Circle 拒绝。
- 测试用本地 `aster` 随机 schema，结束删除。未执行 `--seed`，未启动 Host。

## 未完成

- 未新增治理审计的**读取端点**（本轮只做对账写入；审计表目前只能经数据库/报表查看）。
- 未走真实 Host/JWT HTTP 层验证，仅服务层调用。
- 08 号清单 `docs/设计/详细方案/08-优化要求与实施批次.md` 的 OPT11 行仍写「缺 Circle/Topic 计数对账」，本轮未改该文档。
