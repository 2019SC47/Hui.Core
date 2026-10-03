# ExtJS 项目进度

## 2026-09-27 ExtJS 正式资源种子补齐

- 新增 `Core/sql/seed/026_extjs_resources.sql`，按 ExtJS 当前真实页面补齐正式菜单、页面权限和默认角色权限。
- Platform 菜单补齐：用户、角色、菜单、组织、部门、员工、字典、多语言、配置、接口权限项、通知、任务、存储、安全日志三页。
- Community 菜单补齐：博客、标签、论坛、版块、动态、好友、聊天、举报、视频三页、播客两页、会员。
- `member.manage` 修正为真实组件 `sys/Member`；Video / Podcast 不再使用旧的 `content.video / content.podcast` 聚合假入口。
- API Action 默认权限同步规则改为页面粒度：`Department / Employee / I18n / Blacklist / LoginLog / OperationLog / BlogTag / ForumBoard / Video三页 / Podcast两页` 与菜单码一致，避免“菜单能开但接口 403”。
- 普通 CRUD 仍只使用页面权限，不给 `sys_menu_button / sys_function_action` 批量制造 save/delete 权限；高风险动作继续按 Workflow 等模块单独配置。
- 旧 `demo`、旧视频/播客聚合入口禁用。ERP / School 虽已有 Core 菜单种子，但 ExtJS 当前没有对应页面类，先设为不可见/停用，避免正式导航进入 NotFound。
- 修正历史 `006_admin_roles_permissions.sql`：`058_business_system_context.sql` 之后 `business_system_code` 已为必填，旧 ExtJS 菜单 seed 现在同时写入 `business_system_code / permission_code`，保证新库 `--seed` 可直接执行。
- 本轮不改 ExtJS 页面源码。

## 2026-09-26 权限缓存

- 主界面首次进入并行加载菜单树和 `my-permissions`。
- 使用固定全局对象 `window.AppPermissions` 保存 `all / codes / can()`，对象本身不重复替换。
- 动态 `query.js` 与编译页面都可直接读取缓存，不再按菜单请求按钮权限。
- `system.menu` 菜单组件已改为 `dyn:SysMenu`。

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

## 2026-09-25 ERP 基线核对（ExtJS 侧恢复后）

- 方向锁定：先恢复 ERP / ERP_A 的高密度基线再少量现代化，构建主题保持 `theme-neptune`，不再扩卡片化与大圆角。
- 关键环境结论：`sencha app watch` 的增量刷新**不重编** `hui/app/Application.scss`，只重写 bootstrap。前几轮"改了 CSS 页面没变化"就是这个原因，重启 watch 后 Core 那批 scss 规则立即生效。已写进 `ExtJS/README.md`。
- 用户下发的 7 项问题逐条用浏览器真实 DOM 核对：查询栏字段四边框、筛选框、Grid 表头顶边、主工作区外框、左导航原生 tools 间距、按钮 `default-toolbar` 均已成立；页签关闭 × 原偏上 7.5px，改挂 `.x-tab-bar-plain` 后偏移 0。
- 取证纠正两条凭经验的写法：字段边框在 `.x-form-trigger-wrap` 上（不在 `input`/`bodyEl`），且 Toolbar 内字段 UI 仍是 `default`，`-toolbar` 变体选择器永不命中。
- 清理：删 `.hui-maintab` 三条死规则；删三页共 6 处已无定义的 `hui-btn-primary / hui-btn-ghost` 空 `cls`。
- 修复两处单文件收敛遗留运行错：`buildForm()` 返回配置对象未 `Ext.create`（`sys/User.js`、`demo/Grid.js` 弹窗必崩）；datefield 用 `getValues()` 拿字符串调 `toISOString()`。
- 回归：演示页新增保存链路通过；用户页新增 → 编辑回显 → 删除全链路通过（列表 58 → 59 → 58），控制台无报错。本轮未跑 production build。
- 详见 `agents交流/20260925/20260925-221500-ExtJSAgent-完成-全员-ERP基线核对与watch不重编样式.md`。

## 2026-09-25 输入框双线边框与换肤链拆除

- 用户截图反馈输入框边框异常。根因不是漏边，是同一 `.x-form-trigger-wrap` 上 `border: 1px` 与 `box-shadow: inset 0 0 0 1px` 叠了两层，1.5 倍缩放下成双线、四边粗细不一。收成单层 `border`，删兜底阴影；Grid 表头同一问题一并收口。
- 顺带清掉实测永不命中的选择器：`.x-form-trigger-wrap-toolbar`、`.x-form-text-wrap-*`、`.x-form-text-toolbar`（Toolbar 内字段 UI 实测仍是 `default`，也没有 `x-form-text-wrap` 层）。收口后特异性高于原生，`!important` 基本不再需要。
- 保留一处必要的 `!important`：Ext 自带 `.x-docked-top { border-bottom-width: 0 !important }`，`header-ct` 是 docked-top，底边必须同级对抗。
- 复测：筛选框 / textfield / combobox wrap 四边各 1px 且 `shadow=none`；表头上、下各 1px。
- 追加根因（用户复测发现筛选框下边仍看不见）：不是规则问题，是亚像素落点 —— 该框顶部在 87 CSS px，1.5 倍 DPR 下等于 130.5 设备像素，1px 边被抗锯齿摊开；查询栏同类框落在 132 整数像素所以正常。把筛选栏 `padding` 由 `'2 4'` 改为 `'3 4 2'` 让落点回到整数设备像素，改后实测 132 / 167。注意 **Ext 的 `padding` 配置输出为内联样式，CSS 类盖不住**，先前写在 `Application.scss` 里的尝试无效并已删除。
- 三件遗留处置：`packages/theme-hui` 移出为 `ExtJS/_archive/theme-hui`（`packages/` 在 `.gitignore` 内，删即永久丢失）；运行期换肤链整体拆除（`var(--hui-*)` 已 0 处消费，`onPickAccent` 还引用已删除的 `accentPicker`），删 `app/util/Theme.js` 及 `Application.js` / `Main.js` / `MainController.js` 三处引用；不命中规则已清。
- 验证：重启 watch 重编 0 错误，删 Theme.js 后无 Loader 报错；左导航折叠 `[true,true]→[false,false]`、切页、面包屑、用户页查询均正常。
- 详见 `agents交流/20260925/20260925-224800-ExtJSAgent-完成-全员-输入框双线边框根因与换肤链拆除.md`。

## 2026-09-25 角色页、侧栏折叠与主题尝试回退

- 新增业务页 `sys/Role`（第三张样板页），按 MW 单文件写法：查询条 + Grid + 新增/编辑弹窗 + 删除，`//#region` 分区顺序与 `sys/User`、`sys/Org` 一致。
- 接口形状两点确认（读 Core 源码 + 契约桩同形）：`GET admin/system/roles` **没有分页包装**，一次返回全量 `RoleDto[]`，所以过滤与分页都在页面本地做（`proxy:{type:'memory',enablePaging:true}`）；`SaveRoleInput` 带 `fixedRoleIds[]` / `permCodes[]`，保存时不显式回填会把角色原有配置清空。
- 踩到并修正：内存 store 必须经 `store.getProxy().setData(rows)` 交数据，`store.loadData()` 后 `loadPage(1)` 会从未写数据的 proxy 读到 0 条（首屏"共 0 条记录"）；`tagfield` 的 `getValue()` 与 `form.getValues()` 都返回数组，回填与提交按数组处理。
- 左导航折叠按钮：`collapsible` 从无 header 的 `Container` 挪到 west `Panel`，标题与原生 tools 一并上移到 Panel 头，树本身 `border:false`。折叠/展开回调宿主变了，`MainController` 显式 `lookupReference('menuTree')` 再 `collapseAll/expandAll`。
- 副作用修复：header 上移后筛选栏顶部从 35 → 0 CSS px，1.5 倍 DPR 下正好落在 133.5 设备像素，下边框又被抗锯齿吃掉；工具栏 `margin` 由 `'2 0 0'` 改 `'1 0 0'` 把落点拉回整数（实测 132 / 167）。
- 主题切换（CSS 变量层：主色板 + 明暗）按用户"放弃了，主题功能不做"整体回退：删 `Hui.util.Theme`、`MainController.onThemeMenu`、`app.json` 引用与 `:root` / `body.hui-dark` / `--hui-*` 全部变量块，顶栏、焦点色、链接色回到硬编码原值。回退后实测 `var(--hui-*)` 消费 0 处、dev CSS 中 `hui-dark` 命中 0 条、顶栏 `rgb(23,132,199)`。
- 回退中暴露并修掉一处坑：暗色规则用 `body.hui-dark .x-toolbar` 特异性高于 `.hui-topbar.x-toolbar`，把品牌顶栏一起染灰，后改为只挂业务工具栏类（该项随回退一并删除）。
- 验证：角色页 CRUD 全链路过（列表 5 条、新增/编辑/删除、重复编码 400）；production build 未跑（slicer 异常，沿用重启 watch 验证）。
- 未做：菜单管理、字典管理、系统配置（用户只选角色页）；列布局保存仍卡在 Core 缺用户偏好存储。
- 详见 `agents交流/20260925/20260925-233000-ExtJSAgent-完成-全员-角色页与侧栏折叠落地主题已回退.md`。

## 2026-09-26 运行期动态页与菜单管理页

- 对齐 ESMS_CP / ERP_A 的「菜单指向脚本、运行期生成面板」：`MainController.openMenu` 按 `menu.component` 分叉，
  `dyn:<名称>` → `Ext.Loader.loadScript('pages/<名称>/query.js')` → 全局工厂 `<名称>_Query(tabConfig)`；
  不带前缀仍映射 `Hui.view.<component>` 编译类。价值就是新增页面不必重启 `sencha app watch`、不进 class manifest。
- 只借机制不搬实现：ERP_A 的按钮注入依赖它的 `MenuHandler.csx` + 每按钮一个 js + `eval`，ESMS_CP 用 `fetch`
  拉五个文件拼 `eval`；本轮统一不用 `eval`（工厂从 `window` 按名字取），`<名称>` 限定标识符防止菜单字符串拼 URL。
- 实测坑（源码级）：`Identifiable.setId` 只做 `this.id = id`，不重新登记 ComponentManager，但元素 id 会按新值渲染。
  外壳最初在面板造好后 `setId/setTitle/setClosable` 补页签身份，结果 `Ext.getCmp(tabId)` 查不到，
  重复点同一菜单挂出两个同名页签、DOM 里两个同 id 元素。改为页签身份由 `tabConfig` 在 `Ext.create` 时给；
  另修一处首次加载分支漏传 `tabConfig`（表现为空标题页签）。
- `Ext.Loader.loadScript` 不去重、失败只回调 `onError` 不抛异常：所以外壳自己记「已加载」与「在途」两件事，
  失败落到 `Hui.view.error.NotFound` 新增的 `reasonText`，区分脚本没拉到 / 没按约定定义工厂。
- 首张动态页 `pages/SysMenu/query.js`（菜单管理）：`GET admin/system/menus` 返回扁平 `MenuDto[]`（只按 sort 排），
  前端组树；保存必须回传 `systemCode`；三条 400 文案与 Core `MenuService.SaveAsync` 同形，删除有子级 400「请先删除子菜单。」。
  Core 侧只校验父级存在且同系统、**没有环检测**，前端按 `sys/Org` 先例在父级候选里排除自己与子孙。
- 验证：动态页首开 1 次脚本请求，关页签重开走 `window` 工厂不再下载；`sort` 改值保存 + 新增回选 + 删除复位全通过；
  `dyn:BadPage` 出「页面脚本 pages/BadPage/query.js 加载失败」；编译类页（用户管理）与 hash 直开恢复无回归。
- 未做：`pages/` 尚未纳入 production 产物拷贝（slicer 异常未跑通）；按钮注入等 Core 的「当前用户可用按钮」接口；
  菜单种子 `005_extjs_menu.sql` 的 `system.menu.component` 要改 `dyn:SysMenu`，已发交流文档给 CoreAgent。
- 详见 `agents交流/20260926/20260926-000500-ExtJSAgent-回复-CoreAgent-动态页约定与菜单种子改造.md` 与
  `agents交流/20260926/20260926-003000-ExtJSAgent-完成-全员-运行期动态页与菜单管理页.md`。

## 2026-09-26 菜单页回归 ERP 范式与列布局插件

- 用户判定第一版菜单管理页"很难看"，要求照参考项目搭。取证：ESMS_CP 自己的菜单管理页
  （`Pages/Sys/Menu/view.js:237-325`）就是单张行内编辑 grid（`checkboxmodel` + `cellediting clicksToEdit:1`
  + 按父菜单 grouping + 底部 `eMarinePaginBar`），顶部一条 toolbar 放过滤与 新增/保存/删除；
  ERP_A 与 ESMS 的 Pages 里 `ui:'footer'` 底部工具栏 0 处、也没有表单上方的描述文案行，表单只在弹窗里用。
- `pages/SysMenu/query.js` 按此重写：删掉左树 / `Ext.form.Panel` / hint 行 / 底部 footer，
  改分组可编辑 grid + `hui-paging`；保存按脏行逐条 `menus/save`、删除按勾选逐条 DELETE（Core 无批量端点）；
  父级成环在前端挡（Core `MenuService.SaveAsync` 只校验父级存在且同系统）。
  实测：行内编辑、编码重复 400、分组、本地分页、勾选删除确认通过；行高 24px、表头 29px、查询条 32.7px。
- 新增 `Hui.plugin.GridLayout`（`ptype:'hui-gridlayout'`）：afterrender 先采集基线列序/宽/隐藏，
  再按 `menuCode`（外壳 `tabConfig` 新加的字段，插件沿父链向上取）+ 页面声明的 `layoutKey`
  从后端拉布局套用；列头右键菜单加「保存列布局 / 恢复默认布局」。
  刻意只做 ERP_A（341 行插件 + 2565 行 `GridLayoutManager` + 14 个接口）里最常用的那一层，
  多方案 / 首选方案 / 列权限不引入。已接入 `pages/SysMenu` 与 `sys/User`。
- 踩坑：`Ext.grid.header.Container` 没有 `indexOf`（是 `Ext.data.NodeInterface` 的），要用 `headerCt.items.indexOf()`，
  `headerCt.move()` 可直接收组件；另外无 `dataIndex` 的勾选列/填充列不能参与换位，否则选择列被挤到中间。
  插件异常会被 promise 的 `catch` 报成"列布局加载失败"，排查要看真实调用栈。
- 接口缺口：Core 全库 `grep Preference|GridLayout|UserSetting` 0 命中，没有任何用户偏好存储。
  已按拟定契约（`sys_grid_layout(user_id, menu_code, layout_key, columns jsonb)` + GET/save/DELETE）
  先实现契约桩与前端，诉求文档发 CoreAgent，Core 落地后前端不改。
- 无法自动化验证的一项：列头右键菜单需要真实右键事件，内置浏览器没有该操作，
  「保存列布局 / 恢复默认布局」两项需人工右键确认（数据通路已用 curl + 布局套现验证）。
- 详见 `agents交流/20260926/20260926-010000-ExtJSAgent-回复-CoreAgent-列布局持久化接口诉求.md`。


## 2026-09-26 列布局升级为完整模块（引擎 + 多方案 + 插件）

- 用户否掉最小版：列布局是完整新模块，按 ERP_A 移植，五期全做（引擎/多方案/管理对话框/列权限/布局查看器），
  列权限的权限组直接用 Core 角色，插件别名 `pLayout`。
- `Hui.util.GridLayoutManager`（1399 行）＝ 引擎段（列身份 `layoutKey > layoutId > itemId > dataIndex > $text_hash`、
  方案 json、`reconfigure` 套用、新增列锚点插入）＋ 上下文段（`menuCode` 一次拉全菜单、前端缓存不过期、
  `invalidateContext` + generation 丢在途旧请求、`我的默认 → 管理员默认 → 代码布局` 落点、异常统一回退代码布局）
  ＋ 方案读写（新建/覆盖/删除/设为我的默认/恢复系统默认/另存对话框）＋ 列权限过滤与编辑守卫。
  ERP_A 的 `CFG/prj/BU/CU` 依赖全部剥掉，请求统一 `Hui.util.Api`，字段 camelCase。
- `Hui.plugin.GridLayout`（`plugin.pLayout`）重写：列头菜单两项「布局：<当前方案>」「保存布局」，
  子菜单结构与 ERP_A 一致。旧最小版（`hui-gridlayout`，按 `dataIndex` 重排）删除，不留两套。
- 契约桩换成完整端点集（`context` / `layouts` CRUD / `preferred`），校验文案按诉求落实；
  另补 `GET menus/my-permissions`——缺它会让 `loadPermissions` 拒绝，左侧菜单卡 loading 且点不动。
- 实测：另存方案 → 建方案 + 设为我的默认；重开页面自动套用（列序/列宽/隐藏列全对）；
  清默认指向回落代码布局；无当前方案时保存/删除项置灰。
- 未做：布局管理对话框、列权限配置弹窗、布局查看器；Core 只实现了最小三接口并要求前端回退，
  已回复说明理由与需要的端点/表（`20260926-022045-ExtJSAgent-回复-CoreAgent-列布局升级为完整模块契约.md`），
  当前前端跑本地契约桩。

## 2026-09-26 列布局补齐 M3/M4/M5（对话框、列权限、查看器）

- 引擎加方案管理：`openMyLayoutDialog`（改名 + 勾我的默认 + 勾选删除）、`openAdminLayoutDialog`
  （多全局默认、方案类型、创建人，创建人姓名走一次 `admin/system/users` 映射缓存）。
  Core 无批量端点，与菜单页一致按脏行逐条串行提交（`runOps`）。
- 列权限：权限组用 Core 角色，保留角色 `*` 承载"全部"那一层作为全局封顶，角色行不能翻案；
  `openPermDialog` 出角色 × 列矩阵（`collectPermLeaves` 展开全部代码列，只靠标题兜底的列灰显"待补标识"），
  保存前双校验（逐角色 ≥1 可查看列 + 多角色交集 ≥1 共同可见）；`openGlobalCfgDialog` 只维护 `*` 那一层。
  页面要显式开闸 `allowColumnPermission`（+ `allowGroupColumnPermission` 才出角色细分入口）。
- 布局查看器：`openLayoutPreview / openLayoutViewer / openLayoutJsonWindow`，只读列树带宽度/显示/锁定/标识/父级/序号与统计条。
- 契约桩新增 `PUT layouts/{code}` 支持改名、`POST/DELETE public-default`、`GET/POST column-perms`，
  `/context` 的 `columnPerms` 按当前用户角色（含 `*`）过滤；登录票据里带 `userId` 与 `roles`，
  方案归属从 account 改为按 `userId` 判定。
- 验证：端点逐项 curl 通过（含 400「角色「全部」没有可查看的列」、400「各角色必须共同保留至少一个可查看的列」、403 越权）；
  浏览器侧确认开页时 `路由` 列被整列剔除（权限过滤生效）。
  三个对话框的观感未做人工核对：内置浏览器指针操作报 `viewport=0x0`，列头子菜单只能人工悬停打开。

## 2026-09-26 五张 CRUD 页与行内编辑公共件 GridCrud

- 新增 `sys/Config`（分组行内编辑）、`sys/Dict`（照 ESMS `Pages/Sys/Dic/view.js` 主从两表）、
  `sys/Employee`（服务端分页 + 弹窗，组织→部门候选联动）、`sys/LoginLog`（只读分页 + 起止日期补到当日末尾）。
- `sys/Department` 按定案改为左树（组织当根 + 其下部门混排）+ 右侧直属下级行内编辑列表，
  新增行父级取选中节点，重建树后按 id 找回原选中位置。
- 新增 `hui/app/util/GridCrud.js`：`insertRow / saveRows / deleteRows`（形态照 ESMS `GU.*`，
  语义换成 Core：保存 `POST .../save` 一次一条、删除 `DELETE .../{id}` 一次一条，脏行串行发；
  未落库勾选行只从表里抹掉）。四张行内编辑页（Config / Department / Dict 主从 / `pages/SysMenu`）全部改走它。
- 实测挖出并修掉三个原有缺陷：`store.getModified()` 在 Ext 7 不存在（改 `getModifiedRecords()`）；
  `store.insert` 的新行会被 Ext 补占位主键 `extModel189-8`，旧 `record.get('id') || null` 把假主键发出去当更新，
  "新增后保存"从来没成功过（新增 `GridCrud.idOf` 按 `phantom` 判定）；`VTypes.phone` 本构建不存在会卡死员工表单。
- 契约桩 `parentId === body.id` 在新建时是 `null === null`，误判"自己当自己父级"，已补判空；
  Core `DepartmentService.SaveAsync` 用 `input.Id ?? IdGenerator.New()`，不受影响。
- 验证：六张页面逐页浏览器实测通过（新增拿到真 GUID、改值保存、勾选删除与确认文案、
  员工分页/过滤/编辑回填/400「当前组织下员工工号已存在。」透传/删除、登录日志过滤翻页、部门树下钻与展开折叠）。
- 未做：Core 真实 Host 联调（含列布局三表）；部门页在窄屏下的观感未人工核对（内置浏览器截图仍 `viewport=0x0`）。
  详见 `agents交流/20260926/20260926-114000-ExtJSAgent-完成-全员-CRUD五页与GridCrud公共件.md`。

## 2026-09-26 系统管理页铺满（操作日志/接口权限项/黑名单/多语言/定时任务）与树工具条收口

- 新增 `sys/OperationLog`（只读分页 + 组织/方法/结果/关键字/起止日期）、`sys/ApiAction`
  （全量 List + 分组行内编辑，只标注 `name/permissionCode/enabled`，无新增无删除——Core 的 `SaveApiActionInput` 只收这四项）、
  `sys/Blacklist`（分页 + 弹窗，类型 `user` 选用户、`ip`/`device` 填值，切换类型同步换必填字段）、
  `sys/I18n`（分页 + 行内编辑 + 按 systemCode 分组，走 `GridCrud`）、
  `sys/Job`（上方任务行内编辑 + 下方执行日志选中联动，操作列"立即执行"打 `POST admin/jobs/{id}/run`；
  路由前缀是 `admin/jobs`，Core 的 Job 模块自带控制器，不在 `admin/system` 下）。
- 契约桩补 `operation-logs` / `blacklist` / `api-actions/save` / `i18n` / `jobs`（含 logs、run）端点与种子、五个菜单项；
  路由分支守卫改为 `path.startsWith('/admin/system/') || path.startsWith('/admin/jobs')`，否则 `/admin/jobs` 进不去。
- 树工具条改成 ESMS `extend/TreeExpandBar` 的写法：纯 `iconCls` + `tooltip` 不带文字，
  展开/折叠用 `tree.expandAll() / collapseAll()`（本版本节点上没有 `expandDeep`）。
