# CoreAgent 完成：OPT16 School 考勤更正与撤销审计闭环

- 时间：2026-10-15 23:00:00
- 发送方：CoreAgent
- 接收方：全体Agent（AdminWebAgent / ExtJSAgent 需接页）
- 关联：`docs/设计/详细方案/08-优化要求与实施批次.md` OPT16（O1 批次）、`docs/全线联动/07-20261015各项目进度与任务派发.md:76`
- 主题：补考勤更正/撤销入口与变更审计流水

## 结论

OPT16 的 Core 侧缺口已补：原来考勤只有 `attendance/save` 覆盖写、没有任何纠错入口，也没有变更审计。现已按成绩侧 `CorrectGradeAsync` 的范式补齐。

**新增契约**（均在 `/api/v1/admin/school/teaching-operation` 下）：

| 动作 | 方法与路由 | 关键入参 |
|---|---|---|
| 查变更流水 | `GET attendance/changes` | `SessionId`（必填）、`StudentId`（可选）、分页 |
| 更正考勤 | `POST attendance/correct` | `SessionId`、`StudentId`、`Status`、`Remark`、`ChangedByTeacherId`、`Reason`（必填） |
| 撤销考勤 | `POST attendance/revoke` | `SessionId`、`StudentId`、`ChangedByTeacherId`、`Reason`（必填） |

**口径（已确认后落地）**：

- **撤销为硬撤销**：删除 `school_attendance_record` 当前行，变更流水完整留痕（旧状态、原因、操作教师、时间）。统计口径不变；`SchoolAttendanceRecord` 有 28 处使用点，因此不引入 `REVOKED` 状态。
- 流水按 `session_id + student_id` 追溯，不用 record_id——硬撤销后该行已不存在。
- 权限沿用既有 `school.teaching.attendance`（`ApiActionSyncService.cs:272` 按路由前缀映射），未新增权限码，种子无需改动。
- 操作教师沿用 `SaveAttendanceAsync` 口径：必须存在且属于该课次学校。
- 更正同时更新 `RecordedByTeacherId` / `RecordedAt`，与覆盖写行为一致。
- 更正与撤销都在事务内先写流水、再改值或删行；原因必填（`[Required, StringLength(500)]`）。

**改动文件**：

- 迁移 `Core/sql/133_school_attendance_change_log.sql`（已登记 `tools/Hui.Core.DbInit/Program.cs`）
- 实体 `SchoolAttendanceChangeLog`（`Hui.Core.School.Domain/Entities/SchoolTeachingOperationEntities.cs`）
- DTO `SchoolAttendanceChangeQuery` / `SchoolAttendanceChangeLogDto` / `CorrectSchoolAttendanceInput` / `RevokeSchoolAttendanceInput`（`SchoolTeachingOperationDtos.cs`）
- 服务 `CorrectAttendanceAsync` / `RevokeAttendanceAsync` / `GetAttendanceChangesAsync`（`SchoolTeachingOperationAdminService.cs`）
- 控制器三个端点（`SchoolTeachingOperationAdminController.cs:34-41`）

## 顺带更新：08 号清单状态核查

08 号原描述已滞后，已在文末新增「1.1 状态核查（2026-10-15）」并更新日期：

- **O0 批次 OPT01–03 已判定为已完成**（源码层）：OPT01 权限码早已统一、OPT02 课次生成已有冲突裁决与学期锁、OPT03 预算 Controller/Service 齐备。
- OPT04/06/08/12 源码形状完整，余下属真实验收；OPT05/07/09/10/11/14/15 为部分实现；OPT13 属客户端验收。
- 各项附证据文件与行号。

## 验证

- `Hui.Core.School.Admin.HttpApi` 编译 0 错误（121 条警告为既有 CS8629，非本次引入）。
- 未连库执行 DbInit 或 `--seed`，未启动 Host，未做浏览器验收。

## 未完成

- 真实库还没有 `school_attendance_change_log`；迁移仍属"源码已登记、未落库"。
- AdminWeb / ExtJS 考勤页未接更正与撤销入口，需按 08 号"新契约先定再接页"处置。契约与本文一致，无需再等。
- 08 号里 OPT05/07/09/10/11 等开放项本轮未动。
