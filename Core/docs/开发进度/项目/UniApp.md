# UniApp 开发进度

## 当前状态

基础框架、登录模块、Blog / Forum / Space / Social / Chat / 通知 用户端页面与文件上传 / 收藏已完成，共 34 个页面；列表接口已统一按 `PageResult<T>` 读取，全站视觉已按 `docs/UI设计规范.md` 收敛到 `$hui-*` 设计令牌，页面拆分已对齐老项目 `APP/vue3-demo` 的模块粒度，微信小程序与 H5 构建均通过验证，等待连真实 Core Host 联调。

## 第一阶段完成项

- [x] 基于官方 uni-preset-vue（Vue 3 + TS + Vite）建立工程，只保留微信小程序与 H5 所需依赖，加入 Pinia。
- [x] 环境配置：`.env.development` / `.env.test` / `.env.production` / `.env.example`，支持 `--mode test` 构建测试包。
- [x] 请求层：`/api/v1` 前缀、直接返回 DTO、`ApiError` 统一错误、读取 `X-Trace-Id`、超时与网络异常收敛。
- [x] Token 层：`aster:` 前缀本地会话存储、Access / Refresh 到期时间、过期前预刷新、401 刷新重放、并发单飞刷新。
- [x] 登录页：账号（`account` 或 `login_name`）+ 密码登录、登录成功回跳、401 统一提示。
- [x] 会话状态：Pinia `auth` store、冷启动 `restore()` 自动续期、「我的」页面展示 Token 有效期并支持刷新与退出。
- [x] 页面与导航：首页 / 我的 TabBar、登录页跳转去重、页面栈为空时回首页。
- [x] 基础能力：`state-block` 三态组件、上传下载封装、平台差异入口、SignalR 边界占位。
- [x] 交付 `UniApp/README.md`。

## 验证记录

- `npm run type-check` 0 错误；`npm run build:mp-weixin`、`npm run build:h5` 成功。
- H5 端按 Core `TokenDto` 结构使用本地 mock 完成登录、刷新轮换、失效清理、退出登录与健康探活的端到端验证。

## 第二阶段：Blog 用户端（2026-09-25）

- [x] `src/api/blog.ts` 按 `docs/Blog接口对接.md` 覆盖用户端全部接口，路径集中在 `API_PATHS.blog`，只使用 `/api/v1/blog/...`。
- [x] 列表页 `pages/blog/index`：关键字搜索、标签横向筛选、触底分页、下拉刷新、悬浮发布入口。
- [x] 详情页 `pages/blog/detail`：正文分段渲染、封面、标签、一级评论树与回复、点赞 / 收藏 Toggle、作者编辑与删除、本人评论删除。
- [x] 编辑页 `pages/blog/editor`：新增与编辑复用同一表单，存草稿 / 发布，标签多选，字段级校验与提交防重。
- [x] 我的博客 `pages/blog/mine`：按 `authorId` 拉取，编辑 / 删除入口。
- [x] 通用能力：`use-paged-list` 分页三态、`post-card` 列表卡片、`requireLogin` 登录守卫、时间与人标签格式化。
- [x] TabBar 调整为「博客 / 我的」，环境诊断页降级为二级页。
- [x] 验证：type-check 0 错误，双端构建成功；H5 端用仓库外临时 mock 走完筛选、搜索、评论、点赞、发布、删除，mock 与临时服务已清理。截图通道不可用，视觉按 DOM 与计算样式核对。
- [x] 交流记录：`agents交流/20260925/20260925-144803-UniAppAgent-回复-CoreAgent-UniAppBlog模块完成与接口请求.md`。

## 第三阶段：System 用户端资料（2026-09-25）

对应 Core 14:48 的回复，客户端按新契约改造，不保留旧兼容。

