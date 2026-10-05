# School 奖学金与资助接口

2026-10-02，v1 增量；2026-10-05 补轻量项目候选。12 个管理端、7 个学生端端点；评定资助资格与金额，不表示已打款。

## 业务规则

项目 `DRAFT → OPEN → CLOSED`。草稿可编辑，发布后规则冻结；关闭必须填写原因且没有待审申请。草稿编辑、发布、关闭、每次审核通过都会增加项目 `revision`。关闭前重新获取项目版本。

申请 `PENDING → APPROVED / REJECTED / CANCELLED`。每个项目每名学生只有一份申请，拒绝或取消后首版不能重提。待审申请以同一账号、同一项目及相同去空格原因重复提交返回已有 ID；变更原因或终态重提返回业务错误。

开放窗口为 `[startsAt, endsAt)`，创建/编辑接受带偏移的 ISO 8601 时间并转换为 UTC。发布时截止时间必须未过；审核允许在截止后继续处理，项目关闭后不能做新的审核。学生申请和审核通过都要求学生启用且 `ACTIVE`、学校启用。取消只允许本人待审申请。

金额为固定每人金额，最多两位小数、正值、上限 `999999999999999999.99`。总预算至少覆盖一人；名额和预算各自约束，可批准人数受两者共同限制，不强制总预算覆盖全部名额。

提交、取消、发布、关闭、审核都在工作单元内先锁项目行。审核通过同事务更新申请、占用预算/名额、写动作；版本冲突或额度不足全部回滚。同命令重放返回原结果，旧命令不会逆转新状态。学生、学期已有资助依赖时不能物理删除。

管理端沿现有平台权限，并强制 `schoolId` 筛选。学校级管理员的数据授权仍待补齐，不能把筛选视为授权。学生端从当前账号启用的 STUDENT 绑定解析学生，多学校绑定时明确传 `schoolId`；不接受外部 `studentId`。学生只能看本校发布过的项目、本人申请及本人审核原因，不开放申请人列表和其他学生家庭信息。

## 表结构

迁移 [084_school_aid.sql](../sql/084_school_aid.sql) 完整定义类型和索引。四表无物理外键，领域维护关系；历史不级联删除。

| 表 | 字段与类型 | 约束/索引 |
|---|---|---|
| `school_aid_program` | `id/school_id/term_id/created_by uuid`；`code varchar(50)`；`name varchar(150)`；`description varchar(2000)`；`quota/awarded_count/revision integer`；`total_budget/awarded_amount/amount_per_person numeric(20,2)`；`starts_at/ends_at/created_at/updated_at timestamptz`；`status varchar(20)` | 同校同学期 code 唯一；school/status/id 索引；计数和金额不得超限；起始早于截止 |
| `school_aid_application` | `id/school_id/program_id/student_id/created_by uuid`；`reason varchar(1000)`；`status varchar(20)`；`revision integer`；`awarded_amount numeric(20,2)`；`created_at/reviewed_at timestamptz` | program/student 唯一；school/program/status、school/student 列表索引；仅 APPROVED 金额大于0 |
| `school_aid_program_action` | `id/school_id/program_id/command_id/operator_id uuid`；`action_type/status varchar(20)`；`expected_revision/revision integer`；`reason varchar(1000)`；`created_at timestamptz` | program/command 唯一；program/revision 唯一；revision=expected+1；记录发布/关闭 |
| `school_aid_application_action` | `id/school_id/application_id/command_id/operator_id uuid`；`action_type/status varchar(20)`；`expected_revision/revision integer`；`awarded_amount numeric(20,2)`；`reason varchar(1000)`；`created_at timestamptz` | application/command、application/revision 唯一；revision=expected+1；记录通过/拒绝/取消 |

`updated_at`、`reviewed_at` 和动作 `reason` 可空。其他字段非空。草稿编辑不写动作，发布后规则冻结；申请提交内容通过申请行保留，终态处置通过动作表保留。

## 管理端 API

前缀 `/api/v1/admin/school/aid`。所有查询必须传 `schoolId`；分页使用统一 `pageIndex/pageSize`。

