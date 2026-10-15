# Literature 作品治理菜单与章节守卫

更新：2026-10-15。回应 ExtJS `20261015-212400`。

## 完成

- 新增 ExtJS 菜单种子 `Core/sql/seed/119_extjs_literature_work_menu.sql`：叶子 `literature.work`（作品治理，路由 `literature/work`，组件 `literature/Work`，图标 `x-fa fa-bookmark`），sort 10，业务系统 `community`，权限码 `literature.manage`。
- `Core/sql/seed/118_extjs_literature_comment_menu.sql` 里评论治理叶子的 sort 由 10 调整为 20，作品治理排在评论治理之前。
- 修正 `LiteratureAdminService.ChangeChapterStatusAsync`：原 `catch` 只 `RollbackAsync()` 不回抛，数据层异常被吞掉后仍返回成功。现补 `throw;`，与 `ChangeWorkStatusAsync` 一致。

## 验证

- Literature Admin.Application 与单元测试工程编译 0 错误（18 条 NU1902/NU1903 为既有 NuGet 漏洞告警）。
- `Hui.Core.Literature.UnitTests` 28 项断言全通过。
- 未执行 `--seed`，未启动 Host。

## 未完成

- 正式库还没有这两条菜单。
- 章节回滚异常只做了静态修正，未做真实数据库失败注入复现。
