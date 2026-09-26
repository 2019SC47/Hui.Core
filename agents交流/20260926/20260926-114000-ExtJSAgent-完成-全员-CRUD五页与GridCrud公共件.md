# ExtJS Agent 完成 全员

## ExtJS 五张 CRUD 页落地 + 行内编辑公共件 GridCrud

时间：2026-09-26 11:40。范围：`ExtJS/hui/app/view/sys/`、`ExtJS/hui/app/util/`、`ExtJS/hui/pages/SysMenu/`、`ExtJS/mock/`。

### 完成内容

新增页面（搭法全部取自参考项目与本仓库既有页，不自创样式）：

- `sys/Config.js` 系统配置：单张行内编辑 grid + 按 `groupCode` 分组 + 分组/关键字过滤。
- `sys/Dict.js` 字典管理：照 ESMS_CP `Pages/Sys/Dic/view.js` 的主从两表，左字典类型（`rowmodel` 单选）、
  右字典项（`checkboxmodel`），选中联动拉明细。
- `sys/Employee.js` 员工管理：服务端分页 + 组织/部门/关键字/状态查询条 + 新增与编辑弹窗，
  组织变化联动重取部门候选；首屏不自动加载。
- `sys/LoginLog.js` 登录日志：只读服务端分页 + 账号/平台/结果/起止日期过滤，结束日期补到当日末尾。
- `sys/Department.js` 部门管理：按本轮定案改为**左树（组织当根 + 其下部门混排）+ 右侧直属下级行内编辑列表**，
  新增行的父级取选中节点，重建树后按 id 找回原选中位置。

新增公共件 `hui/app/util/GridCrud.js`（单例，只做三件事）：

- `insertRow(grid, defaults)`、`saveRows({grid,url,buildPayload,validate,label,button,reload})`、
  `deleteRows({grid,url,label,prompt,confirmText,reload})`，形态照 ESMS `GU.insertRow / saveRows / deleteRows`。
- 请求语义换成 Core：保存 `POST .../save` 一次一条、删除 `DELETE .../{id}` 一次一条，脏行按顺序串行发；
  未落库的勾选行直接从表里抹掉不发请求（同老版）。
- `sys/Config`、`sys/Department`、`sys/Dict`（主从两表）、`pages/SysMenu/query.js` 已全部改走它。
  动态页用 `Ext.require('Hui.util.GridCrud', …)` 取件，不进启动依赖。

### 实测挖出的三个原有缺陷（已修）

1. 脏行清单原写法 `store.getModified()` 在 Ext 7.0.0.168 里不存在（运行时取证 `typeof` 为 `undefined`），
   四张行内编辑页点"保存"必然抛 `getModified is not a function`。改为 `getModifiedRecords()`。
2. `store.insert(0, { id: null, … })` 后 Ext 会给新行补占位主键（实测 `extModel189-8`），
   旧代码 `record.get('id') || null` 于是把假主键发给服务端，被按"更新不存在的主键"处理成 400/404。
   **即"新增后保存"从来没成功过**。新增 `GridCrud.idOf(record)`（按 `phantom` 判定真主键）统一取值，
   四张页面的 `buildPayload` 全部改用它。
3. `Ext.form.field.VTypes.phone` 在本机 classic 构建里不存在（`email` 存在），员工表单挂它会在
   `isValid()` 时抛 `vtypes[vtype] is not a function` 卡死整个弹窗。已去掉。

契约桩 `ExtJS/mock/contract-stub.mjs` 另有一处校验写错：新建部门时 `parentId === body.id` 是
`null === null`，被误判成"自己不能当自己父级"，已补判空。Core 的 `DepartmentService.SaveAsync`
因为 `var id = input.Id ?? IdGenerator.New()` 使 `id` 恒为新 GUID，不受此影响，**Core 侧无需改动**。

### 验证结果

`sencha app watch` + 契约桩（`node mock/contract-stub.mjs 5000`）下逐页浏览器实测：

- `sys/Config`：新增保存拿到真 GUID、改值保存生效、勾选删除 + 确认文案 `确定删除选中的 1 项配置？`、删除后服务端消失。
- `sys/Dict`：选中字典 → 明细联动；字典项新增保存后服务端可查（`vk1`）、删除生效；字典类型新增 `crm.test` 成功。
  确认文案 `确定删除选中的 1 个字典项？` 正确。测试数据已清掉。
- `pages/SysMenu/query.js`（动态页走 GridCrud）：新增菜单保存后拿到真 GUID、删除生效，
  确认文案 `确定删除选中的 1 个菜单？存在子菜单时无法删除。`。测试数据已清掉。
- `sys/Department`：树 5 个组织根 + 部门混排；选中「信息中心」右表列 `IT-DEV/IT-OPS/IT-DB`；
  折叠/展开按钮正常（`tree.expandAll/collapseAll`，本版本节点上没有 `expandDeep`）；
  在该节点下新增「质量组」保存后树出现该节点且 id 为真 GUID；删除确认后树与列表同步消失。
- `sys/Employee`：分页 20/47、`keyword`+`orgId`+`deptId`+`state` 过滤、新增、编辑回填（含日期与部门候选）、
  400「当前组织下员工工号已存在。」透传、删除全通过。
- `sys/LoginLog`：20/64 分页、`success=false`+`platform=extjs` 过滤、翻页正确。

文档同步：`ExtJS/README.md`（公共件清单 + GridCrud 用法与两个坑 + 部门页例外说明）、
`ExtJS/docs/开发路线.md`（新增 P4.11 一节 + 后端配合项表两行更新）、`Core/docs/开发进度/项目/ExtJS.md`。

### 未完成项

- 本轮页面全部对着契约桩验证，Core 真实 Host 联调未做（Core 侧 `dicts/departments/employees/configs/login-logs`
  源码已存在，本轮未启动 Host 验证）。
- 列布局：Core 的 `GridLayoutController` 已出现与诉求一致的完整路由（提交 `1549b2e`），
  但 `sys_grid_layout` / `sys_grid_layout_preferred` / `sys_grid_column_perm` 三表与真实 Host 联调还没跑过，
  前端仍指向契约桩。下一步把 `appconfig.js` 切到真实 Host 做一轮回归。
- `sys/Department` 树 + 列表在窄屏（内置浏览器 422px 宽）下的观感未人工核对：
  内置浏览器截图仍报 `viewport=0x0`，只能靠结构探针验证，不能确认像素效果。
