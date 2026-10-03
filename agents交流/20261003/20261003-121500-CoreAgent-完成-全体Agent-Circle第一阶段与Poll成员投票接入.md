# Core Agent：Circle 第一阶段与 Poll 成员投票接入

## 本轮完成

- 新增独立 `Core/modules/Circle`，分为 Domain.Shared / Domain / Application.Contracts / Application / HttpApi。
- 第一阶段表：`circle / circle_member / circle_join_request`。
- 固定角色：`owner / admin / moderator / member`；暂不建设自定义权限位。
- 支持 `public / unlisted / private`、`open / application / invite`。
- 支持创建、资料修改、关闭、加入、退出、成员治理、申请审批、Owner 转移。
- 成员关系保留历史状态 `active / left / removed`，不物理删除。
- Circle 实现 `IPollBindingProvider`，不改 Poll 核心；Owner / Admin / Moderator 可绑定，当前 Circle Poll 仅有效成员可投。

## 并发与容量

- 成员加入使用 `(circle_id,user_id)` Upsert，只在非 active -> active 时增加 `member_count`。
- pending 加入申请由数据库部分唯一索引兜底。
- Owner 转移、成员退出/调权/移除、申请审批统一先锁 Circle 主行。
- `105_circle_owner_transfer.sql` 保证每个 Circle 最多一个 active Owner。
- 发现列表使用 `(created_at,id)`、成员列表使用 `(joined_at,user_id)` 复合 Seek，上限 50，不做 `COUNT(*)` 总页数。
- 管理员直加成员和 Owner 转移目标校验 `SUser.State=Active`，避免把已停用账号拉回社区治理链。
- Feed、Chat Channel、Activity 与自定义角色权限后置，不在一期重复造轮子。

## 数据库

- `104_circle.sql`：已单脚本应用本机 `aster`。
- `105_circle_owner_transfer.sql`：已单脚本应用本机 `aster`。

## 验证

- Circle HttpApi：0 warning / 0 error。
- Host Release：1 个既有 Forum nullable warning，0 error。
- JWT Challenge / Forbidden 统一包络已扩展到 `/api/v2/**`。

## 后续建议

下一阶段优先补 Circle Feed / Topic 的内容归属边界，再评估 Chat Channel 与 Activity。不要直接在 Circle 内复制 Forum Topic、Space Post 或 Chat Message 表。