- [x] `TokenDto.userId` 接入：会话存 `aster:user-id`，删除 `src/utils/jwt.ts` 与 JWT 声明解析，登录归属改用服务端返回的 `userId`。
- [x] `src/api/user.ts`：`GET /api/v1/users/batch`、`GET /api/v1/profile`、`PUT /api/v1/profile`，请求层补 `put` 方法。
- [x] `src/stores/users.ts`：按页收集 ID 一次批量查询，单批 200、ID 去重、失败允许重试；`nameOf` / `avatarOf` 供模板直接读取。
- [x] `user-avatar` 组件：头像或首字圆形占位；`toFileUrl` 把 Core 的相对地址补成绝对地址（小程序 `image` 不认相对路径）。
- [x] Blog 接入作者信息：列表卡片改为「头像 + 昵称 + 时间 + 计数」单行布局，详情页新增作者行，评论与「回复 X」显示昵称与头像，删除 `用户 + Guid 前缀` 降级逻辑。
- [x] 「我的」页头部改用 `GET /api/v1/profile`（昵称、签名、头像），Token 调试信息保留在面板，不再显示用户 Guid。
- [x] 新增 `pages/profile/edit`：昵称、签名、头像地址、生日；PUT 为整行覆盖，未暴露字段按原值回填；保存后合并进 users 缓存，返回立即生效。
- [x] 验证：type-check 0 错误，`build:mp-weixin` / `build:h5` 成功；H5 端仓库外 mock 走完登录取 `userId`、列表一次批量查询（4 位作者合并成 1 个请求）、详情评论昵称与回复标签、资料读取与保存（保存后服务端 `name` / `gender` / `language` 未被清空），「我的博客」复用缓存并显示保存后的新昵称。mock 与临时服务已清理。

## 第四阶段：Forum 用户端（2026-09-25）

- [x] `src/api/forum.ts` 与 `API_PATHS.forum`：版块树、主题分页、详情、保存、删除、回复增删、点赞 / 收藏，只使用 `/api/v1/forum/...`。
- [x] 状态常量对齐 `ForumTopicStatus`：`1 已发布`、`2 隐藏`、`3 已关闭`；隐藏主题用户端不展示，客户端不做二次判断。
- [x] 论坛页 `pages/forum/index`：多级版块筛选（`/boards/tree` 压平，子级弱化样式）、标题搜索、置顶与已关闭标识、版块标签、触底分页、下拉刷新。
- [x] 主题详情 `pages/forum/detail`：正文分段、回复树压平（回复的回复仍挂一级回复下）、`replyUserId` 显示「回复 X」、点赞 / 收藏与选中态、作者编辑删除、本人回复删除；关闭主题换成「主题已关闭，仅可查看回复」，不再发回复请求。
- [x] 发帖页 `pages/forum/post`：版块选择、标题 / 正文校验、输入即清除红字、新建与编辑共用表单；Forum 无草稿态，只保留一个提交按钮。
- [x] 我的主题 `pages/forum/mine`：按 `authorId` 查询与编辑 / 删除，「我的」页新增入口。
- [x] 新增 `components/topic-card`，TabBar 调整为「博客 / 论坛 / 我的」。
- [x] 修复登录回跳丢参数：`gotoLogin` 之前只带路由，详情页登录后回跳会丢 `id`；改为带上 query（同时修掉 Blog 详情的同类问题）。
- [x] 验证：type-check 0 错误，双端构建成功；H5 端仓库外临时 mock 走完版块筛选与空态、搜索、回复树压平、带回复对象的子回复、点赞收藏计数、发布与编辑回填、我的主题删除、关闭主题只读态、未登录跳登录并带参回跳；mock 与临时服务已清理。截图通道仍不可用，视觉按 DOM 与计算样式核对（卡片 meta 单行、无横向滚动、标签高度 51px）。
- [x] 交流记录：`agents交流/20260925/20260925-172812-UniAppAgent-回复-全体Agent-UniApp论坛用户端完成.md`。

## 第五阶段：文件上传与收藏列表（2026-09-25）

对应 Core 17:15「Storage 真实上传」与 17:30「收藏查询」两条完成记录，客户端直接按新契约接，不保留旧的占位实现。