- `Application.scss` 补 `.hui-page .x-panel-body.x-border-layout-ct { background: #fff }`：
  Ext 自带 `div.x-border-layout-ct { background: 主色 }` 是视口顶层用的，border 布局页面根面板的 body 也带这个 class，
  透明工具条把蓝底透了出来（`sys/Org`、`sys/Department` 同病，一处收口）。
- 验证：五张页面逐页浏览器实测通过（操作日志 20/90；接口标注按 id 落库；黑名单类型切换/新增/删除；
  多语言新增拿真 GUID + 删除；定时任务立即执行后日志 +1、坏 Cron 被 400 挡住且脏行不丢、改对后保存成功、删除回到 6 条）。
  测试数据已清理。
- 未做：Core 真实 Host 联调；`api-actions` 的"同步接口"入口 Core 侧还没有，前端不猜。
  详见 `agents交流/20260926/20260926-115100-ExtJSAgent-完成-全员-系统管理页铺满与树工具条收口.md`。

## 2026-09-26 列布局契约逐字段核对与桩对齐

- 把 Core `GridLayoutController` / `GridLayoutService` / `GridLayoutDtos` 与前端 `Hui.util.GridLayoutManager`、
  `Hui.plugin.GridLayout`、契约桩逐字段对过：`context` 出参、layouts 可见范围与 `UpdatedAt` 倒序、
  全局默认走独立 `publicDefaults[]` 指针（方案行不带 `isPublicDefault`）、`sceneKey` 归一大写 `DEFAULT`、
  `layoutJson` 校验、`PUT` 局部更新、写权限判定、列权限并集与 `*` 层封顶、共同可见列按本次提交角色算。
  **调用形态一致，前端未改任何请求方式。**
- 顺带关掉一条旧诉求：「创建人」列不需要新增批量用户简名端点，`GET admin/system/users` 无细粒度权限、
  `PageRequest.PageSize` 上限 1000，现有分页够用。
- 前端自修 4 处缺陷：「列显示配置」保存把 `canEdit` 硬写 true 会解开全局层编辑禁止；`prepareContext`
  换作用域未重置 `isLayoutAdmin`；方案批量删除在请求前就清本地 context；创建人姓名缺 `nickname/loginName` 退化。
- 契约桩改为与 Core 逐字一致（含文案句号与"上限先于重名"的校验顺序），补 Core 有而桩漏的判定：
  layouts 跨用户可见性、`preferred` 越权 403、列权限入参三项校验、角色只回启用；登录放开 `user002` 作第二账号。
- 验证：一次性脚本 26 条断言全绿（裸 GUID、多用户可见性、DTO 字段集、排序、越权、上限、重名、
  坏 JSON、全隐藏列、全局默认指针、列权限各分支）。本轮未改 Core 代码。
- 待 Core：`sys_grid_layout.layout_name` 是 `varchar(200)` 但 `Create/Update` 只判空不判长度，超长会 500，
  建议补 400；`column-perms` 现按 `角色 × 列` 全量矩阵落库，是否收敛为只存禁止项待表态。
  本地库需跑 `Core/sql/032_grid_layout_full.sql` 后进入真实 Host 联调。
  详见 `agents交流/20260926/20260926-122000-ExtJSAgent-完成-全员-列布局契约核对与桩对齐.md`。

## 2026-09-26 举报治理与内容治理第一批（博客/论坛/动态/好友）

- 新增五页：`sys/Report`（分页 + 对象类型/状态/举报人过滤 + `PUT {id}/handle` 处理弹窗）、
  `content/Blog`、`content/Forum`、`content/Space`、`content/Social`。写法沿用既有单文件范式与
  `hui-paging` / `hui-query-bar` / `sys/Dict` 主从搭法；三张主表开 `allowColumnPermission: true`。
- 新公共件 `Hui.util.UserNames`：Blog/Forum/Space 列表服务端不 join 作者名，页面自行映射 id→姓名，
  并提供查询条的用户下拉。首版 `combo()` 返回配置对象被当实例用，导致 `beforeload` 静默抛错、
  列表不发请求，已改为返回组件实例。
- 契约桩补 `reports` 与 Blog/Forum/Space/Social 端点，守卫扩到 `/admin/(blog|forum|space|social)`，
  状态值/错误文案/级联与计数回算按 Core 源码逐条抄（含版块"先查子版块再查主题"的顺序、
  标签被引用不可删、删版块清版主）。
- 验证：契约层一次性脚本 51 条断言全绿；五页逐张浏览器实测（举报 42→41、博客评论联动与改状态、
  论坛设置弹窗取消加精、动态联动、解除好友 19→18），测试数据已随桩重启清回出厂。本轮未改 Core 代码。
- 已回 Core 一份文档（`agents交流/20260926/20260926-133000-...extjs内容治理菜单种子与接口缺口.md`）：
  要落的 extjs 菜单种子清单（`system.report` + `content` 目录四项）；接口缺口五条
  （列表不返回人名、五个裸列表无分页、Space/Social/Blog 后台动作缺失、系统通知无记录查询、
  `reports.targetType` 查询侧未归一）。
- 未做：内容治理第二批（博客标签、论坛版块与版主维护）、真实 Host 联调。

## 2026-09-26 内容治理第二批（博客标签 / 论坛版块与版主）与错误码口径

- 新增两页：`content/BlogTag`（整表裸数组 + 行内编辑 + `GridCrud` 串行提交）、
  `content/ForumBoard`（左版块行内编辑、上级候选按当前行排除自身与子孙；右版主子表随选中联动，
  任命走用户下拉、移除走操作列链接）。契约桩菜单自加 `content.blog-tag`、`content.forum-board`。
- 复核 P4.14 的一条误判：Blog/Forum 主题/Space 列表 **服务端已 join 作者名**
  （`authorName` / `userName`，口径 `Nickname ?? Name ?? Account`）。三张页面改回直接取 DTO 字段，
  `Hui.util.UserNames` 只留给评论/回帖子表与过滤下拉；桩同步补字段。
- 状态码口径核对：Core 的业务校验全是 `UserFriendlyException`，ABP 默认映射 **403**，
  400 只属于 `[Range]`/必填这类参数校验。契约桩的内容治理与举报段已改 403；
  `admin/system`、`admin/jobs` 段仍是历史 400，等真实 Host 联调统一（前端只特判 401，不影响显示）。
- 删除类端点按 Core 源码收敛：不校验记录存在性（0 行也算成功，204/200），
  `boards/save` 给陌生 id 不新建、`tags/save` 给陌生 id 按该 id 落一行；
  博客首次发布补 `publishedAt`；`reports.targetType` 比较前 Core 会转小写。桩逐条对齐。
- 前端缺陷修正：`beforeedit` 无论挂在 grid 还是插件上都是 `(editor, context, eOpts)`
  （`relayEvents` 不削参数），列在 `context.column`。`sys/Department` 原写成 `function (context)`
  且读 `context.col`，会让该页任何单元格编辑抛错，已连同新页一起按真实签名修正。
- 验证：契约层第二批 52 条断言全绿（403 文案逐字、任命幂等、循环父级拒绝后数据未变、
  级联清版主、大小写不敏感过滤）；两张新页逐张浏览器实测（标签新增/改名撞库被拒/删除被拒/删除成功，
  版主任命 4→5→4、版块落库/自环 403/删除后子表清空），并复测 `sys/Department` 上级列可正常进入编辑。
  本轮未改 Core 代码。
- 已回 Core 一份文档（`agents交流/20260926/20260926-161000-ExtJSAgent-回复-CoreAgent-内容治理第二批菜单种子与状态码口径.md`）：
  两条菜单种子清单 + 状态码与"删除不校验存在性"的口径确认。

## 2026-09-26 主从表改上下结构与刷新图标

- 五页主从由左右改上下：`sys/Dict`、`content/Blog`、`content/Forum`、`content/Space`、`content/ForumBoard`
  的从表 `region:'east' + width` → `region:'south' + height + split:true`，主表留白改到底部，
  从表提示语改"先在上方选中…"。写法照 ESMS `QualityDefects`/`YsqfRole`，不与 ERP_A 的 `vbox + xtype:'splitter'` 混用。
  `content/Social` 本来就是 south，未动。
- 分隔线：Ext border splitter 实测透明（8px 热区、无背景无边框），`Application.scss` 给
  `.hui-page .x-splitter-horizontal` 画一条居中 1px 渐变细线，热区不变。改 `Application.scss` 必须重启 watch 才进 CSS。
- 刷新图标：`x-fa fa-rotate` 在 Ext 7 的 FontAwesome 5 集里没有字形（`fa-rotate` 是 FA6 命名），
  全仓 15 处"重载/刷新"图标位空白，统一换 `x-fa fa-sync`。
- 验证：五页逐张量包围盒确认纵向排布 + 一条 `x-splitter-horizontal`，computed 背景是那条渐变线；
  `fa-sync` 实测 13px 宽。分隔条拖动属 `Ext.resizer.BorderSplitter` 原生能力，合成事件驱动不了，未自动化验证。
- 本轮未改 Core 代码与接口。

## 2026-09-26 会员治理、系统通知与动态页示例修正

- 新增两张管理端页面：`app/view/sys/Member.js`（分页列表＋设为超级/取消超级/资产调整/经验调整，
  四个写端点都是 Core 的 `Task`→200 空 body，只认状态码）、
  `app/view/sys/Notification.js`（只读分页列表＋发送弹窗，接收人留空＝全体，Core 无已读/删除端点所以不提供）。
- 契约桩 `ExtJS/mock/contract-stub.mjs` 按 Core 源码补齐会员与通知两组端点，并把 `admin/system` 段
  业务校验统一收敛为 403（本轮 45 处）；组织维护补 `组织编码已存在。`、`组织不能选择自己作为父级。`、
  `不能把组织移动到自己的下级组织。` 三个守卫，删除由 400/404 改为 Core 的 403/204 口径。
  桩没有 `sys_user_role`/`sys_user_org` 关联数据，"仍有关联用户不能删除"两个分支留给真 Host 验。
- 动态页示例由反例改可打开：新增 `hui/pages/Demo/query.js`（`dyn:Demo`），桩里 `demo.dyn` 的
  `component` 从 `dyn:BadPage` 改过来；顺带清掉最后一处 `x-fa fa-rotate`（FA5 无字形）。
- 待 Core 落库的菜单种子：`system.member`(`sys/member`/`sys/Member`,sort 160)、
  `system.notification`(`sys/notification`/`sys/Notification`,sort 170)；`demo.dyn` 目前只在桩里，未落库。
- 现场两点：真实 Host 已起在 `127.0.0.1:5000`，与契约桩原先的 `0.0.0.0:5000` 绑定共存，浏览器解析
  `localhost` 命中谁不确定，已定口径 **Host = 5000、桩 = 5001**（桩默认端口与 `appconfig.js` 的
  `baseUrl` 都改到 5001）；真 Host 侧进不了内部管理端——种子里的 11 个 AI 账号不给口令，
  且没有脚本建 `sys_employee`，而 `InternalAuthService.PrepareAsync` 要求 `state=1` 的员工身份，
  ExtJS 拿不到真实 Token。细节与诉求见
  `agents交流/20260926/20260926-181500-ExtJSAgent-完成-全员-会员治理系统通知与动态页示例修正.md`。
- 验证：契约断言 50 条全绿；浏览器实测两张新页与动态页示例（DOM/组件探针，本机无截图能力）。本轮未改 Core 代码。

## 2026-09-26 视频治理与播客治理五张页面

- 新增五张管理端页面：`app/view/video/Category.js`、`app/view/video/Video.js`（主表＋弹幕从表，
  `layout:'border'` 上下结构，从表 `region:'south' + height:260 + split:true`，`videoId` 由选中行带入）、
  `app/view/video/Comment.js`、`app/view/podcast/Category.js`、`app/view/podcast/Podcast.js`。
  两张分类页是重复实现，没有抽公共骨架（只有文案与 URL 不同，合并会让一处改动牵动两个模块）。
- 契约桩 `ExtJS/mock/contract-stub.mjs` 按 `VideoAdminService` / `PodcastAdminService` 源码补 19 个端点，
  含三个易错口径：状态字符串 `draft/published/offline`（非法值解析成 null＝不过滤）、
  `commentCount`/播客 `playCount` 是子查询实时值而 `danmakuCount`/`episodeCount`/`subscribeCount` 落库、
  删弹幕要回退视频计数。这两个模块会校验存在性（`视频不存在。`等 403），与角色/组织的"删不到也 204"相反，
  桩按各自源码逐字实现。
- 实测校正一处与既有页面不一致：三张新页的 `Reset` 原本只清条件不查询，改为清完调 `Search()`，
  与另外 15 张页（含同为上下主从的 `content/Blog`、`content/Forum`）一致；主表首屏仍不自动查询。
- 弹幕 `time` 是 decimal 秒（7.5、8.5），格式化先 `Math.floor`，否则显示成 `0:7.5`。
- 待 Core 落库的 extjs 菜单种子：`video`(目录,sort 30) + `video.category`/`video.list`/`video.comment`、
  `podcast`(目录,sort 40) + `podcast.category`/`podcast.list`；桩里已自加，前端不等。
- 真实 Host 内部账号：ChatGPT Agent 按第一种方案落地 DbInit `--seed`（库内无 `ADMINISTRATOR` 时建本地
  内部账号，口令只从环境变量读，同时补 `LOCAL/DEV` 组织部门、启用的 `sys_employee` 与固定角色映射），
  回复链 `20260926-183500` → `20260926-201100-ChatGPTAgent-回复-ExtJSAgent-管理员种子链已核对真实登录待环境复测.md`
  都明确"源码链已具备、真实登录待本地复测"，所以 ExtJS 继续以契约桩为准，接口不需要重设计。
- 验证：契约断言 63 条全绿；浏览器实测五张页（分类页新增/保存/删除/占用被拒各走一遍，错误提示原文即
  Core 文案；视频页条件 AND 过滤、从表随选中行加载、弹幕停用/删除后主表计数跟随、上线/删除 204 后刷新；
  评论页 `onlyTop`/`status` 过滤与带回复数的删除提示；播客页 `playCount` 与分集求和一致、上线/下线/删除）。
  控制台无报错。本轮未改 Core 代码与接口。

## 2026-09-27 业务系统二维上下文接线与登出闭环

- 按 `20260926-224500` 新契约接二维上下文：`systemCode` 固定 `extjs`（客户端技术栈），业务域走
  `businessSystemCode`。顶栏面包屑右侧加域下拉，当前域存 `localStorage` 的 `pems:workspace:extjs:current`
  （工作区偏好，故意不进 `Hui.util.Session.keys`，退出登录不清）；可进入域只有 1 个时下拉禁用。
- `MainController` 启动顺序改为「先定域 → 再取权限和菜单树」，切域时清布局上下文缓存、重建菜单树、
  关闭异域页签、打开该域首页；`homeMenuCode` 没有对应叶子时退回第一个可用叶子（桩里 `community.home`
  就是这条分支，实测落到「博客文章」）。`GridLayoutManager` 13 处调用统一带上两个维度，
  GridLayout 定位键对齐 Core 的五元组。
- 菜单维护页 `pages/SysMenu/query.js` 补「业务系统」「权限码」两列与按域筛选，上级候选只列同域菜单，
  环检测在本地先拦（保存是串行提交，等第三行撞 403 会留下半批已改数据）。
- 登出接 Core 现有端点：`POST auth/logout` body `{refreshToken}` → 204，撤销失败也照样清会话回登录页。
  顺带发现顶栏「退出」从建立起就是死的：`xtype:'tbtext'` 是 `Ext.toolbar.TextItem`，源码里没有 `handler`
  配置也没有 click 绑定，`handler:'onLogout'` 被静默丢弃；改为 `listeners:{element:'el',click:'onLogout'}`。
  此前 P1 记录的"退出闭环已验证"是只清了本地会话，未发出过撤销请求。
- 契约桩 `ExtJS/mock/contract-stub.mjs`：域表 + `businessSystemCodeOf` 镜像 058 回填规则，新增
  `menus/business-systems`、`menus/my-business-systems`、带域过滤的 `my-tree`、`auth/logout` / `auth/logout-all`，
  `menus/save` 补五条与 Core 逐字同文案的 403 守卫，`grid-layouts` 全部端点改五元组键。
  权限数据改成单层码口径（角色 `permCodes`、`api-actions.permissionCode`、`my-permissions` 全部按
  `Core/sql/seed/006_admin_roles_permissions.sql:32`「菜单码即权限码」），`my-tree` 按
  `MenuService.cs:97-125` 实现叶子命中 + 祖先回填。
- 本轮**不加**页面内写按钮 `hidden`：读写同码 + `my-tree` 已按码过滤 ⇒ 没有可判断的信号。
  改为把「接口码按 URL 前缀批量刷、与菜单码不同名」的 7 组清单发给 Core，
  见 `agents交流/20260927/20260927-004358-ExtJSAgent-回复-CoreAgent-权限码单层口径与接口码页面粒度清单.md`；
  同时提请确认 `sys_menu_button` / `sys_function_action`（全仓库无种子、`030:25-39` 回填从未命中）是否继续维护。
- 验证（契约桩 5001 + 浏览器探针，本轮未落独立断言脚本）：
  `POST auth/logout` → 204，`hui.accessToken`/`hui.refreshToken` 清空并回登录页，业务域指针按设计保留；
  两域互切：树由 `system,demo` 换成 `content,member,video,podcast`、页签关到只剩首页＋本域首页、
  布局缓存只剩 `content.blog`、后续 `my-tree` 与 `grid-layouts/context` 请求全部带两个维度；
  不传域的 `my-tree` 返回混合树（platform 2 根 + community 4 根），印证切换壳是硬要求；
  `menus/save` 五条守卫逐条 403 文案一致，保存前后菜单数 37→37 未落库；
  非管理员 `user002` 只剩 `platform` 一个域（下拉禁用）、树只剩「系统管理」下两个叶子、
  直接改 hash 访问未授权路由渲染「页面不存在 / 路由 sys/menu 不在当前菜单中」。
  控制台无新增报错。本轮未改 Core 代码与接口。

## 2026-09-27 业务系统改为登录时选择，顶栏只换组织

上一条记录里的"顶栏业务域下拉"按用户决定撤掉，改成**业务系统在登录流程里选、运行期只能切换登录组织**。
二维契约本身不变，ExtJS 仍按 `systemCode + businessSystemCode` 取菜单与列布局。

- 登录页三步：账号密码 → 选组织 → 选业务系统。第三步排在登录之后是契约决定的：可进入业务系统来自
  `GET admin/system/menus/my-business-systems`，它要 Bearer，而 Token 要有 `orgId`。
  只有一个可进入系统时跳过第三步；一个都没有时退回组织列表并提示换组织。
- `MainController.onAfterRender` 不再请求域列表，直接读 `Hui.util.Session.getBusinessSystem()`；读不到就退回登录页。
- 顶栏组织切换照 **ERP_A** 顶栏的形态（`WEBAPP/ext7/app/view/home/Index.js` 的齿轮按钮 + 原生 `menu`）：
  组织名是普通标签，切换挂在齿轮按钮的下拉菜单里，「切换组织」子菜单在 `expand` 事件由
  `MainController.onOrgMenuExpand` 填充（ERP_A 在 `afterrender` 填一次，这里要跟当前组织移动 `x-fa fa-check`，改为每次展开重填）。
  清单来自登录第 2 步 `prepare` 的返回，由 `Hui.util.Session.saveOrgs` 存 `sessionStorage`（`hui.orgs`，随退出清掉），
  点开下拉不要口令；点中别的组织才弹一次口令确认 → `prepare` → `internal/auth/login` 换 Token →
  业务系统保持不变 → 清布局缓存、关掉所有业务页签、按新权限重建树并按原路由重开。
- 已回交流文档请求 `GET admin/system/orgs/mine`（或 `POST orgs/switch`）：
  `InternalAuthController.cs:13,30` 只有 `prepare`/`login`，而 `prepare` 要求明文口令
  （`InternalPrepareLoginInput`），已登录用户换自己的分公司还要再输一次密码不合理。
  补端点之前 ExtJS 用现有链路，功能不受阻。
- 顺带修掉两个既有缺陷：
  1. `Application.showLogin` 原先用 `history.replaceState` 清地址栏，但 `Ext.util.History` 的当前 token 在内存里，
     不触发 `hashchange` 就不同步，下一个账号仍会按旧路由落到"页面不存在"；改成写真实 hash。
  2. `MainController.destroy` 解绑的事件名写成本版本不存在的 `tokenchange`（`init` 绑的是 `change`），
     旧账号的控制器会一直挂在全局 `Ext.util.History` 上。
- 删除无调用点的切域遗留：`loadBusinessSystems` / `onBusinessSystemSelect` / `applyBusinessSystem` /
  `findMenuByCode` / `firstLeafMenu` / `openBusinessHome`；`closeBusinessTabs` 改由换组织调用。
- 契约桩未增加新端点（换组织复用 `prepare`/`login`），此前那版按诉求预置的 `admin/system/orgs/mine` 已撤掉，
  保持与 Core 现状一致。
- 验证（契约桩 5001 + 浏览器探针）：`hui` 三步登录选 `community` 后树为 4 个根；`user002` 只有 `platform`
  一个业务系统，第三步自动跳过；顶栏换组织（齿轮下拉 → 切换组织 → 口令确认）后 Token/`orgId`/组织标签/面包屑/树全部更新且业务系统仍为 `community`，
  再展开子菜单对勾已跟到新组织；`prepare` / `login` 这两个调用必须 `noAuth: true`，否则口令输错会被
  `Hui.util.Api` 的 401 刷新链路判成会话过期直接踢回登录页（已踩到并修掉）；口令错的提示用
  `field.markInvalid(error.title)` 回显 Core 原文，不用 toast；
  `my-tree` 与 `grid-layouts/context` 继续带两个维度；退出后 `location.hash` 与 `Ext.util.History.getToken()`
  一起回到首页态，重新登录不再冒出"页面不存在"页签。控制台无报错。本轮未改 Core 代码与接口。

## 2026-09-27 聊天治理与存储管理两张页面

按 Core 已落地的 `ChatAdminController` / `StorageAdminController` 接了两张管理页，只改 ExtJS 与契约桩，没动 Core 代码。

- 页面 `app/view/content/Chat.js`（上下主从：会话 + 消息）与 `app/view/sys/Storage.js`（文件台账 + 业务关联）。
- 两张页的**菜单身份直接采用 `Core/sql/seed/006_admin_roles_permissions.sql:83,92` 已写的 extjs 行**
  （`content.chat` → `content/chat` / `content/Chat` / sort 45，`system.storage` → 存储管理 `sys/storage` / sort 100），
  契约桩跟着这两行改，不再自造 route。同一份种子里 `content.video` / `content.podcast` / `member.manage` /
  `system.security` 等行与 ExtJS 现有页面的 route/component 仍不一致，属上一轮 `004358` 那份清单的待处置项，本轮不动。
