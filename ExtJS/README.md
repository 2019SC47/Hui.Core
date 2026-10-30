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
├─ _archive/theme-hui/ # 旧主题试验包，已从 packages/ 移出归档（不参与构建；packages/ 被 .gitignore 忽略）
└─ hui/                # Hui 应用（classic 工具包，namespace Hui）
   ├─ app/             # 应用代码：Application.js、view/、model/（编译期类，走 class manifest）
   ├─ app/Application.scss  # 全局薄层样式覆盖（改它必须重启 watch，见下）
   ├─ resources/pages/  # 运行期动态页：<名称>/query.js，菜单 component 写 dyn:<名称>
   ├─ resources/iconfont/  # 业务图标字体，副本来自仓库根 common/iconfont
   ├─ appconfig.js     # 环境配置（非构建产物，改动后刷新即生效，值均为假值示例）
   ├─ app.json / app.js / index.html / bootstrap.*
   └─ build.xml        # skip.slice=true：关掉 production 末段的图片 slicer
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

:: development / production 构建验证（产物在 ../build/<profile>/Hui/）
"D:\Program Files\Sencha\Cmd\7.0.0.40\sencha.exe" app build development
"D:\Program Files\Sencha\Cmd\7.0.0.40\sencha.exe" app build production
```

> production 末段的图片 slicer 会在 `slice-impl.xml:249` 抛 `ArrayIndexOutOfBoundsException:
> Coordinate out of bounds!`，已在 `hui/build.xml` 用 `<property name="skip.slice" value="true"/>` 关掉
> （`build-impl.xml:332-334`：这一步只为老浏览器产出非 CSS3 图片，Neptune + 现代浏览器用不到）。
> **Cmd 命令行不认 `-Dskip.slice=true`**（分别报 `Found extra positional argument` 和 `No such property`），
> 只能写在 build.xml 里。关掉后 development / production 各连跑两次都 EXIT=0。

`appconfig.js` 默认 `baseUrl = '/api/v1/'`（同源，正式部署由 Nginx 反代到 Core Host），**不默认指向本地契约桩**。
本地要连谁用地址栏参数选，一次即持久化到 `localStorage['pems.apiBase']`：

```text
?apiBase=core   → http://localhost:5000/api/v1/   （真实 Host）
?apiBase=stub   → http://localhost:5001/api/v1/   （本地契约桩）
?apiBase=http://host:port/api/v1/                 → 直接指定，同样持久化
```

> ⚠️ 构建产物里的 `appconfig.js` 会被 Closure 编译（前面多出 `$jscomp` 多态填充），
> 但 `window.AppConfig` 的逻辑原样保留 —— 核对生产配置要看编译后的尾部，不要按源文件行数比对。

> ⚠️ **改 `hui/app/Application.scss` 后 `app watch` 不会重编样式。** 它只检测到变化、重写
> `bootstrap.*` 就报 "Refresh complete in 1 sec"，`build/development/Hui/resources/Hui-all_*.css`
> 保持旧快照，页面看起来"改了没反应"。改 scss 必须重启 `app watch`（它启动时全量编一次 Sass）。
> `sencha ant sass` 只写 production 通道，对开发预览无效。

Core Host 没起或还没有可登录账号时，用契约桩做页面验证，**固定占 5001**（5000 留给真实 Host）：

```bat
node ..\mock\contract-stub.mjs 5001
```

> ⚠️ 桩的端口是命令行第一个参数，浏览器里要用 `?apiBase=stub`（或改 `localStorage['pems.apiBase']`）指过去。
> 不要为了省事把桩再起在 5000：`Hui.Core.HttpApi.Host` 绑 `127.0.0.1:5000`、桩绑 `0.0.0.0:5000`，
> Windows 允许这两条绑定共存，浏览器解析 `localhost` 命中谁不确定，实测里同一段操作会一会儿拿到桩的
> 中文 `msg`、一会儿拿到 Host 的"未登录或登录凭证无效。"，数据与错误码莫名切换就是这来的。
> `auth.mode='mock'` 才用 app 内置假数据，日常开发也直接跑桩，保持只有一条生产代码路径。

桩只实现 `Hui` 用到的接口，形状严格照 Core 源码：分页入参 `pageIndex/pageSize`；业务 JSON 统一
`{success,msg,code,data}` 包络（成功固定 `code:0`，分页对象放在 `data` 里，`save` 在 `data` 里回裸 GUID，
原先返回 204 的写操作在 Core 已是 **200 + `data:null`**）；失败保留真实 HTTP 状态码；`X-Trace-Id` 只在响应头。

失败 body 只有两种形状：

- **包络**：除下面 problem+json 之外的全部失败。`{success:false,msg,code,data:null}`，`code` 是稳定错误码
  （`1000001` 参数、`1000002` 资源不存在、`1200001` 无权限、`1300001` 业务规则未通过、`1100001` 未登录…）。
  两类例外要记住：`[Required]`、长度这类 MVC 模型校验的 `msg` 是固定的「请求参数错误。」，**不回显是哪个字段错**
  （Core 收口了 `InvalidModelStateResponseFactory`），具体文案只打到桩控制台；管理端详情 GET 未命中
  （Controller 的 `SuccessOrNotFound`）是 `404 + msg「资源不存在。」`，**不回显实体名**。
  Application / Domain 抛的 `UserFriendlyException` 现由 Core 的 `BusinessExceptionEnvelopeFilter`
  统一收成 `403 + code:1300001 + msg`，写操作时的「XX 不存在 / 已被引用」也走这一路，
  ABP 的 `{"error":{...}}` 与 `_AbpErrorFormat` 头已不再出现（桩同形，`failBiz()` 就是这条）。
- **problem+json**：个别用户端接口（如 `GET /api/v1/space/posts/{id}`）返回 404 + `detail`。ExtJS 只接
  `/api/v1/admin/**` 与 `auth/*`，实际碰不到；`buildError` 仍保留 `body.detail` 兜底框架级响应。

`Hui.util.Api.buildError` 的取值链因此是 `msg → title → detail`，**不要再加 `error.message` 分支**。

## 当前范围

已完成：Cmd 标准工程、登录页
（`appconfig.js` 的 `auth.mode` 切换 mock/api）、`Hui.util.Api`（Bearer、统一包络解包、
X-Trace-Id、401 踢回登录）、`Hui.util.Session`、后台骨架（north 顶栏 + west 菜单 + center
TabPanel + hash 路由）、Grid 演示页，三张管理样板页 `sys/User`、`sys/Role`、`sys/Org`，
以及运行期动态页机制（首张：`resources/pages/SysMenu/query.js` 菜单管理）。
外壳的**业务系统在登录时选，运行期不换**：登录页第 3 步列出该账号在当前组织下可进入的业务系统
（只有一个就跳过这步直接进），选定后把 `{code,name,homeMenuCode}` 写进 `pems:workspace:extjs:current`，
菜单树与列布局都按这一片取，顶栏业务系统 chip 显示它的 `name`。
账号前是一个 26px 圆形**头像位**：`auth/me` 给了 `avatar` 就渲染 `<img>`，没给（内部账号在 Core 就没头像）
退到 `iconfont icon-yonghu` 人形字形，不再是账号首字母。借的是老 ERP"顶栏图形统一走 iconfont"这条约定，
`Esms.Main.Web` 顶栏本身并没有头像元素。姓名同样取 `auth/me.name`，接口失败才回落登录输入的账号。
**没有静态首页占位页签了**：进主界面按当前业务系统的 `homeMenuCode` 解析首页，解析不到就退到该域
第一个可打开的叶子（按 `sort`），再没有就出"当前业务系统没有可用页面"的空工作区页、不报错也不跳到别的域；
解析出来的首页钉住不可关。这条退化**不是前端兜底，是 Core 认定的正式口径**（`Core/docs/API基础约定.md`），
Core 不会为了填 `homeMenuCode` 给 ExtJS 补种一套假的首页菜单。
菜单树在 `mapMenu` 里过滤死入口（叶子必须有 `component` 且命中 `dyn:` 或 `Hui.view.*` 已创建，
目录过滤空了跟着剔），被隐藏的项只 `console.warn` 一条清单，不在前端替 Core 兜底；
面包屑用完整路径（`内容治理/博客文章`），不再只有父级名。
**顶栏实时只能换组织**，形态照 ERP_A `WEBAPP/ext7/app/view/home/Index.js` 的顶栏：组织名是一个普通标签，
切换挂在旁边的**齿轮按钮原生下拉菜单**上（`xtype:'button'` + `menu` 配置，Ext 自带下箭头与 hover），
菜单里一项「切换组织」，其**子菜单在 `expand` 事件里填充**（ERP_A 是在 `afterrender` 填一次，
这里要跟着当前组织移动对勾，所以每次展开重填）。清单每次展开都实时问 `GET admin/system/orgs/mine`
（Core 让它复用登录 `prepare` 的同一套过滤，不会出现「登录看得到、切不到」），前端不再缓存组织清单，
`Hui.util.Session` 也就没有 `saveOrgs/getOrgs` 了；点中另一个组织直接 `POST admin/system/orgs/switch`
`{orgId}` **免密换 Token**，不弹口令框——Core 明确不复用 `loginTicket`、不要求重新输入口令，
旧 Access Token 到过期为止仍然有效，所以本地两个令牌整体覆盖即可。
换组织后**整套工作上下文重算**：清布局缓存 → 关掉所有页签 → 重拉该组织可进入的业务系统
（保留 / 自动切 / 弹窗选 / 无可用域四种分支）→ 并行重拉权限、菜单与 `auth/me` → 恢复路由或回解析出的首页。
`switch` 的失败只剩两类业务原因（本人没有该组织的员工身份 / 组织或部门已禁用），直接 `Ext.toast` 回显 Core 文案。

目录：`app/view/{login,main,demo,sys,content,video,podcast,error}` 页面，`app/component/` 复用组件，
`app/util/{Api,Session}` 基础件。

样板页接口契约（Core System 模块）：

```
GET    {baseUrl}admin/system/users?pageIndex&pageSize&keyword&state → { items, totalCount, pageIndex, pageSize }
POST   {baseUrl}admin/system/users/save   body: 用户字段 + id(新增传 null) → 200 裸 GUID
DELETE {baseUrl}admin/system/users/{id}   → 200 + data:null
GET    {baseUrl}admin/system/orgs         → 扁平 OrgDto[]（parentId 关联，Core 无树接口，前端组树）
POST   {baseUrl}admin/system/orgs/save    → 200 裸 GUID；DELETE /orgs/{id} 有下级时 403 业务异常
GET    {baseUrl}admin/system/orgs/mine    → InternalLoginOrgDto[]，本人可登录组织，与登录 prepare 同一套过滤
POST   {baseUrl}admin/system/orgs/switch  body { orgId } → 200 新 TokenDto（免密，不撤销旧 Access Token）
GET    {baseUrl}admin/system/roles        → RoleDto[]，**没有分页包装**，所以角色页走本地分页
GET    {baseUrl}admin/system/roles/fixed  → FixedRoleDto[]
GET    {baseUrl}admin/system/api-actions  → ApiActionDto[]，接口权限项台账页（`sys/ApiAction`）的数据源；
  角色页的权限候选**不再**从它去重拼，改走 `admin/system/menus/permission-catalog`（见下）
POST   {baseUrl}admin/system/roles/save   body: SaveRoleInput；含 fixedRoleIds[]/permCodes[]，**不传即清空**
  permCodes 是从权限目录树勾出来的扁平码：页面项与动作项都提交，只提交叶子会让页面从菜单树里整体消失
DELETE {baseUrl}admin/system/roles/{id}   → 200 + data:null
```

列布局（**Core 已落地 `GridLayoutService`，前端引擎/插件与契约桩已按同一契约逐字段核对过**，
诉求与核对结论见 `agents交流/20260926/20260926-010000-...列布局持久化接口诉求.md`、
`agents交流/20260926/20260926-121500-ExtJSAgent-回复-CoreAgent-列布局契约逐字段核对.md`）：

```
GET    {baseUrl}admin/system/grid-layouts/context?menuCode=&systemCode=&businessSystemCode=
  200: { isLayoutAdmin, layouts[], preferreds[], publicDefaults[], columnPerms[] }
       layouts[] = { gridKey, sceneKey, layoutCode, layoutName, scopeType('U'|'P'),
                     layoutJson, ownerUserId, isOwner }
       preferreds[] / publicDefaults[] = { gridKey, sceneKey, layoutCode }   // 默认指向行，不含 json
       columnPerms[] = { gridKey, sceneKey, roleId, columnId, canView, canEdit }  // 只回当前用户角色命中的行以及 `*` 行
POST   {baseUrl}admin/system/grid-layouts/layouts        body { menuCode, gridKey, sceneKey, layoutName, scopeType, layoutJson } → 200 裸 GUID
PUT    {baseUrl}admin/system/grid-layouts/layouts/{code} body { layoutJson?, layoutName? } → 200 + data:null（缺省字段不动，改名与改内容共用）
DELETE {baseUrl}admin/system/grid-layouts/layouts/{code} → 200 + data:null；不存在按业务异常返回 403
POST   {baseUrl}admin/system/grid-layouts/preferred      body { menuCode, gridKey, sceneKey, layoutCode } → 200 + data:null
DELETE {baseUrl}admin/system/grid-layouts/preferred?menuCode=&gridKey=&sceneKey= → 200 + data:null（幂等，"恢复系统默认"就是清指向）
POST   {baseUrl}admin/system/grid-layouts/public-default body { menuCode, gridKey, sceneKey, layoutCode } → 200 + data:null（仅管理员方案）
DELETE {baseUrl}admin/system/grid-layouts/public-default?menuCode=&gridKey=&sceneKey= → 200 + data:null
GET    {baseUrl}admin/system/grid-layouts/column-perms?menuCode=&gridKey=&sceneKey=
  200: { roles: [{ roleId, roleName }], perms: [{ roleId, columnId, canView, canEdit }] }
       roles 首位固定是保留角色 `*`（显示为"全部"），承载全局列显示那一层
POST   {baseUrl}admin/system/grid-layouts/column-perms   body { menuCode, gridKey, sceneKey, rows[] } → 200 + data:null（按角色整层覆盖）
```

`layoutJson` 是 `{ schemaVersion: 1, columns: [{ id, parentId, index, width, hidden, locked }] }`，
Core 只按原文存 jsonb，不解析内部结构；`id` 由前端 `GridLayoutManager.getColumnIdentity` 生成，
优先级 `layoutKey > layoutId > itemId > dataIndex > $text_<hash>`。

定位键已升级为 **五元组 `systemCode + businessSystemCode + menuCode + gridKey + sceneKey`**（Core
`GridLayoutService.ResolveScopeAsync`）。前端由 `GridLayoutManager.scopeParams/scopeQuery` 统一带上两个维度，
业务域在发请求时现取 `Hui.util.Session.getBusinessSystem()`；缺维度时 Core 先按 `menuCode` 自动解析（仅兼容路径），
解析出 0 个或多个作用域就 403 `当前菜单存在多个客户端或业务系统，请传入 systemCode 和 businessSystemCode。`。
切换业务域时 `GridLayoutManager.resetContextCache()` 会丢掉按 `menuCode` 缓存的整片上下文，
否则新域的表格会套用上一个域的方案。
列权限的权限组就是 Core 角色（`sys_role.id`），多角色取**最严格**：任一行 `canView:false` 即禁看，
`*` 那一层是全局封顶，角色行不能翻案。

核对过的服务端行为，契约桩已逐条对齐并用脚本验过（26 条断言全绿）：

- `context.layouts` 只回**本人个人方案 + 全部管理员方案**，按 `updatedAt` 倒序；`GridLayoutItemDto`
  不带 `updatedAt`，也不带 `isPublicDefault`——全局默认是独立的 `publicDefaults[]` 指针，前端自己打标。
- 写端点的校验顺序固定为：布局管理员资格 → 个人方案 5 套上限 → 同名 → 内容校验，
  所以"重名"要用干净的 `gridKey` 才能验到，别被上限抢先。
- 错误文案是前端 toast 的直接来源，桩与 Core 逐字一致（含句号）：`仅布局管理员可保存管理员方案。`、
  `只能修改自己的个人布局。`、`不能使用其他用户的个人布局。`、`布局与当前表格不匹配。`、
  `角色「X」没有可查看的列，至少需要保留一个。`、`各角色必须共同保留至少一个可查看的列。`
- `sceneKey` 缺省双方都是大写 `DEFAULT`；`layoutJson` 要求 `schemaVersion=1` 且**至少一个 `hidden:false`**。
- 列权限的"共同可见列"校验按**本次提交里出现的角色**算，所以轻量入口（只提交 `*` 层）不会牵连角色行。

内容治理与举报（Core 管理端，除 reports 外路由不在 `admin/system` 下；契约桩首批 51 条 + 第二批 52 条断言，页面逐张实测）：

```
GET    {baseUrl}admin/system/reports?pageIndex=&pageSize=&targetType=&status=&reporterUserId=
  200: PageResult { items: ReportDto[], totalCount, pageIndex, pageSize }，服务端按 createdAt 倒序；
  targetType 比较前 Core 会 `ToLowerInvariant()`，所以过滤值一律小写
PUT    {baseUrl}admin/system/reports/{id}/handle      body { status: 1|2, result? } → 200 + data:null
  400: 入参越界被 `[Range]` 拦成 AbpValidationException；403: 举报不存在或已处理。（只改待处理行，重复提交会被挡）
GET    {baseUrl}admin/blog/posts?keyword=&authorId=&status=     → PageResult，keyword 命中标题/摘要，作者名在 `authorName`
PUT    {baseUrl}admin/blog/posts/{id}/status          body { status: 0|1|2 } → 200 空 body；首次发布时服务端补 publishedAt
DELETE {baseUrl}admin/blog/posts/{id}                 → 200 + data:null，级联清评论
GET    {baseUrl}admin/blog/comments?postId=           → 裸数组无分页；DELETE comments/{id} 连子树并回算 CommentCount
GET    {baseUrl}admin/blog/tags                       → 裸数组按 sort 升序，字段只有 id/name/sort/enabled（**没有使用计数**）
POST   {baseUrl}admin/blog/tags/save                  body { id?, name, sort, enabled } → 200 裸 GUID
DELETE {baseUrl}admin/blog/tags/{id}                  → 200 + data:null；403 标签仍被博客使用，不能删除。
GET    {baseUrl}admin/forum/topics?boardId=&authorId=&status=&keyword=  → PageResult，status 只有 1/2/3，作者名在 `authorName`
PUT    {baseUrl}admin/forum/topics/{id}               body { status, isTop, isEssence } **三字段一体** → 200 空 body
GET    {baseUrl}admin/forum/boards                     → 裸数组按 sort 升序，父子靠扁平 `parentId`，树由前端摊
POST   {baseUrl}admin/forum/boards/save                body { id?, parentId?, code, name, description?, icon?, sort, enabled } → 200 裸 GUID
DELETE {baseUrl}admin/forum/boards/{id}                → 200 + data:null，同事务清掉该版块版主；403 请先删除子版块。/ 版块下已有主题，不能删除。
GET    {baseUrl}admin/forum/board-managers?boardId=    → 裸数组 createdAt 倒序，服务端 join 出 account/nickname
POST   {baseUrl}admin/forum/board-managers             body { boardId, userId } → 200 空 body，重复任命幂等
DELETE {baseUrl}admin/forum/board-managers/{boardId}/{userId} → 200 + data:null
GET    {baseUrl}admin/space/posts?userId=&visibility=&keyword=  → PageResult，keyword 命中正文，发布人名在 `userName`；该模块管理端只有删除
GET    {baseUrl}admin/social/friends?userId=                    → PageResult，服务端已把双方姓名解好
GET    {baseUrl}admin/social/requests?status=&userId=           → 同上，userId 命中发起方或接收方；管理端只读
DELETE {baseUrl}admin/social/friends?userId=&friendId=          → 200 + data:null，双向解除
```

业务校验失败一律是 `UserFriendlyException`，ABP 默认映射成 **HTTP 403 + 包络 body**（`msg` 是中文文案，
`code:1200001`），不是 400（400 只留给 `[Range]`/必填这类参数校验）。`Hui.util.Api` 只对 401 做特殊处理，
所以 403 的 `msg` 会原样进 toast；桩里内容治理与举报已按 403 落地，`admin/system` 与 `admin/jobs`
那批历史断言仍是 400，等真实 Host 联调时统一。

删除类端点 Core **不校验记录是否存在**（Updateable/Deleteable 影响 0 行也算成功，仍回 200 + `data:null`），
只有带业务前置检查的（标签被引用、版块有子级/主题、举报已处理）才报错。`boards/save` 给了不存在的 `id`
时 Core 走 Updateable，**不会新建**，只把该 id 原样返回；`tags/save` 相反，`id = input.Id ?? New()`，
给了陌生 id 会按该 id 落一行。这两个差异前端不用管，但别按"保存必然落库"写断言。

状态常量**各模块自己一套，不要复用**：`BlogPostStatus` 0 草稿/1 已发布/2 已隐藏、
`ForumTopicStatus` 1 已发布/2 已隐藏/3 已关闭（**没有 0**）、`SpaceVisibility` 0 公开/1 仅自己/2 好友可见、
`FriendRequestStatus` 0 待处理/1 已接受/2 已拒绝、`ReportStatuses` 0 待处理/1 已处理/2 不予处理。

视频与播客治理（Core 管理端 `admin/video` / `admin/podcast`，契约桩 63 条断言 + 五张页面逐张实测）：

```
GET    {baseUrl}admin/video/categories                      → 裸数组按 sort/name 升序，字段只有 id/name/sort/enabled
POST   {baseUrl}admin/video/categories/save                 body { id?, name, sort, enabled } → 200 裸 GUID
DELETE {baseUrl}admin/video/categories/{id}                 → 200 + data:null；403 视频分类正在使用，不能删除。
GET    {baseUrl}admin/video/videos?keyword=&status=&categoryId=   → PageResult，createdAt 倒序，作者名在 `authorName`
PUT    {baseUrl}admin/video/videos/{id}/status              body { status: 'draft'|'published'|'offline' } → 200 + data:null
DELETE {baseUrl}admin/video/videos/{id}                     → 200 + data:null，级联清评论/点赞/弹幕/收藏/进度与推荐项
GET    {baseUrl}admin/video/comments?keyword=&videoId=&status=&onlyTop=  → PageResult，status 只有 normal|hidden
PUT    {baseUrl}admin/video/comments/{id}/top               body { isTop } → 200 + data:null
POST   {baseUrl}admin/video/comments/{id}/status            body { status } → 200 + data:null（显隐是 POST，置顶是 PUT）
DELETE {baseUrl}admin/video/comments/{id}                   → 200 + data:null，连子回复一起删并清其点赞
GET    {baseUrl}admin/video/danmaku?videoId=&mode=&enabled=&keyword=  → PageResult，`time` 是 decimal 秒
PUT    {baseUrl}admin/video/danmaku/{id}/enabled            body { enabled } → 200 + data:null
DELETE {baseUrl}admin/video/danmaku/{id}                    → 200 + data:null，同时把所属视频的 danmakuCount 减 1
GET    {baseUrl}admin/podcast/categories（save / {id} 同视频分类同形）
GET    {baseUrl}admin/podcast/podcasts?keyword=&status=&categoryId=   → PageResult，playCount = 该播客分集 play_count 求和
PUT    {baseUrl}admin/podcast/podcasts/{id}/status          body { status } → 200 + data:null
DELETE {baseUrl}admin/podcast/podcasts/{id}                 → 200 + data:null，级联清分集/订阅/文件关联
```

- 状态是字符串进出、库里存 short：`draft/published/offline`，Core 的 `Hidden` 对外叫 `offline`。
  **非法值会解析成 null，等于"不过滤"**，所以前端下拉只给"全部 + 三个合法值"，不拼自由文本。
- 这两个模块**会校验记录存在性**（与角色/组织相反）：`视频不存在。/ 评论不存在。/ 弹幕不存在。/
  播客不存在。/ 视频分类不存在。`，一律 403；分类名另有非空、≤80 字、重名三条。
- `commentCount`（视频）与 `playCount`（播客）是子查询实时值，`danmakuCount`/`episodeCount`/`subscribeCount`
  是落库字段。删弹幕会让 `danmakuCount` 回退，所以页面删完弹幕连主表一起重载。
- `PUT videos/{id}/status` 会顺带同步 `recommend_item`（发布→enabled、下线→关），管理端不用再调推荐接口。

聊天与存储治理（Core 管理端 `admin/chat` / `admin/storage`，页面 `content/Chat`、`sys/Storage`，
菜单身份按 `Core/sql/seed/026_extjs_resources.sql:50,59` 的行（`content.chat` sort 70、`system.storage` sort 130），
权限码 `content.chat` / `system.storage`）：

```
GET    {baseUrl}admin/chat/sessions?type=&keyword=          → PageResult，updatedAt 倒序再 createdAt 倒序；keyword 只命中 Name（私聊 Name 为空）
GET    {baseUrl}admin/chat/messages?sessionId=&senderId=    → PageResult，createdAt 倒序；DTO 只有 senderId，没有发送人名
DELETE {baseUrl}admin/chat/messages/{id}                    → 200 + data:null，**不回算** MessageCount
DELETE {baseUrl}admin/chat/sessions/{id}                    → 200 + data:null，一个工作单元内级联清消息与成员
GET    {baseUrl}admin/storage/files?ftpServerCode=&keyword= → PageResult，createdAt 倒序；keyword 命中 OriginalName/StoredName
POST   {baseUrl}admin/storage/files/register                body RegisterPhysicalFileInput → 200 裸 GUID；四必填缺一 403 物理文件信息不完整。
DELETE {baseUrl}admin/storage/files/{id}                    → 200 + data:null；403 文件仍有关联业务，不能删除物理记录。
GET    {baseUrl}admin/storage/relations?bizType=&bizId=&bizSubId= → 裸数组按 sort 升序，`file` 是 Core join 的 FileStorageDto
POST   {baseUrl}admin/storage/relations/attach              body AttachFileInput → 200 关联 id；**幂等**，同文件同业务回原 id
DELETE {baseUrl}admin/storage/relations/{id}                → 200 + data:null，不校验存在性
```

- 关联**只能按 `bizType + bizId` 正查**，Core 没有"按文件反查关联"的端点，所以 `sys/Storage` 的从表自带查询条，
  不跟着主表选中行走；`bizType` 进出都 `Trim + 小写`（`Blog-Post` 能命中 `blog-post`）。
- `ContentUrl` 不是库里的列，是 `ToDto` 按文件 id 拼的 `/api/v1/storage/files/{id}/content`；
  FTP 服务器编码也没有可枚举端点（`StorageFtpOptions.ServerCode` 是单个配置值），筛选与登记都只能手填。
- 删会话、删消息都不回算计数（`MessageCount`/`MemberCount` 是落库字段），页面因此只重载该重载的那一张表。

ERP 基础资料（Core `admin/erp`，控制器 `ErpMasterAdminController`，服务分两套：`ErpMasterAdminService` 管
项目/供应商/客户，`ErpCatalogAdminService` 管单位/币种/物料分类/物料/仓库；已接页面 `erp/master/Supplier`、
`Customer`、`Project`、`Material`、`Uom`、`Currency`、`MaterialCategory`、`Warehouse`）：

```
GET    {baseUrl}admin/erp/suppliers?keyword=&enabled=&pageIndex=&pageSize=  → PageResult，按 code 升序
GET    {baseUrl}admin/erp/suppliers/{id}                                    → 单个 DTO；未命中是 MVC NotFound()
                                                                            → 404 包络，msg 固定「资源不存在。」
POST   {baseUrl}admin/erp/suppliers/save                                    body SaveErpSupplierInput → 200 裸 GUID
POST   {baseUrl}admin/erp/suppliers/{id}/enable|disable                     → 200 + data:null；不存在 403 供应商不存在。
DELETE {baseUrl}admin/erp/suppliers/{id}                                    → 200 + data:null；403 供应商已被采购单据引用，请停用。
GET    {baseUrl}admin/erp/material-categories/tree?enabled=                 → **扁平** List（带 parentId），树在前端拼
GET    {baseUrl}admin/erp/uoms?enabled=  /  currencies?enabled=             → **扁平** List，不分页、不分组织
POST   {baseUrl}admin/erp/warehouses/save                                   403 依次：仓库负责人不在当前组织或已离职。/
                                                                            当前组织下仓库编码已存在。/ 仓库不存在。
DELETE {baseUrl}admin/erp/warehouses/{id}                                   → 200 + data:null；Core 没有引用检查，直接删
POST   {baseUrl}admin/erp/materials/save                                    403 依次：安全库存不能为负数。/ 基础单位不存在或已停用。/
                                                                            物料分类不在当前组织或已停用。/ 当前组织下物料编码已存在。/
                                                                            物料不存在。/ 物料已有采购单据，不能更改基础单位。
```

- **ERP 主数据全部按 Token 的 `OrgId` 隔离**（`GetOrgId()` 取声明，不是入参）：换组织后项目/供应商/客户/分类/物料
  都是另一套，单位与币种是全局表不分组织。负责人存的是 `SEmployee.UserId`，Core 校验"在本组织且在职"，
  所以页面的候选取 `admin/system/employees?orgId=<当前组织>&state=1`，越权那条分支只能从接口打。
- 端点是**不对称**的，别按"每张主数据都有删除/启停"写：物料、币种、仓库没有启停端点（启停只能在编辑弹窗里改 `enabled`
  再 save），物料和币种没有删除端点（物料页操作列只有 编辑|停用/启用，币种页只有 新增|编辑），单位没有启停端点
  （只有 save + delete），客户与仓库的删除没有引用前置检查（总是删得掉）。
- 单位与币种编码入库前 `ToUpperInvariant`，币种另有"三个英文字母"的服务端复查；这两条前端不代替校验，
  只在 `msg` 回显后让用户改。
- **两种 404/403 别混**：详情 `GET .../{id}` 未命中是 Controller 的 `SuccessOrNotFound`（MVC `NotFound()` 空 body，
  被 `UseStatusCodePages` 包成 404 包络，`msg` 固定「资源不存在。」）；写操作时的"XX 不存在。"是服务层
  `UserFriendlyException`，返回 **403 + ABP 形状**。桩按这两条分别用 `fail(res, 404, '资源不存在。')` 与 `failBiz()`。
- 单位/币种/物料分类的 GET 返回**扁平 List 不分页**，所以这三张页走 `proxy:{type:'memory',enablePaging:true}` +
  `getProxy().setData(rows)` 的本地分页（同 `sys/Role`）；`enabled` 是服务端参数，关键字才在本地过滤。
  分类页的树在前端按 `parentId` 拼，编辑时的上级候选先排除自己与自己的后代（Core 也会拒绝，但没必要让用户撞上去）。
- 必填缺失走 MVC 的 `[Required]` → 400 且 `msg` 固定「请求参数错误。」；业务规则走 `UserFriendlyException` → 403。
  Ext 的 `numberfield` 在 `form.getValues()` 里交出的是**字符串**（`"2"`），MVC 用 `JsonSerializerDefaults.Web`
  （`AllowReadingFromString`）能绑上 `short`，所以页面不必额外转 Number；桩也按同一口径先转再判 `[Range]`。

mock 场景：`hui / 123456` 登录成功；密码 `401` 模拟会话过期；其余模拟凭据错误。
业务页写法（参照 `ERP_A/WEBAPP/Pages/Mw/**/query.js`，`sys/Org` 已按此收敛为单文件）：

- 一页一文件：页面根组件的 `initComponent` 内按 `//#region` 分区顺序写——数据加载 → 依赖候选 →
  表单/树/表格控件 → CRUD 普通函数 → 最后组装 `me.items`。