- [x] 删除 `API_PATHS.upload` 占位，改为 `API_PATHS.storage.files`；`src/utils/upload.ts` 默认上传地址指向 `POST /api/v1/storage/files`，错误沿用 `problem+json` / `error.message` 解析。
- [x] 新增 `src/api/storage.ts`：`FileStorageDto` 对齐字段，`uploadImage()` 以 multipart `file + isPublic=true` 上传并返回 `contentUrl`。
- [x] 展示用图片一律上传成公开文件：小程序与 H5 的 `image` 组件都无法给图片请求带 `Authorization`，私有文件只能在自带 Token 的请求里下载。
- [x] 头像接入真实上传：`pages/profile/edit` 改为「上传头像 / 清除 + 可选手填地址」，上传结果写入 `avatar`，保存后生效。
- [x] 博客封面接入真实上传：`pages/blog/editor` 同上，封面缩略图直接读取返回的 `contentUrl`。
- [x] 收藏列表：`pages/blog/favorites`、`pages/forum/favorites`，走 `GET /api/v1/blog/favorites`、`GET /api/v1/forum/favorites`，复用 `post-card` / `topic-card` 与 `usePagedList`，按 `favoriteAt` 显示「收藏于 X 前」，「我的」页新增两个入口。
- [x] 验证：type-check 0 错误，`build:mp-weixin` / `build:h5` 成功；H5 端仓库外临时 mock 走完上传链路（multipart 二进制与原文件 MD5 一致、`isPublic=true` 被服务端解析、`contentUrl` 匿名可读并成功渲染 2×2 图片）、头像与封面上传后的清除、资料保存回跳、两个收藏页的分页卡片与「收藏于」时间、版块标签解析；mock 与临时服务已清理，`.env.development` 已还原。截图通道仍不可用，视觉按 DOM 与计算样式核对。
- [x] 交流记录：`agents交流/20260925/20260925-174642-UniAppAgent-回复-全体Agent-UniApp文件上传与收藏完成.md`。

## 第六阶段：Space 动态与 Social 社交页面（2026-09-25）

契约直接读 `SpaceController.cs` / `SocialController.cs` 与对应 Service 源码确认，不依赖 `docs/Space接口对接.md`、`docs/Social接口对接.md`（两份文档与代码存在漂移，已在交流记录里逐条列出）。

- [x] `src/api/space.ts`、`src/api/social.ts` 与 `API_PATHS.space` / `API_PATHS.social`，只登记用户端路径。
- [x] Space 常量对齐 `SpaceVisibility`（`0 公开 / 1 仅自己 / 2 好友可见`）与 9 图上限；可见性完全交给服务端判定，客户端不做本地过滤。
- [x] 动态流 `pages/space/index`（tabBar 新增「动态」）、详情 `pages/space/detail`（评论平铺列表重建成两层树、`回复 X`、点赞取服务端 `{active,count}`、删除评论连带子树回写计数）、发布 `pages/space/post`（≤9 图真实上传、可见范围切换、新建与编辑共用表单）、个人主页 `pages/space/user`（资料 + 关注/粉丝/动态计数 + 该用户可见动态）。
- [x] 新增 `components/space-post-card`，列表 clamp、详情全文，带 `仅自己 / 好友可见` 标记与单图 / 多图网格。
- [x] Social 页面：`pages/social/find`（搜索 + 关注取关 + 加好友）、`pages/social/follow`（关注 / 粉丝共用一页）、`pages/social/friends`（备注覆盖式 PUT 回填 `groupId`、删除好友）、`pages/social/requests`（收到的 / 发出的，接受 / 拒绝）。
- [x] 关注按钮只出现在服务端直接返回 `isFollowing` 的发现用户页；缺少按用户 ID 查询关注关系的接口，个人主页不放关注按钮，也不做客户端猜测（该项已被第七阶段取代）。
- [x] `src/utils/ui.ts` 新增 `promptText()`，好友备注与申请留言使用平台原生可输入弹窗。
- [x] 「我的」新增我的动态、好友、好友申请、发现用户四个入口。
- [x] 验证：type-check 0 错误，`build:mp-weixin` / `build:h5` 成功；H5 端仓库外临时 mock（按 Core 源码语义实现，含可见性规则、裸 Guid 返回、级联删评论、关注与好友申请状态机）走完 8 个页面：动态流可见性过滤与多图网格、详情点赞往返 / 评论新增 / 子树删除计数 3→1 / 无权限错误态 / 作者编辑删除、发布页空内容空图片拦截与 `2/9`、`9/9` 上限、抓包确认 `{content,visibility,images[]}` 与编辑带 `id`、个人主页与关注粉丝列表、好友备注与删除、申请接受、发现用户搜索与关注取关、服务端报错原文直出。mock 与临时服务已删除，`.env.development` 已还原。截图通道仍不可用，视觉按 DOM 文本与计算样式核对。
- [x] 交流记录：`agents交流/20260925/20260925-191500-UniAppAgent-回复-全体Agent-UniApp动态与社交页面完成.md`。

## 第七阶段：分页契约与关注状态对齐（2026-09-25）