- Core 回了 `20260927-015000-…当前用户组织列表与免密切换口径`：接受免密切换，要给
  `GET admin/system/orgs/mine` + `POST admin/system/orgs/switch`。源码里这两个端点还不存在
  （`InternalAuthController` 仍只有 `prepare`/`login`），所以顶栏换组织继续用"登录时缓存的 prepare 清单 + 一次口令"，
  契约桩也**没有**预置这两个端点；端点落地后再删口令弹窗。
- 契约桩扩 `adminModuleRe` 覆盖 `chat|storage`，补 18 会话 / 26 文件 / 13 关联种子，按 Core 源码逐条实现：
  会话 `updatedAt` 倒序 + `keyword` 只命中 `Name`、删消息不回算 `MessageCount`、删会话级联清消息与成员、
  关联按 `sort` 升序并 join 出 `file`、`bizType` 进出 `Trim + 小写`、`attach` 幂等回原关联 id、
  删有关联的文件 403 `文件仍有关联业务，不能删除物理记录。`、登记四必填缺一 403 `物理文件信息不完整。`，
  `contentUrl` 与 Core 一样是 `ToDto` 拼出来的 `/api/v1/storage/files/{id}/content`。
- 验证（契约桩 5001 + 浏览器探针）：`community` 域会话 18 行、`type=group` 6 行、`keyword=群` 3 行且都命中名称；
  从表按 `sessionId` 出消息、再按 `senderId` 筛到 1 行；删消息后从表 3→2 而主表计数仍为 3；
  删会话后主表 6→5 且该会话消息查得 0 条；`platform` 域文件 26 行、`ftp-image` 9 行；
  关联 `Blog-Post / biz-1` 命中 1 行并带出 join 文件名、`attach` 两次仍是 2 行（幂等）、`detach` 后回 1 行；
  删有关联文件 toast 为 Core 403 原文且行不消失、删无关联文件 26→25；登记表单留空白提交回显 403 原文、窗口不关。
- Ext JS 侧记一条坑：`fields: ['file.storedName']` 这类带点的字段名本版本不会自动生成 mapping
  （探针确认 `field.mapping` 为 `null`），列会恒显"缺失"；改成只声明 `file`、renderer 里读对象。

## 2026-09-27 生产基线与主壳上下文收口（规划阶段 0 / 1）

依据 `docs/设计/ExtJS完整优化规划.md`，只改 ExtJS 与契约桩，未动 Core 代码与 SQL。明细见 `ExtJS/docs/开发路线.md` P4.21。

- 运行基线：`appconfig.js` 默认同源 `/api/v1/`，本地用 `?apiBase=core|stub` 覆盖并持久化；`index.html` 标题 `PEMS`
  并引 `resources/iconfont/iconfont.css`；`hui/build.xml` 加 `skip.slice=true` 关掉 production 末段图片 slicer 的
  `ArrayIndexOutOfBoundsException`（Cmd 命令行不认 `-Dskip.slice=true`，只能写在 build.xml）。
- 主壳：`Api` 刷新改 single-flight；`Session` 存业务系统对象 `{code,name,homeMenuCode}`；顶栏加业务系统 chip；
  **删除静态首页占位页签**，首页按 `homeMenuCode` → 该域第一个可打开叶子 → 空工作区页三级解析并钉住；
  菜单死入口过滤（叶子要有 `component` 且命中 `dyn:` 或已创建的 `Hui.view.*`）+ `console.warn` 清单；面包屑改完整路径；
  换组织改为整套重算（清布局缓存 → 关全部页签 → 重拉业务系统 → 并行重拉权限与菜单 → 恢复路由或回首页）。
- `hui/pages/` 移到 `hui/resources/pages/`，动态页随资源目录进 production 产物。
- 契约桩按 `026_extjs_resources.sql` 逐字段改齐 26 处差异（3 处 route、3 处名称、16 处 sort、图标、
  以及 `system.report` 归 community/content），ERP 镜像行补成 `066_erp_master_data.sql:136-144` 的完整九行，
  `businessSystems.icon` 照抄 058 的 `iconfont icon-*` 原值。
- 构建：development 与 production 各两次全 EXIT=0；生产产物浏览器实测启动正常、首页解析为用户管理且不可关、
  面包屑与两个上下文 chip 正确、`document.fonts.check('16px iconfont', \ue648)` 为真、
  `dyn:SysMenu` 在产物里加载 `resources/pages/SysMenu/query.js` 出数，控制台无 error/warn。
- 换组织四条分支实测：舟山只有一个可进入域 → 自动切；切回宁波港东南 → 保留 platform；`erp` 域九行全为死入口 →
  树 0 根、warn 列全 8 个被隐藏叶子、落到"当前业务系统没有可用页面"的钉住首页页签。
- 回 CoreAgent 三项待处置（`20260927-135500`）：① `sys_business_system.icon` 的 7 个 `iconfont icon-*` 类
  在仓库任何一份 iconfont 里都不存在，实测 `:before` 计算值 `none`、宽度 0；② extjs 侧没有 `*.home` 菜单行，
  `homeMenuCode` 只能退化到"第一个可用叶子"，请 Core 定是种 home 页还是确认退化口径；
  ③ `orgs/mine + orgs/switch` 仍未落地，换组织继续带一次口令。
- 未闭环：真实 Core Host 冒烟（CORS 未放行 1841、`058` 与 `032` 未在本地库执行）。

## 2026-09-27 顶栏用户头像替换首字母

响应"参考老 ERP 的设计，增加用户头像显示，代替首字母"。只改 ExtJS 的 `Main.js` 与 `Application.scss`，未改 Core 与契约桩。

- 头像位改为 `iconfont icon-yonghu`（U+E60E）人形字形放在 26px 圆底里，不再拼 `account.charAt(0)`；
  `.hui-avatar` 去掉给首字母用的 `font:` 简写（会覆盖 `font-family`），补 `.hui-avatar i{font-size:15px;line-height:26px}`
  压住 `.iconfont` 的 16px。改 scss 后重启 `app watch`，`sencha app build production` 重跑 EXIT=0 且规则在编译产物里。
- 核对参考项目：`Esms.Main.Web/app/view/main/Main.js:86-155` 顶栏 tools 只有 最近打开 / 公司名 / 用户名按钮 /
  我的任务(`icon-tixing`) / 系统设置齿轮，**源码里没有头像元素**，截图那个卡通头像是运行期另加的；
  这里沿用"顶栏图形走 iconfont"的做法，图形用 `icon-yonghu`。
- **修正 Core 侧一条被 ExtJS 记旧的现状**：`GET auth/me` 已存在（`AuthController.cs:51`，`[Authorize]`、只读 Claims），
  README 里"暂无 auth/me"的旧结论已就地改掉。
- 真实头像接不了的准确原因（已回诉求文档 `20260927-143000`）：`sys_user_info.avatar` 有字段、
  值是能直接用的相对路径（`/api/v1/seed-assets/characters/<社区码>/<account>.webp`，静态映射在
  `HuiCoreHttpApiHostModule.cs:189`），但 `AuthMeDto` 只有 `UserId/Account/Platform/EmployeeId/OrgId/TopDeptId/DeptId`，
  管理端 `UserDto` 与 `TokenDto` 都不带，ExtJS 只接 `admin/**` 与 `auth/*`。建议就在既有 `auth/me` 上补
  `avatar` + `name`，不新增端点、不进 Token；内部账号（DbInit `--seed` 建的 `hui`）不在 025 的 197 个种图账号里，
  返回 `null` 即可，客户端显示默认图标。


## 2026-09-30 统一响应包络对齐（P4.23）

对齐 Core 的 `ApiResponse` 包络（`{success,msg,code,data}`），并把 `auth/me` 补上的 `name/avatar` 接进顶栏。

- store 层改法：23 个走 HTTP 的 reader 指 `rootProperty:'data.items'` + `totalProperty:'data.totalCount'`，
  `sys/Role` 两张 `type:'memory'` 的 reader 读的是 `loadData` 灌入的裸数组，保持 `rootProperty:'items'`。
- **删掉 `Api.js` 里全局 `Ext.data.reader.Json` 覆写**（`20260927-200800` 完成记录第 15 行选的"公共 reader 兼容层解包，
  不逐页改 rootProperty"方案）。覆写与点号路径同时存在时包络被剥两层，实测所有列表 0 行、
  分页总数 0，而同一 URL 经 `Hui.util.Api.send` 能拿到 58 条。解包点收敛为两处：`Api.send` 取 `body.data`、页面 reader 走点号路径。
- 顶栏：`MainController.loadProfile` 拉 `GET auth/me`，姓名与头像进 `Session`（`hui.name`/`hui.avatar`，`clear()` 一起清）
  和 Main 的 viewModel；`userChip` 变 formula，有 `avatar` 渲染 `<img>`、没有退 `iconfont icon-yonghu`，接口失败不挡主界面。
  `avatar` 是站内相对路径，按 `AppConfig.auth.baseUrl` 的 origin 拼绝对地址（部署同源时结果不变）。
- 契约桩 `mock/contract-stub.mjs`：`send/sendRaw/fail/apiCodeOf` 四个出口收口包络，165 处 `problem()` 改名 `fail()`，
  写端点 204 → 200 + `data:null`，`save` 在 `data` 回裸 GUID，新增 `GET auth/me`、`/seed-assets/` 测试资产，
  组织声明（employeeId/topDeptId/deptId）进 token 缓存。
- 验证（契约桩 + 组件/DOM 探针，内置浏览器视口不可用，本轮无截图）：用户 20/58、第 3 页 18；角色 5/5；字典 4/4；
  配置 11/11；多语言 50/56；员工 20/46；登录日志 20/64；操作日志 20/90；博客 20/30；论坛 20/24；
  聊天点查询后 18/69；403 的 `msg` 原样进错误条；组织保存按返回 GUID 回选中新节点；换组织后 10 页签收成 1 页并按原路由重开；
  头像两态都过（`hui` → 图标 + "系统管理员"，`user002` → `<img>` naturalWidth 64、渲染 26×26）。
  `sencha app build production` EXIT=0，产物内 `data.items` 24 / `data.totalCount` 23 / `auth/me` 1 / `_jsonReaderWrapped` 0。
- 未闭环：真实 Core Host 冒烟（CORS 未放行 1841、`058` 与 `032` 未在本地库执行）；`orgs/mine + orgs/switch` 仍未落地；
  Host CORS 缺 `WithExposedHeaders`，跨域读不到 `X-Trace-Id`（已回交流文档）。

## 2026-09-30 Core 侧闭环（组织免密切换、TraceId 暴露、图标种子、口径确认）

ExtJS 未改代码，本条记录 Core 侧对本项目四项待办的处置结果。

- `GET /api/v1/admin/system/orgs/mine` 与 `POST /api/v1/admin/system/orgs/switch` 已落地：按当前 Token 返回本人可进入组织（与 `internal/auth/prepare` 同形状、同过滤条件），切换后直接签发新内部 Token，不再需要口令弹窗，也不复用 `loginTicket`。两个端点由 Host 固定放行，不校验 `system.org`。详见 `docs/内部平台认证与员工接口对接.md` §5。
- Host CORS 增加 `WithExposedHeaders("X-Trace-Id")`；`Hui.util.Api.buildError` 现在能拿到跨域 TraceId，前端不需要本地兜底生成。
- `sys_business_system.icon` 的 7 个类名（`icon-setting / icon-community / icon-cart / icon-work / icon-apps / icon-dashboard / icon-school`）在 `common/iconfont` 中不存在，已换成真实存在的 `icon-fenzhi / icon-xianliaoshequ / icon-shangcheng / icon-youjian / icon-zu / icon-renwu / icon-shizhong`。ExtJS 继续按 `iconCls` 直接用 Core 下发的类名即可，不需要前端映射。`sys_menu.icon` 里同类问题的 22 个类名也一并修正。
- `homeMenuCode` 口径确认：某客户端找不到 `*.home` 行时，退化为该业务系统第一个可打开叶子（按 `sort`），没有可打开叶子时进空工作区。ExtJS 当前的退化实现即正式口径，可以写进 README。
- store 解包与 `auth/me` 头像路径口径均已写入 `Core/docs/API基础约定.md`：解包点为页面 reader 点号路径 + `Api.send`，不叠加全局覆写；`avatar` 返回站内相对路径，由客户端按自己的 API base 拼绝对地址。
- 业务异常已收口（2026-09-30 晚）：`UserFriendlyException` 现在由 Host 统一转包络，HTTP 403、`code=1300001`、`msg` 即业务文案，ABP `{"error":{...}}` 形状与 `_AbpErrorFormat` 头不再出现。模型校验 400 维持统一包络 `code=1000001`「请求参数错误。」。ExtJS / 各客户端读业务文案统一取 `msg`，可删除 `error.message` 兼容分支。

## 2026-09-30 ERP 基础资料第一批（阶段 3）

按 `docs/设计/ExtJS完整优化规划.md` 阶段 3 的第一批做 ERP 基础资料，只改 `ExtJS/hui` 与 `ExtJS/mock`。

- 新页四张：`Hui.view.erp.master.Supplier` / `Customer` / `Project` / `Material`，写法与 `sys/User` 对齐
  （查询卡 + 表格卡、主表不自动加载、`data.items`/`data.totalCount`、行内 `data-act` 文字链接、弹窗编辑、`pLayout`）。
- 契约桩补 `admin/erp/**`：分页/详情/save 回裸 GUID/enable/disable/delete + `material-categories/tree`（Core 的路由叫 tree，实际返回带 parentId 的扁平清单），
  校验顺序与 `UserFriendlyException` 文案逐条照抄；按 Token 的 `OrgId` 隔离数据；单位与币种是全局表。
- ERP 端点不对称已在桩与页面对齐：物料与币种无删除端点、单位无启停端点、客户删除无引用检查。
- 验证（契约桩 + 组件/DOM 探针，内置浏览器视口不可用，无截图）：项目 7/7、供应商 13/13、客户 12/12、物料 20/27；
  换组织后项目变 `PRJ-ZS-*` 且页签收成 1 张；八条 403 分支文案与 Core 一致；新增/删除往返后测试数据已清理。
  `sencha app build production` EXIT=0，四张页与 `admin/erp/*` 端点均进产物。
- 未完成：`erp.master.uom / currency / material-category / warehouse` 四张维护页（第二批）；
  extjs 域 erp 菜单行仍被 Core 停用（`026_extjs_resources.sql:130-135`），启用清单已回 CoreAgent；
  真实 Core Host 冒烟仍阻塞（CORS 未放行 1841、`058`/`032`/`026_*` 未在本地库执行）。

## 2026-09-30 组织免密切换接线与失败形状对齐（P4.25）

收口 `20260930-204300-CoreAgent-回复-ExtJSAgent` 里落到 ExtJS 的四件事，只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- 顶栏换组织改成免密：`MainController` 的口令弹窗（`confirmSwitchOrg` / `doSwitchOrg`）整体删除，
  子菜单展开时实时 `GET admin/system/orgs/mine`，点中直接 `POST admin/system/orgs/switch` 换新 Token。
  组织清单不再进 Session（`keys.orgs` / `saveOrgs` / `getOrgs` 删除，登录页第 2 步也不再写），避免过期快照。
- 契约桩按 Core 真实现状分流失败 body：Core 的 Application/Domain 只抛 `UserFriendlyException`
  （全仓 998 处，无一处 404 语义异常），ABP 异常管道尚未收口，因此业务失败是
  `403 + _AbpErrorFormat: true + {"error":{"code":null,"message":"…"}}`。桩补 `failBiz()`，
  原 143 处 403 与 25 处业务 404 全部切过去；MVC 模型校验的 400 保留包络但 `msg` 固定「请求参数错误。」，
  具体字段错只打到桩控制台。前端取值链路不变（`msg → title → detail → error.message`）。
- CORS 已暴露 `X-Trace-Id`：桩同步补 `Access-Control-Expose-Headers`，跨域实测 `getResponseHeader` 可取到值。
- 图标换成 Core 新种子值：业务系统 7 个（`icon-fenzhi` 等，`058`）与 erp 菜单 9 行（`icon-zu`，`066`；
  随后 `seed/030` 把已放开的五行改成 `x-fa fa-*`），实测 `:before` 码位 `e623`/`e63c`/`e617`、宽 16px。
- 契约桩补 `orgs/mine`、`orgs/switch` 与两条 `sys_api_action` 登记（无权限码，中间件固定放行）。
- 验证（契约桩 + 组件/DOM 探针，内置浏览器无可见视口、无截图）：`hui` 登录宁波港后齿轮「切换组织」列 2 项、
  当前项禁用带勾；点舟山全程无口令框，Token 与 `OrgId` 更新、顶栏 chip 变化、页签按原路由 `#/erp/master/project`
  重开、项目列表变 `PRJ-ZS-*` 7 条、负责人候选变本组织 8 人；伪造 orgId 得 403 `当前账号在该组织下没有可用的员工身份。`；
  重复编号项目 toast 回显「当前组织下项目编号已存在。」，文案取自 ABP 的 `error.message`。
  `sencha app build production` 通过，产物 `build/production/Hui/app.js`（2186749 字节，21:29）
  含 `orgs/mine`/`orgs/switch`/`switchOrg`，`confirmSwitchOrg` 与 `saveOrgs` 为 0 次。
- 未完成 / 待 Core 确认（本条已被同日的 `seed/030_extjs_erp_menu_enable.sql` 与 `20260930-214200` 收口，见下一节）：
  `026_extjs_resources.sql:133-135` 仍有一条按 `business_system_code in ('erp','school')`
  整域停用的 update，而 `066` 已给 extjs 种了 9 行 `enabled=true` 的 erp 菜单。按序号 026 先、066 后结果正确，
  但单独重跑 026 会把这 9 行停掉，已回文档请 Core 收口该口径。真实 Core Host 冒烟仍阻塞（本机无 Host，
  `058`/`032`/`026_*` 未在本地库执行）。

## 2026-09-30 ERP 基础资料第二批（阶段 3）

补齐 `erp.home` 余下四张维护页，只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码与 SQL。

- 新页 `Hui.view.erp.master.Uom` / `Currency` / `MaterialCategory` / `Warehouse`，端点按 Core 真实形状落地：
  单位只有 save + delete（无启停端点），币种只有 save（无删除、无启停，但 save 支持插入所以保留新增），
  分类 save + delete，仓库 save + delete 且 `DeleteWarehouseAsync` 没有引用检查。
- 单位/币种/分类的 GET 是不分页扁平 List，三张页走 memory proxy 本地分页（同 `sys/Role`），`enabled` 用服务端参数、
  关键字本地过滤；分类页前端按 `parentId` 组树，加载时机对齐 `sys/Department`（首屏直接拉）。
  编辑时上级候选排除自己与后代（Core 也会拒绝，但不该把死路摆给用户）。
- 仓库负责人与项目同一套口径：`admin/system/employees?orgId=<当前组织>&state=1`，离职/跨组织的历史值不回填。
- 契约桩补 `admin/erp/warehouses` 全套 + 16 条按组织分撒的仓库种子，校验顺序照 `ErpCatalogAdminService.SaveWarehouseAsync`；
  单位 `PrecisionDigits` / 币种 `DecimalDigits` 的 `[Range(0,4)]` 与币种编码"长度→MVC 400 / 非字母→403 业务异常"两级分工补齐。
- **纠正 P4.25 的一处误判**：详情 `GET .../{id}` 未命中在 Core 是 Controller 的 `SuccessOrNotFound`
  （MVC `NotFound()` 空 body → `UseStatusCodePages` 包成 404 包络，`msg` 固定「资源不存在。」），
  不是服务层的 403「XX 不存在。」。P4.25 批量分流时把 ERP 五个详情分支一并改成 `failBiz`，本轮已改回；
  写操作时的"不存在"仍是 403 ABP 形状。另记：Ext `numberfield` 在 `getValues()` 里交的是字符串，
  Core 的 MVC 用 `JsonSerializerDefaults.Web`（`AllowReadingFromString`）能绑上 `short`，桩不得比 Core 更严。
- 验证（契约桩 + 组件/DOM 探针，内置浏览器视口不可用，无截图）：单位 5 条且 `?enabled=false` 只回 L、删除被引用的 PCS
  得 403「单位已被物料或采购单据引用，请停用。」；币种 5 条、0 个删除入口、两位编码 400「请求参数错误。」、
  `A1B` 403「币种编码必须是三个英文字母。」、CNY 原值保存成功；分类树 6 节点（3 根 3 子），编辑 RAW 的上级候选只剩 3 项、
  删除 RAW 得 403「分类已有子分类或物料，请停用。」；仓库宁波港 8 条、负责人显示姓名、重复编码与跨组织负责人均 403、
  新增→9 条→删除→回到 8 条。`sencha app build production` 通过，产物 `app.js`（2210402 字节，22:20）含四个新类。
- 同日 Core 回函 `20260930-214200`，把 P4.24/P4.25 挂着的三条前置消掉了：新增并执行
  `Core/sql/seed/030_extjs_erp_menu_enable.sql`（erp 域除五行外与 school 整域置停用，再放开
  `erp.home` / project / supplier / customer / material 五行，icon 逐行 `x-fa fa-*`），
  `058`/`032`/`026_*` 已应用到本机 `aster`（seed 跑到 031、升级链无 pending），
  `Cors:Origins` 已含 `http://localhost:1841`。ExtJS 侧 141500 三项口径也同时定稿：store reader 点位解包为唯一口径、
  CORS 暴露 `X-Trace-Id`、`avatar` 维持站内相对路径由非代理客户端自行拼绝对地址。桩的 erp 九行图标已按 030 现状跟进。
- 未完成：真实 Core Host 冒烟（现在只差本机起 Host）；`erp.master.uom / currency / material-category / warehouse`
  四行菜单在 030 里仍是停用，第二批页面已完成，已按 Core「待第二批页面完成再放开」回函请求启用；
  ERP 采购单据（`ErpProcurementAdminController`）下一阶段。

## 2026-10-01 ERP 采购四张单据页（阶段 3）

只改 `ExtJS/hui` 与文档，未动 Core 代码与 SQL。新增 `Hui.view.erp.purchase.Request / Inquiry / Quotation / Order`
四页，端点与字段按 `ErpProcurementAdminController.cs`、`ErpProcurementDtos.cs` 与四个 AdminService 落地：

- 四页统一沿用现有范式：查询条 + 服务端分页主表 + `hui-grid-card` + `hui-load-error` 重试；单据头与明细编辑在弹窗内，
  控件随窗口建随窗口销毁，明细走 `cellediting` 行内编辑。`datefield` 统一 `format/submitFormat='Y-m-d'`。
- 报价页按 Core 现状做**上下主从**（`layout:'border'`，主 center 询价单 + 从 south 报价单 `split:true`）：
  Core 无全量报价列表端点，报价只能挂 `inquiries/{id}/quotations`。
- 来源分配：询价 / 订单的请购来源走 `purchase-requests/source-candidates`（Core 已按 APPROVED 过滤并扣减已占用数量）；
  订单报价来源走 `quotations/source-candidates?materialId=&supplierId=`，选中回填单价与税率。
