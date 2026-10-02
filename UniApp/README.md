# UniApp

Hui 的 UniApp 客户端。微信小程序优先，保留 H5 构建。

技术栈：UniApp（Vue 3）+ TypeScript + Vite + Pinia。

开发任务见 `../docs/Agent任务-UniApp.md`。

## 环境要求

- Node 18 以上（Vite 5 限制）。本机通过 `nvm use 22.14.0` 切换。
- 微信小程序调试需要微信开发者工具，导入 `dist/dev/mp-weixin` 或 `dist/build/mp-weixin`。

```bash
npm install
```

## 命令

| 命令 | 说明 |
|---|---|
| `npm run dev:mp-weixin` | 微信小程序开发构建，产物在 `dist/dev/mp-weixin` |
| `npm run dev:h5` | H5 开发服务，默认 `http://localhost:5175`；未配置API地址时经Vite代理本机Core |
| `npm run build:mp-weixin` | 微信小程序生产构建（读取 `.env.production`） |
| `npm run build:mp-weixin:test` | 微信小程序测试构建（读取 `.env.test`） |
| `npm run build:h5` | H5 生产构建 |
| `npm run type-check` | `vue-tsc` 类型检查 |
| `npm run sync:iconfont` | 从仓库根 `common/iconfont/iconfont.css` 重新生成 `src/styles/iconfont.scss`（含内嵌 woff2 base64） |

## 环境配置

API 地址通过 Vite 环境变量注入，只有 `VITE_` 前缀会进入客户端代码。

| 文件 | 用途 |
|---|---|
| `.env.example` | 模板，只有假值 |
| `.env.development` | `dev:*` 默认使用 |
| `.env.test` | `build --mode test` 使用 |
| `.env.production` | `build` 默认使用 |
| `.env.local` | 本地私有覆盖，已忽略 |

仓库根 `.gitignore` 全局忽略 `.env` 与 `.env.*`，`UniApp/.gitignore` 单独放行上面四个非敏感的构建环境文件。

实测 uni-app 的加载顺序是「模式文件优先」：`.env.development` 会覆盖 `.env.local` 同名变量。本地临时改地址，直接改 `.env.development` 或只保留 `.env.local`（删掉模式文件）才生效。命令行前缀 `VITE_API_BASE_URL=... npm run dev:h5` 同样无效，模式文件里的值仍然生效。

- 本地 Core Host 默认地址为 `http://127.0.0.1:5000`，`.env.development` 已按此配置。
- H5 调试需在 Core 的 `Cors:Origins` 中加入 `http://localhost:5173`。
- 真机调试小程序时，需把 `VITE_API_BASE_URL` 改成局域网 IP，并在开发者工具中关闭域名校验（`manifest.json` 的 `mp-weixin.setting.urlCheck` 已设为 `false`）。
- `manifest.json` 的 `mp-weixin.appid` 留空，由本地填写，不提交真实 AppID。

## 目录

```text
src
├─ api/          接口定义与协议类型（auth / blog / forum / space / social / chat / disk / podcast / recommend / notification / storage / user / system）
├─ components/   easycom 组件，state-block 三态、post-card 博客卡片、topic-card 主题卡片、topic-filter-bar 论坛排序与精华筛选条、space-post-card 动态卡片、content-card 推荐与互动条目的通用内容卡片、podcast-card 播客专辑卡、user-avatar 头像与首字占位、state-icon 图标+计数双态操作、time-split 时间分隔
├─ composables/  use-paged-list 页码分页与三态、use-cursor-list 游标（`nextCursor`）加载与三态、use-notification-badge 未读数与 tabBar 角标
├─ config/       环境变量、存储键、API 路径
├─ pages/        blog（列表 / 详情 / 编辑 / 我的 / 草稿箱 / 收藏）/ forum（论坛 / 专区 / 版块 / 订阅版块 / 主题详情 / 发帖 / 我的主题 / 收藏）/ space（动态 / 详情 / 发布 / 个人主页）/ social（发现用户 / 关注粉丝 / 好友 / 分组 / 黑名单 / 好友申请）/ chat（会话 / 详情 / 建群 / 成员 / 聊天室广场 / 创建聊天室）/ disk（网盘 / 回收站 / 我的分享 / 创建分享）/ podcast（播客与订阅 / 详情播放 / 我创建的播客 / 专辑编辑 / 单集管理 / 单集编辑）/ discover（推荐内容，tabBar 首页）/ me（我的互动三签 / 我的回复 / 我的草稿 / 收藏夹目录 / 夹内条目）/ notification（通知中心）/ profile（资料首页 / 昵称 / 简介）/ mine / index（开发环境诊断，工具页）/ login / error（404 兜底）
├─ platform/     平台差异入口
├─ realtime/     SignalR 边界占位
├─ stores/       Pinia，auth 管会话，users 管作者资料缓存
├─ styles/       iconfont.scss（同步产物，内嵌 woff2 base64，勿手改）
└─ utils/        request / token（会话存储与过期）/ auth-guard / format / storage / upload / navigate / ui / content-route（`contentType` → 详情页路径）/ podcast-admin（播客创作校验与扫描）/ audio-duration（播放器探测音频时长）
scripts/
└─ sync-iconfont.mjs  从仓库根 common/iconfont 生成 src/styles/iconfont.scss
```

## 与 Core 的协议约定

- 接口统一 `/api/v1` 前缀，路径集中在 `src/config/index.ts` 的 `API_PATHS`。
- 成功响应直接是 DTO，没有 `Result<T>` 包装，`request` 直接把数据返回给业务层。
- 错误按 HTTP 状态码处理，兼容 `application/problem+json` 与 ABP 的 `error.message` / `error.details`，统一转成 `ApiError`（含 `status`、`code`、`traceId`）。
- 每个响应的 `X-Trace-Id` 会被读取，出错时落到控制台，便于对服务端日志。
- 分页字段与 Core 对齐：请求 `pageIndex` / `pageSize`，返回 `items` / `totalCount` / `pageIndex` / `pageSize`，类型在 `src/api/types.ts`。
- 可选筛选参数（`keyword` / `tagId` / `groupId` / `ungrouped` …）为空就不带：`uni.request` 会把 `undefined` 序列化成 `key=`，服务端对 `Guid?` / `bool` 的空串绑定不可靠，所以 `get()` 统一剔除 `undefined` / `null` / 空串，「不筛选」在报文上表现为参数缺失。

