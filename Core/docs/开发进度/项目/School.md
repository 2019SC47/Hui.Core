# School 学校管理系统开发方案与推进进度

> 业务系统上下文：`businessSystemCode = school`
> 
> 数据库表前缀：`school_*`
> 
> 关联设计方案：`docs/设计/详细方案/07-School详细方案.md`、`Core/docs/开发进度/项目/Core.md`

---

## 1. 系统定位与核心架构原则

School 是 PEMS 平台内验证**高内聚完全独立业务模型**的实验域。
核心架构原则：
1. **完全独立的数据隔离原则**：
   - 业务表全部使用独立 `school_*` 前缀；
   - 严禁与平台 `Organization`、`Employee`、`User Profile` 建立物理外键或业务代码耦合；
   - 学校组织架构、教师档案、学生档案完全由 School 自身闭环维护；
   - 具备未来从 PEMS 单体中随时剥离为独立微服务或独立数据库的完整解耦能力。
2. **轻量统一认证绑定**：
   - 通过 `school_account_binding` 薄表建立平台通用 `sys_user` 与学校内教师/学生的账号映射；
   - 用户使用一套统一凭据登录后，根据当前绑定的学校身份切换教学/学生工作区。
3. **多端对齐标准**：
   - 管理端（AdminWeb / ExtJS）共用相同的菜单编码与细粒度页面权限（已从大一统的 `school.manage` 细化为页面级业务权限）；
   - 教师/学生用户端提供移动端（H5 / UniApp）与 Web 专属工作台。

---

## 2. 三阶段演进路线

```text
第一阶段：教务基础主数据 ──► 第二阶段：教学运行与考勤成绩 ──► 第三阶段：学生事务与宿舍学籍
(学校/校区/院系/师生档案)     (开课/排课/课表/选课/考勤/成绩)   (宿舍分配/学籍异动/奖惩)
```

### 第一阶段：教务基础主数据
- 学校（`school_school`）、校区（`school_campus`）；
- 学院/系部（`school_department`）；
- 专业（`school_major`）、年级（`school_grade`）、行政班（`school_class`）；
- 教师档案（`school_teacher`）、学生档案（`school_student`）；
- 学年学期（`school_term`）、教学周历、教学楼与教室设施（`school_classroom`）；
- 课程库（`school_course`）与专业培养方案（`school_training_plan`）。

### 第二阶段：教学运行与考勤考试闭环
- **开课与排课**：开课计划（`school_course_offering`）、教学班（`school_teaching_class`）、时间教室防冲突排课机制与课表（`school_timetable_slot`）；
- **选课中心**：学生自主选课与退课（`school_course_enrollment`）；
- **考勤与请假**：实际课次考勤打卡（`school_attendance`）、学生独立病事假审批；
- **考试与成绩**：考试安排与监考调度（`school_exam_schedule`）、课程总评构成、成绩录入、成绩发布与更正审计轨迹（`school_student_grade` + `school_grade_history`）。

### 第三阶段：学生事务综合管理
- **宿舍智能分配**：宿舍楼、房间、床位台账，分配/调宿/退宿完整流转（`school_dormitory_*`）；
- **学籍异动管理**：转专业、休学、复学、退学与学籍审查；
- **学生资助与奖惩**：奖学金申请评定、违纪处分与撤销；
- **毕业资格审查**：学分比对与毕业结业判定。

---

## 3. 当前已落地基线（截至 2026-10-01）

### 后端 Core 实现
- [x] 完成第一阶段教务基础数据结构建模与 SqlSugar 实体映射；
- [x] 完成第二阶段教学运行第一批：开课计划、教学班、课表、选课 4 张核心表及管理端接口（`060 / 061` 已入升级链）；
- [x] 完成宿舍分配第一版：宿舍楼/房间/床位/入住记录表结构、分配/调宿/退宿接口与权限定义（`063_school_dormitory.sql` 已入升级链）；
- [x] 完成教学运行闭环：考勤、请假审批、考试、成绩构成、成绩录入发布与更正审计轨迹（`064_school_attendance_exam_grade.sql` 已入升级链）；
- [x] 完成师生用户端 API 第一版：新增薄账号映射 `school_account_binding`、学生端课表/考勤/考试/成绩/宿舍 API、教师端任课/点名/请假审批/成绩提交更正 API（`065_school_account_binding.sql` 已入升级链）；
- [x] 权限细粒度拆分：权限由 `school.manage` 全面拆分到页面级业务权限。
- [x] 完成学籍异动第一版：休学 / 复学 / 退学 / 转班转专业申请、分页详情、撤销和审核；同一学生只允许一条待审核申请，审核通过后才原子更新学生状态 / 班级与 `academic_revision`。
- [x] 学籍审核使用 `commandId + expectedRevision` 幂等与乐观锁；普通申请 / 撤销使用 `school.student.academic-change`，审核拆 `school.student.academic-change.review` 高风险动作权限。
- [x] `072_school_academic_change.sql` 已进入 DbInit；ExtJS 只恢复 `school.student` 父目录和本批学籍异动页，不提前放开整个 School 域。当前脚本未实际迁移数据库。

---

## 4. 下一步待办清单

1. **数据库脚本落库与环境验证（P0）**：
   - 待开发环境统一核对并执行尚未落库的 School 升级脚本，包含本批 `072_school_academic_change.sql`；未实际执行前不标记数据库完成。
2. **管理端 School 菜单启用与页面对接（P1）**：
   - AdminWeb / ExtJS 后续按业务优先级放开 School 页面种子；
   - 优先建设教务排课冲突可视化看板与成绩录入矩阵表格。
