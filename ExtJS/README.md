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
   ├─ app/             # 应用代码：Application.js、view/、model/（编译期类，走 class manifest）
   ├─ pages/           # 运行期动态页：<名称>/query.js，菜单 component 写 dyn:<名称>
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

Core Host 没起或还没有可登录账号时，用契约桩做页面验证，**固定占 5001**（5000 留给真实 Host）：

```bat
node ..\mock\contract-stub.mjs 5001
```

> ⚠️ 桩的端口是命令行第一个参数，`appconfig.js` 的 `auth.baseUrl` 要跟着对得上。
> 不要为了省事把桩再起在 5000：`Hui.Core.HttpApi.Host` 绑 `127.0.0.1:5000`、桩绑 `0.0.0.0:5000`，
> Windows 允许这两条绑定共存，浏览器解析 `localhost` 命中谁不确定，实测里同一段操作会一会儿拿到桩的
> 中文 problem+json、一会儿拿到 Host 的 `title:"Unauthorized"`，数据与错误码莫名切换就是这来的。
> `auth.mode='mock'` 才用 app 内置假数据，日常开发也直接跑桩，保持只有一条生产代码路径。

桩只实现 `Hui` 用到的接口，形状严格照 Core 源码：分页入参 `pageIndex/pageSize`、
返回 `{items,totalCount,pageIndex,pageSize}`、`save` 返回裸 GUID 字符串、`DELETE` 返回 204、
错误为 problem+json（`title/detail/traceId` + `X-Trace-Id` 响应头）。

## 当前范围

已完成：Cmd 标准工程、登录页
（`appconfig.js` 的 `auth.mode` 切换 mock/api）、`Hui.util.Api`（Bearer、problem+json 解析、
X-Trace-Id、401 踢回登录）、`Hui.util.Session`、后台骨架（north 顶栏 + west 菜单 + center
TabPanel + hash 路由）、Grid 演示页，三张管理样板页 `sys/User`、`sys/Role`、`sys/Org`，
以及运行期动态页机制（首张：`pages/SysMenu/query.js` 菜单管理）。
外壳的**业务系统在登录时选，运行期不换**：登录页第 3 步列出该账号在当前组织下可进入的业务系统
（只有一个就跳过这步直接进），选定后写 `pems:workspace:extjs:current`，菜单树与列布局都按这一片取。
**顶栏实时只能换组织**，形态照 ERP_A `WEBAPP/ext7/app/view/home/Index.js` 的顶栏：组织名是一个普通标签，
切换挂在旁边的**齿轮按钮原生下拉菜单**上（`xtype:'button'` + `menu` 配置，Ext 自带下箭头与 hover），
菜单里一项「切换组织」，其**子菜单在 `expand` 事件里填充**（ERP_A 是在 `afterrender` 填一次，
这里要跟着当前组织移动对勾，所以每次展开重填）。清单来自登录第 2 步 `prepare` 的返回
（`Hui.util.Session.saveOrgs` 存 `sessionStorage`，随退出清掉），点开下拉不要口令；
点中另一个组织才弹一次口令确认 → `prepare` → `internal/auth/login` 换 Token →
业务系统保持不变、清布局缓存、关掉所有业务页签、按新权限重建树和当前路由。
口令确认失败只在输入框下回显 Core 的原文（`账号或密码不正确`），不会把已登录会话踢掉。

目录：`app/view/{login,main,demo,sys,content,video,podcast,error}` 页面，`app/component/` 复用组件，
`app/util/{Api,Session}` 基础件。

样板页接口契约（Core System 模块）：