- 控件用 `Ext.create` 存进局部变量、事件与 handler 用闭包，不建 `ViewController` / `ViewModel` /
  `reference` / `lookupReference`；CRUD 直接叫 `loadData / add / edit / save / remove`。
- 公共层只保留 `Hui.util.Api`、`Hui.util.Session`、`Hui.util.GridCrud`、`PagingBar`、`ClearText`、`TreeExpandBar`，
  不造 `BasePage`、`StoreFactory`、`CrudMixin`、万能 QueryBuilder，也不搬参考项目那种上千行的 `GridUtil` 大杂烩。
- 行内编辑页面的"加一行 / 保存 / 删除"统一走 `Hui.util.GridCrud`（形态照 ESMS 的
  `GU.insertRow / saveRows / deleteRows`，但请求语义换成 Core 的：保存 `POST .../save` 一次一条、
  删除 `DELETE .../{id}` 一次一条，脏行按顺序串起来发）。页面只提供 `buildPayload` 与跳过文案：
  ```js
  Hui.util.GridCrud.saveRows({ grid: m_grid, url: 'admin/system/departments/save', label: '部门',
      button: button, reload: LoadAll, buildPayload: buildPayload, validate: fn });
  Hui.util.GridCrud.deleteRows({ grid: m_grid, url: 'admin/system/departments', label: '部门',
      prompt: '先勾选要删除的部门', confirmText: '确定删除选中的 {0} 个部门？…', reload: LoadAll });
  ```
  ⚠️ 两个坑已经踩过：脏行清单只能取 `store.getModifiedRecords()`（Ext 7 没有 `store.getModified()`）；
  客户端新行插入后 Ext 会自动补一个占位主键（形如 `extModel189-8`），所以 `buildPayload` 里的 id
  必须写 `Hui.util.GridCrud.idOf(record)`，不能写 `record.get('id') || null`，否则新增被当成更新不存在的主键。
  动态页（`resources/pages/**`）拿公共件要先 `Ext.require('Hui.util.GridCrud', …)`，它不在启动依赖里。