## 登录与 Token

- `POST /api/v1/auth/login`，入参 `account` / `password`；`account` 支持 `sys_user.account` 与 `sys_user.login_name`。
- 返回 `TokenDto`：`userId` / `tokenType` / `accessToken` / `expiresIn`（秒）/ `refreshToken` / `refreshTokenExpiresAt`（UTC）。当前用户 Id 直接取服务端返回的 `userId`，客户端不解析 JWT。
- `POST /api/v1/auth/refresh`，入参 `refreshToken`；服务端刷新后立即轮换，旧 Refresh Token 作废。
- 会话落在本地存储，键前缀 `aster:`（对齐 Core 的 `Prefixes` 约定），由 `src/utils/token.ts` 统一读写；`src/stores/auth.ts` 只是运行时视图。
- 请求发送前若 Access Token 已到期（提前 60 秒），先刷新再发；`401` 再兜底刷新并重放一次。
- 同一时刻只允许一次刷新，其余请求等待同一个结果，避免并发刷新把新 Token 顶掉。
- 刷新失败即清理会话并跳转登录页；冷启动 `App.onLaunch` 会调用 `authStore.restore()`，Refresh Token 仍有效时自动续期。
- 登录失败时 Core 对账号不存在、密码错误、账号停用统一返回 `401`，客户端不区分具体原因。

## Blog 用户端

只使用用户端 `/api/v1/blog/...`，不接触 `/api/v1/admin/blog/...`。接口定义见 `../docs/Blog接口对接.md`。

| 页面 | 路径 | 能力 |
|---|---|---|
| 博客列表 | `pages/blog/index` | 关键字搜索、标签筛选、触底分页、下拉刷新、发布入口（已退出 tabBar，入口在首页与「我的」页） |
| 文章详情 | `pages/blog/detail` | 正文分段、封面、标签、一级评论树与回复、评论点赞、文章点赞 / 收藏、作者编辑与删除 |
| 编辑 | `pages/blog/editor` | 新增与编辑共用表单、存草稿 / 发布、标签多选、字段级校验 |
| 我的博客 | `pages/blog/mine` | `GET /api/v1/blog/mine` 查本人文章，编辑 / 删除，顶部挂草稿箱入口 |
| 草稿箱 | `pages/blog/drafts` | `/blog/mine?status=0`，行内继续编辑 / 删除 |
| 收藏的博客 | `pages/blog/favorites` | `GET /api/v1/blog/favorites` 分页，显示「收藏于 X 前」 |

- 列表接口在页面 `onShow` 重新拉第一页，发布或点赞后返回列表不会看到旧数据。
- 「我的博客」与草稿箱都走 `/blog/mine`，服务端只放行草稿与已发布两种状态，隐藏文章属管理端能力，客户端不做本地过滤。
- 评论展示压平为两级，提交时 `parentId` 指向被回复的根评论，与服务端评论树语义一致；删除一级评论按服务端语义连带整棵回复树。
- 正文按纯文本 `\n\n` 分段渲染，没有引入 Markdown 依赖。
- 用户 Id 取登录 / 刷新接口返回的 `TokenDto.userId`，存在本地会话里（`aster:user-id`），只用于「是否本人」的界面判断，权限仍由服务端决定。
- 点赞与收藏是 Toggle，计数直接采用服务端返回值，不做本地乐观加减。

## System 用户端（作者资料）

契约见 `../docs/System用户端接口对接.md`。

- `GET /api/v1/users/batch?ids=`：匿名可访问，单次最多 200 个 ID。缓存落在 `src/stores/users.ts`，同一个 ID 不会重复请求；禁止逐个作者调用单用户接口。
- Blog / Forum / Space 的列表与详情现在内联 `authorName / authorAvatar`，页面把条目直接交给 `users.seedAuthors()` 入缓存，卡片照旧按 `userId` 取名，这一页就不再发批量请求；`ensure()` 只留给评论人 / 回复人 / 通知触发人这类服务端仍只给 `userId` 的场景（`seedAuthors` 会一并置位去重标记）。
- 昵称优先级：`nickname > account > 未知用户`；无头像时用 `user-avatar` 的首字圆形占位，不留空白。
- Core 返回的 `avatar` 是站内相对地址，`toFileUrl` 统一补 `API_BASE_URL`，小程序 `image` 组件不认相对路径。
- `GET /api/v1/profile` 渲染「我的」头部与资料首页；`PUT /api/v1/profile` 是整体覆盖，单字段页面一律走 `patchProfile()`：先取当前资料，再合并补丁提交，未暴露的字段按原值回填，避免保存昵称时把性别、生日清掉。
- 资料拆成三页：`pages/profile/edit`（头像 / 生日 / 性别 + 跳转）、`pages/profile/nickname`、`pages/profile/bio`，改一项存一项，长度上限取 `PROFILE_LIMITS`（`name / nickname 100`、`bio 500`、`language 20`）。
- 性别对齐服务端 `short?` + `[Range(1, 2)]`：选项「未填写 / 男 / 女」映射 `undefined / 1 / 2`，选「未填写」时该字段不出现在请求体里，永不上送 0。
- 编辑资料返回后「我的」与博客列表通过缓存合并（`users.merge`）立即显示新昵称、新头像，不额外发批量请求。

## Forum 用户端