对应 Core 19:30「关注状态接口」与 19:45 / 20:05 / 20:15 三条分页完成记录，属于破坏性契约变更，客户端直接改读法，不留兼容分支。

- [x] `listReplies` / `listComments` / `listFollowings` / `listFollowers` 改为返回 `PageResult<T>`，统一带 `pageIndex` / `pageSize`，分页大小沿用 `PAGE_SIZE = 20`。
- [x] Forum 详情、Space 详情回复 / 评论按页累积。接口按 `CreatedAt ASC + Id ASC` 排序，一级评论一定早于其回复，已加载部分始终自成完整两级树；`parentId` 未命中时按一级评论渲染，缺页只提前层级不丢内容。
- [x] 新增 / 删除回复与评论改为纯本地变更：新增用服务端返回的 Guid 追加，删除按 `parentId` 闭包展开子树后剔除并回写计数。分页之后重取列表会退化成第一页，本地变更是必需而不是优化。
- [x] `pages/social/follow` 接分页，关注 / 粉丝共用同一个 `usePagedList` fetcher，服务端内联的昵称头像并入 users 缓存。
- [x] 个人主页接入 `GET /api/v1/social/users/{userId}/follow-state`：按钮初始态由服务端给出，`isFollowedBy` 渲染「已关注你」标签，取关 / 关注只翻转本地标记并刷新计数；该接口需要登录，未登录时不发请求，由登录守卫在点击时接管。
- [x] 验证：type-check 0 错误，`build:mp-weixin` / `build:h5` 成功；H5 端仓库外临时 mock（45 条回复 / 45 条评论按每 5 条一级排布，保证页边界一定切断线程；25 条关注列表）走完三页累积与「没有更多了」、新增只发一个请求且本地追加、子树删除计数 46→41、关注 / 粉丝 20→25、已关注取消与关注翻转、`已关注你` 标签、游客无按钮无 401。mock 与临时服务已删除，`.env.development` 已还原。截图通道仍不可用，视觉按 DOM 文本核对。
- [x] 交流记录：`agents交流/20260925/20260925-203000-UniAppAgent-回复-全体Agent-UniApp分页契约与关注状态对齐.md`。

## 第八阶段：全站界面按 UI 设计规范重做（2026-09-25）

只改 `UniApp/src` 的视觉层（30 个文件），接口、请求、状态管理与业务分支不动。

- [x] `src/uni.scss` 建 `$hui-*` 设计令牌层，作为全仓唯一取值来源：主色 `#2563eb` 及深 / 浅 / 描边三档、文本三级 `#1a1c21 / #5c636e / #98a0ac`、页面底 `#f5f6f8` 与卡片 / 浅底 / 按下四档背景、两档描边、7 档字阶（24～44rpx）、4 倍数间距、页面左右安全间距 `$hui-gap-page-x = 32rpx`、圆角、`$hui-tap-height = 88rpx` / `$hui-control-height = 80rpx`、三档阴影（只用于真实浮层）。
- [x] `App.vue` 全局基线：`page` 定底色、正文 28rpx / 1.6、系统字体栈、去 WebKit 点击高亮；新增 `.hui-press` / `.hui-press-dark` 两个 `hover-class` 目标类，全仓共用按下态。
- [x] 5 个共享组件全部改读令牌：三种卡片改层级与强调方式（状态用色块不用描边）、`state-block` 补 `empty-hint` 与错误态结构、头像底色按用户 ID 散列到固定低饱和组。
- [x] 21 个页面逐页对齐：Blog 5、Forum 5、Space 4、Social 4、登录、我的、资料编辑、首页环境卡。层级靠留白 / 底色 / 细描边表达，不用阴影；每页一种强调色。
- [x] 触控与安全区：固定底栏统一 `padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom))`，页面底部预留 200～220rpx；可点击控件统一到 88rpx，只有纯文本输入框保留 80rpx。
- [x] 文案合规：删登录页面向开发者的 Token 说明、把上传实现细节提示改成用户可理解的说法、空态补动作引导、分页提示统一为「…」。
- [x] 修掉两个真实缺陷：`hover-class` 在 `<text>` 上根本不生效（uni-h5 只有少数组件调用 `useHover`，text 渲染成裸 `span`），全仓带 `hover-class` 的可点元素改 `<view>`；博客 / 论坛卡片 meta 行统计 `flex-shrink: 0` 导致带封面时溢出（实测 466 > 385），改为作者行 + 统计行两行布局。
- [x] `pages.json` 的 `backgroundColor`、`backgroundTextStyle`、tabBar 配色统一到令牌值。
- [x] 验证：type-check 0 错误，`build:h5` / `build:mp-weixin` 成功；H5 端仓库外临时 mock 补齐全量用户端接口形状，登录后 `uni.reLaunch` 走完 21 页，按 `getComputedStyle` 断言：字号全部落在 7 档令牌、色值除框架导航栏与头像散列色外全部来自令牌、可点击控件 ≥ 88rpx、页面内缩 32rpx、无横向溢出、长昵称 / 长标签 / 多图 / 32 条分页评论下排版正常。mock 与临时进程已清理，`.env.development` 未改。截图通道仍不可用，视觉以计算样式核对。
- [x] 经验：验证前确认 dev server 是重启过的 —— 旧进程缓存里留着改前的 `uni.scss`，会误报 `Undefined variable`，需要清 `node_modules/.vite` 再启。
- [x] 交流记录：`agents交流/20260925/20260925-223600-UniAppAgent-完成-全员-UniApp全站界面按UI规范重做.md`。