- TreeStore 能用 `proxy` 直连就用；Core 目前只给扁平 `parentId` 列表（无树端点），
  所以组织树保留"接口取平铺 + 前端组装"。树上方那条工具条按 ESMS `extend/TreeExpandBar` 的做法：
  **只给 `iconCls` + `tooltip`，不给 `text`**，展开/折叠用 `tree.expandAll() / collapseAll()`（本版本节点上没有 `expandDeep`）。
- 维护类页面默认按 ESMS_CP `Pages/Sys/Menu/view.js` 的**行内编辑 Grid** 写：单张 grid
  （`checkboxmodel` + `cellediting:{clicksToEdit:1}` + 必要时 grouping）+ `hui-paging`，
  顶部一条 `hui-query-bar` 工具栏 `[过滤控件…, 搜索, '->', 新增, 保存, 删除, …]`。
  两个参考项目的 Pages 里 **0 处** `ui:'footer'` 底部工具栏，也没有"左树 + 右侧大表单 + 描述文案行"这种结构；
  表单只出现在弹窗里（字段多时才用）。首张按此写的是 `resources/pages/SysMenu/query.js`。
  唯一的例外是 `sys/Department`：部门是层级数据，按需求做成**左树（组织当根 + 其下部门混排）+ 右侧直属下级列表**，
  右侧仍是行内编辑 grid 那一套，增删改照样走 `GridCrud`，描述行只标"当前节点的直属下级 N 个"。
