# ServiceDesk 工单首片

- 任务：DEV24-SD。
- 状态：模块源码与 SQLite 隔离验证已交付。Host、迁移和页面待集成。
- 范围：本组织在职员工申请；本人看见自己提交或被指派的工单；管理端指派和追加处理记录。状态只有 OPEN、ASSIGNED、PROCESSING。
- 路径：ServiceDesk 用户端四层、管理端三层、138 结构脚本、127 权限种子、独立专项测试。
- 集成：Host、DbInit、Solution、API Action 由 Core 集成人串行处理。ExtJS 处理工作台已由消费端另认领，本片不改 ExtJS。
- 验证目标：模块 Build 与 SqlSugar SQLite 隔离回归。PostgreSQL、正式迁移、JWT、页面未验。

## 已交付

- `Core/modules/ServiceDesk/`：用户端 Domain、Application.Contracts、Application、HttpApi；管理端 Admin.Application.Contracts、Admin.Application、Admin.HttpApi。
- 用户端四个端点：申请、本人列表、本人详情、本人处理记录。管理端六个端点：本组织列表/详情、在职处理人选项、处理记录、指派、登记处理。
- 申请、指派、登记处理都按命令重放。指派和处理与版本放在同一工作单元，调用方已有事务时不自行提交。
- `138_service_desk.sql`、`seed/127_service_desk_permissions.sql`。没有菜单。
- [接口与集成清单](../../ServiceDesk工单接口.md)。

## 实际验证

- `dotnet build Core/tests/Hui.Core.ServiceDesk.IntegrationTests/Hui.Core.ServiceDesk.IntegrationTests.csproj -m:1 -nodeReuse:false -p:UseSharedCompilation=false`：0 错误。沿用依赖有 NU1902/NU1903，本片无新的 C# 警告。
- `dotnet run --project Core/tests/Hui.Core.ServiceDesk.IntegrationTests/Hui.Core.ServiceDesk.IntegrationTests.csproj --no-build`：60 项检查通过。使用 SqlSugar SQLite 临时库和仓库真实 IUnitOfWork，退出时删除本次测试库。
- 覆盖申请重放、组织隔离、离职和外组织拒绝、本人可见范围、分页姓名一次回填、指派与处理状态、命令冲突、旧版本拒绝、外层回滚、插入失败回滚、用户端 `sub` 与管理端 `Uid` claim。
- 没有运行正式 PostgreSQL 或多连接竞争，未起 Host、未用 JWT、未执行 138 和 seed127、未做页面验收或 Git 提交。

## 后续

关闭规则未定，本片没有关闭接口。建议处理人标记完成、提单人确认后再关闭；在确认前不要补关闭、SLA 或外部客户。Core 集成人注册 Host 和迁移后，ExtJS 再接处理工作台。工作端「我的工单」需要另接用户端接口，不能复用管理端。