```
GET    {baseUrl}admin/system/users?pageIndex&pageSize&keyword&state → { items, totalCount, pageIndex, pageSize }
POST   {baseUrl}admin/system/users/save   body: 用户字段 + id(新增传 null) → 200 裸 GUID
DELETE {baseUrl}admin/system/users/{id}   → 204 空 body
GET    {baseUrl}admin/system/orgs         → 扁平 OrgDto[]（parentId 关联，Core 无树接口，前端组树）
POST   {baseUrl}admin/system/orgs/save    → 200 裸 GUID；DELETE /orgs/{id} 有下级时 400
GET    {baseUrl}admin/system/roles        → RoleDto[]，**没有分页包装**，所以角色页走本地分页
GET    {baseUrl}admin/system/roles/fixed  → FixedRoleDto[]
GET    {baseUrl}admin/system/api-actions  → ApiActionDto[]，页面取 permissionCode 去重当权限候选清单
POST   {baseUrl}admin/system/roles/save   body: SaveRoleInput；含 fixedRoleIds[]/permCodes[]，**不传即清空**
DELETE {baseUrl}admin/system/roles/{id}   → 204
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
PUT    {baseUrl}admin/system/grid-layouts/layouts/{code} body { layoutJson?, layoutName? } → 204（缺省字段不动，改名与改内容共用）
DELETE {baseUrl}admin/system/grid-layouts/layouts/{code} → 204；不存在 404
POST   {baseUrl}admin/system/grid-layouts/preferred      body { menuCode, gridKey, sceneKey, layoutCode } → 204
DELETE {baseUrl}admin/system/grid-layouts/preferred?menuCode=&gridKey=&sceneKey= → 204（幂等，"恢复系统默认"就是清指向）
POST   {baseUrl}admin/system/grid-layouts/public-default body { menuCode, gridKey, sceneKey, layoutCode } → 204（仅管理员方案）
DELETE {baseUrl}admin/system/grid-layouts/public-default?menuCode=&gridKey=&sceneKey= → 204
GET    {baseUrl}admin/system/grid-layouts/column-perms?menuCode=&gridKey=&sceneKey=
  200: { roles: [{ roleId, roleName }], perms: [{ roleId, columnId, canView, canEdit }] }
       roles 首位固定是保留角色 `*`（显示为"全部"），承载全局列显示那一层
POST   {baseUrl}admin/system/grid-layouts/column-perms   body { menuCode, gridKey, sceneKey, rows[] } → 204（按角色整层覆盖）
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
PUT    {baseUrl}admin/system/reports/{id}/handle      body { status: 1|2, result? } → 204
  400: 入参越界被 `[Range]` 拦成 AbpValidationException；403: 举报不存在或已处理。（只改待处理行，重复提交会被挡）
GET    {baseUrl}admin/blog/posts?keyword=&authorId=&status=     → PageResult，keyword 命中标题/摘要，作者名在 `authorName`
PUT    {baseUrl}admin/blog/posts/{id}/status          body { status: 0|1|2 } → 200 空 body；首次发布时服务端补 publishedAt
DELETE {baseUrl}admin/blog/posts/{id}                 → 204，级联清评论
GET    {baseUrl}admin/blog/comments?postId=           → 裸数组无分页；DELETE comments/{id} 连子树并回算 CommentCount
GET    {baseUrl}admin/blog/tags                       → 裸数组按 sort 升序，字段只有 id/name/sort/enabled（**没有使用计数**）
POST   {baseUrl}admin/blog/tags/save                  body { id?, name, sort, enabled } → 200 裸 GUID
DELETE {baseUrl}admin/blog/tags/{id}                  → 204；403 标签仍被博客使用，不能删除。
GET    {baseUrl}admin/forum/topics?boardId=&authorId=&status=&keyword=  → PageResult，status 只有 1/2/3，作者名在 `authorName`
PUT    {baseUrl}admin/forum/topics/{id}               body { status, isTop, isEssence } **三字段一体** → 200 空 body
GET    {baseUrl}admin/forum/boards                     → 裸数组按 sort 升序，父子靠扁平 `parentId`，树由前端摊
POST   {baseUrl}admin/forum/boards/save                body { id?, parentId?, code, name, description?, icon?, sort, enabled } → 200 裸 GUID
DELETE {baseUrl}admin/forum/boards/{id}                → 204，同事务清掉该版块版主；403 请先删除子版块。/ 版块下已有主题，不能删除。
GET    {baseUrl}admin/forum/board-managers?boardId=    → 裸数组 createdAt 倒序，服务端 join 出 account/nickname
POST   {baseUrl}admin/forum/board-managers             body { boardId, userId } → 200 空 body，重复任命幂等
DELETE {baseUrl}admin/forum/board-managers/{boardId}/{userId} → 204
GET    {baseUrl}admin/space/posts?userId=&visibility=&keyword=  → PageResult，keyword 命中正文，发布人名在 `userName`；该模块管理端只有删除
GET    {baseUrl}admin/social/friends?userId=                    → PageResult，服务端已把双方姓名解好
GET    {baseUrl}admin/social/requests?status=&userId=           → 同上，userId 命中发起方或接收方；管理端只读
DELETE {baseUrl}admin/social/friends?userId=&friendId=          → 204，双向解除
```