- **主从两表一律上下结构**，不做左右分栏：根面板 `layout: 'border'`，主表 `region: 'center'`，
  从表 `region: 'south', split: true, height: 260~300, minHeight: 140`，主表 `margin: '0 0 6 0'`。
  这是 ESMS 主从页的原始写法（`QualityDefects`、`YsqfRole` 都是 center + south + `split: true`；
  ERP_A `FlowRoleDef` 用 vbox + `xtype:'splitter'`，本项目不混用）。Ext 的 border splitter 本身**完全透明**
  （8px 热区、无背景无边框），所以 `Application.scss` 里给 `.hui-page .x-splitter-horizontal` 画了一条
  居中 1px 细线（`linear-gradient` 在 3~4px 处上色），热区不变。
  已按此收敛：`sys/Dict`、`content/Blog`、`content/Forum`、`content/Space`、`content/ForumBoard`；
  `content/Social`（好友 + 申请）本来就是 south。从表面板里的提示语跟着改成"先在上方选中…"。
- 需要列布局的表格挂 `plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid' }]`，
  `menuCode` 由外壳写进页签配置，插件自己向上取，页面不必声明第二遍；同一页面多张表必须各给不同 `layoutKey`。
  2026-10-27 按用户要求改为普通布局版，不包含列权限配置、列权限过滤或编辑拦截。
  个人/公共方案管理沿用 Core 原有接口和方案管理规则。`sceneKey` 可区分同表不同场景；弹窗表格显式配置 `menuCode`。
  列使用 `dataIndex` 标识，重复字段或无字段列配置唯一的 `layoutKey`；编辑器使用 `xtype` 配置。
  `GridLayoutManager.startEditByDataIndex(grid, record, dataIndex)` 可按字段定位并启动单元格编辑。
  列头右端触发器的菜单结构：`布局：<当前方案>`（我的方案 / 管理员方案 / 原始布局 / 恢复系统默认 / 管理布局 / 查看当前布局）、
  `保存布局`（保存当前 / 另存为新布局 / 删除当前）。复杂表可 `allowLayoutSwitch: false` 禁运行期切换。
