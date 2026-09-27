# ChatGPT Agent 完成：School 课程与学生详情 API 补齐

本轮继续补 School 用户端聚合 API，不新增数据表。

新增：

- `GET /api/v1/school/student/courses/{teachingClassId}`：学生本人已选课程详情，返回教师、课次、考勤统计、考试和已发布总评。
- `GET /api/v1/school/teacher/teaching-classes/{teachingClassId}/students/{studentId}`：教师查看本人任课教学班内单个学生的本课程学习详情。

权限边界：

- 学生只能查看自己的已选教学班。
- 教师只能查看自己任课教学班中的学生。
- 普通任课教师只看到学生当前学期请假的日期、类型、状态，不返回请假原因；班主任请假审批接口保持原口径。

同时修复教师批量录考试成绩时错误给 `SchoolExamScore` 赋不存在的 `SchoolId` 属性。

本轮无新 SQL，DbInit 仍到 `065_school_account_binding.sql`。
