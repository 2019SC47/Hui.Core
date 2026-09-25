# ExtJS

ExtJS Classic 技术项目，验证现代企业后台实现与 Ext JS 7 → 8 升级差异。

开发任务见 `../docs/Agent任务-ExtJS.md`。

## 工程结构

Sencha Cmd 标准 workspace 布局：

```
ExtJS/
├─ workspace.json      # 工作区配置（注册框架与应用）
├─ ext/                # Ext JS 7.0.0.168 SDK（不入库，见下）
├─ mock/               # contract-stub.mjs：本地契约桩，按 Core 源码形状模拟 admin 接口（仅开发用）
├─ packages/
│  └─ _archive/theme-hui/  # 旧主题试验包，已移出 packages/ 归档（不参与构建）
└─ hui/                # Hui 应用（classic 工具包，namespace Hui）
   ├─ app/             # 应用代码：Application.js、view/、model/
   ├─ appconfig.js     # 环境配置（非构建产物，改动后刷新即生效，值均为假值示例）
   ├─ app.json / app.js / index.html / bootstrap.*
   └─ build.xml
```

参考项目为 `D:\Project\ERP_A\WEBAPP\ext7`（仅参考结构与 Cmd 用法，未复制业务代码）。

## 环境依赖

| 组件 | 版本 | 位置 |
|---|---|---|
| Sencha Cmd | 7.0.0.40 | `D:\Program Files\Sencha\Cmd\7.0.0.40`（自带 JRE） |
| Ext JS SDK | 7.0.0.168 | 复制自 `ERP_A\WEBAPP\ext7\ext`，Cmd 识别为 GPL 版 |

`ext/` 已列入 `.gitignore`，克隆后需重新放置一份同版本 SDK 到该目录，
或用 `sencha -sdk <SDK路径> generate workspace .` 重建。
`bootstrap.*`、`build/`、`.sencha/` 同为生成物，由 Cmd 自动重建。

## 运行与构建

在 `hui/` 目录下执行：

```bat
:: 开发模式（热重建 + 内置服务器，http://localhost:1841/hui/）
"D:\Program Files\Sencha\Cmd\7.0.0.40\sencha.exe" app watch

:: development / production 构建验证
"D:\Program Files\Sencha\Cmd\7.0.0.40\sencha.exe" app build development
"D:\Program Files\Sencha\Cmd\7.0.0.40\sencha.exe" app build production
```

> ⚠️ **改 `hui/app/Application.scss` 后 `app watch` 不会重编样式。** 它只检测到变化、重写
> `bootstrap.*` 就报 "Refresh complete in 1 sec"，`build/development/Hui/resources/Hui-all_*.css`
> 保持旧快照，页面看起来"改了没反应"。改 scss 必须重启 `app watch`（它启动时全量编一次 Sass）。
> `sencha ant sass` 只写 production 通道，对开发预览无效。

Core Host 没起时，用契约桩占住 5000 端口（数据在内存里，重启即恢复出厂样例）：

```bat
node ..\mock\contract-stub.mjs 5000
```

桩只实现 `Hui` 用到的接口，形状严格照 Core 源码：分页入参 `pageIndex/pageSize`、
返回 `{items,totalCount,pageIndex,pageSize}`、`save` 返回裸 GUID 字符串、`DELETE` 返回 204、
错误为 problem+json（`title/detail/traceId` + `X-Trace-Id` 响应头）。

## 当前范围

已完成：Cmd 标准工程、登录页
（`appconfig.js` 的 `auth.mode` 切换 mock/api）、`Hui.util.Api`（Bearer、problem+json 解析、
X-Trace-Id、401 踢回登录）、`Hui.util.Session`、后台骨架（north 顶栏 + west 菜单 + center
TabPanel + hash 路由）、Grid 演示页，以及两张管理样板页 `sys/User`、`sys/Org`。

目录：`app/view/{login,main,demo,sys,error}` 页面，`app/component/` 复用组件，
`app/util/{Api,Session}` 基础件。

样板页接口契约（Core System 模块）：

```
GET    {baseUrl}admin/system/users?pageIndex&pageSize&keyword&state → { items, totalCount, pageIndex, pageSize }
POST   {baseUrl}admin/system/users/save   body: 用户字段 + id(新增传 null) → 200 裸 GUID
DELETE {baseUrl}admin/system/users/{id}   → 204 空 body
GET    {baseUrl}admin/system/orgs         → 扁平 OrgDto[]（parentId 关联，Core 无树接口，前端组树）
POST   {baseUrl}admin/system/orgs/save    → 200 裸 GUID；DELETE /orgs/{id} 有下级时 400
```

mock 场景：`hui / 123456` 登录成功；密码 `401` 模拟会话过期；其余模拟凭据错误。