只使用用户端 `/api/v1/forum/...`，管理端 `/api/v1/admin/forum/...` 与版主审核接口不在客户端调用。接口定义见 `../docs/Forum接口对接.md`。

| 页面 | 路径 | 能力 |
|---|---|---|
| 论坛 | `pages/forum/index` | 版块筛选、标题搜索、排序与精华筛选条、触底分页、下拉刷新、发帖入口、顶部「按专区逛论坛」「订阅的版块」两条入口（TabBar 页） |
| 专区 | `pages/forum/boards` | `/boards/tree` 按一级版块分组，有子版块列子版块，无子版块把专区自身渲染成卡片，单元格与分组显示主题 / 回复计数，已订阅的版块带「已订阅」胶囊 |
| 版块 | `pages/forum/board` | 版块封面带（主题 / 回复 / 今日 + 最后回复时间）+ 订阅按钮 + 子版块横滑筛选 + 「包含子版块」开关（服务端 `includeChildren`）+ 排序与精华筛选条，分页取该版块主题 |
| 订阅版块 | `pages/forum/subscribes` | `GET /forum/boards/subscribed` 按订阅时间倒序，行内取消订阅，显示主题 / 回复 / 今日与最近活跃 |
| 主题详情 | `pages/forum/detail` | 正文分段、分页回复树、点赞 / 收藏、作者编辑与删除 |
| 发帖 | `pages/forum/post` | 版块选择、新建与编辑共用表单、字段级校验 |
| 我的主题 | `pages/forum/mine` | 按 `authorId` 查询本人主题，编辑 / 删除 |
| 收藏的主题 | `pages/forum/favorites` | `GET /api/v1/forum/favorites` 分页，显示「收藏于 X 前」 |

- 状态常量对齐服务端 `ForumTopicStatus`（`1 已发布`、`2 隐藏`、`3 已关闭`）。隐藏主题服务端不会返回，客户端不再判一次。
- 关闭主题仍可读正文与历史回复，底部输入口换成「主题已关闭，仅可查看回复」，不在客户端复制拒绝逻辑去抢先提示。
- 版块名直接用列表接口内联的 `ForumTopicDto.BoardName`，`topic-card` 不再拉版块树做映射；发帖页的版块选择才用 `/boards/tree`，`flattenBoards` 压平成一行并保留层级（子级用描边样式弱化）。
- 排序与精华筛选由共享组件 `topic-filter-bar` 提供，论坛首页与版块详情页复用：`sort` 取 `lastReply`（默认）/ `createdAt`，顺序仍是服务端的「置顶 → 最后回复 / 创建时间」，客户端不重排。
- 「只看精华」只在勾选时送 `isEssence=true`，取消勾选是不带该字段：服务端把缺省视为不筛选，送 `false` 会变成「只看非精华」。精华标记读 `ForumTopicDto.isEssence`，卡片与详情页给「精华」胶囊。
- 主题数 / 回复数 / 今日贴数 / 最后回复时间由服务端在 `/boards` 与 `/boards/tree` 两处都内联，客户端不再拿字段缺失做兜底，也不为了统计额外发请求。
- 订阅是 `POST` / `DELETE /forum/boards/{boardId}/subscribe`，服务端对重复订阅幂等；`subscribed` 是 `boolean?`，匿名访问不下发，界面按「先登录」渲染而不是当成未订阅。订阅按钮状态随 `onShow` 重拉版块树刷新，所以发帖、回复回版块都能立刻看到最新统计与订阅态。
- 回复按 `createdAt + id` 升序分页，客户端按页累积，`parentId` 保持服务端语义；升序让一级回复先于其回复，已加载部分始终自成完整的两级树。删除一级回复按服务端语义连带整棵回复树，回复数按子树节点数扣减。
- 新增与删除回复只发一个请求并本地改列表，不重取分页（重取会退化成只剩第一页）。
- 详情接口会自增浏览数，界面直接用返回值刷新计数，不做本地 +1。
- Forum 没有草稿态，发帖页只有一个提交按钮，发布前二次确认。

## 文件上传（Storage）

- `POST /api/v1/storage/files`，multipart 字段 `file` + `isPublic`，返回 `FileStorageDto`；封装在 `src/utils/upload.ts`（传输与错误转换）+ `src/api/storage.ts`（协议类型）。
- 上传后的图片用 `contentUrl` 展示，它同样是站内相对地址，仍走 `toFileUrl` 补全。
- 展示用图片一律 `isPublic=true`：`image` 组件在小程序与 H5 都无法给图片请求带 `Authorization`，私有文件对图片展示等于不可读。头像与博客封面已接入（`pages/profile/edit`、`pages/blog/editor`），保留手填地址入口。
- 大小上限、文件为空等错误直接用服务端 `UserFriendlyException` 文案，客户端不再复制一份限制。
- 上传只有 `isPublic`，没有业务归属参数；`bizType` 关系登记目前是管理端能力，用户端接不了。
- `uploadPublicFile` 是公开上传的显式入口（图片、播客音频共用）：播放器与 `image` 组件同样无法给媒体请求带 `Authorization`，私有文件的 `contentUrl` 会被 Storage 的内容接口 401，站内音频只能存成公开文件。

## 收藏列表

- `GET /api/v1/blog/favorites`、`GET /api/v1/forum/favorites`，分页结构与普通列表一致，条目在 `BlogPostDto` / `ForumTopicDto` 之上多一个 `favoriteAt`。
- 顺序即服务端「按收藏时间倒序」的结果，客户端不重排；隐藏主题由服务端过滤，本地不再判断。
- 复用 `post-card` / `topic-card`，收藏时间作为卡片下方的一行说明，入口在「我的」页。

## 发现与推荐流（用户端）

只使用 `/api/v1/recommend/...`。接口定义在 `src/api/recommend.ts`，路径在 `API_PATHS.recommend`。