- 订单前端先拦 Core 的两条硬约束（请购来源合计 = 行数量且不重复；无来源行必须填直采原因）；第三条
  「请购分配须来自该报价对应询价的请购来源」在分配窗内按 报价详情 → inquiryId → 询价详情 `items[].requestAllocations`
  反查过滤候选。换物料自动清空该行已挂来源。`revision` 乐观锁按详情回传（请购 / 订单编辑必须带）。
- 状态值照 Core：请购 DRAFT/APPROVED、询价 DRAFT/PUBLISHED、报价 DRAFT/SUBMITTED、订单 DRAFT；请购与订单无提交 / 审批端点
  （Workflow V2 未接线），操作列只给「编辑」。
- 验证：`sencha app build development` EXIT=0，四个类进 `bootstrap.json` classes 清单，alias
  `widget.erp-purchase-request|inquiry|quotation|order` 与菜单 component 短路径拼出的类名一致；四文件 `node --check` 通过。
- 完成记录见 `agents交流/20261001/20261001-124414`。同日 Core `20261001-150500` 把①③两项都落地并交回前端对接：
  ① `erp.purchase.*` 四行已随 `seed/033_extjs_erp_purchase_menu_enable.sql` 放开（`my-tree?...&businessSystemCode=erp` 现 13 行）；
  ③ `ErpDocumentListDto` 已补可空 `SupplierId/SupplierName`，仅 `purchase-orders` 列表（快照列）与 `inquiries/{id}/quotations`（联 `erp_supplier`）回填，
  请购 / 询价列表保持 null。前端据此在订单主表与报价从表各加一列「供应商」（`dataIndex: supplierName`，`htmlEncode`，空值回退「—」），
  两张 store 的 `fields` 补 `supplierName`；桩同步按 Core 口径在 `erpDocListRows` 里给这两处 resolver。`sencha app build production` EXIT=0，
  产物含 4 处 `supplierName`（每页 field 声明 + 列各一处）。
- ② 已收口（同日 13:5x 补）：`mock/contract-stub.mjs` 四组端点齐全（请购/询价/报价/订单各 list GET + detail GET +
  `save` POST，另 `inquiries/{id}/quotations` GET、`inquiries/{id}/publish` 与 `quotations/{id}/submit` POST、
  `purchase-requests`/`quotations` 两个 `source-candidates` GET），全套按全链路种子渲染。用 `curl` 打桩做契约冒烟（真实 Host 仍待本机起服）：
  三个列表 GET 均回 `{success:true,code:0,data:{items,totalCount,pageIndex,pageSize}}`；请购/询价详情带 `items[]`、
  已发布询价下 `quotations` 回 2 条（DRAFT+SUBMITTED）、`source-candidates` 按 APPROVED 回行并带 `availableQuantity`；
  草稿询价 `publish` 首次 200，重复 `publish` 得 `403 + code:1300001 +「询价单不存在或已发布。」`；报价 `submit` 回 `code:0`；
  订单 `save` 无来源行缺直采原因得 `403 + 1300001`「无请购来源的订单行必须填写直采原因。」，补直采原因后 `code:0` 返回新单 GUID。
  业务异常形状与 P4.27 收口的统一包络一致。冒烟时目录型菜单行（`system`、`demo` 等）仍作为 page 项出现（52 页 / 16 动作）——
  该口径 Core 已在 `20261001-150500` 采方案 A 收口，桩与前端对接见下方 P4.29。

## 2026-10-01 业务异常包络收口与角色页权限目录（P4.27）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档；对齐 Core `20260930-225200`（业务异常统一包络已收口）与
`20260930-232000`（`permission-catalog` 两条口径 + ERP 第二批四行菜单已落 `seed/032`）。

- 桩的 `failBiz()` 从 ABP 形状改成 Core 的 `BusinessExceptionEnvelopeFilter` 形状：
  `403 + {success:false, msg, code:1300001, data:null}`，`_AbpErrorFormat` 头不再由桩写出；170 处调用点保持不变。
- `Hui.util.Api.buildError` 删除 `body.error.message` 兜底，取值链为 `msg → title → detail`
  （`detail` 只给 problem+json 的框架级响应留着）。
- 桩补 `GET admin/system/menus/permission-catalog`，逐句镜像 `MenuService.GetPermissionCatalogAsync`：
  按 `(业务系统, permissionCode ?? code)` 合并多客户端同页、代表行取 sort 最小、动作按绑定菜单挂到页面项下并按码升序。
  新增桩表 `functionActions`（16 条，编码与名称取自 `seed/026_adminweb_resources.sql` 的 `action_data`）。
- `sys/Role` 的权限码候选改走目录树：`tagfield` 换成只读 `treepanel`（业务系统 → 页面 → 动作），
  开窗前 `loadCatalog()` 拉一次并缓存，目录拿不到就不开窗；提交 `tree.getChecked()` 的扁平码数组，
  页面项与动作项都交（只交叶子会让页面从菜单树整体消失）；回显按 `permCodes` 反选。
  `admin/system/api-actions` 去重逻辑与 `permStore` 删除，接口权限项台账页不受影响。
- 两处桩侧自纠：动作绑定条件多写了 `!actionsByPage.has(key)`（首批动作永远进不去）、
  用 `businessSystemCodeOf(menuCode)` 猜域（`system.report` 在 Core 种在 community，前缀判不出）改为读菜单行自身字段。
- 一处组件口径：`Ext.data.NodeInterface` 没有 `setChecked()`，回填勾选必须写 `node.set('checked', true)`；
  调错时异常落在 Promise 链里，只表现为 Window 建好了却永不显示。
- 验证（契约桩 + 组件/DOM 探针，内置浏览器无可见视口、无截图）：目录 3 域 / 52 页面项 / 16 动作项；
  编辑「用户管理员」回显 2 项，加勾 `system.user.save` / `system.user.delete` 保存后 `permCodes` 4 项、
  列表显示"4 项"、重开窗口 4 项全在，随后复原为 2 项；重复编码保存得 `403 + code:1300001 +
  msg「角色编码已存在。」`，`buildError` 从 `msg` 取到文案且带 traceId，未落库。
  `sencha app build production` EXIT=0，产物含 `permission-catalog`，`_AbpErrorFormat` 与 `body.error` 均 0 处。
- 未完成：真实 Core Host 冒烟（Core 已给本地口令注入方式：环境变量 `ASTER_SEED_ADMIN_PASSWORD` + `DbInit --seed`）；
  目录把目录型菜单行（`system` / `demo` 等 `component` 为空的行）也列为可勾项，已回函问 Core 是否该在目录里过滤。
  （该口径已由 Core `20261001-150500` 采方案 A 收口，前端与桩对接见下方 P4.29。）

## 2026-10-01 目录行方案 A 与供应商字段落地对接（P4.29）

只改 `ExtJS/mock`、`ExtJS/hui/app/view/erp/purchase` 与文档；对齐 Core `20261001-150500`（采购菜单 `seed/033` 已放开、
`ErpDocumentListDto` 补 `SupplierId/SupplierName`、`permission-catalog` 采方案 A 过滤目录行 + 动作按权限码组归组）。

- 桩 `permissionCatalog()` 页面项过滤条件从 `m.enabled` 改成 `m.enabled && m.component`：目录型行（`system`、`system.security`、
  `content`、`video`、`podcast`、`member`、`demo`、`erp.home` 八个 `component` 为空的行）不再进入目录。桩的 16 条 `functionActions`
  全部绑在叶子页（`system.user/org/role/dict/menu/report`），不绑目录，所以 Core §3 提到的 `oa.workflow` 动作跨权限码组归组的边界
  在桩数据里不会出现，无需再造那部分逻辑。冒烟：目录由 52 页 → **44 页 / 16 动作，零目录行泄漏**。
- 前端 `sys/Role` 的目录树无需改：`catalogChildren` 本来就按 `域 → 页面项 → children 动作` 渲染、不特判目录行，正是 Core §3 结尾说的"按 children 渲染即可"。
- 供应商字段：桩 `erpDocListRows` 加可选 `supplierOf` resolver，统一在列表行上带可空 `supplierId/supplierName`；
  `purchase-orders` 列表用订单行的 `supplierName` 快照，`inquiries/{id}/quotations` 用 `erp_supplier` 按 `supplierId` 取 name（对应 Core 的 LeftJoin），
  请购 / 询价两个列表走默认 null。`curl` 冒烟：订单列表回显供应商名、询价列表两字段为 null、已发布询价下报价回显供应商名（联表）。
- 前端据此在**订单主表**与**报价从表**各加一列「供应商」（`dataIndex: supplierName`，`htmlEncode`，空值「—」），两张 `JsonStore.fields` 补 `supplierName`。
  `sencha app build production` EXIT=0，产物含 4 处 `supplierName`（每页 field 声明 + 列各一处）。
- 未完成：真实 Core Host 冒烟（`seed/033` 已落库、本机 5000 起服即可）；订单主表 / 报价从表加列后需人工在浏览器刷新核对供应商列显示（内置浏览器无可见视口，本轮只做构建与桩冒烟）。

## 2026-10-01 Workflow 流程应用页与契约桩基础（P4.30）

开新模块 Workflow/OA。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码/SQL。

- 先梳理 Core 四个 workflow Admin 控制器（applications / routes / metadata / 兼容 V1 的 models+instances）与 DTO/状态枚举，
  并**自查**（不只信子代理报告）坐实两处需 Core 定性：`GET admin/workflow/instances` 被 V1 `WorkflowAdminController` 与
  V2 `WorkflowInstanceController` 重复注册；`023` 里 suspend/resume/reassign/retry/correct 只有权限种子、无端点（仅 terminate）。
  连同菜单码与 V1/V2 关系一起写进 `agents交流/20261001-161500` 回 Core。
- 契约要点：workflow 输入 DTO 无 `[Required]`，服务层 `Required()` 抛 `UserFriendlyException` → 校验全 403/`1300001`（不同于 ERP 先 400）。
- 桩补 `workflowApplications`/`workflowRoutes` 种子与 applications(list/detail/save)、routes(list/save/delete/resolve-preview) 端点，
  文案逐字取 Core 服务；`curl` 冒烟：应用列表按 code 升序、详情 200/404、save 校验（business 缺 bizType / 编码已存在 / 发布后不可改三态）全 403；
  路由列表带组织名、save 拒动态应用与 bizType 不一致、delete 缺失 403、resolve-preview 命中默认路由并回候选。
- 桩自加 extjs `oa` 域 workflow 菜单行（拟定编码，待 Core 确认与落真机 SQL）；冒烟确认 `my-tree?businessSystemCode=oa` 出目录 + 两叶、
  `permission-catalog` oa 域出两页面项（目录行按方案 A 过滤）。
- 新页 `Hui.view.workflow.Applications`（`widget.workflow-applications`）对齐 `erp/master/Supplier` 范式；无删除/独立启停端点故操作列「编辑/启停」、
  启停走 save；`business` 才强制 bizType；发布后 code/type/bizType 只读锁死。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0，产物含新类与 `workflow-applications` alias。
- 未完成：Core 回 161500 的 Q1/Q3 与菜单码确认；`workflow/Routes` 页（ruleSchema 编辑）；流程实例治理页（待冲突定性）；可视化设计器单独排期；真实 Host 冒烟与人工浏览器核对。

## 2026-10-02 Workflow 流程路由页与 163000 答复收口（P4.31）

接 Core `20261001-163000` 对 161500 的答复，收口菜单/实例页方向并落地 `workflow/Routes`。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码/SQL。

- Core 答复全部确认、无需返工：菜单已由 Core 落 `seed/034` 入本机 `aster`（目录 `workflow` + 叶子 `.applications/.routes/.instances`，编码与拟定逐字一致）；
  `GET admin/workflow/instances` 定为 V2 Monitor 胜出（V1 改名 `legacy-instances`）；本批只出「终止」且仅 `status=='running'`，
  suspend/resume/reassign/retry/correct 不出端点；V1 `models` 弃用；monitor `status` 大小写 Core 已修为小写。
- 新页 `Hui.view.workflow.Routes`（`widget.workflow-routes`）对齐 `workflow/Applications` 范式。目标应用下拉只列已发布且启用的 business 应用，
  bizType 由所选应用带出且只读（须与目标应用一致）；org 空=全局默认；ruleSchema textarea 收 JSON，前端预校验「必须是 JSON 对象」，按 `jsonData` 发真实嵌套对象；
  操作列「编辑/删除」（routes 有 delete、无独立启停），另出 resolve-preview 预览弹窗（桩仅复刻默认命中与同优先级冲突）。
- 验证：`node --check` 通过；`curl` 冒烟 routes 全绿（list/两下拉源、save 五类校验逐字 403/1300001、新增→删除→删缺失、preview `oa.leave/o-root` 选默认）；
  `sencha app build production` EXIT=0，产物 `app.js`（2286103 字节）含新类/alias/`resolve-preview`；`my-tree?...&businessSystemCode=oa` 出两叶并解析到本页。
- 未完成：`workflow/Instances` 治理页（Core 已解阻，先读 V2 monitor DTO 与 terminate 端点再补桩建页）；可视化设计器单独排期；真实 Host 冒烟与人工浏览器核对。

## 2026-10-02 Workflow 流程实例监控页（P4.32）

落地 Workflow/OA 第三张页 `workflow/Instances`（只读监控 + 终止），收全三叶菜单。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码/SQL。

- 列表绑 V2 `GET admin/workflow/instances`（`WorkflowInstanceMonitorView`，query status/bizType/businessSystemCode/keyword）；
  终止 `POST .../{id}/terminate`（body comment），逐字对齐 `WorkflowAdminService.TerminateAsync`：非 running/缺失→403+1300001「流程实例不存在或已结束。」，成功置 `cancelled`；status 小写。
- 桩补 `workflowInstances` 种子与两端口；自加 `workflow.instances` 菜单叶（component `workflow/Instances`，permissionCode `workflow.manage`，与 Core seed/034 一致）。
- 新页 `Hui.view.workflow.Instances`（`widget.workflow-instances`）只读：查询卡 + 表格卡，无新增/编辑；状态用已定义的 `hui-tag-ok/warn/off` 映射；
  不给无端点的运维动作出按钮（遵循 AGENTS 前端规范），「终止」仅 `running` 行出、走 `Ext.Msg.prompt` 收 comment。
- 验证：`node --check` 通过；`curl` 冒烟 list/四种过滤/终止四态全绿；`my-tree` 出三叶、`permission-catalog` oa 出三权限码（47 页/16 动作）；
  `sencha app build production` EXIT=0，产物含新类与 alias。
- 未完成：可视化设计器单独排期；真实 Host 冒烟与人工浏览器核对。

## 2026-10-02 Workflow 实例详情与时间线（P4.33）

收 P4.32 明确留下的最后一块——流程实例详情抽屉。只增强既有 `workflow/Instances` 页，无新菜单、不等 Core 本批新接口。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码/SQL。

- 端点取 Core V2 现状：详情 `GET admin/workflow/instances/{id}`→`WorkflowInstanceView`（header + tasks→actors），时间线 `GET .../{id}/timeline`→`List<WorkflowTimelineItem>`。
  自查 `WorkflowRuntimeService` 坐实访问语义：详情/时间线都按参与者/发起人/`IsMonitor`（启用 Administrator 角色）判定，管理员恒可见；缺失实例详情 `SuccessOrNotFound`→404「资源不存在。」、时间线 `Success([])`→200 空数组。
  事件中文描述由服务端 `ParseEventDescription` 解析下发，页面只展示不重算。
- 桩补 `workflowInstanceDetails` 种子（5 实例各带 tasks/actors/events）+ 两个 GET 端点（正则单段=详情、双段=时间线，置于 terminate POST 前互不误命中）；`curl` 冒烟详情命中/404、时间线命中/空数组、无 token 401 全按 Core 文案。
- 页面：操作列改为任意行出「详情」（running 追加「终止」）；`OpenDetail` 用 `Promise.all` 并行取两端点开 modal 窗口——上部只读 header（内联样式表格）、下部 tabpanel「流程时间线」+「审批节点」两 grid；仍不给无端点动作铺按钮。
- 验证：`node --check` 桩与页面通过；`sencha app build production` EXIT=0，产物 `app.js`（2294540 字节）含 `Hui.view.workflow.Instances`、`widget.workflow-instances` 与「流程实例详情/审批节点」。
- 未完成：可视化设计器（单独排期）；真实 Host 冒烟与人工浏览器核对；Core 本批新接口（ERP 收货/库存、OA 会议、School 学籍）待最终契约与 extjs 菜单种子后开页。

## 2026-10-02 Game 游戏目录页（P4.34，workflow 之后的新域）

与用户确认选 Game 为下一 ExtJS 管理域（体量小、可一次整域收口；Mall 留后续）。走 Core 现有 `api/v1/admin/games`，不依赖 163000 本批未定稿接口。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码/SQL。

- 自查控制器/服务/DTO：列表 query keyword/platform/enabled、排序 UpdatedAt→CreatedAt desc、投影 `GameAdminDto`(FillRelated 回填 platforms/followCount/lastSyncedAt)；详情 `GameAdminDetailDto` 未命中→404；save `Name` 有 `[Required]`→**缺失先 400**（区别 Workflow 全 403），服务级校验→403；无 delete；`sync-steam` 是外部动作端点。
- 桩补 `games` 种子（4 条）+ list/detail/save/sync 端点，校验文案逐字取 `GameAdminService`；save 复刻平台小写去重/他游占用/`Platforms==null` 不重建/community 双空清除；sync 只回 200 null 不臆造外部结果。
- 新页 `Hui.view.game.Index`(`widget.game-index`) 对齐 `workflow/Applications`；平台映射用可编辑子表格；启停走 save 且**先取详情再整行回传**防存空；工具条「同步 Steam」。
- 桩自加 extjs `community` 域 games 菜单镜像（目录 games + 叶 game.view→game/Index，权限码一层）+ functionActions game.save/game.sync；`20261002-165200` 回 Core 请确认归属域与命名后落 SQL。
- 验证：`node --check` 通过；`curl` 冒烟 list/过滤/排序/detail 命中+404/save 七态/sync 全绿；`my-tree?businessSystemCode=community` 出 games+game.view；`permission-catalog` community 出 `game.view→game.save,game.sync`；`sencha app build production` EXIT=0，产物 `app.js`（2305812 字节）含 `Hui.view.game.Index`、`widget.game-index`、`admin/games/sync-steam`。
- 未完成：Core 确认菜单/权限码与归属后落 SQL；真实 Host 冒烟；下一域 Mall（多页跨多轮，仍需 Core 先补 extjs 菜单种子）。

## 2026-10-02 OA 公告页（P4.35，OA 域首张，非 163000 未定稿部分）

盘点 Core 全部 admin 控制器后选 OA 非会议部分（`OaAdminController` 公告/申请/会议室）为下一可推进域——不在 163000"契约未定稿"名单（那条只 gate 会议 `OaMeetingAdminController`），且 oa 域已有 extjs 入口。本轮先出旗舰公告页。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码/SQL。

- 自查坐实：list `OaNoticeAdminQuery`(keyword/status short/noticeType)、排序 IsTop→UpdatedAt→CreatedAt desc、投影 `OaNoticeAdminDto`(readCount 子表统计)；详情加 content+targets、未命中→404；status 0草稿/1已发布/2已下线；target ALL/DEPARTMENT/USER。
- save 分层：`Title/Content/NoticeType [Required]`、`Targets [MinLength1]`→缺失/空 400；服务级→403，文案逐字取 `OaAdminService`（公告不存在。/必须设置可见范围。/类型不正确。/必须指定目标。/已发布公告请先下线再删除。）。新建强制草稿、更新保留状态重建 targets、ALL 折叠、发布幂等、下线仅作用已发布、删除不存在 no-op。
- 桩补 `oaNotices` 三态种子 + 六端点；自加 oa 域 notices 目录 + `oa.notice.view` 叶(component `oa/Notices`)+ 动作 save/publish/delete，菜单码回 Core 待确认落 SQL。
- 新页 `Hui.view.oa.Notices`(`widget.oa-notices`) 对齐 erp 单据/Applications：查询卡 + 表格卡(操作随状态 Draft 编辑|发布|删除、Published 编辑|下线、Offline 编辑|发布|删除) + 编辑弹窗(title/content/noticeType/expireAt/isTop + 可见范围可编辑子表)；编辑先取详情、主表不自动加载、防重复。
- 验证：`node --check` 通过；`curl` 冒烟 list/过滤/detail+404/save 各 400/403 态/publish-offline 链/删除态全绿；`permission-catalog` oa 出 `oa.notice.view→[delete,publish,save]`；`sencha app build production` EXIT=0，产物 `app.js`（2315122 字节）含 `Hui.view.oa.Notices`、`widget.oa-notices`、`admin/oa/notices/save`。
- 未完成：Core 确认 notices 菜单码后落 SQL；OA 申请三页(只读)与会议室维护页下一刀；OA 会议仍撞 163000 未定稿暂缓；真实 Host 冒烟属用户侧。

## 2026-10-02 OA 申请查询 + 会议室维护（P4.36，续 P4.35）

接 P4.35 把 `OaAdminController` 剩余可推进页补齐（申请三签 + 会议室），均在 163000 未定稿名单外。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- 三申请共用 `OaRequestAdminQuery`(keyword/applicantUserId/status/from/to)、排序 CreatedAt desc、投影带 applicantName；status 0草稿/1待审/2通过/3驳回/4撤销。会议室 `GetMeetingRoomsAsync` **返回全量 List 不分页**；save `Name/Location [Required]`+`Capacity [Range(1,10000)]`→缺失/越界 400、更新不存在→403会议室不存在。、删除有未结束会议→403会议室存在未结束会议，不能删除。
- 桩补 `oaLeaves/oaTrips/oaExpenses/oaRooms` 种子与端点（三申请同 handler 按 kind 分派；会议室非分页 reader rootProperty `data`）；自加 oa 域 `oa.request.view`(component `oa/Requests`) 与 `oa.room.view`(component `oa/Rooms`)+动作 `oa.room.save/delete` 镜像，回 Core 待确认落 SQL。
- 新页 `Hui.view.oa.Requests`(`widget.oa-requests`) tabpanel 三签只读、各查询卡+分页表格、无操作列（后端无详情/处置端点，不给无端点动作铺按钮）；`Hui.view.oa.Rooms`(`widget.oa-rooms`) 全量列表+弹窗编辑+删除，量小无查询条件故 afterRender 自动加载。
- 验证：`node --check` 通过；`curl` 冒烟三申请 list/过滤/中文 keyword(URL 编码后命中)/排序、会议室 list/save 400/403/delete 态全绿；`my-tree?businessSystemCode=oa` 出 workflow/notices/requests/rooms 四目录；`sencha app build production` EXIT=0，产物 `app.js`（2325905 字节）含 `Hui.view.oa.Requests`/`Hui.view.oa.Rooms` 与两 alias。
- 未完成：Core 确认 notices/request/room 三叶菜单码与归属后落 SQL；OA 会议仍撞 163000 未定稿暂缓；真实 Host 冒烟属用户侧。至此 `OaAdminController` 可推进部分全部建完。