业务页写法（参照 `ERP_A/WEBAPP/Pages/Mw/**/query.js`，`sys/Org` 已按此收敛为单文件）：

- 一页一文件：页面根组件的 `initComponent` 内按 `//#region` 分区顺序写——数据加载 → 依赖候选 →
  表单/树/表格控件 → CRUD 普通函数 → 最后组装 `me.items`。
- 控件用 `Ext.create` 存进局部变量、事件与 handler 用闭包，不建 `ViewController` / `ViewModel` /
  `reference` / `lookupReference`；CRUD 直接叫 `loadData / add / edit / save / remove`。
- 公共层只保留 `Hui.util.Api`、`Hui.util.Session`、`PagingBar`、`ClearText`、`TreeExpandBar`，
  不造 `BasePage`、`StoreFactory`、`CrudMixin`、万能 QueryBuilder。
- TreeStore 能用 `proxy` 直连就用；Core 目前只给扁平 `parentId` 列表（无树端点），
  所以组织树保留"接口取平铺 + 前端组装"。
- `sys/User` 暂时仍是 `View + Controller` 两文件，是否一并收回单文件待定。

菜单契约（Core System 模块，已对齐）：

```
GET {baseUrl}admin/system/menus/my-tree?systemCode=extjs
  200: MenuTreeDto[] { id, parentId, systemCode, code, name, route, component, icon, sort, visible, enabled, children }
```

- `component` 是短路径（如 `sys/User`），前端映射为 `Hui.view.sys.User`；缺失组件进 404 视图并显示缺失名。
- `icon` 直接使用 Core 下发的 `x-fa fa-*` 类名。

登录契约（Core 内部平台两步登录，源码 `System.HttpApi/Controllers/InternalAuthController.cs`）：

```
POST {baseUrl}internal/auth/prepare   body: { account, password }
  200: { loginTicket, expiresAt, organizations: [ { employeeId, orgId, orgName, topDeptId, topDeptName, deptId, deptName } ] }
  401: 空 body（账号/密码错误、命中黑名单）；无员工身份等业务错误为 problem+json（400）
POST {baseUrl}internal/auth/login     body: { loginTicket, orgId }
  200: TokenDto { tokenType, accessToken, expiresIn, refreshToken, refreshTokenExpiresAt }（带 Platform=internal 与组织/部门声明）
  401: 票据无效或已过期（票据 5 分钟，登录成功即消耗）
POST {baseUrl}auth/refresh            body: { refreshToken } → TokenDto（保留组织上下文）
```

- `auth.mode='api'` 时 baseUrl 为 `http://localhost:5000/api/v1/`；
  Access Token 过期由 `Hui.util.Api` 自动用 Refresh Token 换新并重放一次，仍失败即清会话回登录页。
- `/api/v1/admin/**` 只接受 `Platform=internal` Token，普通 `auth/login` 的 public Token 会 403。
- 组织/部门名称 Token 里没有，登录成功时由前端把所选组织写入 `Hui.util.Session`，顶栏据此显示。
- api 模式需 Core Host 的 `Cors:Origins` 放行 `http://localhost:1841`。
- Core 暂无登出/撤销接口，前端"退出"仅清本地会话；暂无 `auth/me`，顶栏账号取登录输入值。

移植自 ESMS_CP 的组件（`app/component/`，均不引业务逻辑）：

| 组件 | 用途 | 注意点 |
|---|---|---|
| `Hui.component.PagingBar` | 中文分页栏 + 每页条数 | Ext 7 本地数据必须配 `pageSize` + `proxy:{type:'memory',enablePaging:true}` 才会按 `start/limit` 切片 |
| `Hui.component.ClearText` | 带清除图标的文本框 | trigger 图标类写在 `cls`；`handler` 首参是 field（ESMS 原写法在本项目静默失效） |
| `Hui.component.TreeExpandBar` | 树全部展开/折叠工具条 | 通过 `up('treepanel')` 定位，不依赖老项目的私有 API 链 |

主题基线：主应用直接使用 `theme-neptune`，与 ERP_A Ext7 保持同一 Classic 基底。
现代化只在 `Application.scss` 做薄层覆盖：顶部品牌色、紧凑间距、Tab、Grid、表单和状态色。
不再维护运行时换肤和大面积卡片化主题，避免主题层与页面层重复覆盖。
业务页按钮一律用 Neptune 原生 `default-toolbar`，不再挂 `hui-btn-primary / hui-btn-ghost`
这类自建按钮类（旧类已无定义，只会留下无法命中的空 `cls`）。

Ext JS 7 classic 实测结论（本轮踩坑，均已定位到源码）：

