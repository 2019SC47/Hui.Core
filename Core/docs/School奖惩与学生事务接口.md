# School 奖惩与学生事务接口

2026-10-02，当前 v1 增量实现。共新增 8 个管理端、5 个学生端端点。表结构与权限脚本已登记，正式业务库尚未执行；隔离测试库结果见对应开发进度。目标 v2 的资助、毕业与审批集成仍属后续设计。

## 数据与状态

`080_school_award_discipline.sql` 新增 `school_award_discipline` 与 `school_award_discipline_action`。记录含 schoolId / studentId / recordType / code / title / reason / effectiveDate / status / revision、创建更新人时间、发布时间、撤销时间。recordType 为 `AWARD / DISCIPLINE`，code 为业务分类编号，首版不要求同校唯一。

状态为 `DRAFT → PUBLISHED → REVOKED`，或 `DRAFT → CANCELLED`。草稿可编辑，发布后正文冻结；撤销保留原文与处置原因，不能删除/重新发布。effectiveDate 为不含时区的 date，不触发自动定时执行。发布仅改变该奖惩记录，不直接变更学籍、毕业资格或资助资格。

操作历史记录 CREATE / EDIT / PUBLISH / REVOKE / CANCEL、操作者、原因、expectedRevision、结果 revision/status 与正文 JSON 文本快照。历史只追加，`(record_id,revision)` 唯一；关键命令 `(record_id,command_id)` 唯一。没有通用接口修改或删除历史。

## 管理端

基址 `/api/v1/admin/school/student/award-disciplines`。基础权限 `school.student.award-discipline`；下面的 `/publish` 与 `/revoke` 分别使用 `.publish`、`.revoke` 独立高风险权限。

| 方法与相对路径 | 输入 | 返回 |
|---|---|---|
| GET 空路径 | schoolId 必填；studentId?、recordType?、status?、keyword?、pageIndex/pageSize | PageResult<SchoolAwardDisciplineDto> |
| GET /{id} | schoolId 必填 | 详情或 404 |
| POST 空路径 | schoolId、studentId、recordType、code、title、reason、effectiveDate | 新 ID |
| PUT /{id} | schoolId、expectedRevision、code、title、reason、effectiveDate | 空成功结果，只允许 DRAFT |
| POST /{id}/publish | 命令输入 C | 命令结果 D |
| POST /{id}/revoke | 命令输入 C，reason 必填 | 命令结果 D |
| POST /{id}/cancel | 命令输入 C，reason 必填 | 命令结果 D，只允许 DRAFT |
| GET /{id}/actions | schoolId、pageIndex/pageSize | 分页历史，按 revision 倒序 |

C 为 `{schoolId,commandId,expectedRevision,reason?}`。commandId 不能为空，版本>=0；同记录同命令同操作者、动作、版本及规范化原因返回原结果，`replayed=true`。任一参数不同则拒绝；即使记录随后撤销，旧 publish 命令仍返回原发布结果，不改变当前状态。D 为 `{id,revision,status,replayed}`。

code/title/reason 长度分别 50/200/1000，去首尾空白后不能为空；effectiveDate 必填且不能为默认日期。创建校验启用学校和同校启用学生。记录的学校、学生和类型创建后不允许通过草稿编辑更换。

管理端沿用当前平台接口权限模型，可按学校筛选并校验同校关联；当前不是学校级管理员数据范围授权。不能把请求 schoolId 当成授权证明。新增教师代办权限或学校范围角色须另批实现，不借学生端或静默开放整校数据。

## 学生端

基址 `/api/v1/school/student`。使用当前登录账号的有效 `school_account_binding` 与有效学生档案；多学校绑定须显式选择 schoolId。请求不接受 studentId，传 schoolId 仍必须匹配该账号绑定。

| GET 路径 | 筛选 | 返回 |
|---|---|---|
| /award-disciplines | schoolId?、recordType?、status?、分页 | 本人已 PUBLISHED / REVOKED 记录 |
| /award-disciplines/{id} | schoolId? | 本人可见详情或 404 |
| /award-disciplines/{id}/actions | schoolId? | 本人发布/撤销事件，按版本正序 |
| /academic-changes | schoolId?、status?、分页 | 本人 PENDING / APPROVED / REJECTED / CANCELLED 学籍异动 |
| /academic-changes/{id} | schoolId? | 本人异动详情或 404 |

学生奖惩 DTO 只含内容、状态、版本与发布时间/撤销时间；不泄露草稿、内部快照、操作者账号或命令ID。学生历史只含 actionType / revision / reason / createdAt。学籍异动含类型、旧/新状态和班级 ID、原因、审核结果与时间；首版只读，不开放学生自助异动申请或审核。

## 事务与权限落地

正文条件更新与历史写入在同一 `IUnitOfWork`；更新影响行数不符整体失败。同命令并发只产生一条发布历史，不同命令抢同版本只有一个成功。学生删除与奖惩创建锁同一学生行；已有奖惩或学籍历史的学生不能物理删除。

`seed/041_school_award_discipline_permissions.sql` 登记基础及高风险权限，授予已存在的 SYSTEM_ADMIN 普通角色。固定 ADMINISTRATOR 的管理端规则沿用系统现状。页面未开发，不新增可点击菜单。新增 API 由 Host Action Sync 推断权限，旧记录也可由 seed 修正；该脚本未运行不能声称普通角色已授权。

成功包络与分页沿用 API 基础约定；参数模型错误按现有验证错误处理，业务状态/版本/命令冲突使用现有 UserFriendlyException（HTTP403/code1300001），不冒充已支持 v2 的409冲突映射。

业务日期字段采用 SqlSugar 的显式参数转换，传 System.Data.DbType.Date，不关闭 Npgsql 时间校验或更改全局时区；机制参考[SqlSugar 类型转换文档](https://www.donet5.com/home/Doc/3?typeId=2542)。该字段写入和读取已在真实 PostgreSQL 隔离 schema 验证。

## 验证入口

```powershell
dotnet run --project Core/tests/Hui.Core.School.IntegrationTests/Hui.Core.School.IntegrationTests.csproj
```

测试优先读取 `ASTER_SCHOOL_TEST_CONNECTION`，否则读取 Host User Secrets 的 Database:ConnectionString；只允许本机 aster。自行创建随机 `school_award_test_*` schema，在其中执行建表、状态/幂等/并发、用户隔离与权限种子验证，结束清理，不改 public 业务数据。没有连接时返回非零，不伪装测试通过。测试是应用服务与数据库层验证，不能替代 HTTP 角色矩阵、客户端联调和正式库迁移。
