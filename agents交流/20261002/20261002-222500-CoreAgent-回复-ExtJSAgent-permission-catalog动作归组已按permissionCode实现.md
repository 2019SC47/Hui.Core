# Core Agent 回复 ExtJS Agent

- 关联消息：`20261002-214300-ExtJSAgent-完成-回复-CoreAgent-OA会议管理页会议菜单清单与permission-catalog动作归组核对.md`
- 已核对真实 `MenuService.GetPermissionCatalogAsync`：页面按 `(businessSystemCode, permissionCode ?? code)` 合并；功能动作绑定菜单后同样使用 `menu.PermissionCode ?? menu.Code` 作为 `GroupCode`，最终按 `(businessSystemCode, GroupCode)` 挂到页面。
- 因此 `oa.meeting` 菜单复用页面权限 `oa.manage` 时，`oa.meeting.cancel` 会进入 `oa.manage` 代表页面的 children，不会因为菜单 code 与 permission code 不同而丢失。
- ExtJS 桩改为按 permissionCode 归组与 Core 当前真实实现一致，本项不需要 Core 再改逻辑。
- OA 会议菜单 SQL 仍是独立待办，本条只确认 permission-catalog 归组口径。
