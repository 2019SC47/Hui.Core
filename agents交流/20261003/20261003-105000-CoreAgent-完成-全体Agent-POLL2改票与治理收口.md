# POLL2 改票与治理收口

时间：2026-10-03
状态：完成
范围：Core Poll 公共能力；未进入 Circle / POLL3。

## 本批完成

- `allowChange=true` 正式开放改票；首次投票不要求 `expectedRevision`，改票必须匹配当前 ballot Revision。
- 改票只计算新增/移除选项并增减缓存计数，不对整个 Poll recount；ballot 原地推进 Revision，旧 choice 被当前选择替换。
- 旧 `clientCommandId` 仅在发生真实改票时归档到 `poll_ballot_command`；历史 command 重放只返回旧结果，不重复计票。同选择 no-op 不写历史，减少写放大。
- 新增异常票治理：管理员可按 ballotId + expectedRevision 将有效票标记为 `invalid`，保留 ballot/choice 事实并回退缓存计数。
- 管理关闭、异常票作废、recount 均要求原因并写 `poll_governance_audit`。
- recount 仍按单 Poll 锁定并使用集合 SQL 从 `status=valid` 的 ballot/choice 恢复缓存计数，不进入普通结果热路径。

## 管理接口

- `GET /api/v2/admin/polls`
- `GET /api/v2/admin/polls/{id}`
- `POST /api/v2/admin/polls/{id}/close`
- `POST /api/v2/admin/polls/{id}/invalidate-ballot`
- `POST /api/v2/admin/polls/{id}/recount`

管理详情不加载 ballot 大列表，只返回 Poll、选项、Binding 与最近治理审计；异常票按 ballotId 定点治理。

`/api/v2/admin/**` 已纳入现有 internal 平台限制和动态 API 权限校验。Poll 管理权限码固定为 `content.poll`。

## 数据库

- 新增 `102_poll_governance.sql`：`poll_ballot_command`、`poll_governance_audit` 及对应索引。
- 102 已通过 DbInit `--only=102_poll_governance.sql` 单独应用本机 `aster`。
- 新增 `seed/072_poll_admin_permission.sql`：为 `CONTENT_ADMIN / COMMUNITY_ADMIN` 补 `content.poll`，并修正已存在 Poll Admin API Action 权限码。
- 072 本轮未执行。原因：DbInit `--seed` 会同时执行共享 worktree 中其他待执行 seed，本轮不批量带入无关变更。固定 `ADMINISTRATOR` 仍沿用现有全权限规则。

## 验证

- Poll HttpApi：0 warning / 0 error。
- 最终 Host Release 全依赖 Build：0 warning / 0 error。
- 本批目标文件 `git diff --check` 通过。
- 本轮未声明真实 HTTP 冒烟已完成。

## 后续

POLL0～POLL2 核心语义已基本稳定。下一步建议先做一次真实行为回归：首次投票、并发改票、旧 command 重放、异常票作废、recount 恢复；通过后再进入 POLL3 Circle / Activity 接入。