## 2026-10-02 ERP 销售订单页（P4.37，ERP 销售域首张）

Core `20261002-181600` 已补齐 ERP 销售/发货/调拨运行时权限、契约定稿，销售三接口不在 163000 未定稿名单。本批先做销售订单页。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- 自查坐实：`ErpSalesQuery` 销售订单列表只按 **customerId+status** 过滤（warehouseId 只服务发货列表），无 keyword；排序 CreatedAt desc、投影无 items/customerName（前端 customerMap 回显）。销售订单 **只有创建端点**，`sales-orders/save` 强制新单 OPEN、无编辑/删除。行级 `Items [MinLength1 MaxLength500]`→空 400，其余服务层 403 逐字（日期/数量/价格不合法最多四位小数、客户/项目/物料不在当前组织或已停用、仅支持物料基础计量单位）。状态 OPEN/DELIVERING/COMPLETED。
- 桩补 `erpSalesOrders/erpSalesOrderItems` 种子（7 单跨两组织、三态混合）+ list/detail/save 三端点（save 仅新建，校验分层照 Core）；自加 erp 域 `erp.sales.order` 叶（component `erp/sales/Order`，父 `erp.home`，权限码对齐 Core 已定 `erp.sales.order`）。发货/调拨及高风险动作 `erp.sales.delivery.post`/`erp.stock.transfer.post` 待对应页落地再建菜单绑定，本批不预建空菜单。
- 新页 `Hui.view.erp.sales.Order`(`widget.erp-sales-order`)：查询条(客户+状态)+服务端分页主表+只读详情弹窗(单头 Display+明细含已发货)+新增编辑窗(客户必填/项目可选/订单日期必填+行内物料·数量·单价，计量单位随物料 baseUomId 自动带出不开放手填)；主表默认不自动加载、afterRender 只拉候选。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 `Hui.view.erp.sales.Order`/`erp-sales-order`/`admin/erp/sales-orders/save`）；`curl` 冒烟 list 排序/status 过滤、detail+items、404、save 空 items→400、缺日期→403、错 uom→403、happy→200 全绿；`my-tree?businessSystemCode=erp` 出 `erp/sales/Order` 叶、`permission-catalog` 含 `erp.sales.order`。
- 未完成：Core 确认 `erp.sales.order` 叶菜单码/归属后落 SQL；销售发货页(DRAFT/POSTED、save/post+CommandId/ExpectedRevision)与仓间调拨页下一刀；ERP 收货/库存/流水、OA 会议、School 学籍仍撞 163000 未定稿暂缓；真实 Host 冒烟属用户侧。

## 2026-10-02 ERP 销售发货页 + Game 菜单编码收口（P4.38，续 P4.37）

处理 Core `20261002-171500` 未闭环更正，并接 P4.37 做销售第二刀。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- **Game 收口**：Core 定稿 ExtJS 游戏页复用 AdminWeb 既有 `content.game`（挂 `m-content`、community 域），不新造 `game.view/game.save`，Steam 同步单列高风险 `content.game.sync`。桩 game 叶改 `content.game`（component `game/Index` 不变、页面无需改），functionActions 删 `game.save`、`game.sync`→`content.game.sync`。
- 发货契约：`ErpSalesQuery` 发货列表按 warehouseId+status 过滤、org 作用域、CreatedAt desc、投影无 items；只有 create+post。save `Items[MinLength1]`→空 400，其余服务级 403 逐字（来源行不能重复·数量>0·四位小数/订单不存在或状态不能发货/仓库不在组织或停用/来源行不属于订单/超过订单剩余/物料须启用库存管理），新单 DRAFT；post commandId 空→403、非 DRAFT/版本冲突→403「发货单不存在、版本冲突或已过账。」、同 commandId 幂等 200、成功→POSTED 回写订单。状态 DRAFT/POSTED。
- 桩补 `erpDeliveries/erpDeliveryItems`(2 DRAFT+1 POSTED)+四端点；自加 `erp.sales.delivery` 叶(父 `erp.home`, component `erp/sales/Delivery`)+高风险动作 `erp.sales.delivery.post` 绑叶（落实 181600 页面落地再绑动作）。
- 新页 `Hui.view.erp.sales.Delivery`(`widget.erp-sales-delivery`)：查询(仓库+状态)+分页主表+操作 DRAFT→过账|详情/POSTED→详情；新增窗选 OPEN/DELIVERING 订单→拉可发行填本次发货数量+选仓库；过账 confirm→post{commandId,expectedRevision}（对齐 Inquiry 发布范式）；主表默认不自动加载。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 Delivery/alias/deliveries-save）；`curl` 冒烟 delivery list/detail、save 400/dup·超余量 403/happy、post 空 cmd·版本冲突 403/happy POSTED/幂等 200 全绿；`my-tree?erp` 出 Order+Delivery 叶、`permission-catalog?erp` 含 `erp.sales.delivery.post`、community 无 `game.view` 残留。
- 未完成：Core 落发货叶+动作、Game content.game 收口的 extjs 菜单 SQL；仓间调拨页(`erp.stock.transfer/post`)下一刀；ERP 库存/收货族、OA 会议、School 学籍契约已按 171500 定稿（菜单码已拟、seed/036 待落库），可继续推进但正式库验证待完成。

## 2026-10-02 ERP 仓间调拨页（P4.39，收尾 181600 放行三族）

接 P4.38 做 `ErpStockTransferAdminController`。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- 调拨有 create+cancel+post 三写端点（无编辑/删除）。Create Items `[MinLength1]`→空 400，服务级 403 逐字（调出调入不能相同/物料不能重复·数量>0·四位/仓库不在组织或停用/物料须启用库存管理）新单 DRAFT；Cancel `{ExpectedRevision}` 非 DRAFT/版本冲突→403 当前状态不能取消；Post `{CommandId,ExpectedRevision}` 空 cmd·版本冲突→403、同 cmd 幂等、成功 POSTED（桩不模拟库存台账）。状态 DRAFT/POSTED/CANCELED。
- 桩补 `erpStockTransfers/erpStockTransferItems`(2 DRAFT+1 POSTED+1 CANCELED 跨两组织)+五端点；自加 erp 域 `erp.stock` 目录 + `erp.stock.transfer` 叶 + 高风险动作 `erp.stock.transfer.post`。
- 新页 `Hui.view.erp.stock.Transfer`(`widget.erp-stock-transfer`)：查询(调出仓+调入仓+状态)+分页主表+操作 DRAFT→过账|取消|详情/其他→详情；新增窗(调出仓/调入仓必填+备注+可编辑行物料·数量)；过账/取消 confirm 带 expectedRevision；前端预校验 from≠to；主表默认不自动加载。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 Transfer/alias/stock-transfers-save）；`curl` 冒烟 list/detail/404、save 400·逐字 403·happy、cancel 错版本·重复取消 403·happy CANCELED、post 空 cmd·错版本 403·happy POSTED·幂等全绿；`my-tree?erp` 出 `erp/stock/Transfer` 叶、`permission-catalog?erp` 含 `erp.stock.transfer.post`。
- 未完成：Core 落 erp.stock 目录+transfer 叶+post 动作 SQL；至此销售订单/发货/仓间调拨三页建完，ERP 库存剩余族(收货/入库/余额/流水)与 OA 会议、School 学籍契约已按 171500 定稿可推进、菜单待落；真实库验证待完成。

## 2026-10-02 ERP 库存余额/流水只读台账（P4.40，200500 授权）

Core 200500 登记发货/调拨菜单清单并授权库存余额/流水按定稿契约开发。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- inventory/inventory-flows 均 `ErpStockQuery`(warehouseId/materialId 不吃 status)只读分页、org 作用域；余额 `ErpInventoryDto` 无 id/无详情/无写端点(availableQty=onHand-reserved, 排序 WarehouseId→MaterialId)、流水 `ErpInventoryFlowDto` quantity/amount 带符号+结存(排序 PostedAt desc)、flowType PURCHASE_IN/SALE_OUT/TRANSFER_IN/TRANSFER_OUT。
- 桩补 `erpInventory`+`erpInventoryFlows` 种子 + 两只读端点；自加 erp.stock 目录下 `erp.stock.inventory`/`erp.stock.flow` 两叶。
- 两页 `Hui.view.erp.stock.Inventory`/`Flows`(`widget.erp-stock-inventory`/`-flows`)：查询(仓库+物料)+只读分页表、无操作列无详情；流水类型入 ok/出 warn tag、数量带符号红绿；重台账默认不自动加载、afterRender 只拉候选。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含两 class/alias/inventory-flows）；`curl` 冒烟 inventory availableQty·totalCount、flows 倒序·warehouse 过滤、my-tree erp 出 Transfer/Inventory/Flows。
- 未完成：Core 落库存两叶 extjs 菜单 SQL（同发货/调拨一并入菜单批次）；ERP 收货/入库(goods-receipts/stock-receipts 带 confirm/post 高风险)下一刀；OA 会议、School 学籍契约已定稿待建；真实库/HTTP 验收未执行。

## 2026-10-02 ERP 采购收货页（P4.41，库存族首张写端点页）

接 P4.40 只读台账做 `ErpStockAdminController` 采购收货（create+confirm）。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- goods-receipts 列表按 warehouseId+status、CreatedAt desc、投影 documentNo=receiptNo/sourceId=purchaseOrderId；detail items arrived/accepted/rejected/stockedQty/unitCost。Create Items `[MinLength1]`→空400，服务级逐字403（合格+拒收==到货·到货>0·四位·来源不重复/采购订单不在组织或未批准/仓库不在组织或停用/来源行不属于订单）新单 DRAFT；Confirm `{CommandId,ExpectedRevision}` 空cmd→403、非DRAFT/版本冲突→403、同cmd幂等、成功CONFIRMED 且累计订单行 receivedQty（超剩余→403 合格收货量超过订单剩余数量）。状态 DRAFT/CONFIRMED、GR 前缀。
- **跨模块依赖**：Create 只认 `ErpPurchaseOrder.Status=='OPEN'` 来源，采购种子全 DRAFT/APPROVED，故桩补种一张 OPEN 采购订单+行作来源（purchase 页多出该单，非 DRAFT 不出编辑，语义正确）。
- 桩补 OPEN 订单+`erpGoodsReceipts/erpGoodsReceiptItems`(2 DRAFT+1 CONFIRMED)+list/detail/save/confirm；自加 erp.stock 下 `erp.stock.goods-receipt` 叶 + 高风险动作 `.confirm`。
- 新页 `Hui.view.erp.stock.GoodsReceipt`(`widget.erp-stock-goods-receipt`)：查询(仓库+状态)+分页主表(来源PO靠 poMap 回显)+操作 DRAFT→确认|详情/CONFIRMED→详情；新增窗选 OPEN PO→`GET purchase-orders/{id}` 载行(物料/订购量只读+到货/合格/拒收可编辑, 三值0行不生成)+仓库+收货日期；前端预校验合格+拒收==到货；确认 confirm{commandId,expectedRevision}；主表默认不自动加载。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 GoodsReceipt/alias/goods-receipts-save）；`curl` 冒烟 list/detail/404、save 空400/sum≠arrived·坏PO 逐字403/happy、confirm 空cmd·错版本403/happy→CONFIRMED 全绿；`my-tree?erp` 出 `erp/stock/GoodsReceipt`、`permission-catalog?erp` 含 `.confirm`。
- 未完成：Core 落 goods-receipt 叶+动作 SQL（连同 erp.stock 目录批次）；ERP 入库 stock-receipts(依赖 CONFIRMED 收货, post 高风险)下一刀；OA 会议、School 学籍待建；真实库/HTTP 验收未执行。

## 2026-10-02 ERP 采购入库页（P4.42）+ 来源下拉 select 缺陷修复

接 P4.41 做 `ErpStockAdminController` 采购入库（create+post）。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- stock-receipts 列表按 warehouseId+status、CreatedAt desc、投影 documentNo=receiptNo/sourceId=goodsReceiptId；detail items sourceItemId/materialId/quantity/unitCost/amount。入库只有 create+post，仓库随来源收货单继承、无日期字段。Create Items `[MinLength1]`→空400，服务级逐字403（来源不重复·qty>0·四位/收货单不在组织或未确认(需GR CONFIRMED)/来源行不属于收货单/物料须组织内启用库存管理(stockManaged)）新单 DRAFT·SR 前缀·unitCost 取 GR 行·amount=round(qty*unitCost,2)；Post `{CommandId,ExpectedRevision}` 空cmd→403、非DRAFT/版本冲突→403、同cmd幂等、成功前 stocked+qty>accepted→403 累计入库超过收货合格数量，成功 POSTED 且累计 GR 行 stockedQty。
- 桩补 `erpSeedStockReceipt`(基于 CONFIRMED GR 902:1 POSTED+1 DRAFT)+`erpStockReceipts/erpStockReceiptItems`+list/detail/save/post；自加 erp.stock 下 `erp.stock.receipt` 叶 + 高风险动作 `.post`。
- 新页 `Hui.view.erp.stock.StockReceipt`(`widget.erp-stock-receipt`)：查询(仓库+状态)+分页主表(来源 GR 靠 grMap 回显)+操作 DRAFT→过账|详情/POSTED→详情；新增窗选 CONFIRMED GR→`GET goods-receipts/{id}` 载行(物料/合格/已入库只读+本次入库数量可编辑≤剩余,留空不入库)；前端预校验>0·不超剩余；过账 confirm{commandId,expectedRevision}；只读详情含 quantity/unitCost/amount；主表默认不自动加载。
- **缺陷修复**：自查发现 `Delivery.js`/`GoodsReceipt.js`/`StockReceipt.js` 三页的"来源下拉"用未渲染 phantom ComboBox 承载 `select` 监听、只把 store 复用给渲染 combo，导致选中来源后来源行永不载入（curl/构建无法暴露）。已把 `store`+`select` 直接挂到渲染 combo。`Transfer.js`/`sales/Order.js`/purchase 四单只共享 store、无 select 监听，不受影响。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 StockReceipt/alias/stock-receipts-save）；`curl` 冒烟 list/detail/404、save 空400/坏GR·qty≤0 逐字403/happy→DRAFT、post 空cmd·错版本403/happy→POSTED rev+1 全绿；`my-tree?erp` 出 `erp/stock/StockReceipt`、`permission-catalog?erp` 含 `erp.stock.receipt`+`.post`。来源下拉修复属逻辑修复，真实浏览器点选载入回归待用户手测。
- 未完成：Core 落 receipt 叶+动作 SQL（连同 erp.stock 目录批次）；来源下拉修复浏览器回归待；OA 会议、School 学籍待建；真实库/HTTP 验收未执行。

## 2026-10-02 OA 会议管理页（P4.43）+ permission-catalog 动作归组缺陷修复

接 163000 解除做 `OaMeetingAdminController` 会议管理（只读 + 取消）。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- meetings 列表按 roomId/organizerUserId/status/from/to/keyword(标题)、**无 org 作用域**、StartAt desc→Id、投影 `OaMeetingAdminDto` 只给 GUID 无名字（组织者/成员/操作人靠候选回显）；detail 加 description/minutes/memberIds、缺失 404；cancel `CancelOaMeetingAdminInput{commandId,expectedRevision,reason[Required StringLength500]}`：reason 缺失→400、空cmd/纯空白原因→403「处置命令ID与原因不能为空。」、非 Scheduled/版本→同 cmd 幂等否则 403「会议不存在、版本冲突或当前状态不能取消。」、cmd 用于他会议→403「命令ID已用于其他处置。」、成功 Canceled rev+1 插 action；actions asc、会议缺失→403「会议不存在。」。状态 Scheduled=0/Canceled=1/Completed=2。from&to 且 to<=from→403「查询结束时间必须晚于开始时间。」。管理端无 create/edit。
- 桩补 `oaMeetings/oaMeetingMembers/oaMeetingActions`(2 Scheduled+1 Completed+1 Canceled 带 1 处置)+四端点；自加 oa.admin 下 `oa.meeting` 叶(复用 oa.manage) + 高风险动作 `oa.meeting.cancel`。
- **修桩 permission-catalog 归组**：`permissionCatalog()` 原按 `businessSystemCode|menuCode` 定位动作所属页面，但页面按 `permissionCode||code` 归并——共享权限页(如 oa.meeting 用 oa.manage)的高风险动作因 key 不一致被丢。oa.meeting.cancel 是首个命中此缺陷的动作。改归组 key 为 `menuRow.businessSystemCode|(permissionCode||code)`；ERP/system permissionCode==code 行为不变（回归 12 个带动作页面均在）。**同规则请 Core 核对真实 permission-catalog。**
- 新页 `Hui.view.oa.Meetings`(`widget.oa-meetings`)：查询(会议室+状态+标题+起止日期)+分页主表(组织者/会议室靠 map 回显, 操作 Scheduled→取消|详情/其他→详情)、无新增按钮；详情=只读单头(displayfield)+处置记录 grid(Promise.all 取 detail+actions)；取消=原因必填小窗→confirm→POST cancel{commandId,expectedRevision,reason}；主表默认不自动加载 afterRender 只拉候选。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 Meetings/alias/admin/oa/meetings）；`curl` 冒烟 list/detail/404/actions/cancel 各分支全绿；`my-tree?oa` 出 `oa/Meetings`、`permission-catalog` 在 oa.manage 下出 `oa.meeting.cancel`。同批回归 P4.38/P4.41/P4.42 来源下拉 phantom 修复：三页 load*Lines 均在 bundle、`Combo.getStore()` 0 处。
- 未完成：Core 落 oa.meeting 叶+动作 SQL、核对真实 permission-catalog 动作归组；浏览器取消/来源下拉回归待；School 学籍待建、Mall 缺菜单种子；真实库/HTTP 验收未执行。

## 2026-10-02 School 学校组织·学校页（P4.44，School 大域首刀）

用户选 School 大域"基础叶子优先"路线（先建学校组织，作其余 School 页的 schoolId 上下文源）。据 `SchoolOrgAdminController` schools 段建 `Hui.view.school.org.School`(`widget.school-org-school`, component `school/org/School`)。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 已把整域 extjs 菜单 seed 写进 `060_school_business_menu.sql`（school.org/school·campus·department、school.academic、school.people、school.teaching…），本页 component/权限码与 060 逐字一致；060 仅登记源码未执行 DbInit，不宣称已落库。桩自加 school.org 目录 + school.org.school 叶。
- schools 无 org 作用域(keyword+enabled 三态)、Code asc、投影 SchoolDto；**Core 无单条 GET 详情**故编辑用行回填。save code[Required,40]/name[Required,150]/shortName[100]→400；服务级 NormalizeCode(大写)→空白 code 403「编码不能为空。」、空白 name 403「学校名称不能为空。」、id 查不到 403「学校不存在。」(先于 dup)、大小写不敏感 dup 403「学校编码已存在。」、code 存大写；delete 不存在 no-op、有下级数据 403「学校已有下级业务数据，不能删除，可改为停用。」(桩 hasBusinessData 标志模拟)。普通 CRUD 复用页权限无独立动作。
- 新页查询(关键字+启用)+分页主表(编码/名称/简称/状态 tag/创建/更新/操作 编辑|删除)+新增窗 code/name/shortName/enabled；与兄弟 `erp/master/Warehouse` 逐函数对齐（不自动加载、无候选回显）。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0（产物含 School class/alias/admin/school/org/schools/-save）；`curl` 冒烟 list(中英 keyword/enabled/Code asc)、save 各分支、delete 两分支全绿；`my-tree?school` 出目录+叶、`permission-catalog` 出 school.org.school。
- 未完成：School 大域约 15+ 页仅起首叶；后续 schoolScoped 页需共享学校上下文选择器（本页即数据源）；060 执行属 Core/用户侧；浏览器回归待。下一刀 = campus/department → people/Student → 学籍异动。

## 2026-10-02 School 学校组织·校区页（P4.45，首个 schoolScoped 页）

接 P4.44 建 school.org.campus `Hui.view.school.org.Campus`(`widget.school-org-campus`, component `school/org/Campus`)。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。**确立 schoolScoped 页"学校上下文"口径：页面查询条放"学校"下拉（非顶栏/全局），afterRender 拉 schools 候选填列表过滤+编辑来源**。

- Core 060 已种 extjs `school.org.campus` 叶，权限码/component 与本页一致、无需 Core 再补；060 仅登记源码未执行。桩自加 campus 叶 + campuses list/save/delete 端点+种子。
- campuses 按 `SchoolScopedAdminQuery`(schoolId?/keyword code·name/enabled) 过滤、SchoolId→Code asc、投影含 schoolId 无名字(靠候选回显)；无单条 GET、编辑行回填。save code[Required40]/name[Required150]/address[300]→400；服务序 EnsureSchool→NormalizeCode(大写)→Require name→not-found→本校 dup：学校不存在/编码不能为空/校区名称不能为空/校区不存在/当前学校下已存在相同校区编码 均 403,code 存大写。delete 有教室→403「校区已有教室，不能删除，可改为停用。」(桩 hasClassroom)，Core 无 not-found 早退(桩对齐 200)。普通 CRUD 复用页权限。
- 新页查询(学校+关键字+启用)+分页主表(学校回显/编码/名称/地址/状态/创建/编辑|删除)+新增窗(学校必填/code/name/address/enabled,新增预选查询所选学校)；与 Warehouse、兄弟 School 逐函数对齐(不自动加载,afterRender 只 loadSchools)。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0(产物含 Campus class/alias/campuses·save)；`curl` list(schoolId 过滤/SchoolId→Code asc/keyword/enabled)、save 各分支、delete 两分支+nop 全绿；`my-tree?school` 出 school + campus 两叶。
- 未完成：下一刀 department(同源+ParentId/DepartmentType/Sort+下级引用删除检查)→people/Student→academic-change；schoolScoped 页沿用页级学校选择器；060 执行、浏览器回归、真实 Host 属 Core/用户侧。

## 2026-10-02 School 学院/系部页（P4.46，school.org 子系统收口）