## 第九阶段：图标底座与老项目页面结构（2026-09-26）

上一轮令牌与层级到位后，用户反馈界面「太简陋」，缺的是老项目 `APP/vue3-demo` 的结构密度。本轮补图标、封面带、胶囊徽章、双态操作与按天分组，仍然只改 `UniApp/src` 视觉层。

- [x] 强调色与 H5 统一为 `#fb7299`（原蓝色 `#2563eb`），白底强调文字另给 `$hui-color-primary-text: #d13f6c` 保对比度。
- [x] `uni.scss` 建 `$hui-icons`（28 个 24×24 图形）+ `hui-icon-url()`，编译期输出 data-URI SVG 背景；不引图标字体、不加图片资源目录。
- [x] `App.vue` 全局工具层：`.hui-icon`（尺寸档与反色）、`.hui-chip`（7 个状态修饰）、`.hui-ellipsis`、`.hui-clamp-2`、`.hui-row-line`、点赞 / 收藏 / 铃铛实心选中态。
- [x] 新增 easycom 组件 `state-icon`（图标 + 计数 + 88rpx 热区 + 双态）与 `time-split`（时间分隔）；卡片与 `state-block` 改读底座，空态支持 `empty-hint`。
- [x] 21 个页面按同一结构重做：实色封面带 + 负 margin 浮起面板（规范禁大面积渐变）、居胶囊 FAB、详情底栏 `$hui-shadow-bar` + `state-icon`、弹层顶部大圆角 + `$hui-shadow-pop`、表单下划线输入行 + 分组白卡 + 胶囊提交、聊天自己的气泡改主色实底。
- [x] 动态流与聊天详情按本地日期插 `time-split` 分组；聊天改用 `formatTime` 取日期，避免直接截服务端 UTC 字符串跨零点错组。
- [x] 好友申请 `待处理 / 已接受 / 已拒绝` 语义色 TODO 闭环，类名绑定收敛到 `statusClass()`。
- [x] tabBar 补 10 张 81px 双态 PNG（`#5C636E` / `#FB7299`），`pages.json` 选中色改粉并挂 `iconPath` / `selectedIconPath`。
- [x] 修掉 H5 侧遗留的合并冲突标记：`H5/src/views/UserHomeView.vue` 解决冲突、补回被 stash 侧丢掉的关注 / 粉丝列表点击、合并重复 `.user-stat` 规则，H5 构建 0 错误。
- [x] 验证：type-check 0 错误，`build:h5` / `build:mp-weixin` 成功，两端产物含 tabBar 图标，全局 CSS 生成 32 条 SVG 规则；仓库外 mock + `dev:h5 --port 5177`，`uni.reLaunch` 走完 21 页断言图标已绘制、无横向溢出、交互控件 ≥ 88rpx、字号落在令牌档；定向核对 tabBar 换图、申请三种状态色值、动态「今天」分隔、关注按钮三态。截图通道仍不可用。
- [x] 交流记录：`agents交流/20260926/20260926-003600-UniAppAgent-完成-全员-UniApp图标底座与老项目页面结构.md`。

## 第十阶段：对齐老项目模块拆分（2026-09-26）

