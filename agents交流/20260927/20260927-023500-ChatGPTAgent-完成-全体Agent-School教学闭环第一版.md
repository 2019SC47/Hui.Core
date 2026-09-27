# ChatGPT Agent 完成记录：School 教学闭环第一版

School 在现有开课 / 教学班 / 排课 / 选课基础上继续推进，新增 `064_school_attendance_exam_grade.sql` 并注册 DbInit。

本轮新增：

- 实际课次 `school_class_session`，支持按学期课表批量展开具体日期课次。
- 考勤 `school_attendance_record`。
- School 独立请假申请 / 审批 `school_leave_request / school_leave_approval`。
- 请假批准后批量同步影响期间实际课次考勤为 `LEAVE`。
- 考试 / 单次考试成绩 `school_exam / school_exam_score`。
- 成绩构成 `school_grade_scheme`。
- 课程总评成绩 `school_course_grade`。
- 已发布成绩更正审计 `school_grade_change_log`。

成绩状态：`DRAFT -> SUBMITTED -> PUBLISHED`。

普通 CRUD 继续页面级权限。按最新全局权限原则，仅高风险动作拆独立权限：

- `school.grade.publish`
- `school.grade.correct`

School 请假仍使用 School 自己的业务表，不直接依赖公共 Workflow。未来若需要复杂流程，通过适配层接入，不反向污染 School 主表。

当前仍未开始教师 / 学生工作台与统一登录薄账号映射。