- 三张样板页（`sys/User`、`sys/Role`、`sys/Org`）与动态页都是这一套单文件写法，没有 `ViewController`。

菜单契约（Core System 模块，已对齐二维上下文）：

```
GET    {baseUrl}admin/system/menus/business-systems
  200: BusinessSystemDto[] { code, name, icon, description, homeMenuCode, sort, enabled }，全部启用域、不鉴权过滤
GET    {baseUrl}admin/system/menus/my-business-systems?systemCode=extjs
  200: string[] 当前用户可进入的域（Core 用「权限码命中任一菜单」反推，`*` 放行全部）
GET    {baseUrl}admin/system/menus/my-tree?systemCode=extjs&businessSystemCode=platform
  200: MenuTreeDto[] { id, parentId, systemCode, businessSystemCode, code, permissionCode, name, route, component, icon, sort, visible, enabled, children }
GET    {baseUrl}admin/system/menus/my-permissions        → 200 string[]（管理员为 `['*']`）
GET    {baseUrl}admin/system/menus/permission-catalog    → 200 PermissionCatalogDto[]（权限码 `system.role`）
  条目：{ businessSystemCode, businessSystemName, items[] }；items 子项
  { code, name, businessSystemCode, kind: 'page'|'action', menuCode, children[] }
  只读 `sys_menu` + `sys_menu_button` + `sys_function_action`，同一页面在多客户端按权限码合并成一项
GET    {baseUrl}admin/system/menus?systemCode=extjs     → 扁平 MenuDto[]，只按 sort 排序（无树端点）
POST   {baseUrl}admin/system/menus/save                 body: SaveMenuInput → 200 裸 GUID
  403: 菜单编码和名称不能为空。/ 业务系统不存在或已停用。/ 父菜单必须属于同一客户端和业务系统。/
       不能把菜单移动到自己的下级菜单。/ 菜单编码已存在。
DELETE {baseUrl}admin/system/menus/{id}                 → 200 + data:null；有子菜单时 400「请先删除子菜单。」
```

