# School 第一阶段开发进度

## 边界

- School 是独立业务域，业务表统一使用 `school_*`。
- 学校、校区、学院 / 系部、教师、学生、专业、年级、班级等不复用平台 Organization / Employee / Profile 表。
- 当前只共享平台菜单、角色、权限和 Host 基础能力。
- 教师 / 学生统一登录后续如确有需要，只增加薄账号映射，不把学校主数据改造成平台用户资料。
- 请假、调课、成绩更正等业务审批后续由 School 自己保存业务状态和审批记录，第一版不直接依赖 Workflow 表。

## 第一阶段范围

- [x] 学校 `school_school`
- [x] 校区 `school_campus`
- [x] 学院 / 系部 `school_department`
- [x] 专业 `school_major`
- [x] 年级 `school_grade`
- [x] 行政班 `school_class`
- [x] 教师 `school_teacher`
- [x] 学生 `school_student`
- [x] 学期 `school_term`
- [x] 课程 `school_course`
- [x] 教室 `school_classroom`
- [x] 管理端分页、保存、删除接口骨架
- [x] Host 装配
- [x] 管理端权限已按逻辑页面拆分，不再统一使用 `school.manage`
- [x] `057_school_phase1.sql` 注册 DbInit 升级链

## 2026-09-26 系统架构调整对齐

- `school` 现在属于 `businessSystemCode`，不再作为 `systemCode`。
- AdminWeb / ExtJS 是同一套 School 管理系统的两种客户端实现。
- 两端共用相同逻辑菜单编码和业务权限编码，仅 route / component 不同。
- 新增 `060_school_business_menu.sql`，补齐 School 的 AdminWeb / ExtJS 二维菜单种子。
- API 权限已按页面拆分为 `school.org.* / school.academic.* / school.people.* / school.teaching.*`。
- School 业务数据独立边界不变，不因二维客户端模型复用平台 Organization / Employee / Workflow 业务表。

## 当前实现

模块暂时只创建有真实职责的四层：

```text
School
├─ Hui.Core.School.Domain
├─ Hui.Core.School.Admin.Application.Contracts
├─ Hui.Core.School.Admin.Application
└─ Hui.Core.School.Admin.HttpApi
```

教师端 / 学生端接口尚未开始，因此不提前创建空的用户端 Application / HttpApi 项目。

管理端接口按三组拆分：

- `/api/v1/admin/school/org/*`：学校、校区、学院 / 系部。
- `/api/v1/admin/school/academic/*`：专业、年级、行政班、学期、课程、教室。
- `/api/v1/admin/school/people/*`：教师、学生。

只做必要业务校验：编码唯一、上下级归属、院系 / 专业 / 年级 / 班级一致性、删除占用检查。没有增加 Repository、通用 CRUD 基类或额外 Manager。

## 第二阶段进度

- [x] 开课计划 `school_course_offering`
- [x] 教学班 `school_teaching_class`
- [x] 教学班学生 / 选课 `school_teaching_class_student`
- [x] 课表 `school_schedule`
- [x] 开课、教学班、排课、选课管理端接口
- [x] 教师 / 教室 / 教学班时间冲突校验
- [x] 教学班容量与开放选课校验
- [x] 实际课次 `school_class_session`
- [x] 按学期课表批量生成实际课次
- [x] 考勤 `school_attendance_record`
- [x] 请假申请 / 审批 `school_leave_request / school_leave_approval`
- [x] 已批准请假自动同步期间实际课次考勤为 `LEAVE`
- [x] 考试 / 考试成绩 `school_exam / school_exam_score`
- [x] 成绩构成 `school_grade_scheme`
- [x] 课程成绩 `school_course_grade`
- [x] 成绩草稿 → 提交 → 发布
- [x] 已发布成绩更正审计 `school_grade_change_log`
- [x] 成绩发布 / 更正使用独立高风险权限 `school.grade.publish / school.grade.correct`
- [x] 教师工作台 / 学生端接口第一版
- [x] 教师教学班详情 / 学生名单 / 教学统计
- [x] 学生个人学业概览
- [x] 学期成绩汇总与按课程学分加权 GPA
- [x] School 管理端 Dashboard 聚合接口
- [x] 学生课程详情：教师、实际课次、考勤、考试、已发布总评
- [x] 教师教学班学生详情：本课程考勤、考试、总评、请假状态
- [x] 班主任工作台：负责行政班、学生、待审批请假、异常学生摘要
- [x] 院系 / 专业 / 学期教学运行统计
- [x] 学生异常预警：缺勤 / 已发布不及格课程，可调阈值
- [x] 学生全量学业档案：学籍、学期成绩、课程、GPA、考勤汇总
- [x] 教师教学档案：按学期汇总教学班、课次、考试和已发布成绩
- [x] 行政班详情 / 院系详情
- [x] 学期教学班分页总览
- [x] 班主任 / 辅导员工作台：行政班、学生、待审批请假、异常学生摘要
- [x] School 院系 / 专业统计
- [x] 当前或指定学期教学运行统计
- [x] 学生轻量预警：缺勤阈值 + 已发布不及格课程阈值
- [x] 学生今日课程 / 当前待办聚合
- [x] 教师今日课程 / 点名 / 请假 / 成绩待办聚合
- [x] 教学班成绩分布与考勤趋势