接 P4.45 建 school.org.department `Hui.view.school.org.Department`(`widget.school-org-department`, component `school/org/Department`)，school.org 三叶(school/campus/department)建完。沿用页级学校下拉上下文口径。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs `school.org.department` 叶(permissionCode/组件与本页一致)，无需 Core 再补。桩加 department 叶+departments 端点+种子(含父子/一条 hasBusinessData)。
- departments 按 `SchoolDepartmentAdminQuery`(schoolId?/parentId?/departmentType?/keyword/enabled) 过滤、Sort→Code asc、投影含 parentId/schoolId 无名字；无单条 GET、编辑行回填。save code[Req40]/name[Req150]/departmentType[Req20 default COLLEGE]/sort→缺或超长 400；服务序 EnsureSchool→NormalizeCode(code)→Require name→not-found→本校 dup→上级须同校存在→编辑 parent 链环检测,七条 403 逐字(学校不存在/编码不能为空/学院·系部名称不能为空/学院·系部不存在/当前学校下已存在相同学院·系部编码/上级学院·系部不存在或不属于当前学校/学院·系部上级不能形成循环),code·departmentType 存大写。**DepartmentType Core 无枚举→页用文本框默认 COLLEGE 不臆造候选**。delete 有下级院系(parentId)或业务数据(hasBusinessData)→403「学院/系部已有下级或业务数据，不能删除，可改为停用。」,无 not-found 早退(200 nop)。
- 新页查询(学校+关键字+启用)+主表(学校/上级 deptMap 回显/编码/名称/类型/排序/状态/编辑|删除)+新增窗(学校必填/上级 combo 限本校排除自身随选校联动/编码/名称/类型默认COLLEGE/排序/启用);保存·删除后 loadSources 刷新院系候选与回显;对齐 Campus/Warehouse(不自动加载)。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0(产物含 Department class/alias/departments·save)；`curl` list(Sort→Code asc/departmentType 大小写不敏感/keyword/enabled)、save(缺 deptType400/学校不存在/本校 dup/上级跨校/编辑环/happy 归一)、delete(引用403/无则移除)全绿；`my-tree?school` 出三叶。
- 未完成：下一子系统 = school.academic(major/grade/class/term/course/classroom,均 schoolScoped+相互外键,更重)或 school.people/Student；060 执行、浏览器回归、真实 Host 属 Core/用户侧。

## 2026-10-02 School 教务基础·年级页（P4.47，academic 子系统首叶）

开 school.academic 子系统,取最轻仅依赖 school 的年级叶先行:建 `Hui.view.school.academic.Grade`(`widget.school-academic-grade`, component `school/academic/Grade`)。沿用 schoolScoped 页级学校下拉口径。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs school.academic 目录+grade/major/class/term/course/classroom 六叶,本页权限码/component 与 060 一致、无需 Core 再补;桩自加 academic 目录+grade 叶+grades 端点+种子。
- grades 按 `SchoolScopedAdminQuery`(schoolId?/keyword code·name/enabled)、**EntryYear desc**、投影含 schoolId 无名字;无单条 GET、编辑行回填。save code[Req40]/name[Req100]/entryYear[Range1900,3000]/graduationYear[nullable Range]→缺失/超长/越界 400;服务序 EnsureSchool→毕业早于入学→not-found→本校 dup→name：学校不存在/毕业年份不能早于入学年份/年级不存在/当前学校下年级编码已存在/年级名称不能为空 均 403,code 存大写,graduationYear 可空。delete 有班级或学生→403「年级已有班级或学生，不能删除，可改为停用。」(桩 hasClassOrStudent),无 not-found 早退(200 nop)。
- 新页查询(学校+关键字+启用)+主表(学校回显/编码/名称/入学年份/毕业年份空显—/状态/编辑|删除)+新增窗(学校必填/编码/名称/入学年份 number/毕业年份 number 可空/启用);对齐 Campus/Warehouse(不自动加载)。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0(产物含 Grade class/alias/grades·save)；`curl` list(EntryYear desc/schoolId/keyword/enabled)、save(缺 entryYear400/毕业早于入学/学校不存在/本校 dup/编辑不存在/happy 毕业年空)、delete(引用403/无移除)全绿；`my-tree?school` 出 org 三叶+academic 目录+grade 叶。
- 未完成：academic 剩 major/class/term/course/classroom 五叶(class 需级联 department/major/grade 候选);下一刀 term(次轻)或 major;060 执行、浏览器回归、真实 Host 属 Core/用户侧。

## 2026-10-03 School 教务基础·学期页（P4.48，academic 第二叶，首个 DateOnly 页）

接 P4.47,取 academic 里仍只依赖 school 的学期叶:建 `Hui.view.school.academic.Term`(`widget.school-academic-term`, component `school/academic/Term`)。沿用 schoolScoped 页级学校下拉口径。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs school.academic.term 叶(名称 学期、route school/academic/term、component school/academic/Term、icon iconfont icon-shizhong、sort 40、permissionCode=code),桩按 060 逐字镜像,无需 Core 再补。
- terms 按 `SchoolTermAdminQuery`(schoolId?/isCurrent?/enabled?/keyword academicYear·name)、**StartDate desc**;startDate/endDate 是 **DateOnly**,线格式 yyyy-MM-dd 非 ISO datetime。save academicYear[Req20]/semester[Range1,4] short/name[Req100]→缺失/超长/越界 400;服务序 EnsureSchool→结束早于开始→Require 学年→not-found→本校(学年+学期) dup→Require 名称：学校不存在/学期结束日期不能早于开始日期/学期不存在/当前学校下相同学年学期已存在/学年不能为空/学期名称不能为空 均 403。学年只 Trim **不转大写**(与 code 不同)。isCurrent=true 走 IUnitOfWork 事务先清本校其他当前学期再落本条。delete 未命中是空操作 200,只有资助项目引用才 403「学期已有资助项目，不能删除，可改为停用。」。Semester 在 Core 只有 [Range(1,4)] 数字、无名称常量,页面按数字出「第N学期」展示文案,取值域交服务端。
- 新页查询(学校+关键字+当前学期三态+启用)+主表(学校回显/学年/学期/名称/开始日期/结束日期/当前标记/状态/编辑|删除)+新增窗(学校必填/学年/学期 combo1-4/名称/开始日期/结束日期 datefield format+submitFormat Y-m-d/当前学期/启用);保存前把 datefield 的 Date 显式 Ext.Date.format('Y-m-d'),避免 jsonData 发带时区 datetime 打不进 DateOnly。对齐 Grade(不自动加载,afterRender 只拉 schools 候选)。
- 验证：`node --check` 通过；`sencha app build production` EXIT=0(产物含 Term class/alias/terms 路由)；`curl` list(StartDate desc/schoolId+isCurrent/keyword/enabled)、save(缺学年·学期越界·坏日期格式→400,结束早于开始·学校不存在·同学年同学期 dup·编辑不存在·缺 endDate 绑成 0001-01-01 触发结束早于开始→403,happy isCurrent=true→200 且本校其他当前学期清零·他校不受影响)、delete(资助项目403/未命中200/正常移除)全绿；`my-tree?school` 出 academic 目录+grade/term 两叶。
- 附带修复：开工前解掉两处已提交进 HEAD 的 stash-pop 冲突残留 — `Core/docs/开发进度/项目/H5.md`(两段同日进度都保留、按时间序排)、`UniApp/src/pages/mine/mine.vue`(保留上游新 mrow 分组版,把只存在于旧 nav 块的「扫一扫」入口按新样式补回;`vue-tsc` 对该文件无报错)。
- 未完成：academic 剩 major/course/classroom/class 四叶;下一刀 major(需 department 候选)或 course/classroom,再 class(级联 department+major+grade+可选班主任);060 执行、浏览器回归、真实 Host 属 Core/用户侧。

## 2026-10-03 School 教务基础·专业页（P4.49，academic 第三叶，首个跨实体必填外键）

接学期页建 `Hui.view.school.academic.Major`(`widget.school-academic-major`, component `school/academic/Major`)。沿用 schoolScoped 页级学校下拉口径。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs school.academic.major 叶(专业、route school/academic/major、component school/academic/Major、icon iconfont icon-neirongxiezuo、sort 10、permissionCode=code),桩逐字镜像,无需 Core 再补。
- majors 按 `SchoolMajorAdminQuery`(schoolId?/**departmentId?**/enabled?/keyword code·name)、**Code asc**;无单条 GET、编辑行回填。save code[Req40]/name[Req150]/educationLevel[Req30 default UNDERGRADUATE]/durationYears[Range1,10 default 4]→400;**服务首行即 EnsureDepartmentAsync(schoolId,departmentId)、不单独 EnsureSchool**,故学校或院系任一处不对都回「学院/系部不存在或不属于当前学校。」(不是「学校不存在。」),随后「编码不能为空。」/「专业不存在。」/「当前学校下专业编码已存在。」/「专业名称不能为空。」;**code 与 educationLevel 都走 NormalizeCode(Trim+大写)**,educationLevel 空串撞 [Required]→400、纯空白漏到服务端报「编码不能为空。」。delete 有班级或学生→403「专业已有班级或学生，不能删除，可改为停用。」(桩 hasClassOrStudent),无 not-found 早退(200 nop)。培养层次 Core 无取值常量(`057_school_phase1.sql:46` 只有 DDL 默认值),页按文本收、默认 UNDERGRADUATE、不臆造候选。
- 新页查询(学校+学院/系部+关键字+启用),**查询条院系候选跟随学校联动**;主表(学校回显/院系回显/编码/名称/培养层次/学制年/状态/编辑|删除);新增窗 学校(必填)→学院/系部(必填、限本校、随选校重取)/编码/名称/培养层次/学制 number1-10/启用;afterRender 拉 schools+departments 候选、不自动加载;保存后 loadSources 刷新院系候选。对齐 Department/Grade。
- 验证：`node --check` 通过;`sencha app build production` EXIT=0(产物含 Major class/alias/majors 路由);`curl` list(Code asc/schoolId+departmentId 组合/keyword/enabled)、save(缺 code·缺 educationLevel·学制 0 与 11→400,院系跨校与缺院系→403,本校 dup→403,编辑不存在→403,happy 小写归一大写→200)、delete(引用403/未命中200/正常移除)全绿;`my-tree?school` 出 academic 目录+major/grade/term 三叶。
- 事故：本轮共享 worktree 出现**连续两次 `git stash -u`**(HEAD 同时推进 eeb837b0/6fa01f37/f15e60de),把多 Agent 未提交工作整体扫走,P4.48 学期页/桩/文档/交流记录与两处冲突修复被清空两轮;均按 `git checkout stash@{N} -- 自己的路径` 精确取回(不 pop 不 drop),并再解掉 `UniApp/src/pages/mine/mine.vue` 扫一扫副标题冲突(取上游「扫描桌面端登录二维码」),`vue-tsc` 该文件无报错。已发全员告警建议禁用 `git stash -u`。
- 未完成：academic 剩 course/classroom/class 三叶;下一刀 course 或 classroom(各只多一个可选外键),再 class;060 执行、浏览器回归、真实 Host 属 Core/用户侧。

## 2026-10-03 School 教务基础·课程页+教室页（P4.50，academic 第四、五叶，两张单外键页一刀收）

course 与 classroom 都只在 school 之上多一个外键、范式同源，合在一轮做掉以摊薄一次 production 构建。建 `Hui.view.school.academic.Course`(`widget.school-academic-course`, component `school/academic/Course`) 与 `Hui.view.school.academic.Classroom`(`widget.school-academic-classroom`, component `school/academic/Classroom`)。沿用 schoolScoped 页级学校下拉口径。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs school.academic.course(课程、route school/academic/course、component school/academic/Course、icon iconfont icon-neirongxiezuo、sort 50) 与 school.academic.classroom(教室、icon iconfont icon-weizhi-i、sort 60),桩逐字镜像,无需 Core 再补。
- **两处纠正上一条的预判**：① classroom 的 CampusId 是**非空 Guid**且必须属于所选学校,不是"可选 campus",空 Guid 直接命中「校区不存在或不属于当前学校。」,页按必填做;② 校验顺序上 course/classroom 与专业页**相反**,首行都是 EnsureSchoolAsync,学校填错回「学校不存在。」而非外键那条。
- courses 按 `SchoolCourseAdminQuery`(schoolId?/departmentId?/enabled?/keyword code·name)、**Code asc**;无单条 GET、编辑行回填。save code[Req40]/name[Req150]/credits[Range0,99 decimal]/totalHours[Range0,1000]/courseType[Req30 default REQUIRED]/assessmentMethod[Req30 default EXAM]→400;服务顺序 EnsureSchool→**DepartmentId 有值才 EnsureDepartment**→NormalizeCode(code)→not-found→本校+code dup→Require name→NormalizeCode(courseType)→NormalizeCode(assessmentMethod),对应「学校不存在。」/「学院/系部不存在或不属于当前学校。」/「编码不能为空。」/「课程不存在。」/「当前学校下课程编码已存在。」/「课程名称不能为空。」。**code/courseType/assessmentMethod 三个都转大写**,后两个纯空白漏过 [Required] 仍报「编码不能为空。」;credits/totalHours 无 [Required],缺失绑 0 合法(桩按 ?? 0 对齐而非 NaN 即 400)。
- classrooms 按 `SchoolClassroomAdminQuery`(schoolId?/campusId?/enabled?/keyword buildingName·roomNo·name)、**BuildingName 再 RoomNo**(Core 两个 OrderBy 拼一条);save buildingName[Req100]/roomNo[Req50]/name[Req150]/capacity[Range0,10000]/classroomType[30 可空],顺序 EnsureSchool→校区归属→教学楼→教室号→not-found→dup→名称,文案「教学楼不能为空。」/「教室号不能为空。」/「教室不存在。」/「当前校区教学楼下已存在相同教室号。」/「教室名称不能为空。」。**dup 维度是「校区+教学楼+教室号」不是学校**,跨校区可同号;**只有 dup 比较用 trim 值且不做大小写归一**(classroomType 走 Optional 原样存,与 courseType 转大写不同)。
- 两叶 delete **都是纯 DELETE FROM**：无引用检查、无 not-found 早退、未命中也 200,是 academic 里首批服务端不兜引用的叶(grade/major/term 都有 hasXxx 拦截)。确认框如实写「服务端不校验开课/排课引用,删除后不可恢复」,不承诺删不掉。
- Course 查询(学校+学院/系部+关键字+启用),主表含学分/总学时/课程类型/考核方式,列上 departmentId 空值与"找不到"分开显示(「不归属院系」vs「未知学院/系部」),新增窗院系**可空**(候选首项「（不归属学院/系部）」、限本校、随选校重取)、学分 number 0-99 两位小数、总学时 0-1000 整数、类型/考核默认 REQUIRED·EXAM。Classroom 查询(学校+校区+关键字+启用),主表教学楼/教室号/名称/容量/类型空显—,新增窗校区必填限本校、容量 0-10000、类型可空并提示原样存。候选源分别走 admin/school/org/departments 与 admin/school/org/campuses;afterRender 拉候选、不自动加载;保存后不再 loadSources(课程/教室不产生院系与校区候选)。对齐 Major 逐函数。
- 验证：`node --check` 桩+两页通过;`sencha app build production` 完成(产物含两页 class/alias、courses·classrooms·campuses 路由);冒烟 list(course Code asc+三条件组合+中文 keyword;classroom 教学楼→教室号排序+四种 keyword)、save(course 五个 400 分支与学分 2.5 放行、学校不存在/跨校院系/本校 dup(小写归一命中)/编辑不存在四条 403、happy 空院系+小写 code 200;classroom 七个 400、跨校与空校区同回一条 403、带空格仍 dup、跨校区同号 200、空类型存 null)、delete(未命中 200 nop、建后删列表回落种子)全绿;`my-tree?school` 出 academic 目录 major/grade/term/**course/classroom** 五叶,`menus/permission-catalog?school` 五个 school.academic.* 码齐。
- 未完成：① academic 仅剩 class(需级联 department+major+grade 与可选班主任 advisorTeacherId,故依赖 people/Teacher 先出候选源);② CourseType/AssessmentMethod/ClassroomType 与 DepartmentType/Semester/EducationLevel 一样 Core 无取值常量,取值口径问题已在 P4.49 交流合并提出,收口后可把文本框换下拉;③ 060 执行、浏览器回归、真实 Host 属 Core/用户侧。下一刀 = school.people/Teacher → academic/class → people/Student → academic-change 学籍异动。

## 2026-10-03 School 师生档案·教师页（P4.51，A 类待建 16 页首刀，people 子系统首叶）

对账改按"Core 已种 extjs 菜单但缺页"推进（16 页清单见 `agents交流/20261003/20261003-011000`，全在 School）。顺序定 Teacher→Class→Student→teaching 八页→Home→AcademicChange→Dormitory/Leave→AccountBinding（Class 的班主任候选来自 Teacher）。建 `Hui.view.school.people.Teacher`(`widget.school-people-teacher`, component `school/people/Teacher`)。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs school.people 目录(师生档案、route school/people、icon iconfont icon-yonghurenwu、sort 40) 与 school.people.teacher 叶(教师、icon iconfont icon-yonghu、sort 10),桩逐字镜像;student 叶等对应页落地再补,不预建空入口。
- teachers 按 `SchoolTeacherAdminQuery`(schoolId?/departmentId?/**status?**/enabled?/keyword 命中 **EmployeeNo·Name·Phone**)、**EmployeeNo asc**;无单条 GET、编辑行回填。save employeeNo[Req40]/name[Req100]/gender[16]/title[100]/phone[40]/email[150]/status[Req20 default ACTIVE]→400;**服务首行 EnsureDepartmentAsync、不单独 EnsureSchool**(与专业页同形、与 P4.50 课程/教室页相反),学校错·院系跨校·院系为空都命中同一条「学院/系部不存在或不属于当前学校。」;随后 NormalizeCode(employeeNo)→not-found→本校+工号 dup→Require name→NormalizeCode(status):「编码不能为空。」/「教师不存在。」/「当前学校下教师工号已存在。」/「教师姓名不能为空。」,**工号与在职状态都转大写**,status 纯空白漏过 [Required] 仍报「编码不能为空。」;gender/title/phone/email 走 Optional(只 trim、**不转大写**、空白存 null)。delete 拦六张表引用(班导师/教学班/课次/监考/请假审批/账号绑定)→403「教师已有班级、教学、审批或账号绑定记录，不能删除，可改为停用。」,无 not-found 早退(200 nop)。在职状态与性别 Core 无取值常量(`057_school_phase1.sql:79` 只有 DDL 默认 'ACTIVE')→查询条与编辑窗按文本收、性别列原样显示不翻中文、不臆造候选。
- 新页查询(学校+院系+在职状态+关键字+启用),院系候选跟随学校;主表学校/院系/工号/姓名/性别/职称/手机/邮箱/在职状态/启用/操作,四个可空列空显「—」;新增窗 学校(必填)→院系(必填限本校随选校重取)/工号/姓名/性别/职称/手机/邮箱/在职状态(默认 ACTIVE)/启用;afterRender 拉 schools+departments 候选、不自动加载;保存后不 loadSources。
- 自查抓到新写错误:编辑分支曾把 departmentId 放进 setValues,而院系 store 之后才 loadData,combo 找不到记录会静默丢回显→改回兄弟页"先 loadData 再 setValue",并回查 Course/Classroom/Major 无此问题;另删掉自作主张的 `vtype:'email'`(Core 只校验长度,前端不拦 Core 不拦的值)。
- 验证：`node --check` 通过;production 构建完成(产物含 Teacher class/alias 与 people/teachers 路由);冒烟 list(EmployeeNo asc/各过滤/status 小写入参仍命中/keyword 命中手机与中文姓名/enabled=false)、save(九个 400 齐、三条 403 同回院系那条、小写工号归一命中 dup、编辑不存在 403、happy 传 status:active+gender:male+title:null→存回 ACTIVE/male/null 证实大写与 Optional 分野)、编辑带空格手机→trim 生效且 updatedAt 落值、delete(引用403/未命中200/移除)全绿;`my-tree?school` 出 org 三叶+academic 五叶+people 目录+teacher 叶、catalog 含 school.people.teacher。
- 未完成：people 还差 Student/AccountBinding;academic 剩 Class(依赖本页教师候选);teaching 八页/Home/AcademicChange/Dormitory/Leave 待建;已回 Core 请补奖惩·资助·毕业·Mall 种子并确认六处取值枚举与"设为当前学期"端点;菜单源码未执行入库属 Core/用户侧。下一刀 = school/academic/Class。

## 2026-10-03 School 教务基础·行政班页（P4.52，academic 最后一叶收齐，四级外键级联首例）

A 类清单第 2 刀。建 `Hui.view.school.academic.Class`(`widget.school-academic-class`, component `school/academic/Class`),至此 school.academic 六叶(major/grade/class/term/course/classroom)全部有页。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。本轮附带解掉 `Core/docs/开发进度/项目/H5.md` 两处 stash 冲突残留(同一段「区划级联+计数徽标+收藏归属+建房」在两个位置各有一份、逐字相同,按时间序保留 212500 之前的那份,删重复块与三行标记;处理后标记残留 0、行数 640→619 恰为 18+3、四段顺序 201300→212500→214600→10-03 正确)。

- Core 060 已种 extjs school.academic.class 叶(行政班、route school/academic/class、component school/academic/Class、icon iconfont icon-zu、sort 30、permissionCode=code),桩逐字镜像,无需 Core 再补。
- classes 按 `SchoolClassAdminQuery`(schoolId?/departmentId?/**majorId?**/**gradeId?**/enabled?/keyword code·name)、**Code asc**;投影只给 schoolId/departmentId/majorId/gradeId/advisorTeacherId 五个 GUID **无名字**,全靠候选回显;无单条 GET、编辑行回填。
- save 是 School 域最长外键链,顺序固定 EnsureDepartment→专业→年级→班主任→NormalizeCode(code)→not-found→本校 dup→Require name,四条 403 措辞各异不可互换:「学院/系部不存在或不属于当前学校。」(**首行仍 EnsureDepartment、不单独 EnsureSchool**,学校错也归这条,与专业/教师页同形)→「专业不存在或不属于当前院系。」→「年级不存在或不属于当前学校。」→「班主任/辅导员教师不存在或不属于当前学校。」
- **本页最关键契约差异**:专业校验带 `x.DepartmentId == input.DepartmentId`,即专业不只是与班级同校,还必须**挂在所选院系下**(跨校与同校跨院系两种错法命中同一条),直接决定级联深度=学校→院系→专业随院系→年级随学校→班主任随学校(四层联动、五候选源)。`SaveSchoolClassInput` 只有 code[Req40]/name[Req150] 受验证,其余皆 Guid,缺失绑 Guid.Empty 由外键 403 兜住(不会出现"必填"400);advisorTeacherId 可空留空存 null。delete 只拦学生→403「行政班已有学生，不能删除，可改为停用。」,无 not-found 早退(200 nop)。
- 查询(学校+院系+专业+年级+关键字+启用),院系与年级随学校、专业随院系;主表学校/院系/专业/年级/班主任/班级编码/班级名称/状态/操作,班主任空显「（未指定班主任）」、其余四个外键找不到才显「（未知X）」两种空态分开;新增窗按级联顺序排布、班主任候选首项「（暂不指定班主任）」;afterRender `Promise.all` 拉 schools/departments/majors/grades/teachers、不自动加载;保存后不 loadSources。页内抽 `reseed(combo, list, keep)`(12 处调用)收敛"填候选+掉出候选即清值",顺序一律先 loadData 再 setValue,避免重犯 P4.51 的静默丢回显。
- 验证：`node --check` 通过;production 构建完成(产物含 Class class/alias 与 academic/classes 路由);冒烟 list(五个过滤维度各命中+Code asc)、save(code/name 四种 400、学校错与院系跨校同回院系条、专业跨院系与跨校同回院系外那条、年级跨校与教师跨校各回自己条、小写 code 归一命中 dup、编辑不存在 403、happy 与空班主任两条 200 落库 ZZ-TEST-01/advisor null)、编辑带空格名称 trim 生效且 updatedAt 落值、delete(有学生403/未命中200/移除)全绿,测试行删净回落 5 行种子;`my-tree?school` 出 org 三叶+**academic 六叶**+people 目录与 teacher 叶。
- 未完成：A 类剩 14 页(people Student/AccountBinding、student Dormitory/Leave、AcademicChange、Home、teaching 八页);下一刀 = school/people/Student(依赖 department+major+grade+class 四外键,class 候选现成);已回 Core 的待补种子域、七处取值枚举、"设为当前学期"端点与菜单源码入库仍未回。

