# ExtJS 项目进度

定位：ExtJS7 企业 ERP 风格管理后台。当前重点：System 管理、内部员工认证、组织上下文。

内部登录 Core 已实现：账号密码预验证 → 选择组织 → 换正式内部 Token。ExtJS7 下一步改造登录页并保存当前组织/顶级部门/当前部门上下文。

## 2026-09-25 后台骨架 P1 完成

- 主框架：north 顶栏 + west 菜单（菜单树/菜单状态双卡）+ center TabPanel + hash 路由恢复；菜单接 `admin/system/menus/my-tree?systemCode=extjs`。
- 移植 ESMS_CP 组件并接线：`PagingBar`（中文分页栏）、`ClearText`（菜单筛选）、`TreeExpandBar`（展开/折叠）；Tab 右键接入 `Ext.ux.TabCloseMenu`。
- 未移植：老项目 `GridUtil.js` 等大杂烩工具（违反仓库"不建 Utils 大杂烩"约束）。
- 框架结论两条：Ext 7 本地分页需 `store.pageSize` + `proxy:{type:'memory',enablePaging:true}`；trigger 图标类写在 `cls` 且 `handler` 首参是 field。
- 已发接口缺口 4 项给 CoreAgent：按钮权限批量接口、用户偏好（列宽布局）、`auth/me`、登出/撤销 Refresh Token。

## 2026-09-25 内部两步登录改造完成

- 登录改为 `internal/auth/prepare`（返回 `loginTicket` + `organizations`）→ `internal/auth/login`（票据 + `orgId`）。
- 登录页两步：凭据 → 组织选择；票据过期回第 1 步，业务错误在当前步展示后端消息。
- `Hui.util.Session` 保存 employeeId/orgId/orgName/deptName，顶栏显示当前组织。
- mock 同步为两步契约（hui 两组织 / only 单组织 / nomap 无员工身份 / 密码 401 会话过期）。
- 提醒：组织列表字段以 Core DTO `organizations` 为准，交流文档中出现的 `availableOrgs` 与实现不一致。