3. **学生与教师端页面对接（P2）**：
   - 移动端（H5 / UniApp）对接学生个人课表、考勤打卡与考试成绩查阅；
   - 教师端课堂快速点名工具落地。
4. **学生事务继续推进（P2）**：
   - 奖惩、奖学金 / 资助、培养方案与毕业资格审查后端均已实现；正式库迁移、页面和 HTTP 角色矩阵联调仍待完成。

## 2026-10-02 学生奖惩与本人事务查询

- 管理端新增8个奖惩接口；用户端新增5个本人奖惩/学籍异动查询接口。草稿可编辑，发布正文冻结，撤销只追加历史。
- 发布/撤销独立权限、commandId+expectedRevision校验，旧命令重放不逆转后续状态。学生按账号绑定隔离，不能传studentId查他人。
- `080_school_award_discipline.sql`、`seed/041_school_award_discipline_permissions.sql` 已登记；没有开放未开发的菜单。学生已有历史时禁止物理删除。
- Host编译0错误，DbInit编译0错误；24项PostgreSQL隔离schema集成测试通过，包括并发、隔离、原始快照与权限seed；测试schema已清理。
- 正式业务库尚未执行080/seed041，HTTP角色矩阵和客户端未验收。完整契约见 `Core/docs/School奖惩与学生事务接口.md`；进度见公共/School学生奖惩接口.md。

## 2026-10-02 奖学金与资助

- [x] 新增奖学金 / 资助项目、本人申请、审核和历史；发布后冻结项目规则，审核同事务占用名额与预算。
- [x] 学生本人通过账号绑定访问，不能传 `studentId` 查询或申请他人数据；首版只评定资格和金额，不代表实际到账。
- [x] `084_school_aid.sql` / `seed/044_school_aid_permissions.sql` 已进入增量链；并发 Agent 已完成 PostgreSQL 隔离验证，正式业务库仍未执行迁移。

## 2026-10-02 培养方案与毕业资格审查

- [x] 新增 `school_training_plan / school_training_plan_item`。培养方案按学校 + 专业 + 年级 + 版本维护，只有草稿可改，发布使用 `commandId + expectedRevision` 幂等冻结。
- [x] 新增 `school_graduation_check`；毕业审查只读取已发布成绩，课程是否通过使用培养方案显式配置并冻结的 `passScore`，重复课程取已发布最高成绩，不复用成绩分段统计口径。
- [x] 毕业总学分只统计培养方案内课程；必修课程逐项检查最低学分。学生当前专业 / 年级与方案不一致时返回 `MANUAL_REVIEW`，其余缺课程、学分不足或学籍状态异常给出明确 issues。
- [x] 每次审查冻结学生学籍版本、培养方案版本、及格线、已取得学分和成绩快照；同一 `commandId` 只能对应同一培养方案和同一批学生，重放直接返回原结果。
- [x] 迁移为 `087_school_graduation.sql`；普通权限 `school.student.graduation`，发布 / 执行审查拆 `school.student.graduation.plan-publish / check` 高风险动作，种子为 `seed/049_school_graduation_permissions.sql`。
- [x] 本批不自动把学生主档改为“已毕业”，资格审查是可解释事实，正式毕业确认以后续独立业务命令处理。
- [x] 本轮未执行 Build / DbInit / seed。

## 2026-10-13 ExtJS 毕业资格菜单放行

- [x] 新增 `Core/sql/seed/108_extjs_school_graduation_menu_enable.sql`：extjs 域 `school.student.graduation` 置 `visible=true, enabled=true`。
- [x] 发布与审查动作码保持 `049` 与 `ApiActionSyncService` 的既有映射：`POST .../training-plans/{id}/publish` → `school.student.graduation.plan-publish`，`POST .../graduation-checks` → `school.student.graduation.check`，其余读写 → `school.student.graduation`。108 按同一顺序再写一次 `sys_api_action`，避免 049 执行时接口行尚未同步。
- [x] `SchoolTrainingPlanOptionDto.Status` 随候选项返回。查询参数 `status=PUBLISHED` 仍然有效。发布成功与同命令重放都返回空 data，不增加 `replayed`。
- [x] 隔离事务执行 108 两遍：菜单 `visible/enabled` 为 true，发布模板 URL 与审查 POST 的权限码对齐，`public` 模式回滚后不变。
- [ ] 未对正式库执行 DbInit / `--seed`。脚本进入种子链后，下次显式 `--seed` 才会落库。

## 2026-10-03 教学运行读取接口与请假作废收口

- [x] 管理端新增待审批请假作废：`POST /api/v1/admin/school/teaching-operation/leaves/{id}/cancel`，仅允许 `PENDING -> CANCELLED`，使用条件更新避免与审批并发互相覆盖。
- [x] 恢复请假审批历史：`GET /leaves/{id}/approvals`。
- [x] 恢复考试成绩读取：`GET /exams/{examId}/scores`，按教学班 ACTIVE 学生返回成绩矩阵所需数据。
- [x] 恢复成绩构成读取：`GET /grades/scheme?teachingClassId=`；无自定义方案时返回当前计算实际使用的默认 `30/20/50`，并标记 `isDefault=true`。
- [x] 恢复成绩更正历史：`GET /grades/{gradeId}/changes`，分页返回前后成绩、原因、操作教师与时间。
- [ ] 定向 Build 仍被现有 `project.assets.json / NETSDK1060 path1` 环境问题阻塞，未进入 C# 编译阶段。

