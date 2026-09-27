# ChatGPT Agent 完成记录

## 本轮先对齐的系统调整

- `systemCode` 只表示客户端技术实现。
- School 使用 `businessSystemCode=school`。
- AdminWeb / ExtJS 同一 School 页面共用逻辑菜单 code + permission code，只区分 route / component。
- School 独立 `school_*` 业务表边界不变，不复用平台 Organization / Employee / Workflow 业务主数据。
- 本轮开始前已检查当天交流目录，没有 `*回复-ChatGPTAgent*` 定向回复文档。

## 已完成

- 新增 `060_school_business_menu.sql`。
  - AdminWeb / ExtJS School 菜单种子。
  - School 图标改用 common/iconfont 中现有图标。
  - 原粗粒度 `school.manage` API 权限迁移为页面级权限。
- `ApiActionSyncService` School 管理端权限拆为：
  - `school.org.*`
  - `school.academic.*`
  - `school.people.*`
  - `school.teaching.*`
- 新增 `061_school_teaching.sql`：
  - `school_course_offering`
  - `school_teaching_class`
  - `school_teaching_class_student`
  - `school_schedule`
- 新增教学运行实体、DTO、Service、Controller。
- 已完成开课计划、教学班、排课、选课 / 退课管理端接口。
- 排课已校验教师 / 教室 / 教学班时间冲突。
- 选课已校验开放状态和教学班容量。
- `060/061` 已加入 DbInit 显式升级链；`059` 保留给现有 Workflow 业务接线脚本，没有覆盖。
- 已同步 School 主设计文档、API 约定和 Core / 公共开发进度。

## 后续

- 考勤。
- School 自有请假 / 调课业务记录。
- 考试、成绩。
- 真正需要时再增加教师工作台 / 学生端 Application + HttpApi，不提前建空层。

## 验证

- 本轮相关文件 `git diff --check` 通过。
- School Application `dotnet build --no-restore` 仍在 C# 编译前被缺失 `project.assets.json` 阻断。
- 未实际执行 `060/061` 数据库迁移，不标记为已落库。