| 页面 | 路径 | 能力 |
|---|---|---|
| 推荐内容 | `pages/discover/index` | tabBar 首页与冷启动落地页：`GET /recommend/home` 游标加载（游客匿名可看）、下拉刷新、触底续拉、行内「不感兴趣」（登录后可用）、类型与推荐原因胶囊、作者头像昵称与时间、「博客列表」入口 |

- 返回结构是 `{items, nextCursor}` 而不是 `PageResult`：没有总条数，也没有页码，到底只看 `nextCursor` 为空。分页状态因此走 `composables/use-cursor-list`，与页码版 `use-paged-list` 分工不同，不是同一个 composable 的两种模式。
- 游标是服务端给出的 base64 串（含 `=` 填充），请求侧不交给各端行为不一致的查询串序列化，`listHome()` 自己拼 URL 并对游标做 `encodeURIComponent`，保证服务端拿到的就是它上一次下发的原值。
- 条目自带 `title / summary / cover / authorId / authorName / authorAvatar / publishedAt / reason`，展示不再依赖批量用户接口；作者资料仍并入 `users` 缓存（`users.merge`），让 `user-avatar` 的首字与底色占位继续可用。
- `contentType` 对齐 `RECOMMEND_CONTENT_TYPES`（`blog / forum / space / video / game`）。跳转集中在 `utils/content-route.ts`，只映射已有详情页的三种；视频与游戏还没有客户端页面，命中时给一句提示而不是伪造跳转。
- 「不感兴趣」是 `POST /recommend/items/{contentType}/{contentId}/hide`，成功后按当前列表本地过滤（`replaceItems`），不重拉整页；进行中锁住按钮避免重复提交。
- 推荐页需要登录，`onShow` 里按登录态决定是否加载：登录守卫跳转登录页是异步的，回到本页时本地状态已经翻转，只看 `onLoad` 会漏掉这次刷新。

## 「我的」聚合页

| 页面 | 路径 | 能力 |
|---|---|---|
| 我的互动 | `pages/me/activity` | 点赞 / 收藏 / 浏览历史三签（`?kind=likes\|favorites\|history`），时间行带动作动词，收藏页签多「收藏夹目录」入口与行内「收进夹」 |
| 我的回复 | `pages/me/replies` | 全部 / 博客 / 论坛 / 动态 / 视频页签带服务端计数，行内展示被回复内容引用、本人原文与点赞 / 回复数 |
| 我的草稿 | `pages/me/drafts` | 全部 / 博客 / 视频页签带计数，博客草稿跳编辑器，视频草稿只提示 |
| 收藏夹 | `pages/me/folders` | 目录列表（服务端条目数 / 封面 / 公开态 / 更新时间）、新建与改名面板、删除二次确认 |
| 收藏夹内容 | `pages/me/folder` | 头部目录信息、`?id=&name=` 条目分页、行内「移出」 |

- `GET /api/v1/me/likes`、`/me/favorites`、`/me/history` 是跨内容类型的聚合列表（Blog / Forum / Space / Video），返回普通 `PageResult`，条目在原内容字段之上多 `available`（内容是否仍可见）与 `at`（本人点赞 / 收藏 / 最后浏览的时间）。服务端查询只有分页参数，所以这三页不做内容类型筛选，也不在前端过滤分页结果。
- `/me/replies`（+ `/me/replies/counts`）与 `/me/drafts`（+ `/me/drafts/counts`）支持 `contentType` 筛选；「全部」档而是不带该参数，不是发空串。草稿服务端只聚合 Blog 与 Video。
- 与「收藏列表」不冲突：`/blog/favorites`、`/forum/favorites` 是各模块自己的收藏页，`me/favorites` 是所有类型的总览，`favorite-folders` 是收藏之下的二级目录。
- 统一用 `content-card` 渲染：`available === false` 显示「已失效」胶囊并把标题换成提示文案，点击只提示不再跳转。行尾动作位现在是通用插槽（`actionable` / `action-text` / `acting` / `@action`），推荐页是「不感兴趣」、收藏页是「收进夹」、夹内条目是「移出」。
- 收藏夹语义：条目必须先在业务侧收藏过才能入夹（服务端判），从夹里移出不会取消原收藏；`PUT /me/favorite-folders/{id}` 是整体覆盖，改名时描述与公开态一起回填。只有 `blog / forum / space / video` 能入夹，失效行与游戏内容不给动作入口。
- 点赞与收藏的 Toggle 仍在各自内容详情页（博客详情、主题详情、动态详情），聚合页只做展示与跳转。

## Space 动态（用户端）

只使用 `/api/v1/space/...`，管理端 `/api/v1/admin/space/...` 不在客户端调用。契约以 `Core/modules/Space` 源码为准，`../docs/Space接口对接.md` 尚未同步（缺响应形状与错误文案）。

| 页面 | 路径 | 能力 |
|---|---|---|
| 动态 | `pages/space/index` | 服务端判定可见范围的动态流、触底分页、下拉刷新、发布入口（TabBar 页） |
| 动态详情 | `pages/space/detail` | 全文与图片大图预览、分页评论树、点赞 / 收藏、作者编辑与删除 |
| 发布 / 编辑 | `pages/space/post` | 正文最多 500 字、≤9 图真实上传、可见范围选择、新建与编辑共用表单 |
| 个人主页 | `pages/space/user` | 资料、关注 / 粉丝 / 动态计数、关注按钮与 `已关注你` 标记、该用户可见动态；「更多」面板给发消息、加好友 / 删除好友、关注 / 取消关注、拉黑；本人多一个编辑资料入口 |