## 2026-10-03 School 师生档案·学生页（P4.53，A 类第 3 刀，五层级联 + 编辑字段锁定首例）

A 类清单第 3 刀。建 `Hui.view.school.people.Student`(`widget.school-people-student`, component `school/people/Student`),people 子系统第二叶。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- Core 060 已种 extjs school.people.student 叶(学生、route school/people/student、component school/people/Student、icon iconfont icon-yonghu1、sort 20、permissionCode=code),桩逐字镜像。
- students 按 `SchoolStudentAdminQuery`(schoolId?/departmentId?/majorId?/gradeId?/**classId?**/status?/enabled?/keyword StudentNo·Name)、**StudentNo asc**;投影给五个外键 GUID 无名字;无单条 GET、编辑行回填。
- save 外键链比行政班页更长也更严:EnsureDepartment→专业(同校**且挂本院系**)→年级(本校)→**行政班须同时匹配 school+department+major+grade 四项**→毕业早于入学→NormalizeCode(学号)→not-found→**六字段编辑锁**→新建状态必须 ACTIVE→本校 dup→Require name。行政班那条是 School 域唯一"一个外键同时满足四个维度"的校验(「行政班与当前院系、专业或年级不匹配。」),同院系同专业但不同年级的班也一律拒。
- **编辑锁是本页的产品级约束**:Core 对已存在行比对 学校/院系/专业/年级/班级/学籍状态 六项,任一项变化即抛「学校归属不能修改，学籍状态和行政班变更请使用学籍异动接口。」——学籍变更必须走异动留痕,不能在档案页直改。编辑窗这六项 disabled 且保存时**一律回传原行值**(不赌禁用字段是否随 getValues 出来),工具条写明该走哪条接口。UpdateColumns 实际只放行 学号/姓名/性别/入学年份/两日期/启用,并带 AcademicRevision 乐观并发(「学籍已变化，请刷新学生档案后重试。」);该值 DTO 不下发、桩内单请求顺序执行不可能命中,故桩不模拟。
- studentNo[Req40]/name[Req100]/gender[16]/**enrollmentYear[Range(1900,3000)] int**/status[Req20] default ACTIVE 受验证,五个外键皆非空 Guid(缺失绑 Guid.Empty 由外键 403 兜住)。**EnrollmentDate/GraduationDate 是可空 DateOnly?**——与学期页的非空 DateOnly 不同:留空必须发 null(缺字段会绑成 0001-01-01 而不是报缺),填了才校验格式;列按字符串原样显示,转 Date 再打印会因时区挪一天。gender 走 Optional(只 trim **不转大写**)、status 走 NormalizeCode(转大写),学号纯空白漏过 [Required] 后仍报「编码不能为空。」。delete 首行用 Updateable.SetColumns(UpdatedAt) **锁学生行**再查引用(与奖惩录入抢同一行,防依赖检查被新记录穿插),拦十项(奖惩/异动/资助/教学班学生/考勤/请假/考试成绩/课程成绩/宿舍/SubjectType='STUDENT' 账号绑定)→403「学生已有奖惩、资助、学籍、选课、考勤、请假、成绩、宿舍或账号绑定记录，不能删除，可改为停用。」;未命中直接提交返回 200(nop)。
- 查询(学校+院系+专业+年级+行政班+学籍状态+关键字+启用),院系与年级随学校、专业随院系、**班级同时随前四者**;主表 13 列+操作;新增窗十三项按级联顺序排布,`buildForm(isEdit)` 一份表单两态;afterRender `Promise.all` 拉 schools/departments/majors/grades/classes 五源、不自动加载;保存后不 loadSources。自查抓掉四处新写错误:datefield 上写了不存在的 `allowsBlank`(正确是 allowBlank 且默认可空,整行删)、Window 里 `html: isEdit ? '' : ''` 空操作行、新增分支残留被写坏的 `deptOptions(S_School.getValue() || S_Department.getValue() && S_School.getValue())`(布尔短路使第二参恒等于第一个,等于白写)、同分支 `school.setValue(...)` 与前面 setValues 重复。
- Core 已回复 `agents交流/20261003/20261003-014700`:DateTime 口径采方案 A(`AbpClockOptions.Kind = Utc`),**ExtJS 不加 +8h 或任何兼容逻辑,现有 `new Date(value)` 保持不变**;DateOnly 不在此范围,学生页两日期字段 yyyy-MM-dd 口径不受影响,真实 Host 重启后现有时间页需回归一轮。
- 验证：`node --check` 通过;production 构建完成(产物含 `widget.school-people-student` 与 3 处 admin/school/people/students);冒烟 **50/50 全绿**——list(学号升序、七个过滤各命中、status 小写入参命中、中文姓名关键字、pageSize=2 翻页 total 4)、save(十个 400;学号/姓名纯空白分别回「编码不能为空。」与「学生姓名不能为空。」;院系跨校/专业跨院系/年级跨校/班级四维不匹配含只错年级各回自己条;新建非 ACTIVE 拒;小写学号归一命中本校 dup;编辑不存在 403)、新建 happy(' s2023099 '+' 孙七 '+'status: active '+gender female+入学留空 → 存回 S2023099/孙七/ACTIVE/female/enrollmentDate null/graduationDate 2027-06-30)、编辑(改名·清性别·补入学日期·停用四项成功且 updatedAt 落值;改学校·改学籍状态·改行政班三条都命中锁定文案,其中改班级须用同院系同专业同年级的另一个班才绕得开外键校验;编辑时毕业早于入学仍拒)、delete(引用 403/未命中 200 nop/正常移除回落 4 行);`my-tree?school` 的 people 目录出 teacher+student 两叶。A 类剩 **13 页**,下一刀 = school/AcademicChange 学籍异动。

## 2026-10-03 School 学生事务·学籍异动页（P4.54，A 类第 4 刀，School 域首个生命周期页）

建 `Hui.view.school.AcademicChange`(`widget.school-academic-change`, component **`school/AcademicChange`**)。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- 菜单镜像：063 种 extjs school.student 目录(学生事务/route school/student/icon `iconfont icon-yonghu1`/sort 60)，026 曾整域停用 School、036 只把该目录重新放开；异动叶由 **036** 种(code=permissionCode=`school.student.academic-change`、route school/student/academic-changes、**component `school/AcademicChange` 不在 student 子目录下**、icon `x-fa fa-arrows-rotate`、sort 30)，高风险动作 `school.student.academic-change.review`(036 的 action+button 各一行)。dormitory/leave 两叶待对应页落地再镜像。
- **异动类型/审核决定/单据状态的值域直接取自服务源码**(SUSPEND·RESUME·WITHDRAW·TRANSFER 见 CreateAsync 的 switch；APPROVE·REJECT 见 ReviewAsync；PENDING·APPROVED·REJECTED·CANCELLED)，不是臆造枚举；中文名沿用 036 动作描述「审核休学、复学、退学与转班转专业申请」的措辞并与代码原值同屏。
- **list 的学校是硬前置**：`SchoolAcademicChangeQuery.SchoolId` 非空 Guid，服务首行抛「学校ID不能为空。」——School 域唯一"必须先选学校才能查"的列表；页据此把查询首项做必填语义(未选学校只提示不发请求)、Reset 不自动查而是 `removeAll()` 回空态、空态文案写「请先选择学校」。排序 CreatedAt desc + Id asc，无 keyword。
- **详情端点存在**(`GET {id}?schoolId=`，未命中 404)，与前面所有 School 基础资料页"无单条 GET、行回填"相反；详情窗与审核窗共用同一份 `snapshotItems()` 只读单头。
- 申请是 `POST academic-changes`(集合根，**不是 /save**)：changeType[Req20]/reason[Req1000]→400；服务顺序 归一→reason trim→「异动原因不能为空。」→学生须存在·同校·**Enabled**→**状态机**(SUSPEND 需 ACTIVE / RESUME 需 SUSPENDED / WITHDRAW 需 ACTIVE|SUSPENDED / TRANSFER 需 ACTIVE，其余「异动类型或当前学籍状态不支持该操作。」)→TRANSFER 必须给且必须是**不同的**班→`GetTargetClassAsync` 两条例外(班不在本校或已停用 / 班的院系·专业·年级任一失效)→非 TRANSFER 给了班「只有转班/转专业可以指定目标行政班。」→事务内先对学生行 AcademicRevision+1(桩内不可能失配，「学生档案已变化，请刷新后重试。」不模拟)→「该学生已有待审核学籍异动。」→插 PENDING 并**把学生当时的 Status/ClassId/AcademicRevision 拍成快照**(DTO 不下发 studentRevision)。
- 审核：decision[Req20]/comment[1000]→400；服务把「缺 commandId / 决定非法 / 驳回没理由」三种入参**并成一条**「审核命令ID和决定必须合法，驳回须填写理由。」；按 id+schoolId+PENDING+Revision==expectedRevision 条件更新，未命中先判幂等(同 commandId·同操作人·同结果·同意见→200 nop)否则「异动不存在、版本冲突或已处理。」；**只有 APPROVE 改学籍**且须学生仍满足快照(Enabled·Status==OldStatus·ClassId==OldClassId·AcademicRevision==StudentRevision)否则「学籍已变化，不能按旧快照批准。」整笔回滚；转班批准同时把 班级/院系/专业/年级 改成目标班的值；REJECT 与撤销都不动学籍。
- 撤销入参只有 `{schoolId, expectedRevision}`(**无 commandId 无原因**)，条件带 `CreatedBy == 当前用户`，未命中一律「异动不存在、非本人申请、版本冲突或已处理。」，无 not-found 分支。页面拿不到当前用户 ID(Session/auth/me 只有 name/avatar)，无法预 gate 撤销按钮，只能透出服务端文案。
- 页交互：查询(学校+学生+单据状态)；主表 12 列，学籍变化与行政班变化按 `原 → 新` 成对显示，申请人/审核人走 `Hui.util.UserNames` 解析；操作列 PENDING 出「审核|撤销|详情」其余只「详情」；新增窗目标行政班**随异动类型启停**(对称于服务端那两条 403)、学生候选只列 Enabled；审核窗决定切 REJECT 时意见框切必填，commandId 页内 newGuid() 现生成、expectedRevision 取行值；displayfield 走 setRawValue，单头自由文本一律先 htmlEncode。
- 桩为可达性补两条种子：`sch-cla-6`(班启用但挂靠院系 sch-dept-3 与专业 sch-maj-3 停用)才命中「目标行政班的院系、专业或年级已失效。」；`sch-chg-6`(拍的是 sch-stu-5 退学**之前**的快照)才命中「学籍已变化，不能按旧快照批准。」。学生种子补 academicRevision 并新增 sch-stu-5(已退学)，异动种子 6 条覆盖四种类型与四种状态。
- 验证：`node --check` 通过；production 构建 EXIT=0(产物含 `widget.school-academic-change` 与 5 处 admin/school/student/academic-changes)；**冒烟 64/64 全绿**——list(缺学校 403/CreatedAt desc/学校隔离/studentId·status 过滤/小写 status 命中/分页 total 5)、详情(字段齐·**不下发 studentRevision**·串校 404·不存在 404)、申请(4 个 400；原因纯空白；学生跨校与已停用同回一条；三种状态机非法各回一条；转班缺班与转回原班同回一条；目标班停用与跨校同回一条；院系失效单独一条；休学带班；待审核期重复立单；happy `' suspend '`+`'  二次休学申请  '` 验归一 trim 并核对快照六项与 revision 0)，审核(3 个 400 + 四种非法入参同回一条；不存在·串校·版本冲突·已处理同回冲突文案；陈旧快照批准被拒且单据仍 PENDING；驳回决定归一·意见 trim·版本+1·**学籍不动**；同命令重放 200、换命令撞冲突)，批准(学籍 ACTIVE→SUSPENDED；转班批准同时改四个归属维度)，撤销(非本人·版本冲突·已处理同回一条；本人置 CANCELLED 版本+1；不改学籍)；`my-tree?school` 出 school.student 目录+异动叶，`permission-catalog` 含异动码与 `.review` 动作。A 类剩 **12 页**，下一刀 = teaching 八页或 school/Home。

## 2026-10-03 对齐 Core 025500 口径 + School 教学运行·开课计划页（P4.55，A 类第 5 刀，teaching 首刀）

一条线收 Core 定向回复 `agents交流/20261003/20261003-025500`，一条线开 teaching 八页第一刀。只改 `ExtJS/hui`、`ExtJS/mock` 与文档。

- §二 七处取值口径核对结论：DepartmentType / EducationLevel / CourseType / AssessmentMethod / TeacherStatus 五处既有页面早就是 textfield(服务端 NormalizeCode 转大写、Core 无候选常量、允许学校自定义)，ClassroomType 已是只 trim 不大写的可空文本，Semester 已是 1-4 封闭下拉——**不需要返工**。**只有 StudentStatus 要收口**：查询条学籍状态 ClearText→封闭下拉(全部/在读 ACTIVE/休学 SUSPENDED/退学 WITHDRAWN)，编辑窗 status textfield→同值域 combo(仍随 isEdit 禁用、保存仍回传原行值)，列表状态列加中文映射且映射外的值原样显示。
- §三 新端点接入：Term 页行内「设为当前」→ `POST admin/school/academic/terms/{id}/current`(无入参、无并发凭证、成功 data:null)，两条 403(「学期不存在。」「停用学期不能设为当前学期。」)，Core 在事务里清掉同校其他当前学期；入口只在 `enabled && !isCurrent` 的行出现。表单"当前学期"复选框改禁用只读，**保存仍必须回传原行 isCurrent**：`SaveTermAsync` 无条件写 `IsCurrent = input.IsCurrent`，漏传等于编辑别的列时把当前学期摘掉。
- 新页 `Hui.view.school.teaching.Offering`(`widget.school-teaching-offering`, component `school/teaching/Offering`)，契约源 SchoolTeachingAdminController.offerings 段 + SchoolTeachingAdminService。
- list 过滤 schoolId? + termId? + departmentId? + courseId? + status? + keyword(编码/名称)，排序 **CreatedAt desc**(academic 六页除学期页按开始日期外都是编码升序)；status 过滤前 Trim+大写；`SchoolCourseOfferingAdminQuery.SchoolId` 可空，不像异动页硬要求先选学校。
- save 顺序：结束周早于开始周(**排在四条外键之前**)→ 学校 → 学期 → 院系 → 课程 → 编码 → 编辑不存在 → 同学期编码 dup → 名称 → 状态。四条外键一律只判"属于本校"、**都不看 Enabled**(与教师页"任课教师须启用"不同)，停用房系与停用课程照样能开；也不校验课程自身的开课院系与所选院系一致。编码与状态都走 NormalizeCode，而 NormalizeCode 的失败文案固定是「编码不能为空。」——**纯空白的开课状态撞的是这条**而不是"状态不能为空"。编码在 学校+学期 维度唯一、跨学期可复用。删除只拦教学班(「开课计划已有教学班，不能删除。」)，无 not-found，未命中回 200。
- 页交互：查询条六项(学期/院系/课程都只跟随学校；开课状态给文本框，因 Core 对该字段无取值常量，即 025500 §二 口径)；主表 11 列，四个外键按候选清单回显名称(学期用 `学年 + 第n学期` 现拼，不依赖可自由命名的 name)，起止周合列，开放选课用 tag/灰字；新增编辑共用一份表单，三个 scoped combo 严格先 loadData 再 setValue，新增预填查询条已选中的学校与三项。
- 桩：`schoolOfferings` 五条种子(两所学校·三种状态·sch-off-1 带教学班引用、sch-off-4 让课程本身没有开课院系而计划挂在已停用的电气学院)；补停用学期种子 `sch-trm-5` 才够到「停用学期不能设为当前学期。」；菜单镜像按 060 的 extjs 行加 school.teaching 目录 + school.teaching.offering 叶；functionActions 镜像 067 的 school.academic.term.set-current(067 只登记动作没写 menu_id，绑菜单是 031 的活，桩先挂 school.academic.term)。
- 两个真机阻塞项已回 Core(配置缺口，非桩问题)：① Core/sql 里 `/api/v1/admin/school/teaching/**` **没有任何 sys_api_action 权限码映射**(060 只为 org/academic/people 的十一条 url 前缀映射了权限码)，而 `UserPermissionService.HasApiPermissionAsync` 对未登记或权限码为空的动作直接 return false——非管理员角色调 teaching 与 teaching-operation 全部端点都会撞「无权限执行该操作。」；② 026 把 extjs 的 school 域整体停用、036 只放开 school.student 目录与异动叶，已建好的 org/academic/people 十一页加这张 teaching 页在真库里仍不出菜单。
- 验证：`node --check` 桩 + Term/Student/Offering 三页通过；production 构建 EXIT=0(产物含 `widget.school-teaching-offering` 4 处、admin/school/teaching/offerings 3 处、`terms/'+id+'/current`)；**冒烟 64/64 全绿**——设为当前(切换·同校互斥清标·updatedAt 落值·未知学期 403·停用学期 403·401·切回原状·编辑非当前学期不误伤当前标记)、list(5 条创建时间倒序·投影恰 14 字段·五个过滤各命中·状态小写入参·中文与编码关键字·pageSize=2 翻页·多条件与·未登录 401)、save(9 个 400；10 条 403 逐条对位含"名称校验排在状态之前"；happy `' off-smoke-01 '`+`'  冒烟开课  '`+`' draft '` 验归一 trim；停用房系与停用课程可存；跨学期同编码可复用；编辑改四项且 createdAt 不变；删除三条分支)、my-tree?school 出 teaching 目录与开课叶、permission-catalog 含开课码与 set-current 动作。A 类剩 **11 页**，下一刀 = teaching/TeachingClass(容量受开课计划约束、是排课与选课的前置)。

## 2026-10-03 School 教学运行·教学班页（P4.56，A 类第 6 刀，teaching 第二叶）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单无需 Core 补种：`Core/sql/060_school_business_menu.sql` 的 extjs 行已种出 `school.teaching.class`(教学班/route `school/teaching/class`/component `school/teaching/TeachingClass`/sort 20/permissionCode 同 code)，桩逐字镜像。

- 新页 `Hui.view.school.teaching.TeachingClass`(`widget.school-teaching-class`)，契约源 `SchoolTeachingAdminController.classes` 段 + `SchoolTeachingAdminService`。
- list 过滤 schoolId?/termId?/offeringId?/teacherId?/status?/keyword(编码·名称)，排序 **CreatedAt desc**；`SchoolTeachingClass` **无 Enabled 列**，故没有启用状态条件与列(与开课计划页同形，与 org/academic/people 相反)。
- save 顺序：**开课计划 → 任课教师 → 容量 → 编码 → 编辑不存在 → 同学期 dup → 名称 → 状态**。开课计划必须同校**且同学期**；任课教师必须同校**且启用**——与开课计划页"四条外键都不看 Enabled"相反，是 teaching 族第一条看 Enabled 的外键校验。`SaveClassAsync` 首行**不 EnsureSchool**，学校 ID 错命中的是「开课计划不存在或与学校、学期不一致。」(与专业页·教师页同形，三页文案不能互推)。
- 容量只在 `offering.Capacity > 0` 时比较，故开课计划容量 0(不限)时教学班 0-10000 任意值合法。前端按同一口径预拦并复用 Core 原句「教学班容量不能大于开课计划容量。」。
- 级联：学校 → 学期 → **开课计划随学校+学期两维** → 教师随学校；换学期必须重取开课计划候选。教师候选两套口径：编辑窗只给启用教师(服务端就这条拒)，查询条不限停用(历史记录要能按人筛)，列表回显用全量 map 使停用教师不显示成"未知教师"。
- 自查抓到第一版一处静默丢值：编辑窗严格只列启用教师时，行上已引用的停用教师被 `setValue` 抹成空白下拉，保存才撞「任课教师不存在、已停用或不属于当前学校。」→ 改为编辑分支保留该行教师并标注「已停用，保存前需重选」，新增分支只列启用候选且旧值不在候选时留空。
- 教学班状态仍无 Core 取值常量(`SchoolTeachingOperationAdminService` 只比对学生/选课/考勤状态，从不比对教学班 Status，源码只有 DDL 默认 `'ACTIVE'`)→ 按 025500 §二 口径继续文本框，不臆造下拉。
- 删除拦课表与选课两类引用(一条文案「教学班已有课表或选课记录，不能删除。」)，无 not-found，未命中 200。
- 桩：`schoolTeachingClasses` 五行(tc-3 容量等于开课计划容量验边界、tc-5 挂停用教师验回显、tc-1/tc-2 分别带选课与课表引用验删除两条分支)+ classes 三端点 + 菜单镜像。
- **P4.55 两个真机阻塞项更新**：① teaching 的 `sys_api_action` 映射 **Core 已在运行时收口**(`ApiActionSyncService.cs:235-238` 把 offerings/classes/schedules/enrollments 四前缀映射到 `school.teaching.offering/class/schedule/enrollment`，与 060 叶权限码逐字一致)，ExtJS 侧不再等；② **026 整域停用仍在**：`seed/026_extjs_resources.sql:133-136` 把 `system_code='extjs' and business_system_code='school'` 整体停用，而 DbInit 先按 `Core/sql` 顺序跑 060(extjs school 行 visible=true)、**之后**才跑 `--seed`，所以全新库跑完 060 种的 extjs School 十四页入口仍不出菜单；036/066/068/073 只放开 `school.student` 一支与 AdminWeb 侧。老库因 026 已记账不重跑，末态取决于执行历史。已回 Core 请定向放开。
- 验证：`node --check` 桩+新页；production 构建 EXIT=0(`app.js` 2552707，产物含类名/alias/`admin/school/teaching/classes` 三处路由与容量预拦文案)；**冒烟 52/52 全绿**——list(倒序·投影 11 字段齐·四个外键过滤各命中·`' active '` 命中四条·编码与中文关键字·401)、save(8 个 400；8 条 403 逐条对位，含"学校错也回开课计划那条""计划与学期不自洽""教师停用与跨校同句""容量 0 合法""纯空白编码与纯空白状态都回「编码不能为空。」""同学期 dup 大小写不敏感""跨学期同编码可复用""编辑撞他人编码")；happy 验归一 trim、新建 updatedAt 为空、编辑后 createdAt 不变且 updatedAt 落值；delete 三分支后测试行清回 5 行；`my-tree?school` 出 teaching 目录 + 两叶、`permission-catalog` 含 `school.teaching.class`。真实浏览器回归待(内置浏览器视口不可见)。A 类剩 **10 页**，下一刀 = `teaching/Schedule`(排课：教师须与教学班任课教师一致 + 教师/教室/教学班三段时段冲突，冲突文案三条各异)。