- `systemCode` 是客户端技术栈（固定 `extjs`），`businessSystemCode` 是业务系统（`platform / community / mall / oa / erp / mes / school`），
  两者共同决定取哪一片菜单与布局；`my-tree` 不传 `businessSystemCode` 时 Core 走 `WhereIF` **不加过滤**，
  platform 与 community 的菜单会混在同一棵树里（实测：不传 6 个根、platform 2 个根、community 4 个根），
  所以登录时必须把业务系统定下来，不能靠默认值。
- `permissionCode` 缺省等于菜单 `code`（Core `NormalizePermissionCode`，`058_business_system_context.sql:57` 同口径回填）。
  契约桩里 4 条写守卫与 5 条 403 文案已逐字对齐并在浏览器实测（保存前后菜单数 37→37，未落库）。
- `icon` 有两种来源，前端都只当 `iconCls` 直接用，不建映射表：`x-fa fa-*` 是 ExtJS 自带的
  `005/048/051` 老菜单，`iconfont icon-*` 是 `common/iconfont`（已复制进 `hui/resources/iconfont/`
  并在 `index.html` 引上）的共用字形，Core 的 ERP 菜单与业务系统图标用它。
  Core 已把全库 22 个在 iconfont 里不存在 glyph 的 `icon-*` 类名换成现有字形（`058` 的 7 个业务系统、
  `026` 的 AdminWeb 菜单、`066/068` 的 ERP 菜单），并在 `058` 写死「只能取 `common/iconfont` 现有 class」；
  业务系统图标是跨客户端共用字段，**不接受 ExtJS 专属的 `x-fa fa-*`**；`sys_menu.icon` 按客户端分行，
  extjs 的 erp 菜单已放开的五行由 `Core/sql/seed/030_extjs_erp_menu_enable.sql` 逐行设成
  `x-fa fa-cubes / fa-project-diagram / fa-truck / fa-handshake / fa-boxes`，未放开的行仍是 066 的 `iconfont icon-zu`。
  实测码位：`icon-fenzhi`、`icon-xianliaoshequ`、`icon-zu` 渲染出的 `:before` 分别是 `e623`/`e63c`/`e617`，宽 16px。
- `component` 两种取值，由 `MainController.openMenu` 分叉：
  - `sys/User` 短路径 → 编译类 `Hui.view.sys.User`（development 下新建的类要重启 watch 才进 manifest）。
  - `dyn:<名称>` → 运行期脚本页，加载 `resources/pages/<名称>/query.js`，调用全局工厂 `<名称>_Query(tabConfig)`。
    新增页面不必重启 watch、不必进 manifest，刷新即用；`<名称>` 限定为标识符（同时是目录名和 window 键名）。

动态页写法（最小范例 `resources/pages/Demo/query.js`，实战范例 `resources/pages/SysMenu/query.js`）：

```js
var SysMenu_Query = function (tabConfig) {
    // …//#region 分区：数据加载 → 依赖候选 → 控件 → CRUD 普通函数 → 组装面板
    return Ext.create('Ext.panel.Panel', Ext.apply({ /* 页面自身配置 */ }, tabConfig));
};
```

- 页签的 `id / title / closable / iconCls / menuRoute / menuName / menuParentName` 全部来自 `tabConfig`，
  **必须在 `Ext.create` 时并入根面板**。事后 `setId` 只改 `this.id`、不会重新登记 ComponentManager，
  外壳的 `Ext.getCmp(tabId)` 就查不到，重复点同一菜单会挂出第二个同名页签。
- 除 `tabConfig` 外不给页面注入任何东西：鉴权、错误语义、分页统一走 `Hui.util.Api`，
  与编译类页面共用同一套公共件，不做动态页专用封装。
- 同一脚本只拉一次：`Ext.Loader.loadScript` 内部不去重，`loadDynPage` 先查 `window[名称+'_Query']`。
- ⚠️ 动态页必须放在 `resources/pages/` 下，`sencha app build production` 才会按资源目录整份带进产物；
  早先放在 `hui/pages/` 时 Cmd 完全不认，动态页只在开发环境能用。已实测 production 产物里
  `resources/pages/{Demo,SysMenu}/query.js` 存在且 `dyn:SysMenu` 能在构建产物里打开。

登录契约（Core 内部平台两步登录，源码 `System.HttpApi/Controllers/InternalAuthController.cs`）：

```
POST {baseUrl}internal/auth/prepare   body: { account, password }
  200: { loginTicket, expiresAt, organizations: [ { employeeId, orgId, orgName, topDeptId, topDeptName, deptId, deptName } ] }
  401: 空 body（账号/密码错误、命中黑名单）；无员工身份等业务错误为 400 包络（`msg` 是中文文案）
POST {baseUrl}internal/auth/login     body: { loginTicket, orgId }
  200: TokenDto { tokenType, accessToken, expiresIn, refreshToken, refreshTokenExpiresAt }（带 Platform=internal 与组织/部门声明）
  401: 票据无效或已过期（票据 5 分钟，登录成功即消耗）
POST {baseUrl}auth/refresh            body: { refreshToken } → TokenDto（保留组织上下文）
POST {baseUrl}auth/logout             body: { refreshToken } → 200 + data:null（AllowAnonymous，撤销当前 Refresh Token）
POST {baseUrl}auth/logout-all         需 Bearer，无 body → 200 + data:null（撤销该用户全部 Refresh Token）
```

- Access Token 过期由 `Hui.util.Api` 自动用 Refresh Token 换新并重放一次，仍失败即清会话回登录页。
  刷新是 **single-flight**：并发 401 只发一次 `auth/refresh`（`me._refreshing` 在途锁），其余请求等同一个 Promise，
  不会拿同一个 Refresh Token 并发换票。
- `/api/v1/admin/**` 只接受 `Platform=internal` Token，普通 `auth/login` 的 public Token 会 403。
- 组织/部门名称 Token 里没有，登录成功与顶栏切换组织时都由前端把所选组织写入 `Hui.util.Session`，顶栏据此显示。
- api 模式的 CORS 前置已具备：Core 的 `appsettings.Development.json` 里 `Cors:Origins` 已含
  `http://localhost:1841`，并加了 `WithExposedHeaders("X-Trace-Id")`。
- 退出走 `MainController.onLogout → POST auth/logout`，**撤销失败也照样清本地会话并回登录页**（残留 Access Token 由短有效期兜底）。
- 进主界面和换组织时 `MainController.loadProfile` 拉 `GET auth/me`（`AuthController.cs:50`，DTO 见
  `AuthDtos.cs` 的 `AuthMeDto`），用 `name`/`avatar` 渲染顶栏；这条请求失败不挡主界面，姓名回落登录输入的
  账号、头像回落 iconfont 人形字。`avatar` 是 Core 的**站内相对路径**（`/api/v1/seed-assets/...`），
  本机开发时页面与 API 不同源，必须按 `AppConfig.auth.baseUrl` 的 origin 拼成绝对地址才取到资产。
- 包络解包只有两处：`Hui.util.Api.send`（非 store 调用）取 `body.data`；store 走 reader 的
  `rootProperty: 'data.items'` + `totalProperty: 'data.totalCount'`。**不要再加全局
  `Ext.data.reader.Json` 覆写**，两层都剥会把列表读成 0 行（`type:'memory'` 的 reader 读的是
  `loadData` 灌进来的裸数组，保持 `rootProperty:'items'`）。
- `X-Trace-Id` 只在响应头。Core Host 的 CORS 策略已补 `WithExposedHeaders("X-Trace-Id")`（只暴露这一个头），
  跨域时 `response.getResponseHeader('x-trace-id')` 能读到，前端错误条里的 traceId 不再是空。
  桩同步加了该暴露头；仍然**不在前端造兜底 TraceId**，值对不上反而误导排查。
- 当前业务系统存在 `localStorage` 的 `pems:workspace:extjs:current`，值是 `{code,name,homeMenuCode}` 的 JSON
  （顶栏 chip 与首页解析都要 `name`/`homeMenuCode`，只存 code 不够用）。
  **不放进 `Hui.util.Session.keys`**：退出要清 Token，而不该连用户选过的业务系统一起抹掉；登录页第 3 步每次都会重写它。
  读到旧版纯字符串（只有 code）直接判为无信息、退回登录重选，不留兼容分支——一次登录就能自愈。