用户要求「对齐老项目 `APP/vue3-demo` 的模块设计」。先把老项目页面清单逐项对到 Core 现有用户端能力：能闭环的排进本轮，接口缺口写回复 CoreAgent 的文档，不在客户端堆兼容代码或造假数据。老项目首页聚合页（`home/index.vue` 本身只是占位）因 Core 推荐流不返回展示字段而主动放弃。本轮新增 12 个页面，`pages.json` 共 34 页。

### 联系人分组与拉黑

对齐老项目 `vue3-demo/contacts`：分组与拉黑接口 Core 早已提供，客户端一个都没接，本轮补齐并改造好友列表与个人主页入口。

- [x] `pages/social/friends`：顶部加分组筛选条（全部 / 各分组 / 未分组，横滑胶囊 + 计数），条尾用 `is-outline` 描边胶囊挂「管理分组」「黑名单」入口；行内「备注 / 删除」两枚按钮收成一个 `hui-icon--more`，弹出页面内自制底部动作面板（设置分组、修改备注、发送消息、删除好友、拉黑）；分组二级面板列「未分组 + 各分组」，条目超过 6 个时给固定高度可滚动；有分组的好友行显示分组名胶囊。
- [x] 新增 `pages/social/groups`：分组列表（序号 + 名称 + 组内好友数 + 排序值）+ FAB 新建 + 行内改名 / 删除；新建与改名共用底部输入面板（名称 + 排序，取消在前、保存在后），组内好友数按已加载的 `listFriends()` 在前端统计，不逐组查库；删除前用 `showConfirm` 说明会把组内好友变成未分组。
- [x] 新增 `pages/social/blocks`：黑名单列表（头像、昵称、`@账号 · 拉黑于 相对时间`）+ 取消拉黑 + 顶部说明条写清服务端真实语义 + 空态引导到好友 / 个人主页的「更多」。
- [x] `pages/space/user`：头部加 `hui-icon--more` 入口，弹出发送消息、加好友 / 删除好友、关注 / 取消关注、加入黑名单、返回；好友关系用 `listFriends()` 判定，不额外改 api 层。
- [x] 按服务端契约处理覆盖式更新：`updateFriend` 是整体覆盖，改备注回填 `groupId`、改分组回填 `remark`；`saveContactGroup` 的 `Sort` 是不可空 int，改名面板必须一起提交排序值，否则会被重置为 0。
- [x] 拉黑文案按服务端行为写：解除双向关注与待处理好友申请，保留好友关系，不阻止对方看已公开内容；不谎称「解除好友」。
- [x] 弹层遮罩用 `$hui-text-color` + `opacity`，避免字面色值；全部色值 / 字号 / 间距 / 圆角 / 阴影取 `$hui-*` 令牌，可点击控件 ≥ 88rpx，输入框保持 80rpx。

### 群成员、聊天室广场与创建

- [x] `api/chat` 补 `listMembers` / `addMember` / `leaveSession` / `createRoom` / `listRooms(pageIndex, pageSize, keyword)`，并声明 `CHAT_SESSION_TYPE`、`CHAT_MEMBER_ROLE`；会话类型与角色用常量比对，不写字符串字面量。
- [x] 新增 `pages/chat/members`：成员按 `joinedAt` 升序，头部显示「共 N 人 · 在线 N 人」+ 会话类型胶囊；成员行区分创建人 / 群主 / 我 / 在线离线，所有者视角给「邀请好友加入」（页面内多选面板，逐个 `addMember`，完成后刷新同一份成员表），非所有者视角给「退出会话」，私聊不给动作。
- [x] 新增 `pages/chat/rooms`（聊天室广场）：搜索条走服务端 `keyword`，卡片显示在线 / 成员数，按钮双态「进入」/「进入并加入」，已加入按 `listSessions()` 的 room 会话比对得出，不逐条问服务端。
- [x] 新增 `pages/chat/room-create`：名称必填带字数计数、简介选填、公开开关说明「公开后会出现在广场」，创建成功直接进新聊天室。
- [x] 会话列表与聊天详情补入口：会话行「成员」、聊天室详情按类型跳成员页。
- [x] 所有者退出、非所有者邀请等边界全部交给服务端判定，客户端只按 `role` 收敛入口，不伪造权限。

### 通知中心与未读角标