- 可见性（`0 公开 / 1 仅自己 / 2 好友可见`）由服务端判定，客户端不本地过滤，也不在列表里补判断。
- 评论按 `createdAt + id` 升序分页，页内是**平铺列表**，客户端按页累积后按 `parentId` 回溯一级回复重建成两级树，与 Forum 一致；升序保证一级评论早于其回复，已加载部分始终自成完整的树。删除一级评论连带整棵子树，回复数按子树节点数扣减。
- 新增与删除评论都只发一个请求并在本地改列表，不重取分页：重取会退化成只剩第一页，丢掉已累积的页。
- 动态详情不可见或不存在时返回标准 problem+json 404；评论接口继续按业务异常返回「动态不存在或无权查看。」。
- 点赞接口返回 `{active,count}`，计数直接采用服务端结果。
- 收藏走 `POST /space/posts/{id}/favorite`，同样是 Toggle 且返回 `{active,count}`；详情接口只下发 `favorited`、不下发收藏总数，所以收藏数在用户点过一次之后才显示，不预填 0 冒充。
- `posts/save` 与新增评论返回裸 Guid，删除返回 204，客户端不期待响应体。
- 动态没有浏览量字段，界面不显示「N 阅读」。
- 动态正文服务端为 `text` 无长度上限，输入框因此不设 `maxlength`；评论列宽 `varchar(1000)`，输入框按 1000 限。

## Social 社交（用户端）

只使用 `/api/v1/social/...`。联系人分组与拉黑已接用户端。

| 页面 | 路径 | 能力 |
|---|---|---|
| 发现用户 | `pages/social/find` | 关键字搜索分页、关注 / 取关、加好友申请、`好友 / 已关注你` 标记 |
| 关注 / 粉丝 | `pages/social/follow` | 同一页按 `type` 切换，触底分页，显示账号与关注时间；条目按服务端内联的 `isFollowing` / `isFollowedBy` 直接给「关注」按钮或「互相关注」标记 |
| 好友 | `pages/social/friends` | `GET /friends/page` 服务端分页 + 分组筛选条（带计数，选分组发 `groupId`、选未分组发 `ungrouped=true`），行内「更多」面板：设置分组、修改备注、发送消息、删除好友、拉黑 |
| 联系人分组 | `pages/social/groups` | `GET /groups/summary` 一次拿分组列表（含组内好友数）与未分组人数、「N 位好友还没有分组」直达好友页未分组档位、FAB 新建、行内改名 / 删除 |
| 黑名单 | `pages/social/blocks` | `GET /blocks/page` 按拉黑时间倒序分页 + 取消拉黑，顶部说明服务端真实连带效果 |
| 好友申请 | `pages/social/requests` | 收到的（接受 / 拒绝）与发出的（状态） |

- 关注状态用 `GET /api/v1/social/users/{userId}/follow-state`（需登录）取初始态，`isFollowing` 驱动按钮、`isFollowedBy` 驱动 `已关注你` 标记；关注 / 取关两个方法都无响应体，成功后本地翻转标记并刷新计数。游客不发这个请求，由登录守卫在点击时接管。
- `PUT /friends/{friendId}` 是整体覆盖，提交备注时必须回填原 `groupId`，改分组时回填原 `remark`，否则另一侧会被清空。
- 分组 `POST /groups/save` 新建与改名共用：带 `id` 是更新，名称唯一由服务端校验；`Sort` 已改为可选，缺省排在末尾，客户端不再回填假排序值。删除分组会把组内好友变成未分组，不影响好友关系。
- 拉黑解除双向关注与待处理好友申请，但保留好友关系、不阻止对方看已公开内容，文案按服务端行为写，不谎称「解除好友」。
- `follow-stats` 的计数不区分被禁用用户，可能大于列表长度，界面按接口原值显示。
- 好友关系是两条独立有向记录，判断「是否好友」用 `GET /social/friends/{userId}/state` 单条查询，个人主页的动作面板靠它决定「加好友 / 删除好友」，不再进页就拉一次全量好友。
- 关注 / 粉丝列表按 `follow.createdAt + id` 倒序分页且只返回启用用户，条目自带昵称、头像与服务端内联的 `isFollowing` / `isFollowedBy`，直接并入 users 缓存，不再发批量用户请求；`undefined`（匿名）与 `false`（未关注）含义不同，不能按 `false` 渲染按钮。
- 好友与黑名单都走服务端分页。组内人数与未分组人数由 `GET /social/groups/summary` 内联，好友页筛选条直接带计数，「未分组」档位走 `ungrouped=true`（服务端此时忽略 `groupId`），客户端不再为了统计拉一次全量好友。
- 全量 `GET /social/friends` 只剩建群、会话列表与群邀请三处用得到：那里要的是可勾选的完整名单，不是分页展示。
- 分组、好友申请仍是全量数组，页面只有空态与错误态，不做假分页。

## Chat 与聊天室（用户端）

只使用 `/api/v1/chat/...`。会话类型对齐服务端 `ChatSessionTypes`（`private / group / room`），成员角色 `owner / member`，界面按这两个枚举决定给什么动作。

| 页面 | 路径 | 能力 |
|---|---|---|
| 会话列表 | `pages/chat/index` | 私聊 / 群聊 / 聊天室混排、未读数、成员入口（TabBar 页） |
| 聊天详情 | `pages/chat/detail` | 升序历史消息分页、文本发送、按天 `time-split` 分组、已读上报、媒体消息走受权代理地址 |
| 建群 | `pages/chat/group` | 好友多选建群 |
| 会话成员 | `pages/chat/members` | 成员按 `joinedAt` 升序、`共 N 人 · 在线 N 人`、创建人 / 群主 / 我 / 在线离线标记 + 「N 分钟前加入」；本人一行给群昵称入口；所有者→邀请好友（面板多选 + 余量提示，一次 `POST /members/batch`）与行内移除，非所有者→`POST /leave`，私聊不给动作 |
| 聊天室广场 | `pages/chat/rooms` | 服务端 `keyword` 搜索公开聊天室、`进入` / `进入并加入` 双态、已加入按 `listSessions()` 的 room 会话比对 |
| 创建聊天室 | `pages/chat/room-create` | 名称必填带计数、简介选填、公开开关，成功直接进房 |