| 方法/路径 | 输入 | 结果 |
|---|---|---|
| GET `programs` | schoolId、termId?、status?、分页 | 项目分页 |
| GET `programs/options` | schoolId、termId?、status?、keyword?、id?、分页 | 轻量项目候选分页（id/code/name） |
| GET `programs/{id}` | schoolId | 项目详情/404 |
| POST `programs` | 项目草稿 | 新项目 ID；不允许指定 id |
| PUT `programs/{id}` | 项目草稿 + expectedRevision | 项目 ID；仅 DRAFT |
| POST `programs/{id}/publish` | 命令 | 发布结果 |
| POST `programs/{id}/close` | 命令 + reason | 关闭结果 |
| GET `programs/{id}/actions` | schoolId | 发布/关闭历史 |
| GET `applications` | schoolId、programId?、studentId?、status?、分页 | 带学号/姓名/项目名的申请分页 |
| GET `applications/{id}` | schoolId | 申请详情/404 |
| POST `applications/{id}/review` | 命令 + decision + reason? | 审核结果 |
| GET `applications/{id}/actions` | schoolId | 审核/取消历史 |

项目草稿字段：`schoolId, termId, code, name, description, quota, totalBudget, amountPerPerson, startsAt, endsAt, expectedRevision`。更新路由决定 ID；若 body 也指定 id，必须与路由一致。创建版本为0，不能从输入修改已用额度。

命令字段：`schoolId, commandId, expectedRevision, reason?`。`commandId` 是非空 UUID，按资源作用域去重。`decision` 为 `APPROVE / REJECT`；拒绝原因必填。重放要求操作者、命令类型、原 expectedRevision 与归一化原因完全一致，否则报业务错误。

命令返回 `{id, revision, status, awardedAmount, replayed}`。审核返回该申请核定金额；项目发布/关闭返回 `awardedAmount=0`（此操作不分配资助），项目累计金额从详情读取。历史包含 actionType、commandId、expectedRevision、revision、status、reason、operatorId、createdAt；申请动作另含金额。

管理端项目详情包含校/学期 ID、规则、状态、版本、已用名额/预算；申请详情包含本人申请原因、状态、版本、核定金额和提交/审核时间。业务失败使用现有 UserFriendlyException 响应，不能自动按成功重试；详情不存在为404。

项目候选默认包含所有状态，供管理端筛选历史申请；可显式筛选 DRAFT/OPEN/CLOSED。keyword 去空白后匹配编号或名称，按 code/id 稳定排序。指定 id 可回显历史选项，但 schoolId、termId、status 和 keyword 筛选仍同时生效。返回只含 id/code/name，不返回申请、预算和家庭情况。

资助页面引用 schools/options、terms/options 时允许 school.student.aid 权限；这不开放学校或学期维护动作，也不代表学校级数据授权已完成。

## 学生端 API

前缀 `/api/v1/school/student/aid`，需要登录及有效 STUDENT 绑定。

| 方法/路径 | 输入 | 结果 |
|---|---|---|
| GET `programs` | schoolId?、termId?、programId?、分页 | OPEN/CLOSED 项目分页 |
| GET `programs/{id}` | schoolId? | 本校公开项目/404 |
| POST `applications` | schoolId?、programId、reason | 本人申请 ID |
| GET `applications` | schoolId?、programId?、分页 | 本人申请分页 |
| GET `applications/{id}` | schoolId? | 本人申请/404 |
| GET `applications/{id}/actions` | schoolId? | 本人处置历史与拒绝原因 |
| POST `applications/{id}/cancel` | schoolId?、commandId、expectedRevision、reason? | `{id,revision,status,replayed}` |

学生项目 DTO 仅含 id、termId、code、name、description、每人金额、开放起止时间和状态。本人申请 DTO 含 id、programId、programName、reason、status、revision、awardedAmount、createdAt、reviewedAt。本人历史不返回管理者账号、命令 ID 或其他申请人资料。

## 权限与客户端

`044_school_aid_permissions.sql` 登记 `school.student.aid` 及 `.publish/.close/.review` 三个高风险动作，更新已有 API 权限并授权现有 SYSTEM_ADMIN。启动时 API 同步映射相同权限。不创建未开发的菜单。

AdminWeb/ExtJS 页面建议分为项目与待审申请两个页签，状态决定按钮；发布后字段只读，关闭前显示待审数量和提示。H5/UniApp 用项目详情、申请表、本人申请详情，金额必须标为“核定资助”，不可标“已到账”。

后续按实际需求扩展项目类别、材料、资格规则、复核和支付台账；支付状态必须独立于核定状态，避免混用 APPROVED。首版不提前耦合 Workflow 或支付渠道。

## 验证与发布状态

真实 PostgreSQL 随机独立 schema 测试通过55项（原奖惩24项 + 本批31项），覆盖事务回滚、并发预算/名额、命令重放、隐私、时间窗口、停用身份、UTC编辑和权限种子。测试 schema 已清理，正式业务数据未改。

084 与 seed044 已登记；正式库迁移、Host启动后的鉴权/接口同步及客户端联调待执行。隔离服务测试不代替 HTTP 发布验收。
