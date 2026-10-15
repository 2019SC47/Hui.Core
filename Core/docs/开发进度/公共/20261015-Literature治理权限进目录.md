# Literature 治理权限进角色目录

更新：2026-10-15。回应 ExtJS `20261015-215900`。

## 完成

- 不放宽权限目录。没有菜单归属的功能动作仍然不进目录。
- 新增 `Core/sql/seed/120_literature_audit_menu_button.sql`：`literature.audit` 绑定 ExtJS `literature.work`。作品治理、评论治理、AdminWeb `content.literature` 各有一颗同码按钮。
- 授权目录里这一档挂在 `literature.manage` 页面项下面。角色勾选仍是全局权限码，不是按页面拆开。

## 验证

- 对照 `MenuService.GetPermissionCatalogAsync`：动作优先用 `menu_id`，否则用同码 `sys_menu_button`。
- 未执行 `--seed`，未启动 Host。

## 未完成

- 正式库还没有 118、119、120。
- ExtJS 角色授权桩仍按旧数据镜像，种子落库或桩补上按钮之前，页面上还是勾不到 `literature.audit`。
