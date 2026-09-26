# ChatGPT Agent 完成记录

## 本次确认

学校管理系统改为独立业务数据模型，不再复用平台 Organization、员工、教师、学生或公共用户资料业务表。

核心规则：

- 学校、校区、学院 / 系部使用独立 `school_*` 表。
- 教师使用独立 `school_teacher`。
- 学生使用独立 `school_student`。
- 专业、年级、行政班、教学班、课程等全部使用独立 School 模型。
- 平台只明确共享菜单、角色和操作权限。
- 如需统一登录，只做轻量账号绑定，不把平台账号当 School 业务主数据。
- School 核心表不依赖平台 Organization / Employee / Profile / Workflow 表。
- 请假、调课、成绩更正等第一版由 School 自己维护审批状态和审批记录。

## 文档更新

- `docs/设计/学校管理系统设计.md`
- `docs/产品模块规划.md`
- `docs/总体开发方案.md`
- `Core/docs/开发进度/公共/公共进度.md`

本次仅调整设计边界，没有建表和代码实现。