- 权限判定交给服务端：所有者退出、非所有者邀请都会被接口拒绝，客户端只按 `role` 收敛入口，不复制权限逻辑。
- 邀请是一次 `POST /members/batch`，返回值是真正新增的人数而不是请求人数，所以提示要区分「已邀请 N 人加入」「M 人已在会话中」；服务端单会话上限 200 人，邀请面板按当前成员数先算余量。
- 移除成员与群内昵称都不返回内容：移除成功后本地删行，昵称 `PUT /members/me/nickname` 传空串即清空恢复账号名（上限 100 字符）。
- 聊天室列表只有服务端放行的公开房间，成员数与在线数取接口原值，客户端不估算。

## 通知中心与未读角标

- 通知类型对齐服务端 `NotificationTypes`（`system / comment / reply / like / follow / friend-request`），跳转按 `bizType + bizId` 决定；`bizType` 取值来自 `blog / forum-topic / space-post / user / friend-request`，系统通知可以没有 `bizType`，此时只标已读不跳转。
- 已读只有「单条 `POST /notifications/{id}/read`」和「全部 `POST /notifications/read-all`」两种，后者不区分当前筛选，操作前用 `showConfirm` 说清范围。
- 未读数与 tabBar 角标共用 `composables/use-notification-badge` 的模块级状态：`App` 回到前台、「我的」页显示、单条已读、全部已读刷的是同一份，避免页面数字和角标互相对不上。角标只打在「我的」（索引 4），超过 99 归 `99+`，tabBar 未渲染时静默失败。
- 触发人昵称走 `users` 批量缓存补齐：服务端不返回触发人资料，客户端也不逐条查单用户。

## CloudDisk 网盘（用户端）

只使用 `/api/v1/disk/...`，管理端接口不在客户端调用。条目类型对齐服务端 `DiskEntryTypes`（`folder / file`），路径集中在 `API_PATHS.disk`，协议类型在 `src/api/disk.ts`。

| 页面 | 路径 | 能力 |
|---|---|---|
| 网盘 | `pages/disk/index` | 容量条（已用 / 配额 + 百分比 + 「N 个文件 · 剩余 X」）、目录浏览与返回上级、FAB 上传文件 / 新建目录、行内下载 / 重命名 / 移动 / 删除 |
| 回收站 | `pages/disk/recycle` | 还原、彻底删除、清空回收站 |
| 我的分享 | `pages/disk/shares` | 分享列表（复制链接 / 取消）、三态到期文案 |
| 创建分享 | `pages/disk/share` | 有效期选择、生成后回显链接与失效时间点 |

- 上传是 `POST /api/v1/disk/files` 的 multipart，字段为 `file` + 可选 `parentId`（根目录不带）；一次最多选 9 个，逐个上传并用 loading 报「上传中 i/N」，中途失败即停止并刷新列表，成功的数量在完成后一次性提示，不逐个弹 Toast。
- 服务端按「条目类型 → 名称」排序且文件排在目录之前，界面不重排；行内的类型胶囊显示「目录」或文件大小，容量数值统一走 `formatBytes`。
- 重命名 / 新建目录的名称上限 `DISK_NAME_MAX_LENGTH`（60）是客户端自限，服务端只校验「去空格非空 + 同目录不重名」；重命名弹窗回填原名称。
- 移动目标目录用同页浮层做下钻（面包屑 + 返回上级），只列目录；进入移动面板时会清掉操作面板状态，两个面板共用一个浮层。
- 删除一律进回收站，确认文案写明条目名与「随时可以还原」；回收站里区分「还原」和「彻底删除」，后者文案明确不可恢复，清空前先报条数。
- 分享的 `expireHours` 只允许 `0 < x <= 8760`，「永久」是显式送 `expireHours: null`（服务端可空字段，不送 0）；`ShareUrl` 是站内相对路径，展示前经 `toFileUrl` 补全。
- 到期文案：将来时间用 `timeUntil()`（分钟 / 小时 / 天三档，按四舍五入判定档位），已过期用 `formatTime()` 显示具体时间点，不能拿 `timeAgo()` 处理未来时间（会恒显示「刚刚」）。
- 下载走 `utils/upload.downloadFile`（`uni.downloadFile`），地址优先用服务端内联的 `contentUrl`、缺失时退回 `GET /api/v1/disk/files/{id}/content`，两者都由 `resolveUrl` 补 API 前缀并带 `Authorization`，不拼公开直链。

## 播客创作端（用户端）

浏览侧（列表 / 详情 / 播放 / 订阅）此前已接完，这一节只补创作侧：专辑建改、单集增删改、站内音频上传。路径在 `API_PATHS.podcast`，调用与协议类型在 `src/api/podcast.ts`，纯逻辑（校验、状态、时长换算、扫描合并）在 `src/utils/podcast-admin.ts`。

| 页面 | 路径 | 能力 |
|---|---|---|
| 我创建的播客 | `pages/podcast/mine` | 本人专辑列表、新建入口、行内「编辑 / 单集」、下拉刷新 |
| 专辑编辑 | `pages/podcast/editor` | 标题 / 简介 / 封面（上传或手填）/ 分类 / 状态，新建与编辑同一张表单 |
| 单集管理 | `pages/podcast/episodes` | 专辑头 + 单集分页列表、行内编辑与删除、添加单集 |
| 单集编辑 | `pages/podcast/episode-editor` | 标题 / 简介 / 音频上传与时长 / 排序 / 状态 |

