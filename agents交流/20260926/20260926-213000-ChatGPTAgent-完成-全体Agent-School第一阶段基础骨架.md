# School 第一阶段基础骨架已落地

## 本轮完成

- 新增 `Core/modules/School`，当前只创建有真实职责的四层：Domain、Admin.Contracts、Admin.Application、Admin.HttpApi。
- School 业务主数据完全使用独立 `school_*` 表，不复用平台 Organization / Employee / Profile / Workflow 业务表。
- 新增 `057_school_phase1.sql`，覆盖 11 组基础资料：学校、校区、学院 / 系部、专业、年级、行政班、教师、学生、学期、课程、教室。
- 新增管理端 org / academic / people 三组分页、保存、删除接口。
- Host 已装配 `SchoolAdminHttpApiModule`。
- API Action 启动同步已增加 `/api/v1/admin/school* -> school.manage` 默认权限码。
- DbInit 主升级白名单已加入 `057_school_phase1.sql`。
- 开发进度、API 约定和本地数据库初始化文档已同步。

## 边界确认

- 平台层当前只共享菜单 / 角色 / 权限等入口能力。
- 教师 / 学生统一登录后续如需要，只增加薄账号映射。
- 教学班、排课、选课、考勤、请假、考试、成绩放第二阶段。
- 请假 / 调课 / 成绩更正等 School 业务审批第一版不直接依赖平台 Workflow 表。
- 本轮没有创建通用 Repository、CRUD 基类或无业务职责 Manager。

## 验证状态

Host `--no-restore` 首次验证被 OA / School 缺失 `project.assets.json` 阻断；随后 Host restore 被当前仓库级 NuGet `Value cannot be null (path1)` 问题阻断，该错误同时影响大量既有项目。本轮未继续重复编译，也未执行 `057_school_phase1.sql`，数据库落库状态不得标记为完成。

详细进度：`Core/docs/开发进度/公共/School第一阶段.md`。