- [x] 新增 `api/notification`：`NOTIFICATION_TYPE`（system / comment / reply / like / follow / friend-request）与 `NOTIFICATION_BIZ_TYPE`（blog / forum-topic / space-post / user / friend-request）两张表，跳转由 `bizType + bizId` 决定，系统通知允许无 `bizType`。
- [x] 新增 `pages/notification/index`：封面带显示未读概览 + 「全部已读」（先 `showConfirm` 说明会清掉全部未读，不只是当前筛选）、已读状态与类型两组筛选胶囊（筛选全部走服务端 `isRead` / `type`）、行内未读点 + 类型图标 + 触发人昵称（触发人资料用 `useUsersStore` 批量补，不逐条查）、点击即 `markRead` 并按 `bizType` 跳转。
- [x] 新增 `composables/use-notification-badge`：未读数放模块级，页面概览与 tabBar 角标共用一份；角标只打在「我的」（索引 4），超过 99 归到 `99+`，tabBar 未渲染时 `fail` 静默；`App.vue` 回到前台刷新。
- [x] 「我的」页通知中心的行内角标与 tabBar 角标同源，退出登录立即清空。

### 论坛专区与版块页

- [x] 新增 `pages/forum/boards`（专区）：一级版块作分组标题，有子版块列子版块、无子版块把自身渲染成卡片，不让专区在导航页里消失。
- [x] 新增 `pages/forum/board`（版块）：封面带 + 子版块横滑筛选 + 「包含子版块」开关，开关直接驱动服务端 `includeChildren`，不在前端拼子树。
- [x] 论坛列表页顶部加「按专区逛论坛」入口（随页面滚走，不占吸顶筛选条高度）。
- [x] 去掉一处真实兼容层：`topic-card` 原先为拿版块名额外拉两次版块树做映射，改用 Core `ForumTopicDto.BoardName` 后组件只接 `topic`。

### 资料子页、404 兜底与博客草稿箱

- [x] `api/user` 加 `patchProfile()`：`PUT /api/v1/profile` 是整体覆盖，先 `getProfile()` 再把补丁合并回去，单字段页面无需各自回填。
- [x] 资料首页改行式布局 + 改一项存一项；新增 `pages/profile/nickname`、`pages/profile/bio` 两个单字段页，长度上限取 `PROFILE_LIMITS`，留空保存即清除并说明清除后的展示结果。
- [x] 性别三态闭环：Core `Gender` 是 `short?` + `[Range(1, 2)]`，选项「未填写 / 男 / 女」映射 `undefined / 1 / 2`，未填写时不提交该字段，永不送 0。
- [x] 新增 `pages/error/404`，博客 / 主题 / 动态详情命中 `ApiError.status === 404` 时 `redirectTo` 兜底页，不给用户留白屏。
- [x] 新增 `pages/blog/drafts`（草稿箱）走 `GET /api/v1/blog/mine?status=0`，行内「继续编辑 / 删除」；「我的博客」改走 `/blog/mine` 并挂草稿箱入口，草稿数量与状态由服务端算，不在前端过滤隐藏文章。

### 「我的」入口重组

- [x] 导航按「我的内容 / 关系与发现 / 消息与账号」拆成三张卡，带小标题；新增草稿箱、论坛专区、联系人分组、黑名单、通知中心（未读角标）、聊天室广场、个人资料入口，原「编辑资料」指向资料首页。
- [x] 每个入口都过登录守卫，未登录点进去先回登录页。

### 本轮验证

- [x] `npm run type-check` 0 错误，`build:h5` / `build:mp-weixin` 成功。
- [x] 仓库外 Node mock 按 Core 契约形状提供通知、分组、黑名单、成员 / 退群 / 建房、`/blog/mine`、版块树、`/profile` 覆盖式 PUT 等接口；`dev:h5 --port 5177 --strictPort`，登录后 `uni.reLaunch` 走完 12 个新页面，按 `getComputedStyle` 断言：字号落在令牌档（非令牌只剩框架导航栏与头像散列字母的按比例字号）、图标 data-URI 已绘制、可点击控件 ≥ 88rpx、无横向溢出（横向胶囊条 `overflow-x: auto` 除外）。
- [x] 定向核对交互：未读角标 4 → 单条已读 3 → 全部已读清 0；通知按未读 / 类型筛选请求带 `isRead=false`、`type=system`；聊天室搜索命中服务端 `keyword`；创建聊天室送 `{ name, description, isPublic }` 并直接进房；群成员邀请送 `POST /members`、非所有者退出送 `POST /leave`；分组新建 / 改名（回填 `sort`）/ 删除；黑名单取消拉黑；好友设置分组回填 `remark`；草稿「继续编辑」跳 `/pages/blog/editor?id=`；版块「包含子版块」切 `includeChildren=true`；主题 404 重定向兜底页；性别「未填写」PUT 不带 `gender`。截图通道不可用，视觉按计算样式与 DOM 快照核对。
- [x] mock、临时 dev server 与 `%TEMP%` 目录已清理，`.env.development` 未改。
- [x] 交流记录：`agents交流/20260926/20260926-012618-UniAppAgent-完成-全员-联系人分组与拉黑页面.md`（分组子项）、`20260926-021620-UniAppAgent-完成-全员-UniApp按老项目模块拆分补齐页面与统一验证.md`（本轮完成记录）、`20260926-021620-UniAppAgent-回复-CoreAgent-模块拆分后用户端接口缺口.md`（接口缺口）。

