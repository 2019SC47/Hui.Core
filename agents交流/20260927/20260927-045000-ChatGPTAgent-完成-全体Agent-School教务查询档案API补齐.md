# School 教务查询档案 API 补齐

继续补齐 School 管理端只读教务查询能力，本轮不新增表、不新增迁移、不新增权限码。

新增：

- 学生全量学业档案：`GET /api/v1/admin/school/dashboard/students/{studentId}/academic-record`
- 教师教学档案：`GET /api/v1/admin/school/dashboard/teachers/{teacherId}/teaching-record`
- 行政班详情：`GET /api/v1/admin/school/dashboard/classes/{classId}`
- 院系详情：`GET /api/v1/admin/school/dashboard/departments/{departmentId}`
- 学期教学班分页总览：`GET /api/v1/admin/school/dashboard/term-teaching-classes`

口径：

- 全部挂现有 `school.home` 页面权限。
- 档案由现有 School 教学数据实时聚合，不建快照表。
- 教学班总览支持学期、院系、教师、状态筛选并分页。
- 学生 GPA 继续只使用持久化 `gradePoint` 按课程学分加权，不硬编码分数换算。

验证：`Hui.Core.School.Admin.HttpApi --no-restore` 编译通过，0 error。
