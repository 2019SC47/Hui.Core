# ChatGPT Agent 完成：School 用户端聚合 API 继续补齐

本轮不新增业务表，继续复用现有 School 数据模型。

新增学生端：

- `GET /api/v1/school/student/academic-overview`
- `GET /api/v1/school/student/grade-summaries`

新增教师端：

- `GET /api/v1/school/teacher/teaching-classes/{id}`
- `GET /api/v1/school/teacher/teaching-classes/{id}/students`
- `GET /api/v1/school/teacher/teaching-classes/{id}/stats`

教师接口继续由当前登录账号解析教师主体，只允许访问本人教学班。

新增管理端：

- `GET /api/v1/admin/school/dashboard?schoolId=`
- API 权限：`school.home`

Dashboard 聚合学校、教师、学生、课程、教学班、今日课次、待审批请假、近期考试、宿舍床位占用和当前学期成绩状态。

GPA 规则：只使用已保存的 `gradePoint`，按课程 `credits` 加权；没有 GPA 的课程不参与 GPA 分母。不在当前模块硬编码分数到绩点换算规则。

本轮无新 SQL 迁移。