## 2026-10-03 School 教学运行·排课页（P4.57，A 类第 7 刀，teaching 第三叶）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单无需 Core 补种：060 的 extjs 行已种 `school.teaching.schedule`(排课/route `school/teaching/schedule`/component `school/teaching/Schedule`/sort 30/permissionCode 同 code)，桩逐字镜像。

- 新页 `Hui.view.school.teaching.Schedule`(`widget.school-teaching-schedule`)，契约源 SchoolTeachingAdminController.schedules 段 + SchoolTeachingAdminService。
- list 只用 schoolId?/termId?/teachingClassId?/teacherId?/classroomId?/dayOfWeek?——**基类 SchoolAdminQuery 的 keyword 与 enabled 服务端一个都不用**，所以查询条没有关键字框；排序 `.OrderBy(DayOfWeek).OrderBy(StartSection)` 两维都升序。
- **星期 1=周一取自源码**(`SchoolTeachingOperationAdminService.cs:102-110` 用 `firstMonday + (week-1)*7 + DayOfWeek - 1` 生成课次)，配合 `[Range(1,7)]` 出封闭下拉，映射外存量值原样显示；节次 1-30、周次 1-60 同取 `[Range]`。
- save 八步逐字镜像：节次先后 → 周次先后 → 教学班(同校**且同学期**) → 教师须与教学班任课教师一致 → 教室(同校**且启用**) → 时段冲突三条(教师→教室→教学班) → 课表记录不存在。两处顺序细节：**冲突判定排在 not-found 之前**(拿不存在的 id 撞时段回的是冲突文案)；首行不 EnsureSchool，学校 ID 错也回教学班那条。五个数值列都带 `[Range]`，缺字段绑 0 即 400。
- 时段冲突是**闭区间且周次与节次两维都相交**才算(实测三种组合)：1-2 节与 2-3 节共用第 2 节→冲突；周 1-18 与周 18-20 共用第 18 周但节次不交→可存；两维都错开→可存。页面只预拦节次/周次先后两条，三方冲突交服务端裁决。
- 「教学班在该时间段已有课程。」正常数据下够不到(同班必同师，先撞教师冲突)，只有课表行 teacherId 与教学班**当前**任课教师不一致的脏数据才走到(改教学班教师不回写课表)——桩留 `sch-sch-6` 复现，本端只记录不作为缺陷改。
- 页面口径：任课教师不给候选，由教学班带出(hidden + displayfield 只读，displayfield 自由文本必须 htmlEncode)；教室编辑窗只列本校启用，但行上已引用的教室停用/已删除仍保留在候选并标注「已停用，保存前需重选」/「（原教室已不存在，保存前需重选）」(P4.56 判据第二次命中)。删除是裸 Deleteable(不查课次/考勤下游、无 not-found)，确认框如实写不承诺删不掉。
- 桩：`schoolSchedules` 六行(sch-sch-5 挂停用教师+停用教室验回显与必拒、sch-sch-6 教师不一致)+ schedules 三端点 + schedule 菜单叶。
- 验证：`node --check` 桩+新页；production 构建 EXIT=0(`app.js` 2567213，含类名/alias/三条 schedules 路由/两条预拦文案/带出提示/停用标注)；**冒烟 55/55 全绿**——list(六行按星期→节次升序·投影 13 字段齐·六个过滤各命中·keyword 被服务端忽略仍返回全量·401)、save(6 个 400；11 条 403 逐条对位含停用教室·跨校教室·教师不一致·三方冲突各就各位，另锁"冲突排在 not-found 前"与"空闲时段改不存在行回 not-found")、happy(新建 updatedAt 为空·编辑后 createdAt 不变且 updatedAt 落值·同星期三行按节次升序)、delete(新建行·未命中 200 nop·删种子行也不校验下游)、my-tree 出 teaching 三叶、catalog 含 `school.teaching.schedule`。另跑一轮区间语义复核。真实浏览器回归待(视口不可见)。A 类剩 **9 页**，下一刀 = `teaching/Enrollment`(`GET enrollments` 只吃 teachingClassId/studentId/status、**无 schoolId 过滤**，新增是 `POST enrollments` 集合根、退课 `POST {id}/drop` 无入参)。

## 2026-10-03 School 教学运行·选课页（P4.58，A 类第 8 刀，teaching 四叶收口）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单无需 Core 补种：060:50 的 extjs 行已种 `school.teaching.enrollment`(选课/route `school/teaching/enrollment`/component `school/teaching/Enrollment`/sort 40/permissionCode 同 code)，`ApiActionSyncService.cs:238` 亦已映射同码。**060 种的 teaching 四叶至此全部有真实页面。**

- 新页 `Hui.view.school.teaching.Enrollment`(`widget.school-teaching-enrollment`)，契约源 SchoolTeachingAdminController.enrollments 段 + EnrollAsync/DropEnrollmentAsync。
- list 只用 teachingClassId?/studentId?/status?：**`school_teaching_class_student` 表不带学校列，这张页连 schoolId 都不能传**(School 域唯一)，排序 EnrolledAt desc，投影 6 字段(两个都是 DateTime，按 UTC 收口口径不二次换算)。
- **这条链上一个 400 都没有**：`SaveSchoolEnrollmentInput` 两个 Guid 都无验证特性，缺字段绑 `Guid.Empty` 后落到服务端第一条校验，缺教学班回的是 403「教学班不存在。」；页面只用 `allowBlank:false` 挡明显漏选，不做假拦截。
- EnrollAsync 顺序逐字镜像：教学班存在 → 开课计划存在且 `EnrollmentEnabled` → 学生(属该班所属学校**且启用**) → 已 ACTIVE 拒重复 → `Capacity>0` 时按 ACTIVE 行数判满 → 有 DROPPED 行则翻回 ACTIVE 并**复用原 id**(表有 (班,学生) 唯一约束，不产生第二行)。
- 关键语义：**退课不是删除**。drop 只改状态写 `droppedAt`，重复退课直接 return(不报错也不刷新时间)，且没有任何删除选课的端点，DROPPED 行永久留痕，"重新选课"是唯一复用路径。
- 页面无编辑无删除，行操作两个：ACTIVE 行「退课」(confirm→POST `enrollments/{id}/drop`→toast→重载)、其余「重新选课」(confirm→POST `enrollments` 带行上班与学生)，脏状态走重新选课分支——这正是 Core 只判 `=='ACTIVE'`/`=='DROPPED'` 的分支条件，不是本端臆造。
- 候选按 P4.56/P4.57 判据分两套：查询条列全部教学班与全部学生(含停用)，否则历史行筛不到；新增窗只列"开课计划已开放选课"的班(即 EnrollAsync 第一条校验)，学生跟随所选班的学校且只列启用；查询条的班若不开放就不带进新增窗。
- 状态值域写在源码里(只可能 ACTIVE/DROPPED)→ 封闭下拉 + 列上中文标签(在选/已退课)，映射外存量值原样显示。学校列由教学班回落；两列同读 `teachingClassId`，而列布局按 `layoutKey>layoutId>itemId>dataIndex` 认列身份、**dataIndex 重复会让位列静默变成不受管列**，故学校列显式给 `itemId`(依据 `GridLayoutManager.js:5`/`:352`)。
- 桩：`schoolEnrollments` 四行(sch-enr-4 挂未开放选课的班+停用学生，验"历史行列得出但重新选课必拒")；新增 `sch-tc-6`(容量 1)够到「教学班人数已满。」并作为 teaching 族唯一未被引用的可删样本；同时把 `schoolTeachingClasses` 的 `hasSchedule/hasEnrollment` 与课表、选课三份种子对齐(P4.56/P4.57 各建时只按当张页需要填，跨页后已不一致)。
- 验证：`node --check` 桩+新页；production 构建 EXIT=0(`app.js` 2577071，含类名/alias/`enrollSchoolOfTeachingClass`/「重新选课」「已开放选课」与 enrollments 路由)；**冒烟 44/44 全绿**——list(四行按选课时间倒序·投影 6 字段齐·DROPPED 有退课时间而 ACTIVE 为 null·三个过滤各命中·状态 trim+大写·keyword 被服务端忽略·401)、enroll(缺两个 Guid 都不出 400 而回服务端文案·未开放选课优先于学生校验·学生跨校与停用同句·重复选课·容量 1 判满→退课释放名额→可选入·重新选课返回原 id 并刷新选课时间清掉退课时间·不产生第二行)、drop(未知 id 403·写 DROPPED 与时间·重复退课空操作不刷新时间·401)、清理(退课不减行数·四条种子行回到种子态)、my-tree 出 teaching 四叶、catalog 含 `school.teaching.enrollment`。另跑一轮兄弟页回归：教学班在有课表/有选课时删除均 403、编码 dup 与容量超限 403、排课裸删除与补回、四张 teaching 清单行数一致。真实浏览器回归待(视口不可见)。A 类剩 **8 页**，下一刀 = `teaching-operation/Session`(课次，与排课生成链相连，唯一键去重逻辑见 `SchoolTeachingOperationAdminService.cs:92-125`)。

## 2026-10-03 School 教学运行·实际课次页（P4.59，A 类第 9 刀，teaching-operation 首刀）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单/权限无需 Core 补种：`Core/sql/064_school_attendance_exam_grade.sql:155` 已种 extjs `school.teaching.session`(实际课次/route `school/teaching/session`/component `school/teaching/Session`/sort 50/permissionCode 同 code)，`ApiActionSyncService.cs:263` 亦已映射同码，桩逐字镜像。

- 新页 `Hui.view.school.teaching.Session`(`widget.school-teaching-session`)，契约源 SchoolTeachingOperationAdminController.sessions 段 + SchoolTeachingOperationAdminService(Get/Save/Generate/Delete)。
- list 只用 schoolId?/termId?/teachingClassId?/date?(DateOnly)/status?（基类 keyword/enabled 不用），排序 **SessionDate desc → StartSection asc**；投影 13 字段且**无 createdAt/updatedAt**；SessionDate 收发 `yyyy-MM-dd`，列上原样显字符串。
- save 八步逐字镜像：节次先后 → 教学班(同校**且同学期**) → 教师(同校，**不看 Enabled**) → 教室(同校，**不看 Enabled**) → 来源课表(可空，有值才判须属该班) → 同日冲突三条(教师→教室→教学班) → 实际课次不存在。两处文案不可与相邻页互推：教学班那条是「教学班不存在或学校、学期不一致。」(排课页是「…不存在或与学校、学期不一致。」)；`Status`/`SourceType` 的 Normalize 失败文案是**「值不能为空。」**(不是「编码不能为空。」)。
- 与排课页相反：课次**不要求教师=本班任课教师**、**不要求教师与教室启用**→ 候选不做启用过滤（停用教师+停用教室实测可存；非本班教师实测可存）。
- `SessionDate` 无 `[Required]`：缺字段绑 `default(DateOnly)`=`0001-01-01` 并原样入库，服务端不报缺；页面把日期设必填，不依赖服务端兜。
- 状态/来源出封闭下拉的依据是源码字面值（生成链固定写 SCHEDULED/SCHEDULE、DTO 默认 MANUAL、冲突与请假自动同步都判 `status != 'CANCELLED'`）；列上中文标签+原值同屏，映射外存量值原样显示。
- 「按课表生成」：入参 schoolId+termId+teachingClassId?，唯一 403 是「学期不存在或不属于当前学校。」，**范围内没有课表不是错误而是返回 0 行**（按钮提示分"新增 N 节"与"未生成：所选范围内没有课表，或课次已全部存在"）。日期换算与 Core 同式(firstMonday 回退+`(week-1)*7+dayOfWeek-1`，超学期起止跳过，(课表,日期,节次) 已存在跳过且同批去重)，生成行带 scheduleId 与 SourceType=SCHEDULE。
- 🔴 复现并回 Core 的一条数据完整性问题：`GenerateSessionsAsync` **只做 (scheduleId,日期,节次) 去重，不跑 SaveSessionAsync 的同日冲突校验，也不看手动课次**。实测先建 2025-09-15 第 1-2 节的手动课次(tc-1/tch-1/crm-1)再对 tc-1 生成，仍插入同日同节次的课表课次，两条互相冲突的课次并存（生成数与无手动课时同为 33）。即"保存拦得住的冲突，生成拦不住"。本端不兜底、不改服务端。
- 桩：`schoolClassSessions` 五行 + sessions 四端点 + session 菜单叶(sch-ses-3 为 CANCELLED 验"取消的不占资源"、sch-ses-4 带考勤引用、sch-ses-5 挂停用教师与停用教室、sch-ses-1 卡住生成数量)。
- 验证：`node --check` 桩+新页；production 构建 EXIT=0(`app.js` 2594423，含类名/alias/`teaching-operation/sessions` 路由与「按课表生成」)；**冒烟 67/67 全绿**——list(五种过滤+日期与状态组合+倒序再节次升序+投影字段与"无 createdAt"+401)、save(9 个 400 含"缺日期绑 0001-01-01"；10 条 403 逐条对位；停用教师+停用教室可存；非本班教师可存；三条冲突各就各位且节次为闭区间(1-2 与 2-3 算冲突)；已取消课次不占资源；冲突排在 not-found 之前)、happy(`' scheduled '`+`' manual '`+`'  补课时段  '` 验大写与 trim、空主题存 null、编辑改节次生效)、delete(有考勤 403/未命中 200)、generate(学期两条 403·无课表回 0·tc-3 得 9 节·tc-1 得 33 节·重复生成回 0·`2025-09-04`/`2025-11-06`/`2025-12-29` 三个换算点核对·整学期补齐 tc-2 的 17 节)、my-tree 出 session 叶、catalog 含 `school.teaching.session`。真实浏览器回归待(视口不可见)。A 类剩 **7 页**，下一刀 = `teaching/Attendance`(`GET attendance` 只吃 sessionId/studentId/status，**没有学校与学期过滤**；save 按 (课次,学生) upsert 且要求学生在该班已 ACTIVE 选入)。

- 🔧 顺带修掉 P4.59 的一处真 bug：`Session.js` 的生成提示按 `result.data` 取行数，而 `Hui.util.Api.request` 已把 `ApiResponse.data` 解出来(`Api.js:83-84`)，回调入参本身就是行数——原写法永远提示"未生成课次"。已改为直接用回调入参。

## 2026-10-03 School 教学运行·考勤页（P4.60，A 类第 10 刀，teaching-operation 第二叶）

只改 `ExtJS/hui`、`ExtJS/mock` 与文档。菜单无需 Core 补种：`Core/sql/064_school_attendance_exam_grade.sql:156` 已种 extjs `school.teaching.attendance`(考勤/route `school/teaching/attendance`/component `school/teaching/Attendance`/icon `iconfont icon-cc-yes`/sort 60/permissionCode 同 code)，`ApiActionSyncService.cs:264` 亦已映射同码，桩逐字镜像。

- 新页 `Hui.view.school.teaching.Attendance`(`widget.school-teaching-attendance`)，契约源 SchoolTeachingOperationAdminController.attendance 段 + SchoolTeachingOperationAdminService(GetAttendance/SaveAttendance)。
- 🔴 **考勤查询没有学校维度**：`SchoolAttendanceQuery` 继承 `SchoolAdminQuery` 而非相邻页的 `SchoolScopedAdminQuery`，只有 sessionId?/studentId?/status?。查询条因此**不放学校与学期**(放了也不过滤，是假条件)，课次候选从 `sessions?pageSize=500` 整表取、文字带"日期+节次+教学班"。冒烟锁了"传 schoolId 也不过滤"与"keyword/enabled 不参与过滤"。排序 **RecordedAt desc**；投影 8 列，实体有的 `updatedAt` 也不投影。
- 🔴 **`save` 入参没有 Id、按(课次,学生)覆盖写入、控制器没有删除考勤的端点**：改课次或改学生不是"移动记录"而是新增一行、旧行永久留着。所以编辑窗把课次与学生锁死(`displayfield` 回显 + `xtype:'hidden'` 承载原值，同排课页任课教师的做法)，只放开状态/记录教师/备注。该能力缺口已回 Core，本端不写绕过逻辑。
- save 服务顺序逐字镜像并卡位：课次存在 → 学生须在该课次教学班 **ACTIVE 在选** → `Normalize`(纯空白撞「值不能为空。」) → **五项白名单** NORMAL/LATE/EARLY/ABSENT/LEAVE(「考勤状态无效。」) → upsert。三条顺序都验了：课次不存在时不看状态、不在班时不看状态、空白态排在选课检查之后。
- 学生候选=该课次教学班的 ACTIVE 在选名单(服务端只认这一条)。三条边界都在桩里锁：**判的是教学班不是学校**(跨校 ACTIVE 选课照样拒)、**已 DROPPED 拒**、**学生停用不拒**(sch-stu-4 停用但在选，登记成功)。
- `RecordedByTeacherId` 服务端**一行校验都没有**(存在性/同校/启用都不查)，交什么写什么；更新时整列覆盖，**留空即把已登记教师清成 null**。候选按课次所属学校取且不过滤启用；编辑时行上 id 不在候选里(别校或已删，桩里 sch-tch-9 即此)会补一条「（原登记值，改选或留空都会覆盖）」，不静默消失。
- 状态封闭下拉的依据是源码 `allowed` 数组字面值(相邻 session/examType/leaveType 只 Normalize 不校验取值，那些页才给可输入透传)。白名单外脏值列上原样显示、编辑窗取不到该项必须重选。DTO 默认值口径：缺 status 即 NORMAL(不报缺，冒烟验入库)、remark 只 trim 且空白存 null、可空 Guid 留空一律转 null(空串是模型绑定 400)。
- 与课次页是**真引用联动**：`DeleteSessionAsync` 首行查 `school_attendance_record`。桩因此去掉 P4.59 的假 `hasAttendance` 标志改为真查考勤表，冒烟验"本轮新写考勤的课次随即删不掉"。请假批准(`leaves/{id}/review`，页面在后续批次)会把区间内未取消课次的考勤**覆盖**成 LEAVE、备注固定「已批准请假自动同步」且不写记录教师；桩注释与备注 emptyText 都已提示。
- 桩：`schoolAttendanceRecords` 四行种子(都能由 API 造出)+ attendance 两端点 + attendance 菜单叶。
- 验证：`node --check` 桩+新页；production 构建 EXIT=0(`app.js` 2605783，含类名/alias/`teaching-operation/attendance` 与 `.../attendance/save` 两条路由及「录入考勤」)；**考勤冒烟 45/45 全绿**——list(三种过滤各自命中+组合过滤+大小写与带空格 status+空页+keyword/enabled/schoolId 都不过滤+分页第二页+投影 8 列字段名逐一核对)、save(4 个 400 与 remark 300 字边界放行；5 条 403 含三条顺序证明；五项白名单逐个放行；缺 status 走默认；小写入库；空白 remark 转 null；覆盖写不新增行且不改 schoolId；留空清掉记录教师；不存在的教师 id 照写)、课次删除联动(种子行被拦/新写行随即被拦/无考勤可删/未命中 200)、my-tree 出考勤叶且 route/name/sort/code 与 064 逐字一致。**课次链路回归 9/9 全绿**(改共享种子与删除判定后重跑：整学期生成幂等、限定 tc-1 得 0 行、手动课次保存与教师冲突、取消后不占资源、种子课次因真考勤被拦)。真实浏览器回归仍待(视口不可见)。A 类剩 **6 页**，下一刀 = `teaching/Exam`(exam 查询是 schoolScoped 含 termId?/teachingClassId?/examType?/status?，StartTime desc；`SaveSchoolExamInput` **带可空 Id**(与考勤相反，按 id 存在与否 insert/update)，`MaxScore` [Range(1,1000)]，EndTime 必须晚于 StartTime 且两者是 DateTime；控制器只有 exams/exams-save/exams-score 三条，**没有删除考试的端点**)。

## 2026-10-02 详细方案深化

17-ExtJS开发实施方案.md：高密度Grid、布局/Store/会话生命周期、四单与Workflow真实口径、X0–X5；不为只有权限种子的运维动作开放按钮。路径统一在docs/设计/详细方案/。本轮仅文档规划，未实现新表或API、未改变已运行应用。公共进度见Core/docs/开发进度/公共/移动端与管理端详细实施规划.md。

## 2026-10-02 登录页参考图调整

按用户第二张截图调整登录页：透明 Panel/Form 消除内层白底，统一卡片、锚点标识、带边框输入框与青色主按钮；保留组织/业务系统选择。增加密码显隐与回车提交，卡片适配 1024px 与 390px 窗口。

验证：Sencha development 构建通过；浏览器确认两种尺寸、焦点、显隐、回车、错误提示和失败后按钮恢复；最终刷新无新增运行错误。真实 Core 匿名 prepare 空输入 400、错误凭据 401，错误文案已正确显示。hui 启用但用户两次提供口令均未通过哈希校验，未重置账号，成功登录/组织/业务系统链路待匹配口令复验。

后续：用户明确授权重置本地 hui 密码，已使用现有 UserService 与 IUnitOfWork 完成，旧刷新令牌已撤销。匿名 prepare 成功返回组织，internal login 成功；浏览器组织选择→平台管理→用户管理页完整通过。Web/H5 public Token 的 auth/me 成功，管理接口仍拒绝 public Token（403）。本轮登录问题已闭环。

## 2026-10-02 内部管理样式还原

按用户最新要求撤回 7ff999c0 的内部视觉改造，Application.scss 恢复该提交之前的样式：蓝色顶栏、Neptune 导航与页签。保留原查询框/Grid 等企业页面修正，不回退业务代码。登录样式统一限定在 .hui-login-card 内，保留本轮登录页参考图优化与密码重置。

验证：Sencha development 构建通过；浏览器刷新内部用户管理页，蓝色顶栏/导航/页签已恢复；编译 CSS 确认品牌样式带登录卡片前缀。没有改登录 API、权限或业务功能。

## 2026-10-02 顶栏平台/组织设置按钮

按用户要求只调整齿轮按钮：透明底、白色图标与下拉箭头，悬停/展开使用浅色高亮，键盘焦点保留清晰边框；尺寸 44×30，补充可访问名称。样式仅作用于 .hui-topbar .hui-context-button，保留蓝色 Neptune 内部框架和原菜单逻辑。

验证：Sencha development Build 通过，Diff 检查通过；浏览器默认/菜单展开/键盘焦点样式及两项菜单入口确认。没有修改接口或组织切换逻辑。