## 用户端 API 第一版

新增薄账号映射 `school_account_binding`，只负责平台登录账号与 School 教师 / 学生主体的对应关系，不把教师或学生主数据迁入平台用户表。

统一入口：

- `GET /api/v1/school/me`：返回当前账号可用的教师 / 学生身份。
- 学生端：Dashboard、课表、考勤、请假、考试、已发布成绩、当前宿舍和住宿历史。
- 教师端：Dashboard、任课班级、课表、课次点名、班主任学生请假审批、考试成绩录入、课程总评录入和提交。

教师 / 学生业务接口不接受客户端直接指定主体 Id。服务端根据当前登录用户从 `school_account_binding` 解析身份；账号绑定多个学校时再显式传 `schoolId`。

课程成绩提交后教师不能再普通修改。发布和已发布成绩更正继续只走管理端高风险权限 `school.grade.publish / school.grade.correct`。

继续补充聚合接口：

- `GET /api/v1/school/student/academic-overview`：学生学籍、成绩、考勤、请假、宿舍综合概览。
- `GET /api/v1/school/student/grade-summaries`：按学期汇总已发布成绩、学分、平均分和 GPA。
- `GET /api/v1/school/teacher/teaching-classes/{id}`：教师本人教学班详情。
- `GET /api/v1/school/teacher/teaching-classes/{id}/students`：教学班在读学生名单。
- `GET /api/v1/school/teacher/teaching-classes/{id}/stats`：课次、考勤、考试和成绩状态统计。
- `GET /api/v1/school/student/courses/{teachingClassId}`：学生本人课程详情。
- `GET /api/v1/school/teacher/teaching-classes/{teachingClassId}/students/{studentId}`：教师查看本人教学班内学生课程详情。
- `GET /api/v1/school/student/today`：学生今日课程和真实业务待办。
- `GET /api/v1/school/teacher/today`：教师今日课程、点名完成度和当前本人可处理待办。
- `GET /api/v1/school/teacher/teaching-classes/{id}/grade-distribution`：成绩录入状态与分数段统计。
- `GET /api/v1/school/teacher/teaching-classes/{id}/attendance-trend`：最近课次考勤趋势。
- `GET /api/v1/admin/school/dashboard?schoolId=`：学校管理首页聚合统计。

GPA 不硬编码分数换算规则，只对已经保存的 `gradePoint` 按课程 `credits` 加权；没有 GPA 的课程不参与 GPA 分母。

“待办”不单独建表，直接从请假、课次考勤、考试和成绩状态实时聚合。成绩分布区间只用于展示统计，不作为 GPA 或成绩业务规则。

脚本：`065_school_account_binding.sql`。

第二阶段脚本：`061_school_teaching.sql`、`064_school_attendance_exam_grade.sql`。

当前不做：社团、奖惩、缴费、图书馆、家长端、复杂自动排课算法。

## 学生事务补充

宿舍分配已提前从后续范围中抽出并落地第一版：

- `school_dormitory_building`
- `school_dormitory_room`
- `school_dormitory_bed`
- `school_dormitory_assignment`

支持宿舍楼 / 房间 / 床位维护、学生入住、调宿、退宿和历史记录。当前学生与床位有效入住都由部分唯一索引保证唯一。

脚本：`063_school_dormitory.sql`。

## 验证

- School 用户端 HttpApi `--no-restore` 编译仍未进入有效 C# 验证，原因是新项目缺少 `project.assets.json`。
- 随后 Host restore 被仓库当前 NuGet `Value cannot be null (path1)` 环境问题阻断，该错误同时影响大量既有项目。
- 本轮未继续反复编译，待 NuGet 环境恢复后做一次 Host 定向 build 即可。

## 2026-10-02 资助接口增量

新增奖学金/资助管理端11个、学生端7个端点，四张业务/历史表，084与seed044。发布冻结规则，审核同事务占用名额预算；本人申请/取消/历史，学生和学期依赖删除保护。详情见 [资助接口](../../School奖学金资助接口.md)。

本批School两端、Host与DbInit编译通过，真实PostgreSQL隔离检查55项通过，测试schema清理。正式库迁移与HTTP鉴权验收待执行，学校级管理员数据授权仍待补齐。