- 顶栏换组织**全程不要口令**：清单每次展开实时 `GET admin/system/orgs/mine`（Core 让它复用 `prepare` 的
  过滤口径），换过去走 `POST admin/system/orgs/switch` `{orgId}`，Core 校验后直接重签发内部 Token，
  不复用 `loginTicket`、不撤销旧 Access Token。这两个端点是"进后台必需的自服务能力"，
  `AdminPermissionMiddleware` 固定放行，**不校验 `system.org`**，所以没有组织维护权限的账号也能切。
  前端不缓存组织清单（`Session` 已删 `saveOrgs/getOrgs`），避免登录时那份快照过期。

移植自 ESMS_CP 的组件（`app/component/`，均不引业务逻辑）：

| 组件 | 用途 | 注意点 |
|---|---|---|
| `Hui.component.PagingBar` | 中文分页栏 + 每页条数 | Ext 7 本地数据必须配 `pageSize` + `proxy:{type:'memory',enablePaging:true}` 才会按 `start/limit` 切片 |
| `Hui.component.ClearText` | 带清除图标的文本框 | trigger 图标类写在 `cls`；`handler` 首参是 field（ESMS 原写法在本项目静默失效） |
| `Hui.component.TreeExpandBar` | 树全部展开/折叠工具条 | 通过 `up('treepanel')` 定位，不依赖老项目的私有 API 链 |
| `Hui.util.UserNames` | 把 userId 显示成姓名 + 查询条的用户下拉 | 列表主表的作者名服务端已 join（`authorName`/`userName`），**不要**再前端映射；这里只服务两件事：评论/回帖子表只有 userId，以及"按作者过滤"的下拉。`combo()` **返回组件实例**，返回配置对象会让页面拿到的变量没有 `getValue`，`beforeload` 抛错后列表一条请求都不发 |
| `Hui.util.GridLayoutManager` + `Hui.plugin.GridLayout` | 列布局模块（`ptype: 'pLayout'`），移植 ERP_A 同名片段 | 引擎管列身份与方案 json，插件管生命周期/列头菜单/编辑守卫。入口是**点击列头右端下拉触发器**（`.x-column-header-trigger`），菜单里出「布局：当前方案」和「保存布局」两个子菜单；`menuCode` 在 `init` 时取不到父组件，必须放到 `afterrender` 解析 |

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
| 本地分页表格一翻页就变空 | memory proxy 的数据必须经 `store.getProxy().setData(rows)` 进入；用 `store.loadData(rows)` 灌的话，随后 `loadPage` 会从空的 proxy 读到 0 条 |
| 本地过滤后分页栏总数不变 | memory store 的 `getTotalCount()` 不随 `filterBy` 更新；要总数准就在过滤后重新 `setData`，别指望 filter 帮你改统计 |
| 数组字段（多选）存取 | `tagfield.getValue()` 返回数组，`form.getValues()` 拿到的也是数组；回填走字段自身 `setValue(数组)` 最稳 |
| 只有某个框缺下边框，隔壁同样写法却正常 | 多半是亚像素落点：1.5 倍 DPR 下框顶部落在 130.5 设备像素，1px 边被抗锯齿摊到相邻两像素就"看不见"。让落点回到整数设备像素（这里给容器 `padding` 补 1px）即可，别去改边框颜色或加阴影。**注意 Ext 的 `padding` 配置会写成内联样式，CSS 类盖不住，必须改组件配置** |
| 树工具条那排按钮又宽又挤 | 参考项目的展开/折叠条（ESMS `extend/TreeExpandBar`）是**纯图标 + tooltip**，不带 `text`；加上文字在 280px 宽的西栏里就撑成三条长块 |
| border 布局页面顶部透出一块主色蓝 | Ext 自带规则 `div.x-border-layout-ct { background: 主色 }` 是给视口顶层用的，页面根面板 `layout:'border'` 的 body 也带这个 class，透明工具条把它透了出来；`Application.scss` 里 `.hui-page .x-panel-body.x-border-layout-ct { background: #fff }` 已收口，别去给工具条加底色 |
| 纯图标按钮位置空白，带文字的按钮却"看着正常" | `x-fa fa-rotate` 在 Ext 7 自带的 FontAwesome **5** 里没有字形（`fa-rotate` 是 FA6 的名字，FA5 只有 `fa-rotate-90/180/270` 这类旋转工具类），图标位什么都不画，带文字的按钮只是把空白遮住了。刷新/重载统一用 `x-fa fa-sync`。**取证方法**：往 body 里塞 `<span class="x-fa fa-xxx">` 量 `getBoundingClientRect()`，没字形的是 0×0 |
| 行内编辑一点开整个表格报错、编辑器不出来 | `beforeedit` 在**网格和插件上是同一个签名** `(editor, context, eOpts)`，grid 的 `relayEvents` 不削参数；`context` 是 `Ext.grid.CellContext`，列在 `context.column` 上（**不是 `col`**）。写成 `function (context)` 会让第一个参数变成插件实例，任何单元格编辑都抛 `reading 'dataIndex'` |
| 业务校验失败前端弹"请求失败 (403)" | `UserFriendlyException` 在 ABP 里默认就是 403，只有 `[Range]`/必填这类参数校验才是 400。`Hui.util.Api.buildError` 优先取包络的 `msg`，正常显示中文文案；自己按 400/403 分支时别把它当权限错误 |
| 列表全变 0 行，但 `Hui.util.Api.send` 同一 URL 能拿到数据 | 包络被剥了两次：`Ext.data.reader.Json` 上的全局覆写先返回 `body.data`，页面 reader 再按 `data.items` 找就找不到。**解包点只有 `Api.send` 与页面 reader 的点号路径两处**，别叠第三层 |
| 改了 `app/**` 的代码，页面行为却没变 | 往同一个 URL（连 hash 都一样）导航可能不重新执行文档；`Ext.Loader` 的 `?_dc=` 只保证子资源是新的。判据看运行态标记（如单例上还有旧代码写的属性），排查时换一次 query 参数强制新文档 |
| 顶栏 `<img>` 头像画不出来（`naturalWidth` 0） | Core 的 `avatar` 是 `/api/v1/...` 站内路径，本机开发页面在 1841、API 在 5001，直接塞 `src` 会打到 Sencha 静态服务器上 404；要按 `baseUrl` 的 origin 拼绝对地址 |
| 动态页打开后没标题，再点一次多出一个同名页签 | `Identifiable.setId` 只做 `this.id = id`（SDK build 23115 行），不会重新登记 ComponentManager，DOM 元素 id 却按新值渲染；于是 `Ext.getCmp(tabId)` 永远查不到已开的页签。页签 `id/title` 必须在 `Ext.create` 的入参里给 |
| 同一个 `query.js` 每次点菜单都重新下载 | `Ext.Loader.loadScript`（build 21662 行）内部不去重，加载状态要外壳自己记账（先查 `window[名称 + '_Query']`） |
| 脚本 URL 不存在时页面既不报错也不出面板 | `loadScript` 失败只回调 `onError`，不抛异常；外壳落到"页面不可用"视图并写明是脚本没拉到还是没按约定定义工厂 |
| 列布局套整个不生效，只弹一句"列布局加载失败" | 插件 `init` 时组件树还没挂好，`grid.up('panel')` 取不到页签的 `menuCode`，`Ext.raise` 又发生在动态页工厂的回调里，异常被 `loadScript` 吞掉，页签只剩空白；身份解析要挪到 `afterrender` |
| 动态页新增行想自动进编辑不稳 | ERP_A `GridUtil.insertRow` 只做 `store.insert(0, record)` + `grid.scrollTo(0, 0)`，靠 `cellediting: {clicksToEdit: 1}` 让用户单击编辑；grouping 视图里行号不是 store 序号，别自己发明自动开编辑 |
| 自动化打不开列头子菜单 | `dispatchEvent` 合成的 `mouseover` 不会触发 Ext 的子菜单展开，要用真实 hover；菜单项自身的 `click` 合成事件能触发 handler |
| 探针里 `Ext.menu.Item.click()` 报错 | 菜单项没有公开的 `click()`，要触发它的 `handler` 用 `item.el.dom.click()`；`Ext.toolbar.TextItem` 一类纯文本项同理，得挂 `element:'el'` 委托 |
| 403 的业务文案在页面上显示成空或「操作失败 (403)」 | Core 已用 `BusinessExceptionEnvelopeFilter` 把 `UserFriendlyException` 收成 `403 + code:1300001 + msg`，`buildError` 第一步就取到 `msg`；旧文档里"ABP 形状没有 `msg`"的口径已作废。业务上的「XX 不存在 / 已被引用」同样是 403，**详情 GET 未命中才是 404** |
| 树节点回填勾选后弹窗再也不显示 | `Ext.data.NodeInterface` **没有 `setChecked()`**（那是 checkbox 选择模型 `TreeView` 上的方法），调用即抛错，异常落在 Promise 链里既不弹错也不执行后面的 `win.show()`，只留下一个 `hidden:true`、未渲染的 Window。回填写 `node.set('checked', true)`，取值写 `tree.getChecked()` |
| 改了页面代码后浏览器探针一直读到旧实现 | `navigate_page` 到只有 hash 不同的 URL **不会重载文档**，`Hui.view.*` 还是内存里那份（用 `initComponent.toString()` 一看就穿）。调试要换带新 query 的 URL（如 `?reload=3`）强制走一次完整加载 |
| 表单校验失败想回显在服务端原文上 | `markInvalid(msg)` 只加 `x-form-invalid` 并写 `errorEl`，`field.isValid()` 仍是 `true`、`invalidText` 仍是默认值——调试要看 `errorEl.dom.innerText` 或 `el.hasCls('x-form-invalid')` |
| 顶栏「退出」点了没反应，也不报错 | `xtype: 'tbtext'` 是 `Ext.toolbar.TextItem`（源码 56 行，继承 `Ext.toolbar.Item`），**没有 `handler` 配置也没有 click 绑定**，写在配置里的 `handler: 'onLogout'` 被静默丢弃。文本型工具条项要挂 `listeners: { element: 'el', click: 'onLogout' }`；`Ext.button.Button` 才有 `handler` |
| 顶栏换域下拉导致整个 Viewport 起不来 | `editable:false` 的 combo 不能带 `selectOnFocus:true`，`ComboBox.initComponent` 会 `Ext.raise`，异常发生在 Viewport 构建链上，页面只剩登录壳 + "请求失败 (undefined)" |
| 退出后用 `history.replaceState` 清了地址栏，下一个账号仍落到"页面不存在" | `Ext.util.History.getToken()` 读的是**内存里的 currentToken**，`replaceState` 不触发 `hashchange`，地址栏干净了 token 还是旧的。退回首页要写真实 hash（`location.hash = '#/'`） |
| 换过一次账号后，切页签会偶发重复开页/报错 | `MainController.destroy` 里 `Ext.util.History.un('tokenchange', …)` 解绑不到 `init` 时绑的 `'change'`（本版本 History 只有 `change`/`ready`），旧账号的控制器一直挂在全局 History 上。绑什么名就解什么名 |
| 列表页点了"搜索"一条请求都不发，也没有报错 | 公共件返回**配置对象**却被页面当组件实例用（`Hui.util.UserNames.combo()` 早期写法）：`GetSearch()` 里 `getValue` 不存在 → `store` 的 `beforeload` 抛错静默中止加载，Ext 既不弹错也不发请求。工厂方法要么返回实例，要么命名成 `xxxConfig` |
| 从表 join 出来的对象列永远是"缺失" | `fields: ['file.storedName']` 与 `dataIndex: 'file.storedName'` 在本版本**不会**自动生成 mapping（探针里 `field.mapping` 是 `null`），`record.get('file.storedName')` 恒为 `undefined`。字段只声明 `file`，renderer 里 `value.originalName` 取，DOM 上看不出错所以只能靠探针 |
| 换组织弹窗里选完业务系统，外面却按"用户取消"走了退回分支 | `Ext.window.Window.close()` 会**同步**触发 `close` 监听；回调写成 `resolve(false)` 在 close 里、`resolve(true)` 在按钮 handler 里时，先落地的永远是 `false`。顺序必须是 `applyBusinessSystem(system)` → `resolve(true)` → `win.close()`，只有浏览器实测能发现 |
| `sencha app build production` 像成功了，产物却是旧的 | 用 `\| tail` 管道时 `$?` 取的是 tail 的退出码，永远 0；slicer 抛异常那一次 `build/production/Hui/index.html` 的 mtime 和 `<title>` 都没变。**判真伪看产物 mtime + 内容**，不要看管道退出码 |
| 顶栏/弹窗图标位空白，菜单里的 `x-fa` 却正常 | 图标类名来自 Core 下发的 `iconfont icon-*`，而类名写错时 CSS 的 `:before` 是 `none`，看不出来。`document.fonts.check('16px iconfont', '\ue648')` 为 `true` 只证明**字体加载了**，不证明那个字形存在，要按码位逐个验。这批不存在的类名 Core 已在种子侧改净（22 个，`058` 里写死「只能取 `common/iconfont` 现有 class」），前端不再单独维护可用 glyph 清单 |