业务校验失败一律是 `UserFriendlyException`，ABP 默认映射成 **HTTP 403 + problem+json**，不是 400
（400 只留给 `[Range]`/必填这类参数校验）。`Hui.util.Api` 只对 401 做特殊处理，所以 403 的 `title` 会原样进 toast；
桩里内容治理与举报已按 403 落地，`admin/system` 与 `admin/jobs` 那批历史断言仍是 400，等真实 Host 联调时统一。

删除类端点 Core **不校验记录是否存在**（Updateable/Deleteable 影响 0 行也算成功，仍回 204），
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
DELETE {baseUrl}admin/video/categories/{id}                 → 204；403 视频分类正在使用，不能删除。
GET    {baseUrl}admin/video/videos?keyword=&status=&categoryId=   → PageResult，createdAt 倒序，作者名在 `authorName`
PUT    {baseUrl}admin/video/videos/{id}/status              body { status: 'draft'|'published'|'offline' } → 204
DELETE {baseUrl}admin/video/videos/{id}                     → 204，级联清评论/点赞/弹幕/收藏/进度与推荐项
GET    {baseUrl}admin/video/comments?keyword=&videoId=&status=&onlyTop=  → PageResult，status 只有 normal|hidden
PUT    {baseUrl}admin/video/comments/{id}/top               body { isTop } → 204
POST   {baseUrl}admin/video/comments/{id}/status            body { status } → 204（显隐是 POST，置顶是 PUT）
DELETE {baseUrl}admin/video/comments/{id}                   → 204，连子回复一起删并清其点赞
GET    {baseUrl}admin/video/danmaku?videoId=&mode=&enabled=&keyword=  → PageResult，`time` 是 decimal 秒
PUT    {baseUrl}admin/video/danmaku/{id}/enabled            body { enabled } → 204
DELETE {baseUrl}admin/video/danmaku/{id}                    → 204，同时把所属视频的 danmakuCount 减 1
GET    {baseUrl}admin/podcast/categories（save / {id} 同视频分类同形）
GET    {baseUrl}admin/podcast/podcasts?keyword=&status=&categoryId=   → PageResult，playCount = 该播客分集 play_count 求和
PUT    {baseUrl}admin/podcast/podcasts/{id}/status          body { status } → 204
DELETE {baseUrl}admin/podcast/podcasts/{id}                 → 204，级联清分集/订阅/文件关联
```

- 状态是字符串进出、库里存 short：`draft/published/offline`，Core 的 `Hidden` 对外叫 `offline`。
  **非法值会解析成 null，等于"不过滤"**，所以前端下拉只给"全部 + 三个合法值"，不拼自由文本。
- 这两个模块**会校验记录存在性**（与角色/组织相反）：`视频不存在。/ 评论不存在。/ 弹幕不存在。/
  播客不存在。/ 视频分类不存在。`，一律 403；分类名另有非空、≤80 字、重名三条。
- `commentCount`（视频）与 `playCount`（播客）是子查询实时值，`danmakuCount`/`episodeCount`/`subscribeCount`
  是落库字段。删弹幕会让 `danmakuCount` 回退，所以页面删完弹幕连主表一起重载。
- `PUT videos/{id}/status` 会顺带同步 `recommend_item`（发布→enabled、下线→关），管理端不用再调推荐接口。

聊天与存储治理（Core 管理端 `admin/chat` / `admin/storage`，页面 `content/Chat`、`sys/Storage`，
菜单身份按 `Core/sql/seed/006_admin_roles_permissions.sql:83,92` 的行，权限码 `content.chat` / `system.storage`）：

```
GET    {baseUrl}admin/chat/sessions?type=&keyword=          → PageResult，updatedAt 倒序再 createdAt 倒序；keyword 只命中 Name（私聊 Name 为空）
GET    {baseUrl}admin/chat/messages?sessionId=&senderId=    → PageResult，createdAt 倒序；DTO 只有 senderId，没有发送人名
DELETE {baseUrl}admin/chat/messages/{id}                    → 204，**不回算** MessageCount
DELETE {baseUrl}admin/chat/sessions/{id}                    → 204，一个工作单元内级联清消息与成员
GET    {baseUrl}admin/storage/files?ftpServerCode=&keyword= → PageResult，createdAt 倒序；keyword 命中 OriginalName/StoredName
POST   {baseUrl}admin/storage/files/register                body RegisterPhysicalFileInput → 200 裸 GUID；四必填缺一 403 物理文件信息不完整。
DELETE {baseUrl}admin/storage/files/{id}                    → 204；403 文件仍有关联业务，不能删除物理记录。
GET    {baseUrl}admin/storage/relations?bizType=&bizId=&bizSubId= → 裸数组按 sort 升序，`file` 是 Core join 的 FileStorageDto
POST   {baseUrl}admin/storage/relations/attach              body AttachFileInput → 200 关联 id；**幂等**，同文件同业务回原 id
DELETE {baseUrl}admin/storage/relations/{id}                → 204，不校验存在性
```

- 关联**只能按 `bizType + bizId` 正查**，Core 没有"按文件反查关联"的端点，所以 `sys/Storage` 的从表自带查询条，
  不跟着主表选中行走；`bizType` 进出都 `Trim + 小写`（`Blog-Post` 能命中 `blog-post`）。
- `ContentUrl` 不是库里的列，是 `ToDto` 按文件 id 拼的 `/api/v1/storage/files/{id}/content`；
  FTP 服务器编码也没有可枚举端点（`StorageFtpOptions.ServerCode` 是单个配置值），筛选与登记都只能手填。
- 删会话、删消息都不回算计数（`MessageCount`/`MemberCount` 是落库字段），页面因此只重载该重载的那一张表。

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
  动态页（`pages/**`）拿公共件要先 `Ext.require('Hui.util.GridCrud', …)`，它不在启动依赖里。
- TreeStore 能用 `proxy` 直连就用；Core 目前只给扁平 `parentId` 列表（无树端点），
  所以组织树保留"接口取平铺 + 前端组装"。树上方那条工具条按 ESMS `extend/TreeExpandBar` 的做法：
  **只给 `iconCls` + `tooltip`，不给 `text`**，展开/折叠用 `tree.expandAll() / collapseAll()`（本版本节点上没有 `expandDeep`）。
- 维护类页面默认按 ESMS_CP `Pages/Sys/Menu/view.js` 的**行内编辑 Grid** 写：单张 grid
  （`checkboxmodel` + `cellediting:{clicksToEdit:1}` + 必要时 grouping）+ `hui-paging`，
  顶部一条 `hui-query-bar` 工具栏 `[过滤控件…, 搜索, '->', 新增, 保存, 删除, …]`。
  两个参考项目的 Pages 里 **0 处** `ui:'footer'` 底部工具栏，也没有"左树 + 右侧大表单 + 描述文案行"这种结构；
  表单只出现在弹窗里（字段多时才用）。首张按此写的是 `pages/SysMenu/query.js`。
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
  列权限要页面显式开闸：`allowColumnPermission: true`（总闸，关掉连数据都不取）
  + `allowGroupColumnPermission: true`（出「列权限配置...」按角色细分，否则只出「列显示配置...」）。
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
GET    {baseUrl}admin/system/menus?systemCode=extjs     → 扁平 MenuDto[]，只按 sort 排序（无树端点）
POST   {baseUrl}admin/system/menus/save                 body: SaveMenuInput → 200 裸 GUID
  403: 菜单编码和名称不能为空。/ 业务系统不存在或已停用。/ 父菜单必须属于同一客户端和业务系统。/
       不能把菜单移动到自己的下级菜单。/ 菜单编码已存在。
DELETE {baseUrl}admin/system/menus/{id}                 → 204；有子菜单时 400「请先删除子菜单。」
```

- `systemCode` 是客户端技术栈（固定 `extjs`），`businessSystemCode` 是业务系统（`platform / community / mall / oa / erp / mes / school`），
  两者共同决定取哪一片菜单与布局；`my-tree` 不传 `businessSystemCode` 时 Core 走 `WhereIF` **不加过滤**，
  platform 与 community 的菜单会混在同一棵树里（实测：不传 6 个根、platform 2 个根、community 4 个根），
  所以登录时必须把业务系统定下来，不能靠默认值。
- `permissionCode` 缺省等于菜单 `code`（Core `NormalizePermissionCode`，`058_business_system_context.sql:57` 同口径回填）。
  契约桩里 4 条写守卫与 5 条 403 文案已逐字对齐并在浏览器实测（保存前后菜单数 37→37，未落库）。
- `icon` 直接使用 Core 下发的 `x-fa fa-*` 类名。
- `component` 两种取值，由 `MainController.openMenu` 分叉：
  - `sys/User` 短路径 → 编译类 `Hui.view.sys.User`（development 下新建的类要重启 watch 才进 manifest）。
  - `dyn:<名称>` → 运行期脚本页，加载 `pages/<名称>/query.js`，调用全局工厂 `<名称>_Query(tabConfig)`。
    新增页面不必重启 watch、不必进 manifest，刷新即用；`<名称>` 限定为标识符（同时是目录名和 window 键名）。

动态页写法（最小范例 `pages/Demo/query.js`，实战范例 `pages/SysMenu/query.js`）：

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
- ⚠️ `pages/` 不在 `classpath` 里，Sencha 不会把它拷进构建产物。当前 production build 仍卡在
  slicer 异常，尚未验证；正式出 production 前必须补拷贝步骤，否则动态页 404。

登录契约（Core 内部平台两步登录，源码 `System.HttpApi/Controllers/InternalAuthController.cs`）：

```
POST {baseUrl}internal/auth/prepare   body: { account, password }
  200: { loginTicket, expiresAt, organizations: [ { employeeId, orgId, orgName, topDeptId, topDeptName, deptId, deptName } ] }
  401: 空 body（账号/密码错误、命中黑名单）；无员工身份等业务错误为 problem+json（400）
POST {baseUrl}internal/auth/login     body: { loginTicket, orgId }
  200: TokenDto { tokenType, accessToken, expiresIn, refreshToken, refreshTokenExpiresAt }（带 Platform=internal 与组织/部门声明）
  401: 票据无效或已过期（票据 5 分钟，登录成功即消耗）
POST {baseUrl}auth/refresh            body: { refreshToken } → TokenDto（保留组织上下文）
POST {baseUrl}auth/logout             body: { refreshToken } → 204 空 body（AllowAnonymous，撤销当前 Refresh Token）
POST {baseUrl}auth/logout-all         需 Bearer，无 body → 204（撤销该用户全部 Refresh Token）
```

- `auth.mode='api'` 时 baseUrl 为 `http://localhost:5000/api/v1/`；
  Access Token 过期由 `Hui.util.Api` 自动用 Refresh Token 换新并重放一次，仍失败即清会话回登录页。
- `/api/v1/admin/**` 只接受 `Platform=internal` Token，普通 `auth/login` 的 public Token 会 403。
- 组织/部门名称 Token 里没有，登录成功与顶栏切换组织时都由前端把所选组织写入 `Hui.util.Session`，顶栏据此显示。
- api 模式需 Core Host 的 `Cors:Origins` 放行 `http://localhost:1841`。
- 退出走 `MainController.onLogout → POST auth/logout`，**撤销失败也照样清本地会话并回登录页**（残留 Access Token 由短有效期兜底）。
  暂无 `auth/me`，顶栏账号取登录输入值。
- 当前业务系统存在 `localStorage` 的 `pems:workspace:extjs:current`（键形如 `pems:workspace:{systemCode}:{businessSystemCode}`），
  **不放进 `Hui.util.Session.keys`**：退出要清 Token，而不该连用户选过的业务系统一起抹掉；登录页第 3 步每次都会重写它。
- 顶栏换组织的**清单不要口令**：登录第 2 步 `prepare` 返回的 `organizations` 由 `Hui.util.Session.saveOrgs` 存进
  `sessionStorage`（`hui.orgs`，随退出清掉），下拉直接用它渲染。**只有真正换过去时要一次口令**，因为
  `internal/auth/login` 要新票据，而票据一次性且 Core 没有"按当前 Token 换组织"的端点
  （已回交流文档请求 `GET admin/system/orgs/mine` 或 `POST orgs/switch`）。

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
| 业务校验失败前端弹"请求失败 (403)" | `UserFriendlyException` 在 ABP 里默认就是 403，只有 `[Range]`/必填这类参数校验才是 400。`Hui.util.Api.buildError` 会优先取 problem+json 的 `title`，正常显示中文文案；自己按 400/403 分支时别把它当权限错误 |
| 动态页打开后没标题，再点一次多出一个同名页签 | `Identifiable.setId` 只做 `this.id = id`（SDK build 23115 行），不会重新登记 ComponentManager，DOM 元素 id 却按新值渲染；于是 `Ext.getCmp(tabId)` 永远查不到已开的页签。页签 `id/title` 必须在 `Ext.create` 的入参里给 |
| 同一个 `query.js` 每次点菜单都重新下载 | `Ext.Loader.loadScript`（build 21662 行）内部不去重，加载状态要外壳自己记账（先查 `window[名称 + '_Query']`） |
| 脚本 URL 不存在时页面既不报错也不出面板 | `loadScript` 失败只回调 `onError`，不抛异常；外壳落到"页面不可用"视图并写明是脚本没拉到还是没按约定定义工厂 |
| 列布局套整个不生效，只弹一句"列布局加载失败" | 插件 `init` 时组件树还没挂好，`grid.up('panel')` 取不到页签的 `menuCode`，`Ext.raise` 又发生在动态页工厂的回调里，异常被 `loadScript` 吞掉，页签只剩空白；身份解析要挪到 `afterrender` |
| 动态页新增行想自动进编辑不稳 | ERP_A `GridUtil.insertRow` 只做 `store.insert(0, record)` + `grid.scrollTo(0, 0)`，靠 `cellediting: {clicksToEdit: 1}` 让用户单击编辑；grouping 视图里行号不是 store 序号，别自己发明自动开编辑 |
| 自动化打不开列头子菜单 | `dispatchEvent` 合成的 `mouseover` 不会触发 Ext 的子菜单展开，要用真实 hover；菜单项自身的 `click` 合成事件能触发 handler |
| 探针里 `Ext.menu.Item.click()` 报错 | 菜单项没有公开的 `click()`，要触发它的 `handler` 用 `item.el.dom.click()`；`Ext.toolbar.TextItem` 一类纯文本项同理，得挂 `element:'el'` 委托 |
| 换组织的口令框报"请求失败"后用户被踢回登录页 | 组织切换复用 `internal/auth/*`，而 `Hui.util.Api.request` 默认对 401 走刷新链路（桩里 refresh 必 401）→ `expireSession`。这两个端点必须传 `noAuth: true`，登录页同理 |
| 表单校验失败想回显在服务端原文上 | `markInvalid(msg)` 只加 `x-form-invalid` 并写 `errorEl`，`field.isValid()` 仍是 `true`、`invalidText` 仍是默认值——调试要看 `errorEl.dom.innerText` 或 `el.hasCls('x-form-invalid')` |
| 顶栏「退出」点了没反应，也不报错 | `xtype: 'tbtext'` 是 `Ext.toolbar.TextItem`（源码 56 行，继承 `Ext.toolbar.Item`），**没有 `handler` 配置也没有 click 绑定**，写在配置里的 `handler: 'onLogout'` 被静默丢弃。文本型工具条项要挂 `listeners: { element: 'el', click: 'onLogout' }`；`Ext.button.Button` 才有 `handler` |
| 顶栏换域下拉导致整个 Viewport 起不来 | `editable:false` 的 combo 不能带 `selectOnFocus:true`，`ComboBox.initComponent` 会 `Ext.raise`，异常发生在 Viewport 构建链上，页面只剩登录壳 + "请求失败 (undefined)" |
| 退出后用 `history.replaceState` 清了地址栏，下一个账号仍落到"页面不存在" | `Ext.util.History.getToken()` 读的是**内存里的 currentToken**，`replaceState` 不触发 `hashchange`，地址栏干净了 token 还是旧的。退回首页要写真实 hash（`location.hash = '#/'`） |
| 换过一次账号后，切页签会偶发重复开页/报错 | `MainController.destroy` 里 `Ext.util.History.un('tokenchange', …)` 解绑不到 `init` 时绑的 `'change'`（本版本 History 只有 `change`/`ready`），旧账号的控制器一直挂在全局 History 上。绑什么名就解什么名 |
| 列表页点了"搜索"一条请求都不发，也没有报错 | 公共件返回**配置对象**却被页面当组件实例用（`Hui.util.UserNames.combo()` 早期写法）：`GetSearch()` 里 `getValue` 不存在 → `store` 的 `beforeload` 抛错静默中止加载，Ext 既不弹错也不发请求。工厂方法要么返回实例，要么命名成 `xxxConfig` |
| 从表 join 出来的对象列永远是"缺失" | `fields: ['file.storedName']` 与 `dataIndex: 'file.storedName'` 在本版本**不会**自动生成 mapping（探针里 `field.mapping` 是 `null`），`record.get('file.storedName')` 恒为 `undefined`。字段只声明 `file`，renderer 里 `value.originalName` 取，DOM 上看不出错所以只能靠探针 |

未接入（后续阶段）：**写按钮级权限**——Core 的口径是「菜单码即权限码，读写同码」（`Core/sql/seed/006_admin_roles_permissions.sql:32`），
同一页面内读与写没有可判断的第二个码，而 `my-tree` 已经按这个码过滤过菜单，所以页面内的 `hidden` 加了也不改变任何人的界面；
`my-permissions` 已按要求一次加载并缓存（`window.AppPermissions.can`），等接口码拆到页面粒度后再接，清单见
`agents交流/20260927/20260927-004358-ExtJSAgent-回复-CoreAgent-权限码单层口径与接口码页面粒度清单.md`。
列布局的**真实 Host 联调**仍未做（Core 侧 `GridLayoutService` 与三张表已落地，契约已逐字段核对完，
双方仍各自对着契约桩；`sys_grid_layout` 的 `Core/sql/032_grid_layout_full.sql` 与二维上下文的
`Core/sql/058_business_system_context.sql` 都还没在本地库跑过）。System 管理端页面已铺满：用户、角色、菜单、组织、部门、员工、字典、系统配置、登录日志、操作日志、黑名单、接口权限项、多语言资源、举报治理，外加 Job 模块的定时任务（`sys/Job`，路由在 `admin/jobs`，不在 `admin/system` 下）。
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