- `POST /podcasts/save` 与 `POST /podcasts/{id}/episodes/save` 都是 `Task<Guid>`：200 返回裸 GUID 字符串，客户端按 `string` 收（不是对象），新建专辑拿它直接跳单集管理；`DELETE /podcasts/{id}/episodes/{episodeId}` 是显式 `NoContent()`，按 `void` 收。
- 专辑与单集的新建、编辑都复用同一个 `save` 端点，服务端按 body 的 `id` 区分 upsert，没有第二个接口。
- 状态只暴露服务端真正放行的两个值：`PodcastService.ValidateStatus` 只接受 Draft(0) 与 Published(1)，Hidden(2) 抛「播客状态无效。」，界面上就没有第三档。
- `PodcastDto` / `PodcastEpisodeDto` 不回 `status`，而 `SaveInput.Status` 默认 Draft：编辑既有内容时不回填就会把已发布内容静默降成草稿。界面用 `UNKNOWN_PODCAST_STATUS` 表示「还没确认」，保存前必须显式选一次；只有数据源本身保证是已发布内容的入口（「我创建的播客」「单集管理」扫的是全站已发布列表）才把 `status=1` 带进查询串。
- 可选字段（`cover` / `description` / `categoryId`、单集 `id`）为空时送 `undefined`，不送空串——服务端把空串当合法值；`categoryId` 的「未分类」就是 null，不拿假 Id 顶。
- Core 没有「我创建的专辑」列表接口（`GET /podcasts` 固定 `Status == Published`，也没有作者筛选参数），「我创建的播客」只能有界扫描：登录账号当 `keyword`、`pageSize 200`、最多 5 页，再按内联 `authorId` 精确匹配 + 按 Id 去重。没扫完就在页面上说明结果可能不完整，不做假分页、也不本地缓存草稿 Id 假装能列全；草稿专辑不进全站列表，所以列表顶部直接写清「建完就在单集管理里继续维护」。
- 同样没有读单条单集的接口，编辑单集时按 `pageSize 100` 扫这张专辑的单集、命中即停。
- 音频链路是 `platform.chooseFiles`（H5 文件选择 / 小程序 `chooseMessageFile`）→ 探测时长 → 公开上传，提交的是返回的 `contentUrl`；后缀不在常见音频格式里时只提醒不硬拦。时长取自 `uni.createInnerAudioContext` 的真实回调（`utils/audio-duration.ts`，4 秒超时兜底），拿不到就按 0 保存并在界面上说明，不编一个数。
- 排序提示按服务端口径写：`Sort desc, PublishedAt desc, CreatedAt desc`，值大的排前面，相等时看发布时间。
- 删除单集走 `utils/ui.showConfirm`，文案点清单集名与「音频与专辑的关联一并解除」，成功后本地删行 + 期数减一，不重拉分页；草稿转发布同样有一次确认。表单错误按字段就近显示，成功与失败统一走 toast。
- 管理入口只认服务端内联的 `authorId`：详情页 `authorId` 等于当前登录 Id 才出现「单集管理 / 编辑专辑」。「我的」页里「我的播客」（我创建的）与「播客订阅」（我订阅的）是两个各归各的入口。

## 内容不存在

博客、主题、动态三个详情页命中 `ApiError.status === 404` 时 `redirectTo` 到 `pages/error/404`，给「返回上一页 / 回首页」两个出口，不留白屏。

## 视觉与交互约定

按 `docs/UI设计规范.md` 落地，改界面时先遵守这几条，再看具体页面。

- 唯一取值来源是 `src/uni.scss` 的 `$hui-*` 令牌：色板、字阶（24 / 26 / 28 / 30 / 34 / 40 / 44rpx）、间距（4 倍数）、圆角、控件高度、三档阴影。页面里不再写十六进制色值、裸字号和野间距；`pages.json` 的导航与 tabBar 配色也取同一组值。
- 强调色与 H5 端同为 `#fb7299`。填色（封面带、主按钮、FAB、自己的消息气泡）用 `$hui-color-primary`，白底上的强调文字一律用 `$hui-color-primary-text`（`#d13f6c`），粉字压白底对比度不够。
- 全局基线在 `App.vue`：`page` 定页面底色、正文 28rpx / 行高 1.6、系统字体栈、去 WebKit 点击高亮。页面只写差异，不重复声明正文样式。
- 图标有两套通道。业务图标一律走 `common/iconfont`：`npm run sync:iconfont` 把它同步成 `src/styles/iconfont.scss`（内嵌 woff2 base64，微信小程序不能 `@font-face` 引本地字体文件），用法是 `<view class="hui-glyph is-md icon-<name>" />`，`.hui-glyph` 在 `App.vue` 里给字体族与 `is-xs / is-sm / is-md / is-lg` 四档字号（字体按字号缩放，不需要 `is-inverse`）；**字形定义是同步产物，不在客户端改**，缺图标就请 Core 加进 `common/iconfont`，不要再新增第二套业务 iconfont 包。
- `$hui-icons` 的 data-URI SVG 是图形底座，需要按语义色着色、要实心 / 描边双态、以及共享字体里确实没有的图形（本轮补的 `folder / video / audio / upload / download / undo / trash`）继续用它：`hui-icon-url()` 在编译期拼背景图，配合 `.hui-icon--<name>` 使用，实色底上用 `is-inverse` 反色。data-URI 里拿不到 CSS 变量，颜色必须写成 `%23rrggbb`。
- 状态标记一律 `.hui-chip`（`is-pill / is-accent / is-solid / is-outline / is-top / is-warn / is-on`），语义色只表达状态；点赞 / 收藏 / 评论等操作统一用 `<state-icon>`，它自带 88rpx 热区和实心选中态；列表按天分组用 `<time-split>`，不要写孤零零一行时间文字。
- 个人主页与「我的」用主色实色封面带 + 负 `margin-top` 的浮起面板表达层次（规范禁止大面积渐变与玻璃拟态），装饰只靠色块、图标和留白。
- 按下态用 `hover-class="hui-press"`（浅底）或 `hui-press-dark`（实色控件减不透明度）。**`hover-class` 在 `<text>` 上不生效**（uni-h5 只有少数组件调用 `useHover`，text 渲染成裸 `span`，小程序端同样不接），所以可点击的元素一律写成 `<view>` 或 `<button>`，不要用 `<text>` 当按钮。
- 尺寸：页面左右安全间距固定 `$hui-gap-page-x`（16px）；可点击控件一律 `$hui-tap-height`（88rpx / 44px），只有纯文本输入框用 `$hui-control-height`；固定底栏必须 `padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom))`，对应页面底部预留 200～220rpx 滚动空间。
- 层级靠留白、底色和细描边表达，不用阴影；阴影只允许 `$hui-shadow-pop`（弹层）、`$hui-shadow-bar`（固定底栏）、`$hui-shadow-fab`（悬浮按钮）三种真实浮起场景。每页只保留一种强调色，语义色（成功 / 警示 / 危险）只用于表达状态，且用色块而不是描边。
- 列表与详情统一走 `state-block` 的 loading / empty / error 三态，空态要写 `empty-hint` 给出下一步动作；提交类按钮必须防重复点击并在进行中改文案（保存中 / 发布中 / 发送中）。
- 界面文案只给用户看：不出现 Token、Storage 后端、接口路径之类的实现细节，也不写没有信息量的占位提示。
- 头像底色由 `user-avatar` 按用户 ID 散列到固定的低饱和组，随机或按索引取色都会导致列表刷新时颜色跳变。
- tabBar 用 `src/static/tabbar/` 的 81px 双态 PNG（常态 `#5C636E`、选中 `#FB7299`）。小程序只认本地图片路径，页面里那套 data-URI SVG 用不了，改图标要重新生成 PNG。
- 验证方式：本项目环境截图通道不可用，视觉改动以 `getComputedStyle` 数值断言核对（字号是否落在令牌上、色值是否来自令牌、可点击控件是否 ≥ 88rpx、页面内缩是否 32rpx、有无横向溢出）。