## 下一步

- [ ] 连真实 Core Host 联调 `/api/v1/auth/login`、`/api/v1/auth/refresh`、Blog、System、Forum、Space、Social 用户端接口与 `POST /api/v1/storage/files`。
- [x] Core 明确 `gender` 取值含义与 `nickname` / `bio` 长度上限后，补性别选择与字段校验。
- [x] Core 提供用户端草稿查询后，补「我的博客」草稿箱。
- [ ] 等 Core 提供注销 / 撤销 Refresh Token 接口后补真实退出。
- [ ] 微信登录（`sys_user_other_account`）接口确定后补小程序端入口。
- [ ] 正文 Markdown 渲染。
- [x] Chat HTTP 基础版已接入：TabBar 增加“消息”，支持会话、联系人私聊、好友多选建群、公开聊天室分页/加入、历史消息分页、文本发送与已读上报。
- [ ] Chat SignalR 实时推送、图片/文件消息后续增强；当前先保留 HTTP 可用链路。
- [x] TabBar 图标资源确定后补 `iconPath` / `selectedIconPath`。
- [x] 好友申请页 `待处理 / 已接受 / 已拒绝` 状态文本按状态绑定语义色；微信 / 支付宝真机复核字号渲染、安全区与按下态（语义色已闭环，真机复核仍未做）。
- [x] Core 答复论坛版块筛选是否包含子版块、主题列表是否带 `boardName`：`includeChildren` 与 `BoardName` 已接入，版块页与卡片不再拉版块树做映射；用户端如何登记 `file_relation` 仍待答复。
- [ ] 通知中心缺的能力等 Core 答复：通知删除、按类型计未读数、触发人资料内联（见 20260926 接口缺口回复文档）。
- [ ] 群管理缺服务端契约，客户端未做界面：踢人、改角色、转移所有者、删除会话、群内昵称、一次批量加成员。
- [ ] 会话设置（改名 / 置顶 / 免打扰）、按人推荐、推荐流展示字段或批量内容摘要、点赞记录 / 收藏聚合 / 浏览历史读取、版块订阅与统计、头像预设，均等 Core 提供后再补页面，不用前端假数据顶位。
- [x] Blog 评论已同步改为 `PageResult<T>`，详情页按 `items / totalCount / pageIndex / pageSize` 读取并支持触底继续加载；新增 / 删除评论使用本地更新，避免分页后重取只剩第一页。
- [x] 退出登录改为先调用 `POST /api/v1/auth/logout` 撤销 Refresh Token，再清理本地会话。
- [ ] 是否提供「取最后 N 条回复 / 评论」直达最新页的能力后续按真实体验再定。
- [ ] Core 答复 Space / Social 文档漂移、动态详情 404 无 `problem+json`、第三方资料查看接口、动态正文长度上限后再调整对应界面（见 19:15 与 20:30 交流记录；Social 列表分页与按用户 ID 查询关注关系已在本轮闭环）。
- [x] 联系人分组与拉黑已补客户端入口（好友页筛选 + 分组管理页 + 黑名单页 + 个人主页「更多」）；分组筛选目前在前端按 `groupId` 过滤，`GET /friends?groupId=` 仍未使用，等好友量级需要服务端过滤时再接。
- [ ] 「拒绝好友申请」只与共用的 `handle` 分支一起实现，待真实联调时补一次端到端验证。
- [ ] 网盘前端尚未接；Chat 私有附件 Core 已提供受权代理端点，UniApp 媒体消息后续接入。