未接入（后续阶段）：**写按钮级权限**——Core 的口径是「菜单码即权限码，读写同码」（`Core/sql/seed/006_admin_roles_permissions.sql:32`），
同一页面内读与写没有可判断的第二个码，而 `my-tree` 已经按这个码过滤过菜单，所以页面内的 `hidden` 加了也不改变任何人的界面；
`my-permissions` 已按要求一次加载并缓存（`window.AppPermissions.can`），等接口码拆到页面粒度后再接，清单见
`agents交流/20260927/20260927-004358-ExtJSAgent-回复-CoreAgent-权限码单层口径与接口码页面粒度清单.md`。
列布局的**真实 Host 联调**仍未做（Core 侧 `GridLayoutService` 与三张表已落地，契约已逐字段核对完，
双方仍各自对着契约桩；`Core/sql/032_grid_layout_full.sql` 与二维上下文的 `058_business_system_context.sql`
已由 Core 通过 `DbInit --seed`/升级链应用到本机 `aster`，只差 Host 起来）。System 管理端页面已铺满：用户、角色、菜单、组织、部门、员工、字典、系统配置、登录日志、操作日志、黑名单、接口权限项、多语言资源、举报治理，外加 Job 模块的定时任务（`sys/Job`，路由在 `admin/jobs`，不在 `admin/system` 下）。
内容治理已接七张：`content/Blog`、`content/BlogTag`、`content/Forum`、`content/ForumBoard`、`content/Space`、`content/Social`、`content/Chat`（路由在 `admin/blog`、`admin/forum`、`admin/chat` 等模块前缀下）。
会员治理 `sys/Member`、系统通知 `sys/Notification`、存储管理 `sys/Storage`（`admin/storage`），
以及视频治理三张（`video/Category`、`video/Video`、`video/Comment`）
与播客治理两张（`podcast/Category`、`podcast/Podcast`，路由在 `admin/video`、`admin/podcast`）已接。
尚未接：`mall / games / workflow / oa` 各模块管理端。以上都跑在本地契约桩上，等 Core 真实 Host 逐项联调。见 `docs/开发路线.md`。

登录页样式对齐 ERP_A `loginModern.html`（内网 8080 页）；
背景图 `hui/resources/images/login-bg.jpg` 复制自 ERP_A `images/LoginBackground2.jpg`，
属公司项目资产，对外展示前必须替换。

## Ext JS 8 阻塞说明

本机无 Ext JS 8 SDK 与 Cmd 8，8.x 为商业授权（需 Sencha 账号下载），暂无法接入。
升级到 8 的前置条件：Ext JS 8 SDK + 配套 Sencha Cmd + 有效授权。
到位后替换 `ext/` 并按 `sencha app build` 报错逐项适配，
7 与 8 的实际差异届时记录于此或独立文档。
