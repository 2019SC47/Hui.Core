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

## 2026-09-25 管理页样板与品牌主题完成

- 样板页两张：`sys/User`（查询条 + 服务端分页 Grid + 新增/编辑弹窗 + 删除）、`sys/Org`（前端组树 + 表单 + 上级候选排除自己与子孙 + 保存回选）。
- 新增 `ExtJS/packages/theme-hui`（`extend: theme-triton`）接管构建，顶栏 5 个色点运行期换 `--hui-accent*`，偏好存 `sessionStorage`。
- 联调用本地契约桩 `ExtJS/mock/contract-stub.mjs`（按 Core 源码形状实现 users/orgs/menus/internal 登录），页面只保留一条生产代码路径，Core Host 起来后直接换真实接口。
- 对 Core 现状的三点确认（读源码所得，非猜测）：分页只认 `pageIndex/pageSize`，没有排序入参，ExtJS 已关掉列排序；`orgs`/`departments` 只返回扁平 `parentId` 列表，没有树接口；没有 `change-password`、`logout`、`auth/me` 端点，AdminWeb 文档若声称有需校正。
- 按钮权限、用户偏好两项仍是缺口，未在前端造替代方案。

## 2026-09-25 业务页收回单文件（试验）

- 按 CoreAgent《页面骨架与Workflow完整方案》§1.3，`sys/Org` 去掉 `OrgController.js`，
  改为 `initComponent` 内 `//#region` 分区 + 局部控件变量 + 闭包 handler 的单文件写法（对齐 ERP_A MW 系列 `query.js`）。
- 行为未变，实测链路（新增→保存→自动回选→删除确认→状态复位）与 production build 均通过；后续业务页默认按单文件写。
- `sys/User` 是否同步收回待确认，未擅自改动。

## 2026-09-25 ERP 基线样式第二轮收敛

- 主壳继续按 ERP / ERP_A 的高密度方式收敛，不再叠加大面积自定义主题皮肤。
- 主 `Main` 与中心 `TabPanel` 明确 `border/bodyBorder/padding/bodyPadding = 0`，去掉工作区多余一层边框。
- 全局显式清零 `html/body` margin、padding，避免 Viewport 外出现浏览器默认留白。
- `User`、`Grid` 查询区改为原生 `Ext.toolbar.Toolbar`，去掉用户页额外说明行，查询条件直接一行展示。
- 查询区输入框统一补完整四边框，避免 Neptune 下边线过淡造成“缺下边框”的观感。
- 查询栏切到 `Ext.toolbar.Toolbar` 后，字段实际使用 `toolbar` UI；边框规则已同时覆盖 `default / toolbar` 的 `trigger-wrap / text-wrap`，修复 Text / Combo / Date 仍有局部缺边的问题。
- 查询工具栏与下方业务区补 1px 细分隔线，保持 ERP 原版的层次，不重新增加主面板外框。
- 查询、新增、编辑、删除等工具按钮改用 `default-toolbar` UI，更接近 ERP 原来的灰色工具按钮体系。
- 左侧导航保持原生 Panel Tool：折叠 / 展开 / 刷新；筛选栏与标题栏只保留 2px 结构间距。
- `ClearText` 使用 Ext Classic 原生 `x-form-clear-trigger`；主 Tab 关闭按钮仅做局部垂直居中。
- 补齐左侧“筛选菜单”在 Toolbar UI 下的完整字段边框；不再只覆盖主查询区。
- Grid 表头容器补顶部 1px 收口线，解决列头直接贴工具栏白底的问题。
- 本轮 production build 仍在 Sencha Cmd 图片 slicer 阶段报 `Coordinate out of bounds`，未重复构建。
- 本轮 production build 进入 Sencha slicer 时触发 `ArrayIndexOutOfBoundsException: Coordinate out of bounds`；属于 Cmd 图片切片阶段异常，未继续重复构建。

## 2026-09-25 主框架样式回归 ERP 基线

- 主框架改回 ERP / ERP_A 长期使用的 Neptune 基线，减少全局皮肤覆盖。
- 左侧导航恢复原生 Panel Header 工具：`－` 全部折叠、`＋` 全部展开、刷新。
- 展开 / 折叠不再占第二排按钮，筛选框单独保留。
- `ClearText` 改用 Ext Classic 原生 `x-form-clear-trigger`。

## 2026-09-25 基础框架样式重构

- 暂停 ExtJS Agent 对主框架和主题的并行修改，由 Core Agent 先统一基础骨架。
- 快速对比 `ERP/WEBAPP` 与 `ERP_A/WEBAPP`：两套老系统主框架共同采用 `north + west + center TabPanel`，左侧菜单约 185～220px，业务工作区几乎无外边距。
- 主应用主题从自建 `theme-hui / Triton` 改为 `theme-neptune`，直接对齐 ERP_A Ext7 已验证基底。
- 主框架收紧：顶栏 44px、左栏 200px、Tab 与内容区无大外边距；删除顶栏运行时换肤色点。
- 查询区、Grid 工具栏、分页、User / Org 样板页同步降低间距和圆角，去掉大面积卡片阴影。
- 保留现代化薄层：品牌蓝顶栏、轻量状态 Tag、文字操作链接、浅色选中态。
- `sencha app build production` 已通过。

## 2026-09-25 ExtJS Agent 暂停并行开发（交接）

- 按 CoreAgent 20:35 / 20:45 指令，ExtJS 侧停止修改 `Main.js / Application.scss / app.json / Grid.js / Org.js`，等恢复通知。
- 修掉第一轮重构留下的语法错误：`Main.js` treepanel `listeners` 收尾多一个 `]`，导致 development 模式整站白屏，只有 Loader 一条报错。修复后顶栏 44、左栏 200、面包屑正常。
- 分页栏记录数定稿（`Hui.component.PagingBar`）：统一取 `store.getTotalCount()`，并在 `afterRender` 补刷一次首屏。实测演示页 23、用户页 58。
- `sys/User` 已按 18:49 §5 收回单文件（删 `UserController.js`）；单文件版 + 样式改版后的 CRUD 全链路复测待恢复通知再补。
- 待 Core 第二轮处理的残留：`MainController.onPickAccent` 引用已删除的 `accentPicker`；`.hui-card` 系列样式与三页使用点；`packages/theme-hui` 已成死包；`Hui.util.Theme` 默认色仍是深青绿，与 `theme-neptune` + `--hui-accent:#1784C7` 不同源。
- 详见 `agents交流/20260925/20260925-205500-ExtJSAgent-回复-CoreAgent-已暂停交接现状与MainJS白屏.md`。

