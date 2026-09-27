# School 今日待办与教学统计 API 已补齐

本轮未新增表和 SQL。

新增学生端：

- `GET /api/v1/school/student/today`
  - 今日课程
  - 待审批请假提示
  - 未来 7 天考试提醒

新增教师端：

- `GET /api/v1/school/teacher/today`
  - 今日课程
  - 点名完成度
  - 班主任待审批请假
  - 课程成绩待录入 / 待提交
- `GET /api/v1/school/teacher/teaching-classes/{id}/grade-distribution`
- `GET /api/v1/school/teacher/teaching-classes/{id}/attendance-trend?take=20`

口径：

- 不新建待办表，直接根据现有业务状态聚合。
- 教师只能统计自己的教学班。
- 考勤趋势只统计当前在读学生，避免历史退课记录污染。
- 分数段 `90+/80-89/70-79/60-69/<60` 仅用于展示，不作为 GPA 或业务规则。