| 现象 | 结论 |
|---|---|
| 树选中不回填表单，且没有任何报错 | `selectionchange` 由 `Ext.selection.Model` 经 View、Panel 逐层转发，第二参是**记录数组**；写成 `selected.getId()` 会抛异常，又正好被外层 promise 的 `catch` 吞掉 |
| `form.setValues is not a function` | classic 的 `Ext.form.Panel` 只代理了 `getValues/isValid/reset/loadRecord`，**没有** `setValues`，要走 `form.getForm().setValues()` |
| 确认框按钮仍是 `Yes / No` | `Ext.Msg.btnYesText` 之类无效；词表是 `Ext.window.MessageBox.prototype.buttonText`，每次弹出前重新读取 |
| 列表请求失败看不到错误条 | Ext 7 的 `exception` 事件只由 **proxy** 抛出（签名 `(proxy, response, operation)`），`Ext.data.Store` 上没有；失败时 Store 仍会 `load`，须用 `successful` 判断后再清提示 |
| 改 hash / 前进后退不切页 | `Ext.util.History` 只抛 `change` 和 `ready`，**没有** `tokenchange` 事件 |
| 文本框 trigger 图标看不见 | trigger 不是 Button，图标类要写在 trigger 自身的 `cls`，`handler` 首参是 field |
| `textareafield` 报 removed in 5.0 | `rows` 已废弃，改用 `height` |
| 改了 scss 页面几乎没变化 | 九成是没重编（见"运行与构建"），不是选择器写错；先确认规则在不在 `Hui-all_*.css` 里 |
| 查询栏字段边框规则不命中 | 边框由 `.x-form-trigger-wrap` 承担（实测四边各 1px），不在 `input`/`bodyEl` 上；且 Toolbar 里字段的 UI 仍是 `default`，`.x-form-trigger-wrap-toolbar`、`.x-form-text-toolbar` 一类选择器永不命中 |
| 分页栏记录数停在"共 -" | `Ext.toolbar.TextItem.setText()` 只更新 DOM，不更新 `.text` 属性（调试要读 `el.dom.textContent`）；内存 store 在分页条绑定前就加载完，`afterRender` 里补一次 `updateBarInfo()` |
| 本地数据记录数取错 | `getTotalCount()` 是数据集全量且不随 `filterBy` 变化，`getCount()` 只有当页数 |
| 弹窗一点开就 `form.getForm is not a function` | `buildForm()` 返回的是配置对象，必须 `Ext.create(buildForm(...))` 才能调表单 API |
| datefield 存 ISO 抛 `toISOString is not a function` | `getValues()` 对 datefield 返回格式化字符串，要 Date 得用 `form.down('[name=x]').getValue()` |
| 页签关闭 × 偏上 | Neptune 给 `.x-tab-close-btn` 固定 `top:2px`；主工作区 tabpanel 没有专属 cls，选择器用 `.x-tab-bar-plain`（只有 `plain: true` 的 tabbar 命中），别再造死规则 |
| 输入框边框发糊、四边粗细不一 | 同一个 `.x-form-trigger-wrap` 上既写 `border: 1px` 又叠 `box-shadow: inset 0 0 0 1px`，两层 1px 在 1.5 倍缩放下成双线。边框只留一层，兜底阴影删掉 |
| Grid 表头底边怎么都加不上 | Ext 有 `.x-docked-top { border-bottom-width: 0 !important }`，`header-ct` 正是 docked-top，底边必须 `!important` 同级对抗；顶边不需要 |
| 只有某个框缺下边框，隔壁同样写法却正常 | 多半是亚像素落点：1.5 倍 DPR 下框顶部落在 130.5 设备像素，1px 边被抗锯齿摊到相邻两像素就"看不见"。让落点回到整数设备像素（这里给容器 `padding` 补 1px）即可，别去改边框颜色或加阴影。**注意 Ext 的 `padding` 配置会写成内联样式，CSS 类盖不住，必须改组件配置** |

未接入（后续阶段）：按钮级权限、列宽布局保存、角色/菜单/字典等待办页面。见 `docs/开发路线.md`。

登录页样式对齐 ERP_A `loginModern.html`（内网 8080 页）；
背景图 `hui/resources/images/login-bg.jpg` 复制自 ERP_A `images/LoginBackground2.jpg`，
属公司项目资产，对外展示前必须替换。

## Ext JS 8 阻塞说明

本机无 Ext JS 8 SDK 与 Cmd 8，8.x 为商业授权（需 Sencha 账号下载），暂无法接入。
升级到 8 的前置条件：Ext JS 8 SDK + 配套 Sencha Cmd + 有效授权。
到位后替换 `ext/` 并按 `sencha app build` 报错逐项适配，
7 与 8 的实际差异届时记录于此或独立文档。