## 尚未对接的部分

- 动态详情权限：`GET /space/posts/{id}` 不可见时返回裸 `NotFound()`，没有 `problem+json`，客户端只能显示「请求失败（HTTP 404）」；同一语义在评论和点赞里是 400 + 明确文案。已请 Core 统一口径。
- 第三方资料：System 只有 `GET /api/v1/profile` 查自己，别人的主页只能拿到昵称、账号、头像，性别 / 生日 / 简介无接口可查。
- 「拒绝好友申请」与「接受」共用一个处理分支，尚未端到端验证过一次拒绝。
- 分页直达最新：Forum 回复、Space 评论都是升序分页，最新评论在最后一页，客户端只能逐页触底才能看到；缺少「取最后 N 条」或倒序参数时，详情页只能默认展示最早一批。
- 私有文件：非公开文件的 `contentUrl` 无法被 `image` 直接读取，缺少短期签名地址；网盘的下载走带 `Authorization` 的内容接口可以绕开，但网盘里的图片没法像博客封面那样直接 `<image>` 预览。
- 微信登录：Core 未提供「code 换 Token」接口，客户端暂不放按钮；接口就绪后在 `src/platform` 补 `uni.login` 取 `code` 的入口。
- 播客创作的音频链路只在 H5 侧做过代码走查：mp-weixin 的 `uni.uploadFile` 依赖服务器域名白名单，`InnerAudioContext` 探测时长与文件选择器（`chooseMessageFile`）在真机上的表现均未验证。
- 实时：Chat / SignalR 服务端已就绪，客户端 `src/realtime/index.ts` 仍是占位，消息靠下拉与触底刷新。

## Core 已提供、客户端待接的能力

这些接口已经在 Core 侧落地，只是 UniApp 还没消费；不是缺口，排进后续轮次即可。

- 我的回复、收藏夹目录、浏览历史、草稿聚合与内容列表的内联作者资料已在第十五阶段接完（见上面的「『我的』聚合页」与 System 一节）；Blog 评论列表仍是裸数组，见上面的接口缺口。
- 推荐行为上报：`POST /api/v1/recommend/events/batch`。客户端还没有浏览行为的采集与节流口径，先不为了接接口造一套假数据。

## 等 Core 补的接口能力

老项目 `APP/vue3-demo` 里剩下这些页面接不了，缺口已写进 `agents交流/20260926/` 回复 CoreAgent 的文档；在 Core 提供之前，客户端不用假数据或本地统计顶位。

- 会话与群管理：会话改名 / 置顶 / 免打扰，群内改角色 / 转移所有者 / 删除会话。踢人、一次批量加成员、本人群内昵称、分组计数与未分组筛选已接完。
- 「我的」聚合仍不齐：`GET /me/likes`、`/me/favorites`、`/me/history` 只有分页参数，不能按 `contentType` 筛选，也没有 `/me/replies/counts` 那样的分类型计数，三页只能整页展示；评论、回复、通知的列表仍只给 `userId`，详情页去不掉 `/users/batch`。
- 收藏夹缺「某内容已收进哪些夹」的查询，收录面板只能列出全部收藏夹盲选，重复收录在界面上看不出来。
- 通知：缺删除单条与按类型计未读数；触发人资料不内联，列表每页都要再发一次批量用户请求。
- 网盘：条目列表不分页、不搜索，没有目录树接口，服务端排序是「条目类型 → 名称」且文件在前；分享 `ShareUrl` 只给相对路径，客户端只能拼 API 地址，缺公网域名配置。
- 播客创作：没有「我创建的专辑」列表（`GET /podcasts` 固定 `Status == Published`，且不按作者筛选）、`PodcastDto` / `PodcastEpisodeDto` 不回 `status`、也没有读单条单集的接口。客户端现在的兜底分别是账号关键词有界扫描、保存前强制重选状态、按 Id 扫单集分页；补上 `mine` 或 `authorId` 参数、回传 `status`、加 `GET /podcasts/{id}/episodes/{episodeId}` 三处都能去掉。
- 其他：头像没有预设列表，客户端只能上传或手填地址。`SaveContactGroupInput.Sort` 已改可选，改名不必再回填排序值。
