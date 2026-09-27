# School 班主任与教务统计预警 API 已完成

本轮未新增表，继续基于现有 School 业务数据做聚合。

新增教师端：

- `GET /api/v1/school/teacher/advisor/dashboard`
  - 本人负责行政班
  - 学生数
  - 待审批请假
  - 当前学期异常学生摘要

新增管理端，统一沿用 `school.home`：

- `GET /api/v1/admin/school/dashboard/departments`
- `GET /api/v1/admin/school/dashboard/majors`
- `GET /api/v1/admin/school/dashboard/term-operation`
- `GET /api/v1/admin/school/dashboard/student-warnings`

预警当前只按可解释指标实时计算：缺勤次数、已发布不及格课程数。默认阈值 `3 / 2`，支持查询参数调整，不新增预警状态表，避免双写。
