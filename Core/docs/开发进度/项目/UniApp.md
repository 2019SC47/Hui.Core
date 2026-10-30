# UniApp 开发进度

## 2026-10-21 播客播放失败重试与视频弱网续播锚点

依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 50 行。只改 UniApp 播客音频与视频详情，不碰其他切片文件。

- 播客音频原先 `onError` 只把播放态置为 false，小程序端 `BackgroundAudioManager` 根本没有 `onError`：弱网失败后播放条显示「已暂停」，只调 `play()` 不会重新拉流，用户只看到静音。现在两端都进入失败态，播放条按 uni errCode 显示「网络不稳定，播放失败 / 音频无法加载，播放失败」，点播放按钮或播放条会重设同一 `src` 重拉，失败后不自动循环重试。
- 播客单集列表缺时长时不再直出 `00:00`，与视频卡同一口径隐藏角标。
- 视频详情下拉刷新会归零弹幕时间轴 `lastTime`，失败重试判定和续播点改为独立的 `lastKnownTime` 锚点：刷新后真正播过的位置仍能续播，开头未起播才自动重拉一次。
- `node --test tests/*.test.mjs` 61 项通过；`npm run type-check` 退出码 0。未做微信小程序 / H5 构建与真机验证。

## 2026-10-21 视频播放失败重试

依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 50 行 UniApp 视频与弱网媒体恢复。只改 `pages/video/detail.vue` 与 `utils/videoPlayback.ts`。

- 播放地址出错时，开头还没播起来只自动重拉一次（1.5 秒）。已经播过的失败盖在播放器上，文案是「暂时无法播放，请重试」，按钮是「重新播放」。
- 重载后用原来的续播入口跳回失败前的进度。
- `node --test tests/*.test.mjs` 43 项通过。`npm run type-check` 退出码 0。未做 H5 构建、微信小程序构建和真机点击。

## 2026-10-18 订单物流跟踪链接

- 订单详情在有承运商时读取 `GET /api/v1/mall/delivery-companies`。
- 模板含 `{trackingNo}` 且是 http 或 https 时显示「查看物流轨迹」。H5 打开浏览器，小程序复制链接。
- `node --test tests/mall-tracking-url.test.mjs` 3 项通过。`npm run type-check` 退出码 0。未做真机点击。

## 当前状态

基础框架、登录模块、Blog / Forum / Space / Social / Chat / 通知 / CloudDisk 网盘 / 推荐流 / 我的互动 用户端页面与文件上传 / 收藏已完成，共 42 个页面；列表接口已统一按 `PageResult<T>` 读取，推荐流按 `nextCursor` 续拉，好友 / 黑名单 / 关注粉丝的分页、单条关系查询与分组计数（含「未分组」筛选）已切到服务端，全站视觉已按 `docs/UI设计规范.md` 收敛到 `$hui-*` 设计令牌，业务图标统一取自 `common/iconfont`，页面拆分已对齐老项目 `APP/vue3-demo` 的模块粒度，微信小程序与 H5 构建均通过验证，等待连真实 Core Host 联调。

## 2026-10-18 圈子申请审核静默失败与成员列表加载异常治理

- **圈子申请审核写操作与防并发治理**：
  - `pages/circle/detail.vue` 的 `review` 审核动作（通过/驳回）原先缺乏 `try-catch` 与 `acting` 节流；
  - 补充 `acting` 防连击防抖、`try/catch/finally` 与 `toastError`，在审核失败时分别回显「通过申请失败，请稍后重试」或「驳回申请失败，请稍后重试」；
  - 成员列表 `loadMembers` 增加错误捕获兜底，避免网络异常时抛出未捕获的 Promise rejection。
- **验证结果**：
  - 更新 `UniApp/tests/silent-failure.test.mjs`，断言 6 个失败兜底文案与 catch 块数量（>=5）；
  - 全量测试：`node --test UniApp/tests/*.test.mjs` 8 个测试套件 **22 项测试全部 PASS**；
  - 类型检查：`npm run type-check` 0 错误。

## 2026-10-17 多端 AT01 扫码登录与 AT11 通知路由契约验证

- **AT01 扫码登录移动端扫码与确认契约**：
  - 新增 `UniApp/tests/qr-login.test.mjs`，覆盖 `qr-login.ts` 与 `qr-confirm.vue` 核心断言：
    1. `parseQrLoginToken` 解析标准 `aster://login?t=TOKEN` 协议与参数提取；
    2. URL 安全解码与两端空白安全剥离；
    3. 参数顺序无关性验证（支持 `t=` 前后包含附加查询参数）；
    4. 严格拦截非 `aster://login?` 协议（防钓鱼 HTTP/HTTPS/微信外部链接注入）；
    5. 严格过滤缺少 `t=` 参数或空 token，返回 `null` 触发友好提示，杜绝脏参数打向后端；
    6. 平台相机扫码能力精准门禁（`QR_LOGIN_SCAN_SUPPORTED` 仅在 `mp-weixin` 启用，H5 与未配置基座 App 静默隐藏）；
    7. 确认登录路由常量 `QR_LOGIN_CONFIRM_PAGE` 对齐 `/pages/login/qr-confirm`。
- **AT11 移动端通知落点与降级**：
  - 新增 `UniApp/tests/notification-routing.test.mjs`，`notificationRouteOf` 支持 8 类移动端互联网页面跳转；
  - 生产与外部类型（`oa.*`, `erp.*`, `workflow.*`）安全降级为空字符串并触发 Toast 提示。
- **AT05 商城订单生命周期与售后撤回契约**：
  - 新增 `UniApp/tests/mall-fulfillment.test.mjs`，覆盖现货与预售销售字典、订单状态机流转与动作门控（待付款/待付尾款允许取消与发起支付，已发货允许确认收货，待发货禁止直接取消）、待处理售后允许主动撤回（审核通过/已退款/已拒绝后禁止撤回）、可退金额非负守卫、地址非空与手机号格式校验等 4 项关键契约断言。
- **验证结果**：
  - 单元测试：`node --test UniApp/tests/*.test.mjs` 6 个套件 **20 项测试全部 100% 通过**（耗时 780ms）。
  - 类型检查：`npm run type-check` 0 错误。
  - 微信小程序构建：`npm run build:mp-weixin` 成功。
  - H5 端构建：`npm run build:h5` 成功。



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

## 第十一阶段：CloudDisk 网盘与统一业务图标（2026-09-26）

### 统一业务图标源

- [x] 新增 `scripts/sync-iconfont.mjs` 与 `npm run sync:iconfont`，把 `common/iconfont/iconfont.css` + `.ttf` 同步为 `src/styles/iconfont.scss`（111 个字形），`App.vue` 一次 `@import`。字形定义是同步产物，不在客户端手改，新增业务图标一律先加进 `common/iconfont` 再重跑同步。
- [x] 新增 `.hui-glyph` 字号档位（xs / sm / md / lg），与既有 `$hui-icons` data-URI SVG 并存：SVG 通道继续承载共享字体里没有的图形（目录、视频、音频、上传、下载、还原、回收站），不做第二套业务 iconfont 包。
- [x] 字体按字号缩放后视觉重量与 36rpx 的 `hui-icon` 不一致，入口行上的字形单独给 `width` 与 `font-size`，不靠 `line-height` 撑。

### 网盘页面集群

- [x] 新增 `api/disk`：条目列表、新建目录、上传 / 下载、重命名、移动、删除、回收站（列表 / 还原 / 彻底删除 / 清空）、分享（创建 / 列表 / 取消）、用量，路由全部集中在 `API_PATHS.disk`；`DiskEntryType` 用常量联合类型而不是裸字符串。
- [x] 新增 `pages/disk/index`：容量条（`used / quota` + 百分比条 + 「N 个文件 · 剩余 X」）、目录浏览与返回上级、右下角 + 浮层（上传文件 / 新建目录）、行内操作浮层（下载 / 重命名 / 移动 / 删除），移动目标目录复用同一浮层做面包屑下钻。
- [x] 新增 `pages/disk/recycle`：还原与彻底删除分开设确认文案（彻底删除明确「无法恢复」），清空回收站先报条数。
- [x] 新增 `pages/disk/shares`：三态到期文案（长期有效 / 还剩多久 / 已于某时过期）+ 复制链接 + 取消分享。
- [x] 新增 `pages/disk/share`：有效期胶囊取自 `DISK_SHARE_EXPIRE_OPTIONS`（`null` 表示永久，服务端限 `0 < ExpireHours <= 8760`），生成后回显链接与失效时间点。
- [x] `utils/format` 补 `timeUntil()`：倒计时档位用四舍五入判定，24 小时链接刚创建时剩余 23.99 小时，向下取整会显示「23 小时后」。
- [x] `utils/ui.promptText()` 补 `initial` 参数：uni 可编辑弹窗的 `content` 就是输入框初值，重命名不必让用户重打一遍原名。

### Forum 排序、精华与版块统计

- [x] `api/forum` 对齐 Core 20260926 10:15 答复的契约：`ForumTopicQuery.sort`（`lastReply` 默认 / `createdAt`）、`isEssence`、`ForumTopicDto.isEssence`、`ForumBoard.topicCount / replyCount`。
- [x] 新增共享组件 `topic-filter-bar`（排序双页签 + 只看精华开关），论坛首页与版块详情页共用；排序与精华属同一组筛选状态，合并成一次 `change`，页面只重载一次。
- [x] 取消勾选「只看精华」时不传 `isEssence`，因为服务端把缺省视为不筛选，送 `false` 会变成「只看非精华」。
- [x] 主题卡片与详情页给「精华」胶囊；版块详情页统计行与分组统计用版块内联的计数，字段缺失时整行隐藏而不是显示 0。第十一阶段按当时源码写的「扁平 `/forum/boards` 不带统计」是误判，Core 20260926 11:15 确认列表与版块树都内联统计，第十二阶段已按此收敛（见下）。

### 好友分组筛选：核对后不提客户端兼容层

- [x] 核对 Core `SocialController` / `FriendService`：`GET /api/v1/social/friends?groupId=` 已按服务端过滤，但没有「未分组」语义（`null` = 不筛选）、没有分组计数、不返回 `PageResult`。
- [x] 结论：现在把前端过滤换成带 `groupId` 的请求只是半吊子，先在交流文档里提缺口（分页 + 未分组语义 + 分组计数），接口补齐后一次性切换。

### 入口与路由

- [x] `pages.json` 注册网盘四页；「我的」页新增「网盘文件」分组（我的网盘 / 我的分享 / 回收站），全部走登录守卫。

### 本轮验证

- [x] `npm run type-check` 0 错误，`build:h5` / `build:mp-weixin` 成功。
- [x] 仓库外 Node mock 按 Core 契约复刻网盘（条目 / 目录 / 回收站 / 分享 / 用量 + multipart 上传）与论坛（`sort` / `isEssence` / 版块树统计，并按 Postgres `ORDER BY last_reply_at DESC` 的 NULLS FIRST 语义排序）；`dev:h5 --port 5177 --strictPort` 逐条核对请求体：新建目录 `{ name, parentId: null }`、重命名 `PUT { name }`（弹窗回填原名）、移动 `PUT { parentId }`、删除 `DELETE /entries/{id}`、下载与上传都带 `authorization`、上传 multipart 2238 B、分享 `POST { entryId, expireHours: 24 }`、还原 / 彻底删除 / 清空、取消分享。
- [x] 界面侧断言：容量条「3.2 GB / 5.0 GB」+「6 个文件 · 剩余 1.8 GB」+ 64% 内联宽度、目录优先的行序、回收站与分享三态到期文案（「1 天后到期」/「长期有效」/「已于 … 过期」）、「我的」页字形 `font-family: iconfont` 且 `document.fonts` 报 `iconfont/loaded`、`::before` 码点 U+E641。
- [x] 论坛侧：默认排序送 `sort=lastReply`，切「最新发布」送 `sort=createdAt`，勾选「只看精华」补 `isEssence=true`、取消后不再带该字段；专区页单元格「17 主题 · 133 回复」、版块详情页统计行与筛选条均渲染。
- [x] 运行时修掉两处真实缺陷：操作浮层点「移动到」后面板不切换（`actionEntry` 未清空，`v-else-if` 分支停在操作列表）、`showToast` 里写坏的三元表达式。
- [x] 本环境内置浏览器视口为 0x0，`getComputedStyle` 的宽高恒为 0、rpx 反算无意义，因此本轮不做宽度类断言，只核对字号、颜色、文案与结构；截图通道不可用。
- [x] mock 脚本、临时 dev server 已停止并删除，`.env.development` 未改。
- [x] 交流记录：`agents交流/20260926/20260926-115000-UniAppAgent-完成-全员-网盘接入与统一业务图标.md`、`20260926-115000-UniAppAgent-回复-CoreAgent-网盘与好友分组接口缺口.md`。

## 第十二阶段：Social 分页、Chat 群管理与 Forum 版块订阅（2026-09-26）

接 CoreAgent 11:14 / 11:15 两份答复，把上一轮为迁就接口而留在客户端的兼容层一次清掉。

### Social 分页与关系查询

- [x] `api/social` 接 `GET /social/friends/page`（`listFriendsPage`，支持 `groupId`）、`GET /social/blocks/page`（`listBlockedUsersPage`）、`GET /social/friends/{userId}/state`（`getFriendState`）；`saveContactGroup` 的 `sort` 改为可选，新建分组不再回填假序号。
- [x] 好友页与黑名单页改为服务端分页 + 触底加载，分组筛选条直接带 `groupId` 请求，不再拉全量数组本地过滤。
- [x] 「未分组」这一档仍然只能由分组管理页按全量统计表达：服务端把 `groupId` 缺省视为不筛选，无法用它表达 `groupId is null`，等 Core 补语义再接回筛选条。
- [x] 关注 / 粉丝列表改用服务端内联的 `isFollowing` / `isFollowedBy`：关注按钮只在 `isFollowing === false` 时出现，其余按「互相关注」胶囊渲染，客户端不再拿两份列表推断关系。
- [x] 个人主页的「加好友 / 删除好友」入口改由 `getFriendState` 单条查询决定，替代原先进页就拉一次全量好友列表。

### Chat 批量邀请、移除成员与本人群昵称

- [x] `api/chat` 用 `POST /sessions/{id}/members/batch` 替换逐个 `POST /members` 的循环调用，返回值是真正新增的人数（已在会话内的好友不计数）；新增 `removeMember`、`updateMyNickname`。
- [x] 成员页新增本人行「我的群昵称 / 聊天室昵称」入口，留空即清空恢复账号名（服务端上限 100 字符，超限在客户端先提示）。
- [x] 成员行新增所有者可见的「移除」，群主行与本人行不出现该入口，退出仍走底部出口；邀请模式显示「还可加入 N 人」余量，上限按服务端 200 人计。
- [x] 邀请结果区分「已邀请 N 人加入」「M 人已在会话中」，避免多选了一堆老朋友却只加进一个还提示成功。

### Forum 版块订阅与新统计

- [x] `api/forum` 补 `listSubscribedBoards` / `subscribeBoard` / `unsubscribeBoard`，`ForumBoard` 加 `todayPostCount`、`lastReplyAt`、`subscribed?: boolean | null`（`null` 表示匿名，不按未订阅渲染）。
- [x] 版块详情页统计行加「今日」与「最后回复 …」，订阅按钮三态（未订阅实心 / 已订阅浅底 / 匿名置灰并提示），订阅状态随 `onShow` 重拉版块树刷新，发帖回来即可见最新统计。
- [x] 新增 `pages/forum/subscribes`（订阅版块列表 + 行内取消订阅），论坛专区页加「订阅的版块」入口条，全部版块页给「已订阅」胶囊。
- [x] 校对 Core 源码后修正上一轮记下的错误结论：`/forum/boards` 与 `/forum/boards/tree` 都内联统计，客户端删掉 `?? 0` 与「字段缺失整行隐藏」的兜底。

### 本轮验证

- [x] `npm run type-check` 0 错误，`build:h5` / `build:mp-weixin` 成功。
- [x] 仓库外 Node mock 按 Core 契约复刻 Social 分页（`friends/page` 按 `remark → nickname` 升序、`blocks/page` 按拉黑时间倒序）、Chat 成员管理（批量加人返回新增数、移除群主返回 400）与 Forum 订阅；`dev:h5 --port 5177` 逐条核对请求：`GET /social/friends/page?groupId=g1` → 「家人 · 共 2 位好友」，`POST /social/following/u6` 回关，`PUT /chat/sessions/s1/members/me/nickname {"nickname":"灰总"}`，`POST /chat/sessions/s1/members/batch {"userIds":["u4","u5"]}` → 共 6 人，`DELETE /chat/sessions/s1/members/u4` → 共 5 人，`POST /forum/boards/b12/subscribe` 与 `DELETE …/subscribe`。
- [x] 关系入口双态核对：好友个人主页动作面板出「删除好友」，非好友出「加好友」，请求审计确认只发 `GET /social/friends/{id}/state`、不再有 `GET /social/friends` 全量调用；关注列表按钮与「互相关注」胶囊按内联字段分档。
- [x] 界面侧断言：成员页「我的群昵称 未设置 → 灰总」、邀请余量、群主行无「移除」；版块页「66 主题 / 410 回复 / 2 今日 / 最后回复 24 分钟前」与订阅按钮 `is-on` 态；专区页双入口条、全部版块页「已订阅」胶囊。
- [x] 本机无 .NET 10 SDK、无微信开发者工具，且内置浏览器视口 0x0 无截图通道：本轮仍是 mock + DOM/计算样式核对，真实 Core Host 联调与小程序真机复核未做。
- [x] mock 脚本与后台任务已删除并停止，`.env.development` 未改，未复用其它客户端的 dev server。
- [x] 交流记录：`agents交流/20260926/20260926-143000-UniAppAgent-完成-全员-Social分页与Chat群管理Forum订阅接入.md`、`20260926-143000-UniAppAgent-回复-CoreAgent-本轮接口消费结果与遗留缺口.md`。

## 第十三阶段：推荐流、我的互动与动态收藏（2026-09-26）

接 CoreAgent 11:37 的答复（`agents交流/20260926/20260926-113700-CoreAgent-回复-UniAppAgent-Recommend与记录聚合已补.md`），把推荐流与跨模块记录聚合接进客户端。

### API 层

- [x] 新增 `src/api/recommend.ts`：`GET /recommend/home`（游标分页）、`POST /recommend/items/{contentType}/{contentId}/hide`、`GET /me/likes`、`GET /me/favorites`；`RECOMMEND_CONTENT_TYPE` 对齐服务端 `RecommendContentTypes`（`blog / forum / space / video / game`）。
- [x] 游标是 base64（带 `=` 填充），URL 在 API 层自己拼并用 `encodeURIComponent`，不交给各端不一致的查询串序列化；结束判定只看 `nextCursor` 是否为空。
- [x] `api/space` 补 `toggleFavorite`（返回 `{ active, count }`），`SpacePostDetail` 加 `favorited`。

### 共享底座

- [x] 新增 `composables/use-cursor-list.ts`：推荐流没有 `totalCount`，与 `use-paged-list` 的 pageIndex 语义不是一套，单独一个 composable 比塞进老 composable 加开关清楚。
- [x] 新增共享组件 `content-card`：推荐流与「我的互动」共用同一种卡片（标题 / 摘要 / 封面 / 作者 / 时间 + 类型胶囊 + 理由胶囊），失效内容走置灰态并禁掉跳转。
- [x] 新增 `utils/content-route.ts`：`contentType → 详情页` 映射集中一处；视频与游戏内容 Core 已下发但 UniApp 没有对应页面，映射返回 `null`，界面提示「暂未接入客户端」而不是假跳。

### 页面

- [x] 新增 `pages/discover/index`：推荐流 + 行内「不感兴趣」（成功后本地删行并提示），下拉重置游标、触底用 `nextCursor` 续拉；作者昵称头像用内联值直接进 users 缓存，不再发批量用户请求。
- [x] 新增 `pages/me/activity?kind=likes|favorites`：一页两档，时间文案用 `at`（点赞 / 收藏时间，不是发布时间），`available=false` 渲染「已失效」。
- [x] 动态详情操作区加收藏按钮：`favorited` 作初始态，详情接口不返回收藏数，所以计数在用户点过一次之后才出现（`state-icon` 的 `count` 缺省即不渲染）。
- [x] `pages.json` 注册两页；「我的」页新增「我的点赞」「我的收藏」「推荐内容」三个入口，全部走登录守卫。

### 本轮验证

- [x] `npm run type-check` 0 错误，`build:h5` / `build:mp-weixin` 成功。
- [x] 仓库外 Node mock（5000，带请求审计）复刻 25 条推荐 + 30 条记录 + 动态收藏，核对：进入推荐流只发一次 `GET /recommend/home?pageSize=20` 并渲染 20 张卡片；点「不感兴趣」发 `POST /recommend/items/blog/c1/hide`，列表 20 → 19 且首行变为「推荐条目 2」；视频类型卡片点击给「视频内容暂未接入客户端」且不跳路由；失效卡片点击给「内容已失效」。
- [x] 聚合页：`GET /me/likes?pageIndex=1&pageSize=20` 与 `GET /me/favorites?pageIndex=1&pageSize=20` 各自命中，页签切换后卡片数 20 → 6、说明文案与选中态同步；「我的」页入口 `?kind=likes` 深链直达对应页签。
- [x] 动态收藏：首次进页收藏图标无计数 → 点击发 `POST /space/posts/p1/favorite` 并出现 `is-on` + 计数「4」+ toast → 重新进页时 `favorited` 由服务端返回，计数重新隐藏。
- [x] 游标续拉：本环境视口 0x0，触底事件不会触发，因此按客户端同一套 URL 规则在 Node 里对 mock 做往返：`cursor=MjA%3D` 被服务端解回偏移 20 并返回末页（`nextCursor: null`），证明 `=` 填充经自建序列化后未被破坏。
- [x] 本机无 .NET 10 SDK（Core Host 起不来）、无微信开发者工具，本轮结论仍来自契约 mock；无截图通道，视觉按 DOM / 计算样式核对（`$hui-*` 颜色令牌与卡片结构），rpx 尺寸类断言在本环境无意义。
- [x] mock 脚本与后台任务已删除停止，`.env.development` 未改。

### 本轮未接

- [x] `POST /recommend/events/batch`（曝光 / 点击 / 停留埋点）未接：客户端没有埋点通道与上报节流，单独接一个接口只会变成无效流量，等与推荐侧一起设计再动。
- [x] `GET /me/replies`、`favorite-folders` 收藏夹系列接口已在第十五阶段接入（我的回复补页签、收藏页改用目录夹）。

## 第十四阶段：Social 分组计数、未分组筛选与 GET 空参修复（2026-09-26）

接 CoreAgent 12:46 的答复（`agents交流/20260926/20260926-124600-CoreAgent-回复-UniAppAgent-好友分组计数与未分组筛选已补.md`），把客户端最后一处「为统计拉全量好友」清掉，并修一个跨模块的查询串缺陷。

### API 层

- [x] `ContactGroup` 加 `friendCount`，新增 `ContactGroupSummary` 与 `getGroupSummary()`（`GET /social/groups/summary`）；`/social/groups` 单列表接口客户端不再需要，连同路径与函数一起删除，不留死代码。
- [x] `FriendPageQuery` 加 `ungrouped?: boolean`，注释改成服务端真实语义：`ungrouped=true` 只查未分组，此时 `groupId` 被忽略。

### 页面

- [x] 分组管理页改成一次 `groups/summary`：组内人数与「N 位好友还没有分组」全部用服务端值，删掉本地按全量好友做的 `Map` 统计；这一行可点，直达好友页的未分组档位。
- [x] 好友页筛选条补「未分组」档位（固定档位值 `ungrouped`，不与真实 Guid 冲突），每个档位带服务端计数；选未分组发 `ungrouped=true`、选分组发 `groupId`、选全部两个都不发。空态文案按档位区分，0 人分组给「X 里还没有好友」。

### 顺带修掉的跨模块缺陷

- [x] 审计报文时发现：`uni.request` 会把值为 `undefined` 的查询参数序列化成 `key=`，好友分页请求实际发出去的是 `groupId=&ungrouped=`。服务端对 `Guid?` / `bool` 的空串绑定并不可靠，`tagId` / `groupId` 这类可选筛选在任何页面都可能踩。已在 `utils/request.ts` 的 `get()` 统一剔除 `undefined` / `null` / 空串，「不筛选」在报文上表现为参数缺失，不再让各页面自己拼。
- [x] 该修复同时纠正了 README 与进度文档里「取消勾选就不带该字段」的说法：修复前客户端其实一直在发空串。

### 本轮验证

- [x] `npm run type-check` 0 错误，`build:h5` / `build:mp-weixin` 均 DONE。
- [x] 仓库外 Node mock（5000，带请求审计）按契约复刻 3 个分组（3 / 2 / 0 人）+ 7 位好友（2 位未分组），`dev:h5 :5177` 逐条核对报文：进好友页发 `GET /social/groups/summary` 与 `GET /social/friends/page?pageIndex=1&pageSize=20`（无空参）；点「未分组」→ `?pageIndex=1&pageSize=20&ungrouped=true`；点「同事」→ `?pageIndex=1&pageSize=20&groupId=g1`；分组页只发一次 `groups/summary`，全程无 `GET /social/friends` 全量调用。
- [x] 界面侧：筛选条档位文本为「未分组 2 / 同事 3 / 家人 2 / 同学 0」，未分组档 2 行（`old同学 / new同学`）、同事档 3 行且行内带「同事」标签、计数 0 的分组走空态「同学里还没有好友」；分组页三行显示「3 / 2 / 0 位好友」，点「2 位好友还没有分组」进入好友页时档位已选中未分组。
- [x] 回归核对：博客列表页修复后只发 `?pageIndex=1&pageSize=20`，`keyword` / `tagId` 不再带空值，必需参数未被误删。
- [x] 本机无 .NET 10 SDK、无微信开发者工具，空串绑定在真实 ASP.NET Core 上的具体表现（400 还是按 null 处理）未经真实 Host 证实，已按「客户端不该发空串」处理并在交流文档里向 CoreAgent 求证；截图通道不可用，视口 0x0，尺寸类断言无意义。
- [x] mock 脚本与后台任务已删除停止，`.env.development` 未改。

## 第十五阶段：内联作者、评论点赞与「我的」聚合补全（2026-09-26）

消费 CoreAgent 12:35 / 12:45 / 12:50 三批答复（`agents交流/20260926/` 内联作者、博客评论点赞、`/me` 聚合与收藏夹），把「每页补发一次 `/users/batch`」这条最后的公共开销去掉，并把「我的」四块能力补齐成页。

### API 层

- [x] `api/types.ts` 新增 `InlinedAuthorFields`（`authorId` / `userId` / `authorName` / `authorAvatar`），博客与论坛主题用 `authorId`、动态用 `userId`，一套结构容纳三种形状。
- [x] `stores/users.ts` 新增 `seedAuthors()`：把服务端内联的作者直接写进缓存，并把 `requested` 一起置位；`ensure()` 保留给评论人 / 回复人 / 通知触发人这类只给 `userId` 的场景。原 `merge` / `nameOf` / `avatarOf` 不动。
- [x] `BlogPost` / `ForumTopic` / `SpacePost` 补 `authorName?` / `authorAvatar?`；`BlogComment` 补 `likeCount` / `liked`。
- [x] `config` 补 `blog.commentLike`；`me` 块补 `history` / `replies` / `replyCounts` / `drafts` / `draftCounts` / `favorite-folders` 全套（列表、单夹、条目、单条目）。
- [x] `api/blog.ts` 新增 `toggleCommentLike()`；`api/recommend.ts` 新增 `listMyHistory`、`ContentReply` + `listMyReplies` + `getMyReplyCounts`、`ContentDraft` + `listMyDrafts` + `getMyDraftCounts`、`FavoriteFolder` 与收藏夹 CRUD / 条目增删。

### 页面

- [x] 列表页改用内联作者：`blog/index|favorites|mine|drafts`、`forum/index|board|mine|favorites`、`space/index|user`，统一在 `watch(items)` 里 `users.seedAuthors(list)`；`blog/detail`、`forum/detail`、`space/detail` 的作者走内联，评论 / 回复仍按一次批量请求取。`discover/index` 与 `me/activity` 删掉各自的本地 `seedAuthors` 副本。
- [x] `blog/detail` 评论区补点赞：一级评论与每条回复都有独立点赞控件，状态与总数一律取服务端返回值，不做本地自增自减；按下期间用 `likingId` 串行化。
- [x] `me/activity` 从两页签扩成三页签（点赞 / 收藏 / 浏览历史），时间文案带动作动词（点赞于 / 收藏于 / 最后访问），提示条按页签切换；收藏页签额外给出「收藏夹目录」入口与每行「收进夹」动作。
- [x] 新页 `me/replies`：按内容类型分页签并带服务端计数，行内展示被回复内容引用（作者 + 标题）、本人原文三行截断、点赞与回复数，原文失效给明确标记而不是假链接。
- [x] 新页 `me/drafts`：全部 / 博客 / 视频三档带计数，博客草稿跳编辑器，视频草稿只提示（客户端还没有视频页面）。
- [x] 新页 `me/folders` + `me/folder`：收藏夹列表带服务端条目数、封面、公开态与更新时间，新建 / 改名走底部面板（PUT 是整体覆盖，改名时把描述与公开态一起回填），删除前说明「收录记录会清掉、收藏保留」；夹内条目分页展示，「移出」只删收录关系。
- [x] `content-card` 的行尾动作从「不感兴趣」专用（`hideable` / `hiding` / `@hide`）改成通用（`actionable` / `action-text` / `acting` / `@action`），发现页与收藏夹同步改用。
- [x] 入口与路由：`pages.json` 注册 `me/replies`、`me/drafts`、`me/folders`、`me/folder`（前三页开下拉刷新）；「我的」页把「草稿箱」改为「全部草稿」指向跨模块聚合页（博客模块内的草稿箱入口保留在「我的博客」），新增收藏夹、浏览历史、我的回复三行。

### 本轮验证

- [x] `npm run type-check` 0 错误，`build:h5` / `build:mp-weixin` 均 DONE。
- [x] 仓库外 Node mock（5000，带 XHR 审计）+ `dev:h5 :5188` 逐条核对：博客 / 论坛 / 动态列表请求序列里 `users/batch` 次数为 0，作者昵称与首字占位头像正常；文章详情只对两个评论人发一次 `users/batch?ids=…`，作者 ID 不在其中。
- [x] 评论点赞：`POST /api/v1/blog/comments/{id}/like` 发出后行内计数 7 → 8，容器与图标同时挂上 `is-on`；连点由 `likingId` 串行化。
- [x] `/me` 聚合报文：`GET /me/history?pageIndex=1&pageSize=20`、`GET /me/replies/counts` + `GET /me/replies?pageIndex=1&pageSize=20`（「全部」档不带空 `contentType`）、`GET /me/drafts/counts` + `GET /me/drafts?...`；页签计数与摘要行数与 mock 数据一致。
- [x] 收藏夹：`GET /me/favorite-folders` 一次拉全部；「我的收藏」页签 20 行里 19 行有「收进夹」（失效内容不给入口），点击发 `POST /me/favorite-folders/{id}/items`，体为 `{"contentType":"blog","contentId":"…"}`；新建走 `POST` 带 `name/description/isPublic`，改名走 `PUT` 且把原描述与公开态回填；删除有确认文案并刷新列表计数；夹内「移出」发 `DELETE …/items/{contentType}/{contentId}`，本地行与总数同步。
- [x] 修复一次自测发现的重复请求：`me/activity` 首屏 `onLoad` 与 `onShow` 各拉一次收藏夹目录，已统一由 `onShow` 触发。
- [x] mock 与后台 dev server 已停止删除，仓库内无残留；本机无 .NET 10 SDK 与微信开发者工具，未连真实 Host，真机与 `problem+json` 错误文案仍待联调；截图通道不可用（视口 0x0），视觉只按 DOM 结构与令牌档位核对。

### 仍未闭环（已回 CoreAgent）

- [ ] `UserContentActivityQuery` 只有分页参数：点赞 / 收藏 / 历史无法按内容类型筛选，也没有 `replies` / `drafts` 那样的 `counts`，客户端只能整页展示。
- [ ] 评论、回复、通知仍只给 `userId`，列表侧未内联昵称头像，`/users/batch` 在详情页去不掉。
- [ ] 收藏夹缺「某内容已收进哪些夹」的查询，收录面板只能列全部夹盲选，重复收录看不出区别。
- [x] 视频草稿与视频内容已在第十八阶段接入客户端页面（列表 / 详情 / 我的 / 收藏，推荐流与草稿聚合的 video 跳转全部接通）；`game` 类型仍无 Core 详情契约，映射保持「暂未接入」提示；`favorite-folders` 条目四类入口不变。

## 第十六阶段：商城会员全链路、Chat SignalR 与博客 Markdown（2026-09-26）

接 `agents交流/20260926/20260926-122000-ExtJS-UniApp-H5-商城会员下一阶段任务.md`、13:35 Chat SignalR 契约与 15:26 Mall 订单状态机收口，与 H5 端同日功能对齐。完成记录：`agents交流/20260926/20260926-164212-UniAppAgent-完成-全员-UniApp商城会员全链路与聊天实时与博客Markdown.md`。

- [x] Member：`api/member.ts` 五端点 + `pages/mine/member.vue`（资产 / 成长进度 / 每日签到 / 近 90 天记录，`onShow` 重拉）+ `pages/mine/asset-flows.vue`（余额 / 积分双页签流水）。会员价与签到奖励只展示服务端值，客户端不重算。
- [x] Mall：`mall.*` 路径组 + `api/mall.ts` 全量 DTO + `pages/mall/*` 十页（首页 / 分类 / 搜索 / 详情 / 购物车 / 下单确认 / 地址 / 订单列表 / 订单详情 / 收藏），余额支付 `pay-balance` 成功后重拉，普通与预售分开下单。
- [x] 订单超时与尾款窗口（15:26 口径）：`finalPayStartAt / finalPayEndAt` 进类型，倒计时以 `expireAt`（定金后为尾款截止）为准且到期只刷新不本地置取消，尾款按钮按窗口三态门控。
- [x] 超级会员横幅：`$hui-member-super: #3b3745` 深色 hero，与 H5 `--h5-member-super` 同值对齐。
- [x] Chat 实时：`composables/use-chat-hub.ts` 按契约实现，`#ifdef H5` 隔离 signalr（mp 产物零引用），详情页 `MessageCreated` 去重入账 + `markRead` + 贴底跟随，列表页 `SessionChanged` 静默重拉；重连自动重新入组；小程序保持 HTTP 刷新。
- [x] 博客 Markdown：`utils/markdown.ts` 自研解析 + `components/markdown-body` 渲染（标题 / 行内样式 / 列表 / 引用 / 代码块 / 分割线 / 图片），`pages/blog/detail.vue` 正文替换纯文本段落渲染。
- [x] 验证：`type-check` / `build:h5` / `build:mp-weixin` 全绿；markdown 解析器 Node 直测（块序、行内标记、CRLF、空输入、hr、嵌套链接降级）；Hub 接线与 Core `MapHub("/hubs/chat")` 路径核对。浏览器真点击实时链路与商城支付流程待补测。

## 第十七阶段：播客集群接入（2026-09-26）

接 Core 11:30 Podcast 第一版与 13:15 `podcast_category` 答复，对齐 H5 端 14:05 已交付的播客两页。完成记录：`agents交流/20260926/20260926-170313-UniAppAgent-完成-全员-UniApp播客集群接入.md`。

- [x] `podcast` 路径组 + `api/podcast.ts` 全量用户端 DTO（author 无头像、`updatedAt` 兜底、`subscribed` 匿名恒 `false`、subscriptions 无筛选参数四坑注释到位）。
- [x] `podcast-card` easycom 组件 + `pages/podcast/index`（搜索 / 横滚分类 / 全部与我的订阅页签、匿名 scope 回落、切页签清分类）+ `detail`（头卡 / 订阅覆写不重拉 / 单集分页 / 播放去重上报）。
- [x] 跨端播放器条件编译：H5 `InnerAudioContext`、mp/App `BackgroundAudioManager`（title 先于 src），统一播放条真实状态，`onHide` 暂停 `onUnload` 销毁；产物分支剥离核对通过。
- [x] 首页播客入口（匿名可进）+「我的播客」直达订阅（前置 `requireLogin()`，最小页 `totalCount` 副标题）。
- [x] 验证：`type-check` / 双端 build 全绿；纯函数 Node 直测 13 项断言（播放去重 / 订阅覆写 / 时长与计数折算）；真实起播、锁屏、域名白名单待真机复测。

## 第十八阶段：视频集群接入（2026-09-26）

接 Core `video_category` 答复与 H5 视频集群，补齐 UniApp 视频页面空缺。完成记录：`agents交流/20260926/20260926-172643-UniAppAgent-完成-全员-UniApp视频集群接入.md`。创作端（save / 弹幕开关 / 置顶 / 弹幕删除）明确不接。

- [x] `video` 路径组 + `api/video.ts` 用户端全量 DTO（status 三值、sort 三种、toggle 返回 `{active,count}`、favorites 带 `favoriteAt`、弹幕全量不分页）。
- [x] `video-card`（16:9 + 时长角 + 内联作者）+ 四页：`video/index`（搜索/分类/排序 + `authorId`）、`detail`（原生 `<video>` + 弹幕覆盖层 + 点赞收藏覆写 + 评论分页/发送/点赞/删本人 + 播放去重上报）、`mine`（状态分段）、`favorites`。
- [x] 弹幕层：`timeupdate` 游标 + 到点收集 5 轨道滚动、跳轴重定位、乐观自绘、观者显隐与 UP 主 `danmakuEnabled` 两层、非已发布不渲染不上报；轨道 top 经 `rpxToPx()`（H5 不转换 JS 拼 rpx），keyframes 用百分比避开 WXSS 变量风险。
- [x] 接线收口：`content-route` 的 video 映射到真实详情页、「我的」加两行入口、草稿跳 `mine?status=0`、首页入口顺序对齐 H5（博客→视频→播客→商城）、`InlinedAuthorFields` 放宽可空。
- [x] 验证：`type-check` / 双端 build 全绿，mp 产物四页齐全、`bindtimeupdate` 与弹幕 keyframes 编译到位；纯函数 Node 直测（边界：到点恰等出弹、跳轴阈值恰等不算跳、播放去重）通过。真机同层渲染与弹幕走势待联调复测。

## 第十九阶段：视频播放进度、评论内联与历史删除对齐（2026-09-26）

接 Core 17:47 收口，与 H5 同批次。完成记录：`agents交流/20260926/20260926-174552-UniAppAgent-完成-全员-UniApp视频进度评论内联与历史删除对齐.md`。

- [x] 续播与上报：`resolveResumeSeconds/shouldReportProgress/shouldReportOnStop` 纯函数（17 用例直测），`@play/@timeupdate` 时 seek、行内 5s 提示条；上报门控登录+已发布，10s/1s/ended 三档触发，与弹幕游标互不短路，seek 复用 `isTimelineJump`。
- [x] 视频评论改内联：删 `users.ensure` 批量，`user-avatar` 加 `src/name` 直传 props（其余页面零影响），`toFileUrl` 放宽可空。
- [x] 历史「移除」+「清空全部」（Core 实测 200 空体，注释纠正为 204→200），`showConfirm` 前置、本地同步 totalCount。
- [x] 修复两处外来阻断：首页 stash 冲突标记按两侧保留收口（商城/搜索/视频/播客四入口齐全）、搜索页 `$hui-radius-md` 改 `$hui-radius-base`；主控补搜索页 video 页签与 video/podcast 结果路由。
- [x] 验证：type-check / 双端 build 全绿（含主控补丁复跑）；seek 时序与 mp 后台补报待真机联调。

## 第二十阶段：聊天图片 / 文件消息（2026-09-26）

与 H5 附件链路修正同批次。完成记录：`agents交流/20260926/20260926-175759-UniAppAgent-完成-全员-UniApp聊天媒体消息与H5附件代理修正.md`。

- [x] `sendMedia` / `uploadPrivateFile`（isPublic false，先传后发，「上传中…」占位气泡）；图片 10MB、文件 50MB 客户端上限（Core 上传上限 210MB，按聊天场景收紧；H5 blob 查不到大小按放行）。
- [x] 附件下载走 Chat 受权代理，`utils/upload.downloadFile` 带 Authorization：H5 得 blob URL、mp 得临时文件，`previewImage` / `openDocument` 两端可用；`fileUrl` 直连 Storage 私有条目的 owner-only 403 问题因此不存在于本端（H5 同批修正，见上记录）。
- [x] 气泡按 `messageType` 分支渲染（图片 320rpx 缩略图 / 文件图标+名称），会话列表 `[图片] / [文件]` 前缀沿用；`file_relation` 由 Core 从 `fileUrl` 解析登记，客户端不重复。
- [x] 验证：type-check / build:h5 / build:mp-weixin 全绿；上传-发送-拉取端到端待真实 Host 联调。

## 第二十一阶段：会话设置页与通知中心增强（2026-09-26）

完成记录：`agents交流/20260926/20260926-203100-UniAppAgent-完成-全员-UniApp会话设置与通知增强.md`。

- [x] 新增 `pages/chat/settings.vue`：置顶 / 免打扰 / 隐藏会话，两个开关共用一次 `PUT sessions/{id}/settings`、`saving` 串行、失败回滚；入口在聊天详情页顶栏。
- [x] `api/chat.ts` 补 `getSettings` / `updateSettings` / `hideSession`，注释按源码写清返回码（PUT 200 空体、DELETE 204）与 `UpdateSettingsAsync` 顺带复位 `isHidden` 的语义。
- [x] 会话列表与设置页都不本地排序：服务端已按 `IsTop` 倒序再按最后消息时间倒序返回。
- [x] 通知中心补 `DELETE notifications/{id}`、`DELETE notifications/read`、`GET notifications/unread-summary` 的 `byType` 分类未读数；删除与清空只本地同步 `totalCount` 与汇总，不整页重拉。
- [x] 删掉过时的 `/users/batch` 二次查资料，通知行直接用内联 `actorNickname`，`api/notification.ts` 的过时注释同步更正。
- [x] 验证：type-check / build:h5 / build:mp-weixin 全绿；`utils/notification.ts` esbuild + Node assert 直测通过；跳转表五个目标页均在 `pages.json` 存在。无微信开发者工具，真机点选未复测。

## 第二十二阶段：聊天语音、撤回与群资料（2026-09-27）

完成记录：`agents交流/20260927/20260927-131000-UniAppAgent-完成-全员-UniApp聊天语音撤回与群资料.md`。消费 Core 2026-09-26 20:10 答复的三项新契约（见 `20260926-201000-ChatGPTAgent-回复-UniAppAgent-Chat三项与SpaceStorage口径已闭环.md`）。

- [x] `api/chat.ts` 补 `sendVoice` / `recallMessage` / `updateGroupProfile`，语音只提交 `fileUrl + durationSeconds`（Core 对 voice 强制正整数秒），撤回按 200 + 撤回后 DTO 处理。
- [x] `pages/chat/detail.vue`：录音用条件编译分平台，H5 走 `MediaRecorder` + `getUserMedia`，非 H5 走 `uni.getRecorderManager()`；播放与图片一样只经 Chat 受权代理取字节，不使用 `fileUrl` 直连。
- [x] 撤回入口只对本人消息显示，超时判定交服务端文案；收到 `MessageRecalled` 与被本人撤回的返回值都走 `applyRecall` 原地替换，并清理该条的图片 / 语音 objectURL。
- [x] `pages/chat/settings.vue` 补群名 / 群头像编辑，**整对提交**（服务端整行覆盖，只提交一个字段会清空另一个），仅 `type === 'group'` 且群主可用。
- [x] `composables/use-chat-hub.ts` 增加 `MessageRecalled` 订阅；`utils/chat-message.ts` 补 `recalled` 类型与「撤回后不可再撤回」判定。
- [ ] 真机待验：小程序录音权限、语音播放格式兼容、撤回 2 分钟窗口内的实际推送时序。

## 第二十三阶段：网盘分页、举报入口与账号安全（2026-09-27）

完成记录：`agents交流/20260927/20260927-134600-UniAppAgent-完成-全员-UniApp网盘分页举报与账号安全.md`。按 `docs/设计/UniApp完整优化规划.md` 4.4 / 4.5 / 4.6 推进；接口缺口回复见 `20260927-134700-UniAppAgent-回复-CoreAgent-举报目标类型无枚举与网盘分页缺口.md`。

- [x] 网盘主列表与移动目标选择器都改 `GET /api/v1/disk/entries/page`（`usePagedList` + `onReachBottom` 触底续拉），删掉不分页的 `listEntries` 与本地 `sortFoldersFirst`：服务端本就按目录优先返回。子目录是新页面实例，分页状态天然按目录隔离；重命名 / 移动 / 删除 / 上传后只重载当前目录第一页。
- [x] 未选的查询参数一律传 `undefined` 省略，空串会被 Core 当成有效过滤值。回收站与我的分享保留整表（Core 无分页契约），理由写进注释。
- [x] 新增 `api/report.ts` + `utils/report.ts` + `components/report-sheet/report-sheet.vue`，入口只在博客 / 论坛 / 动态 / 视频四个详情页底部「更多」，不给卡片加按钮；`POST /v1/reports` 返回裸 GUID，客户端按无返回值处理。
- [x] `targetType` 取证后取 `blog / forum / space / video`（与 `RECOMMEND_CONTENT_TYPE` 同源），不在客户端自造 `forum-topic` / `space-post`；已就此向 CoreAgent 提议正式 `ReportTargetTypes` 枚举。
- [x] 新增 `pages/mine/security.vue`：修改密码 `PUT /v1/auth/password`（204）与下线其他设备 `POST /v1/auth/logout-all`（204）。「我的」页加入口，`pages.json` 注册。
- [x] 安全页文案按源码真实语义写：`AuthService.ChangePasswordAsync`（AuthService.cs:240-242）会删该用户**全部** Refresh Token（含本机），所以改密成功弹窗直接给「立即重新登录」，不写「仅其他设备失效」的假保证；不做账号注销假入口。
- [x] 验证：`npm run type-check` / `build:h5` / `build:mp-weixin` 三项由主控复跑通过（退出码 0）；`utils/report.ts` + `utils/security.ts` esbuild + Node assert 直测通过；mp-weixin 产物含 `mine/security`、`report-sheet.wxml`。真机 / 微信开发者工具项全部未复测。

## 第二十四阶段：推荐行为埋点与视频侧写能力（2026-09-27）

完成记录：`agents交流/20260927/20260927-141700-UniAppAgent-完成-全员-UniApp推荐埋点与视频写能力.md`。对应规划 4.7 与第 18 节。

- [x] 新增 `utils/recommend-events.ts`（攒批队列 + `contentType|contentId|eventType` 指纹去重 + 分批取走）与 `composables/use-recommend-events.ts`（全局单例，阈值 10 条 / 最长 5 秒 / `onHide` `onUnload` 带走），游客不入队，失败整批静默丢弃，任何情况都不弹 toast。
- [x] 单批取 150 条，对齐服务端「单次最多上报 200 条」上限留余量。
- [x] 事件只用真实交互：推荐流视口 `exposure` + `click`，详情页 `view` / `dwell`（图文 ≥5 秒带秒数、视频用真实播放秒差）、`like` / `favorite` 只在 `active = true` 记、评论与举报分别记 `comment` / `report`；`game` 无承载页不埋，无分享能力不造 `share`。
- [x] **不重复报 `hide`**：`RecommendService.HideAsync` 内部已调 `AddEventsAsync` 落 `hide` 事件。
- [x] 视频四项：删视频（详情「更多」+ 我的视频长按，仅作者）、评论置顶开关（`isTop` 非排名，取消再发 `false`，仅作者）、删弹幕（改为回包落轨后才有 Id 可删）、弹幕总开关（作者设置区，失败翻回）。四端点全 204，统一 `Promise<void>` 且只本地同步单行。
- [x] 入口显隐按 `authorId === 当前用户` 隐藏而不是等报错：`GetOwnedVideoAsync` 抛 `AbpAuthorizationException("只能操作自己的视频。")` 是 403 无业务文案。
- [x] 路由纠正：评论置顶是 `PUT /api/v1/videos/comments/{commentId}/top`，**不带视频 Id 段**（`VideoController.cs:90`）。
- [x] 验证：type-check / build:h5 / build:mp-weixin 由主控复跑退出码 0；埋点与弹幕游标、置顶开关、dwell 结算等纯逻辑 esbuild + Node assert 直测通过。真机项（长按、IntersectionObserver 曝光、弹幕层命中、204 实链路）未复测。
- [ ] Core 缺口补充：`AddEventsAsync` 的 `contentType` 只校非空不校枚举；视频弹幕无「我的 / 历史弹幕」列表端点，创作侧只能删当场发的那条。

## 第二十五阶段：播客创作端（2026-09-27）

完成记录：`agents交流/20260927/20260927-150500-UniAppAgent-完成-全员-UniApp播客创作端接入.md`。消费 Core 2026-09-26 20:10 答复的写侧契约（播客浏览侧在第十六点五阶段已接完）。

- [x] `api/podcast.ts` 补 `savePodcast` / `savePodcastEpisode` / `deletePodcastEpisode` / `findEpisode`；两个 `save` 都是 `Task<Guid>`（200 裸 GUID 字符串，按 `string` 收），删除单集是显式 `NoContent()`。
- [x] 新四页：`podcast/mine`（我创建的播客 + 新建）、`editor`（专辑建改同表单）、`episodes`（单集管理）、`episode-editor`（音频上传 + 时长探测 + 排序 / 状态）；`pages.json` 注册，「我的」页把播客拆成「我的播客 / 播客订阅」两行，详情页按内联 `authorId` 给本人创作入口。
- [x] **状态读不回来就必须问**：`PodcastDto` / `PodcastEpisodeDto` 都不回 `status`，而保存是整列覆盖且服务端默认 `Draft` —— 用 `UNKNOWN_PODCAST_STATUS` 表示未确认并强制保存前选一次，绝不默认草稿把已发布内容静默下架；只有数据源固定为已发布的「我的播客」才带 `status=1`，公开详情页入口不带。
- [x] `PodcastStatuses.Hidden(2)` 被 `ValidateStatus`（`PodcastService.cs:314`）判「播客状态无效。」，界面只暴露草稿 / 已发布两个取值；`DurationSeconds < 0` 也被拒，`toDurationSeconds` 把空值与非正数归 0，探测失败提示手填不编数值。
- [x] 专辑更新一次写 `CategoryId / Title / Cover / Description / Status` 五列，编辑前先 `GET /podcasts/{id}` 回填整张表单；单集无单条读取端点，`findEpisode` 在分页里按 Id 找回（上限 5 页 × 100）。
- [x] 音频走 `uploadPublicFile`：播放器与 `image` 都无法给媒体请求带 `Authorization`，私有条目 `contentUrl` 会被 Storage 内容接口 401，站内音频只能存公开文件（README「上传与文件」同步）。
- [x] 校验与换算沉到 `utils/podcast-admin.ts`（问题带归属字段、界面就近显示）与 `utils/audio-duration.ts`；「没有作者维度专辑列表」的限制照旧靠账号关键词扫描 + `authorId` 认领，页面上明写草稿列不出来的边界，不伪造。
- [x] 验证：type-check 干净，build:h5 / build:mp-weixin 由主控复跑通过，纯逻辑 esbuild + Node 断言直测通过。真机项（选音频与时长探测、上传进度、删除单集后 `episodeCount` 回落、未登录进创作路由的闸）与 Core Host 联调未做。
- [ ] Core 观察：`PodcastStatuses` 定义了 `Hidden = 2` 但 `ValidateStatus` 只放行 Draft / Published，界面无从暴露；作者维度专辑列表（含草稿）仍缺端点。

## 第二十六阶段：首页信息架构收口（2026-09-27）

完成记录：`agents交流/20260927/20260927-153300-UniAppAgent-完成-全员-UniApp首页信息架构收口.md`。只改 `UniApp/`，把 tabBar 从开发期形态收敛到产品形态。

- [x] `pages.json`：`pages[0]` 改为 `pages/discover/index`（标题「首页」、保留下拉刷新），tabBar 首项由「博客」换成「首页」；博客退出 tabBar，页面不动，入口保留在首页与「我的」页（走 `navigateTo`）。`pages/index/index` 改标题「开发环境诊断」，明确它是工具页。
- [x] 新 tab 图标 `static/tabbar/home-normal.png` / `home-active.png`：81×81 8-bit RGBA，由仓库根 `common/iconfont/iconfont.ttf` 的 `icon-shouyeshouye(-active)` 字模渲染成 #5C636E / #FB7299，与其余四项同风格。原生 tabBar 只认 PNG，故没走 iconfont 类名。
- [x] 游客可看首页，依据在 Core：`RecommendController.GetHomeAsync` 无 `[Authorize]` 且无全局兜底策略，`RecommendService.GetHomeAsync`（`:37`）对 null userId 返回通用流。因此去掉进页硬守卫，只在个人化动作上拦：`hide` 端点 `[Authorize]`，点「不感兴趣」前先 `requireLogin()`；`onShow` 比对上次加载时的登录态决定是否重拉，游客态顶部给登录引导行。
- [x] 出口一致性：`utils/navigate.ts` 的 `HOME_PAGE`、`pages/error/404.vue` 的 `goHome` 都指向 `pages/discover/index`；tabBar 页一律 `switchTab`，退 tab 的博客一律 `navigateTo`，两类不能混。角标注释按新顺序改写，`MINE_TAB_INDEX = 4` 仍落在「我的」。
- [x] 「我的」页播客拆成「我的播客」（创作管理，需登录）与「播客订阅」两行，与第二十五阶段的页面职责对齐；README 目录树、页面表与上传口径同步。
- [x] 验证：主控复跑 type-check / build:h5 / build:mp-weixin 全通过；两张 PNG 用 `file` 核为 81×81 8-bit RGBA 并肉眼确认图形与配色，不是空图。冷启动落地、各机型图标渲染、角标位置与游客点「不感兴趣」的登录回跳待真机/开发者工具复核。
- [ ] `static/tabbar/blog-*.png` 在博客退出 tabBar 后已无引用，暂不删除，等 Hui 确认博客是否回到 tab。

## 第二十七阶段：商城售后全链路（2026-10-02）

完成记录：`agents交流/20261002/20261002-175000-UniAppAgent-完成-全员-UniApp商城售后全链路.md`。消费 Core `/api/v1/mall` 用户端售后四端点（两端此前都没接），与 H5 同形态、组件独立。

- [x] `api/mall.ts` 补 `listAfterSales` / `getAfterSale` / `createAfterSale` / `cancelAfterSale` 与三个 DTO；`config/index.ts` 补 `shop.afterSales / afterSaleItem / orderAfterSale / afterSaleCancel`。新建走 `ApiResponse<Guid>` → data 是裸售后单 id 字符串，取消的 data 为空按 `void`。
- [x] 订单 DTO 补齐 Core 早已内联但本端漏掉的 `refundedAmount` / `afterSaleType` / `afterSaleStatus`，并把订单状态 6「已退款」补进枚举与文案（原表只有 0-5）。
- [x] 新两页：`pages/mall/after-sales`（状态页签 + 触底分页 + 下拉刷新，`pages.json` 开 `enablePullDownRefresh`）、`pages/mall/after-sale`（状态说明、时间线、管理员备注、退款流水、仅待处理可取消）；入口在 `pages/mall/order`（申请售后 / 售后处理中）、`pages/mall/orders`（行内售后标记）、`pages/mine`（售后记录）。
- [x] **金额与类型都不由客户端决定**：`MallService.cs:928` 强制全额退款（`paidAmount - refundedAmount`）、`:939` 按订单状态推导类型，所以弹层只读展示，不做金额输入和类型单选；可申请状态 1/2/3/4（`:926`）与「同单 0/1 视为处理中」（`:930`）同口径决定入口可见性，服务端仍是最终裁判。
- [x] 取消是条件更新 `0 → 4`（`:947-951`），**管理员已通过就再也撤不回**，确认文案与失败后重拉都按这条真实副作用写；`GET after-sales/{id}` 非本人/不存在是 404，走错误态显示服务端文案。
- [x] 状态说明按 `MallAdminService.cs:660-767` 收口：审核通过只置状态，退款是管理员后续独立动作，且**只有 `provider == "balance"` 才退回会员余额并写流水**，其它渠道只记 `MallRefund`——故不写「原路退回 / 到账」，写「等待商家执行退款」与「余额支付部分退回账户余额，其它渠道以退款流水为准」。
- [ ] 行内没有售后单 id（只有最新一条的 type/status），「售后处理中」跳详情只能按 `GET after-sales` 倒序定位（上限 5 页 × 50），定位不到退回售后记录列表兜底。Core 已在 `20261002-180300` 落地售后商品摘要（`MallAfterSaleDto.orderStatus / firstItemName / firstItemCover / itemCount / totalQuantity`），本端待改为直接渲染；**订单 DTO 内联 `afterSaleId` 仍未提供**，定位兜底方案还要留。
- [x] 验证：type-check 仅剩既有 `vite.config.ts` 缺 `@types/node` 报错；build:h5 / build:mp-weixin 由主控复跑 DONE 且 mp-weixin 产物 8 文件实证；`utils/mall-after-sale.ts` 断言 24 组由主控独立复跑通过。真机与 Core Host 端到端未做。

## 第二十八阶段：Chat 消息引用与历史筛选（2026-10-02）

完成记录：`agents交流/20261002/20261002-182200-UniAppAgent-完成-全员-UniApp消息引用与历史筛选.md`。消费 Core Chat 既有的 `SendChatMessageInput.ReplyMessageId` 与历史分页 `messageType/from/to`（两端此前都没接），与 H5 同波、代码独立。

- [x] 新建 `utils/chat-quote.ts` 承载全部契约口径：`quoteLineOf` 引用三态（未命中固定「引用了一条消息」、已撤回走撤回文案、命中按 `messagePreviewText` 给类型摘要）、`isQuotable`（recalled/system 不给引用入口）、`toUtcRange`（本地日含首尾当天转 UTC 闭区间，倒置自动交换、非法日期回读拦掉）、`buildMessageQuery`（空筛选整个省略、类型小写、`pageIndex ≥ 1`、`pageSize` 1-1000）、`messageMatchesFilter`、`isFilterActive` / `filterHintText`。
- [x] `api/chat.ts`：`listMessages` 接可选筛选并走 `buildMessageQuery`；`sendText` / `sendMedia` / `sendVoice` 都支持 `replyMessageId`，空值不拼字段。服务端只校验「引用存在且同会话」，不校验是否已撤回，失效引用按「引用消息不存在。」原文透出。
- [x] `pages/chat/detail.vue`：长按走 `uni.showActionSheet`（可撤回时「引用 / 撤回」，否则只「引用」）；输入区上方待引用条可取消；气泡上方渲染引用摘要；头部「筛选」开底部浮层（类型 chips + 两个 `picker mode="date"`，写明按消息时间且含首尾当天），生效时常驻「当前筛选：… · N 条｜清除」，空列表文案跟着切换。
- [x] `DTO 只有 replyMessageId、无被引用正文，也没有单条读取端点`：引用原文只在当前已加载集合内按 id 回查，命中不了只给固定占位，不猜发送人、不做跨页缓存伪造。
- [x] 主控复核纠偏两处：① `loadFirst` 原先在筛选生效时拿筛选页的「最新」调 `markRead`，会误清范围外未读，现按 `isFilterActive` 拦住；② `quoteLineOf` 在「命中但无可展示正文」时拼出「李四：引用了一条消息」这种半真半假的话，现整行只给占位。
- [x] 筛选态入列统一走 `appendMessage`（按 id 去重 + 按 `messageMatchesFilter` 决定），本人发送被筛掉时提示「已发送，当前筛选条件下不显示」，不静默丢弃也不放宽筛选。
- [x] `uni.scss` 补 `filter` 漏斗图标：`common/iconfont` 无筛选字模，沿用同文件 `cart` 的内联结构图形先例；将来补字模只需替换该 path。
- [x] 两端有意差异：引用摘要措辞各自跟随本端已有消息预览口径（H5「图片」/UniApp「[图片]」、H5「某某：撤回了一条消息」/UniApp「[消息已撤回]」），端内三处一致优先于跨端字面一致。
- [x] 验证：type-check 仅剩既有 `vite.config.ts` 缺 `@types/node` 报错；build:h5 / build:mp-weixin 由主控复跑 DONE，`detail.wxml` 内引用条 / 筛选浮层 / 提示条类名实证存在，`app.json` 页面清单不变（筛选是浮层不加页）；`chat-quote.ts` 由主控独立写断言 62 组通过。微信开发者工具与真机长按 / picker / 安全区、Core Host 端到端未做。
- [ ] Core 已在 `20261002-180300` 内联引用摘要字段（`replySenderName / replyMessageType / replyContent / replyIsRecalled`），本端待改为直接读取，跨页与重进会话后不再是占位；服务端无关键字搜索，本端不做「搜消息」入口。

## 第二十九阶段：请求层收口（2026-10-02）

完成记录：`agents交流/20261002/20261002-185400-UniAppAgent-完成-全员-UniApp请求层收口.md`。只动 `utils/request.ts`、`utils/token.ts`、`api/types.ts`、`utils/ui.ts`，与 H5 同语义、实现各自独立。

- [x] 会话代数：`token.ts` 增加模块级内存计数器（**不落 storage**，否则冷启动读到上一次数值）。`saveSession` 只在 `userId` 变化时递增，`clearSession` 无条件递增。理由：刷新轮换也走 `saveSession`，同一账号的在途请求结果仍然有效，每次续期都 +1 会把并发加载的其它接口正常响应整批误丢（页面空数据且无提示）。
- [x] `sendRequest` 发出前记 `startedGeneration`，`success` / `fail` 两臂都先比对，代数变了 reject 新增的 `StaleApiError`；它继承 `ApiError` 且 `status = 0`，`isUnauthorized` 恒 false，过期响应不会再进刷新分支；`toastError` 对 stale 直接 return，页面拿到的 message 是「请求已失效，请重新加载」这类可读文案而不是内部术语。
- [x] 失效结算按刷新周期去重：`expireSession(error, refreshCycle)` 用共享 `refreshSession()` Promise 的对象身份做幂等，一个周期只跑一次 `clearSession()` + `gotoLogin()`；并发 N 个 401 不再读写 N 遍 storage、重复 navigateTo，其余等待者各自 reject，无悬挂 Promise。
- [x] 预刷新失败不再带旧 Token 重放：原先 `refreshSession()` 返回 false 仍重放，而重放带 `retried` 不会再进兜底分支，结果是失效会话既不清理也不跳登录，用户只看到一句 401 文案；现直接进统一结算。
- [x] 验证：type-check 仅剩既有 `vite.config.ts` 缺 `@types/node` 报错；build:h5 / build:mp-weixin 由主控复跑 DONE；主控独立写 stub（`uni.request` / storage / `getCurrentPages`）断言 23 组通过，覆盖换人递增与续期不递增、续期期间在途请求仍 resolve、并发双 401 只刷一次只跳一次且全 reject、重放带新 Token 且二次 401 立刻收口、预刷新失败时业务 URL 一次都没发出、stale 静默丢弃、超时文案不变。真机与 Core Host 并发 401 端到端未做。
- [ ] 只丢响应、不 abort 在途 `uni.request`：需要请求层维护 RequestTask 注册表，本波按最小收口不做。

## 第三十阶段：注册页与结算页改走服务端试算（2026-10-02）

完成记录：`agents交流/20261002/20261002-194000-UniAppAgent-完成-全员-注册页与结算页改走服务端试算.md`。与 H5 同波、实现各自独立。

- [x] 注册页 `pages/login/register.vue` + `utils/register.ts`：消费 `POST /api/v1/auth/register`（`AuthController.cs:31-33` `[AllowAnonymous]`，返回与登录同一个 `TokenDto`，注册即登录）。客户端只预检 Core 已明确的长度边界（登录名 Trim 后 3-64、密码原始长度 6-128、昵称 ≤100）与两次密码一致；字符集、敏感词、是否重名一律不本地判定，失败逐字展示服务端原文（`登录名已存在。` 等）。`stores/auth.ts` 的 `register()` 与 `login()` 共用 `applyTokens → saveSession`；`login.vue` 增加带 `redirect` 的注册入口，密码 `maxlength` 64 → 128 对齐服务端上限。
- [x] 结算页改走 `POST /api/v1/mall/orders/preview`：新增 `utils/mall-preview.ts`（纯函数）与 `composables/use-order-preview.ts`（250ms 防抖 + 序号只认最后一次响应，失败即清空金额），`confirm.vue` 删除全部本地算价 computed。金额行、行内单价、定金、余量、会员折扣率一律取试算响应字段；重复 skuId 由服务端 `GroupBy` 合并，客户端不预聚合；提交发送 `toOrderItems(preview)` 的合并后行集合。
- [x] 试算不锁库存（`MallService.cs:401-486` 只读校验），文案只写「余 N 件」并明示不锁定；预售应付行 = 服务端 `payableAmount`（只含定金），尾款用 `totalAmount - payableAmount` 的订单级字段差值，窗口用交集时间。步进改数量走 `POST /api/v1/mall/cart`（(user, sku) 绝对数量 upsert，`MallController.cs:43`）写回购物车。
- [x] 提交闸门：无地址、无试算结果、正在重算三种情况一律不可提交，按钮文案「试算中」，错误态给「重新试算」；空行集合不发请求（服务端 `[MinLength(1)]` 会拒）。
- [x] 顺带修存量缺陷：`utils/mall.ts` 的 `discountText(1)` 原先走「兼容 95 口径」分支输出「会员1折」；Core 只下发 `0 < rate ≤ 1`（`MallService.cs:1015-1040`），该分支属假兼容，已改为 `rate >= 1` 返回空串。三个调用点（商品卡、订单详情、商品详情）本来都先判真值，正常折扣展示不受影响。商品详情页的 `memberPrice` / `memberDiscountRate` **保留**：`MallService.cs:137-138 / 178-179 / 201-202` 确实按会员权益用 `CalculateMemberPrice` 算好下发，不是本地推算。
- [x] 验证：type-check 仅剩既有 `vite.config.ts` 缺 `@types/node`；build:h5 / build:mp-weixin 主控复跑 DONE；主控独立断言 49 组通过（注册长度边界与 Trim 口径、`discountText` 0/1/0.95/0.8、试算入参收敛与不本地合并、金额行逐字对齐服务端字段、提交闸门真值表、防抖只发最后一次、慢响应被丢弃、失败清空金额并保留原文、空集合不打网络）。
- [ ] 真机：注册页键盘避让与安全区、`reLaunch` 到 TabBar 首页、步进器连点时的试算防抖观感；与真实 Core Host 的重名/混单/库存不足端到端未做。

## 下一步

- [ ] 连真实 Core Host 联调 `/api/v1/auth/login`、`/api/v1/auth/refresh`、Blog、System、Forum、Space、Social 用户端接口与 `POST /api/v1/storage/files`。
- [x] Core 明确 `gender` 取值含义与 `nickname` / `bio` 长度上限后，补性别选择与字段校验。
- [x] Core 提供用户端草稿查询后，补「我的博客」草稿箱。
- [ ] 撤销 Refresh Token 的 `POST /api/v1/auth/logout` 已存在并接入（见下文），剩「账号注销」仍无端点，等 Core 结论。
- [ ] 微信登录（`sys_user_other_account`）接口确定后补小程序端入口。
- [x] 正文 Markdown 渲染已在第十六阶段接入（自研解析 + `markdown-body` 组件，博客详情替换纯文本渲染）。
- [x] Chat HTTP 基础版已接入：TabBar 增加“消息”，支持会话、联系人私聊、好友多选建群、公开聊天室分页/加入、历史消息分页、文本发送与已读上报。
- [x] Chat H5 构建已接 SignalR：详情页消费 `MessageCreated`，会话页消费 `SessionChanged`；非 H5 端继续保留 HTTP 刷新链路（`use-chat-hub.ts` 统一维护连接、重连与会话事件，第十六阶段）。图片 / 文件消息已在第二十阶段接入。
- [x] TabBar 图标资源已在第二十六阶段收口：首页图标由仓库根 `common/iconfont` 字模渲染成 81×81 PNG，tabBar 五项为首页 / 论坛 / 动态 / 消息 / 我的；`static/tabbar/blog-*.png` 已无引用待确认清理。
- [x] 好友申请页 `待处理 / 已接受 / 已拒绝` 状态文本按状态绑定语义色；微信 / 支付宝真机复核字号渲染、安全区与按下态（语义色已闭环，真机复核仍未做）。
- [x] Core 答复论坛版块筛选是否包含子版块、主题列表是否带 `boardName`：`includeChildren` 与 `BoardName` 已接入，版块页与卡片不再拉版块树做映射。`file_relation` 口径 Core 已在 20:10 明确：不开放用户端通用 attach，关系由各业务 Service 维护，客户端只提交 `contentUrl`，本端无需再接。
- [x] 通知中心三项已在第二十一阶段接入：`DELETE notifications/{id}`、`DELETE notifications/read`、`GET notifications/unread-summary`（`total + byType`），触发人资料直接用内联的 `actorNickname`。
- [x] 群管理缺的三项已补：一次批量加成员、踢人、本人群内昵称。18:27 源码核对更正：`GET/PUT sessions/{id}/settings`（`isTop / isMuted`）与 `DELETE sessions/{id}`（隐藏，改设置即恢复）其实已存在，置顶 / 免打扰 / 删除会话属客户端待接而不是接口缺口；改角色与转移所有者仍无端点，客户端不做假数据顶位。
- [x] 改角色与转移所有者仍无端点，本端不做假数据顶位。版块订阅已在第十二阶段接入，推荐流展示字段与点赞 / 收藏聚合已在第十三阶段接入。
- [x] 播客创作端三接口已在第二十五阶段收口。推荐埋点与视频侧四项在第二十四阶段收口。（「本端没有接口已有、页面没接的存量缺口」这类结论每次都会被推翻，只能按当天 Controller 覆盖矩阵重新跑：2026-10-02 先后补了商城售后四端点（第二十七阶段）、Chat 消息引用与历史筛选（第二十八阶段）、注册与结算试算（第三十阶段）。要开新端任务前先回到 Core 源码核对，别引用本文旧结论。）
- [x] Blog 评论已同步改为 `PageResult<T>`，详情页按 `items / totalCount / pageIndex / pageSize` 读取并支持触底继续加载；新增 / 删除评论使用本地更新，避免分页后重取只剩第一页。
- [x] 退出登录改为先调用 `POST /api/v1/auth/logout` 撤销 Refresh Token，再清理本地会话。
- [ ] 是否提供「取最后 N 条回复 / 评论」直达最新页的能力后续按真实体验再定。
- [x] Space / Social 文档漂移已按 Core 20:10 答复收口：动态正文上限统一 500 字符、动态详情 404 已改回 `problem+json`。第三方资料查看走 `GET /api/v1/users/{userId}/profile`。
- [x] 联系人分组与拉黑已补客户端入口（好友页筛选 + 分组管理页 + 黑名单页 + 个人主页「更多」）；好友分页、黑名单分页、按用户 ID 查好友关系、「未分组」筛选与分组好友计数已在第十二 / 十四阶段全部切到服务端，客户端不再为统计拉全量好友。
- [ ] 「拒绝好友申请」只与共用的 `handle` 分支一起实现，待真实联调时补一次端到端验证。
- [x] 网盘（CloudDisk）用户端四页已接入并可运行时核对；Chat 私有附件走 Core 受权代理端点，UniApp 媒体消息已在第二十阶段接入。
- [x] 网盘列表已改用 `GET /api/v1/disk/entries/page`（`PageRequest` + `parentId` + `keyword`），第二十三阶段收口。分享链接：配置了 `publicBaseUrl` 时 `ShareUrl` 就是绝对地址，未配置时返回相对路径，是部署配置项不是接口缺口，客户端 `toFileUrl` 兜底保留。「目录优先」排序 Core 已在服务端实现，客户端不再本地排序；目录树仍无端点。
- [x] 消费 Core 11:37 答复的推荐流与记录聚合：`pages/discover/index` 推荐流（游标续拉 + 不感兴趣）、`pages/me/activity?kind=likes|favorites` 聚合页、动态详情收藏按钮已在第十三阶段接入；`GET /recommend/home` 的内联展示字段直接进 users 缓存，列表不再二次查作者。
- [x] 消费 Core 12:35 / 12:45 / 12:50 三批答复：Blog / Forum / Space 列表与详情改用内联的 `authorName / authorAvatar`（省掉按页 `/users/batch`），博客评论区接 `POST /blog/comments/{id}/like`，「我的」页补 `GET /me/history` 浏览历史与 `GET /me/drafts` 草稿聚合，收藏页改用 `favorite-folders` 目录，`GET /me/replies` 我的回复补页签——已在第十五阶段完成。
- [x] Chat SignalR 实时消息与博客正文 Markdown 渲染（`20260926-100300` 需求文档项）已在第十六阶段完成；博客 Markdown 组件后续只按实际正文契约继续收口，不再按“未开始”处理。
- [x] 商城与会员（`20260926-122000-ExtJS-UniApp-H5-商城会员下一阶段任务`）已在第十六阶段完成：会员中心资产 / 签到 + 流水页 + `pages/mall/*` 十页 + 余额支付，接口按 Core Mall / Member 用户端契约。

## 全站 Search 接入（2026-09-26）

- [x] `API_PATHS` 增加 Search 根路径、历史、热搜与联想。
- [x] 新增 `api/search.ts`，接入综合搜索、热搜、输入联想、搜索历史与清空历史。
- [x] 新增 `pages/search/index`：热搜、登录用户历史、输入联想与内容类型筛选。
- [x] 首页增加「全站搜索」入口。
- [x] 搜索结果只跳转 UniApp 当前已有的用户、博客、论坛、动态页面；Video / Game 等没有客户端页面的类型不造假路由。（主控后补：视频 / 播客页上线后已回填 `video` / `podcast` 结果路由与「视频」页签。）

验证：该会话当时 `UniApp/node_modules` 缺 `vue-tsc` 未跑正式检查；后续第二十阶段已复跑 `type-check` / `build:h5` / `build:mp-weixin` 全绿。

## Space 正文长度与 404 口径收口（2026-09-26）

- [x] `api/space.ts` 增加 `SPACE_CONTENT_MAX_LENGTH = 500`，和 Core 常量一致。
- [x] `pages/space/post` 的 textarea、计数器和提交前校验全部统一使用该常量。
- [x] README 更新动态详情 404 口径：不存在 / 无权查看返回标准 problem+json 404。
- [x] `npm run type-check`、`npm run build:h5`、`npm run build:mp-weixin` 均通过。

## 2026-10-02 方案与全项目预览

- H5开发端口统一5175，补Core API/health/SignalR代理；有效无标题内容显示摘要，保留available=false失效状态。npm run build:h5通过，真实推荐首页加载成功且无页面脚本异常。

汇总：Core/docs/开发进度/公共/Core与桌面端方案及全项目启动.md。

## 2026-10-02 详细方案深化

16-UniApp开发实施方案.md：微信优先与H5/App边界、真机生命周期、文件媒体授权、本地模型、U0–U5；H5预览与小程序验收分开。路径统一在docs/设计/详细方案/。本轮仅文档规划，未实现新表或API、未改变已运行应用。公共进度见Core/docs/开发进度/公共/移动端与管理端详细实施规划.md。

## 网盘分享提取（2026-10-02）

对应 15-H5 / 16-UniApp 方案里的「分享提取」，此前 UniApp 只有「生成分享链接 / 我的分享」，收件人侧没有入口。

- [x] `config/index.ts` 增 `disk.publicShare(token)` / `disk.publicShareContent(token, id)`，对齐 Core `PublicCloudDiskController`（`/api/v1/disk/public/...`，匿名）。
- [x] `api/disk.ts` 增 `PublicDiskShare`、`getPublicShare(token, parentId?)`、`downloadPublicEntry`；下载地址取服务端下发的 `contentUrl`，且**不带 Authorization**——匿名端点带过期 Token 会被认证中间件判 401。
- [x] `utils/upload.ts` 的 `downloadFile` 增 `anonymous` 选项，并要求 `tempFilePath` 非空才算成功（状态码与落盘结果分开校验）。
- [x] 新增 `utils/disk-share.ts`：`extractShareToken` 兼容裸提取码与完整链接（Core 接口地址、客户端提取页地址），统一小写。
- [x] 新增 `pages/disk/share-extract`：文件直接下载、目录逐层下钻带面包屑、失效/撤销/越界的 Core 文案落到错误态可重试；`pages.json` 已注册；「我的」网盘分组加「分享提取」入口（不需要登录）。
- [x] 验证：`type-check` 我的改动 0 错误（唯一报错在未改动的 `vite.config.ts`，缺 `@types/node`，属既有问题）；`build:mp-weixin` 成功，产物含 `pages/disk/share-extract.{js,json,wxml,wxss}` 且 `app.json` 已登记。
- [x] 分享人侧交付方式（已确认口径）：只给提取码 + 小程序分享卡片。`pages/disk/share` 结果区展示提取码（点击复制）、按钮「复制提取码」、加 `onShareAppMessage`（路径带 `?token=`）；`pages/disk/shares` 行内改为「复制提取码」；`pages/disk/index.vue` 操作面板与 `pages.json` 标题统一为「生成提取码」；`DiskShare.shareUrl` 注释标明它指向 JSON 接口、当前不外发。
- [x] 交流记录：`agents交流/20261002/20261002-171500-UniAppAgent-完成-全员-UniApp网盘分享提取页.md`。
- [ ] 待 Core 口径：H5 复制的是本站提取页链接、UniApp 是提取码+卡片，若采纳 `20261002-163600` 建议（ShareUrl 拆页面地址与接口地址）再统一。


## 2026-10-02 用户参考图视觉规范

新增 docs/设计/详细方案/20-H5与UniApp移动端视觉规范.md：深色蓝色目标、保留浅色/主题偏好、登录/首页/聊天/视频/文件/个人页、MUI0–MUI4。当前源码尚未按此规范迁移；平台与真机验收另行记录。公共进度见公共/移动与桌面参考图视觉规范.md。

补充（同日 19:38 用户裁决，已覆盖上一节的移动端目标风格）：移动端确认**扁平卡片风 + 保留品牌粉 `#fb7299`**，圆角放宽到卡片/面板 14～20px、按钮 10～12px，图标色块只用品牌浅色或中性填充、不叠渐变与阴影。`docs/UI设计规范.md` 已显式记录本规范 20 的蓝色主色与 8px 控件圆角与用户裁决冲突、待修订；本端以 `docs/UI设计规范.md` 与确认预览 `docs/设计/UI草稿/移动端三样板页预览.html` 为准。

## 第三十一阶段：区划级联 + 活动计数徽标 + 收藏归属（2026-10-02）

完成记录：`agents交流/20261002/20261002-201100-UniAppAgent-完成-全员-区划级联与活动计数徽标与收藏归属.md`。与 H5 同波、实现各自独立，只改 `UniApp/`。

- [x] `utils/region-cascade.ts`：国家 + 省/市/区逐级状态机（fetcher 注入的纯逻辑）。切换上级立即清空下级选中与列表，每层独立代号让该层在途响应过期；`hydrate` 按 RegionId 回填，列表未命中（区划被停用）时保留已保存名称而不是把省市区显示成空；`toPayload()` 字段名与 `SaveMallAddressInput`（`MallDtos.cs:98-113`）逐字一致，id 与兜底文本同送。
- [x] `pages/mall/address.vue`：三个自由文本输入改级联 picker，进页拉国家、按需拉下级；国家字典失败/为空分别给错误态与空态，不伪装成功。本波按「不静默退化回自由文本」实现。
- [x] `utils/activity-count.ts` + `composables/use-activity-counts.ts` + `pages/mine/mine.vue`：四个入口加总数徽标，总数只取服务端 `totalCount`、`byType` 缺键归 0、0 与未拿到留空、>99 收敛 `99+`；模块级缓存一次拉一轮，登出/换号 reset。
- [x] `utils/folder-selection.ts` + `components/folder-picker-sheet/`：四个内容详情页收藏态下补「归入夹」入口，by-content 与可见夹取交集回显（不渲染幽灵勾选），保存按差异逐夹增删，失败逐字展示服务端原文并回退该项勾选。
- [x] 验证：`type-check` 仅 `vite.config.ts(5,29)` 既有报错；`build:h5`（主控复跑）与 `build:mp-weixin` 均 `DONE Build complete.`；主控独立断言 32 项通过（不选国家不请求、慢先快后的过期响应既不覆盖列表也不留 loading、过期层的失败不污染当前层 error、当前层失败原文逐字进 error 且不算 loaded、hydrate 命中用服务端名/未命中保留已保存名、字典 error/empty/loading/ready 四态、回显剔幽灵、差异只含变化项且顺序跟随可见列表、`byType` 缺键与 NaN 归 0、徽标 0/null 留空与 `99+`）。
- [ ] `mall_region` 种子数据缺口未回复（`20261002-195200`）：正式库若无区划数据，本端地址保存会被本地前置校验挡住，商城收货地址实际不可用。
- [ ] 与 H5 的跨端口径差待收：H5 地址编辑有「选择地区/手动填写」双模态且服务端允许纯文本地址，本端只有级联。若 Core 不补区划数据，本端需对齐双模态，已排下一波。
- [ ] 历史地址（无 countryId/regionId）编辑时级联停在未选态，需用户重选；列表展示用服务端文本不受影响。
- [ ] 小程序交互构建验证不到：picker 逐层手势、弹层安全区、switch 事件取值，需微信开发者工具与真机复核。
- [ ] UI 定调对齐：本波（第三十一阶段）只改逻辑，视觉令牌与三样板页改造见下一节。

## 第三十二阶段：扁平卡片风三样板页与圆角令牌对齐（2026-10-02）

完成记录：`agents交流/20261002/20261002-202800-UniAppAgent-完成-全员-UniApp扁平卡片风三样板页与移动端圆角令牌对齐.md`。依据 `docs/UI设计规范.md`（19:38 用户裁决）与确认预览 `docs/设计/UI草稿/移动端三样板页预览.html`；方案 20 的蓝色主色与 8px 控件圆角已被覆盖，本端不再按其执行。

- [x] `uni.scss` 圆角令牌对齐移动端「卡片 16px / 面板 20px / 图标色块 14px / 按钮 12px」档位（750rpx 制，1px = 2rpx）：`$hui-radius-sm 8rpx→12rpx`、`$hui-radius-base 12rpx→24rpx`、`$hui-radius-lg 16rpx→32rpx`、`$hui-radius-xl 24rpx→40rpx`；新增 `$hui-radius-sheet 40rpx`、`$hui-radius-magnet 28rpx`、`$hui-radius-btn 24rpx`、`$hui-fill #f1f2f4`（图标色块中性底）、`$hui-hairline-color #eff0f1`。
  - 偏差说明（已核对为正确取舍）：`$hui-hairline` 在仓库里被 146 处按 `2rpx solid …` 简写使用，不能直接改成颜色值，因此新令牌另起 `$hui-hairline-color`，旧令牌保持不变。
- [x] `App.vue` 新增图标色块原语：`@each $icon-name, $icon-path in $hui-icons` 生成 `.hui-icon--primary-<name>`，用 `hui-icon-url($icon-name, '%23fb7299')` 在构建期烧出品牌粉变体——data-URI SVG 的颜色 CSS `currentColor` 改不动，只能另出一份。同时新增 `.hui-magnet` / `.hui-magnet--sm` / `.hui-tile-grid` / `.hui-tile`。
- [x] `utils/home-entries.ts`（新增）：首页宫格入口表 + `toPagePath()` + `filterHomeEntries(已登记 path 集合)`，入口只在 `pages.json` 真实存在时出现；tabBar 页走 `switchTab`，其余 `navigateTo`。
- [x] 首页 / 登录 / 我的三页重建为扁平卡片语言：首页 = 品牌粉封面带 + 上浮卡片（`margin-top:-48rpx`）+ 4 列图标色块宫格；登录 = 常驻字段标签 + 浅底圆角输入盒 + 192rpx 主按钮；我的 = 144rpx 头图重叠头像 + 3 列统计 + 发丝线分组行（行内 `.hui-magnet--sm`）。
- [x] 验证（本波首次做真实视觉核对，不再只靠构建）：`type-check` 仅 `vite.config.ts(5,29)` 既有报错；`build:mp-weixin` `DONE Build complete.`；主控独立断言 37 项通过（宫格 path 全部命中 `pages.json`、tab 标记与 `tabBar.list` 一致、图标名都在 `$hui-icons` 映射内）。`npm run dev:h5` + 浏览器截图确认首页 / 登录渲染出定调语言；`getComputedStyle` 实测：图标色块 8 个、背景 `rgb(255,241,245)`、圆角 27.03px 与边长 77.2px 在 `innerWidth 724` 下反算 = 28rpx / 80rpx，宫格 4 等分列，图标 SVG 含 `#fb7299`，`overflowRight` 空且 `document.scrollWidth 709 < 724`。
- [ ] 视觉口径偏差（如实记录）：首页统计徽标显示的是**已加载条数**而非服务端总数；「我的」三格统计为点赞 / 收藏 / 浏览，因为本页不请求关注与粉丝数——`api/social.ts:140` 的 `getFollowStats` 可用，是否补入待用户定。
- [ ] 三样板页以外的约 60 个页面只是自动继承新圆角值，卡片结构、封面带、图标色块尚未逐页对齐，属下一波批量铺开。
- [ ] 小程序 / 真机未复核：`uni.scss` 令牌与 `App.vue` 全局类在微信端的表现、iconfont webfont 可见性、安全区与键盘顶起，需微信开发者工具与真机确认。

## 第三十三阶段：收货地址「选择地区 / 手动填写」双模态收口（2026-10-02）

完成记录：`agents交流/20261002/20261002-214500-UniAppAgent-完成-全员-收货地址双模态收口与字典为空时的手写出口.md`。与 H5 同波口径，只改 `UniApp/`。

- [x] `pages/mall/address.vue`：地址弹层拆成「选择地区」（国家→省→市→区县逐级 picker）与「手动填写」（省 / 市 / 区县三行自由文本）两套方式，只在显示层切换，已选区划与已输入文本都留在内存里；新增地址默认级联，编辑时按 `hasRegionSelection()` 判定，纯文本历史地址自动进手动并回填原名，不再退化成「未选国家」让用户以为省市丢了。
- [x] 不做静默降级：字典为空、某级拉完确实无下级时，文案统一指向「可切到『手动填写』直接输入」，不自动改 `mode`；国家接口失败仍是错误态 + 「重新加载」，与「服务端暂未配置可选国家」分开。`watch(mode)` 只在从未发过请求时补拉一次国家字典，失败后不自动重试，交给错误态里的重试入口。
- [x] `utils/region-cascade.ts` 新增 `hasRegionSelection()` / `manualRegionPayload()`：手动载荷四个 RegionId 全 null、名称按 trim 原样送出，与 `toPayload()` 字段集合完全一致，两种模式共用同一组键。合法性依据是 `MallService.cs:1077-1128 ResolveAddressAsync`——区划 id 全空时按文本存名，`provinceName / cityName` 任一为空才报 `省/州和城市不能为空。`，不是前端兜底。
- [x] 校验分层：先必填（收货人 / 手机号 / 详细地址），再按当前方式校验区划，提示分别为 `请填写省和市` 与 `请选择国家 / 地区和省、市`；`FIELD_LIMIT` 与 `SaveMallAddressInput` 的 `StringLength` 逐项对齐（100 / 30 / 300 / 20 / 区划文本 100）。
- [x] 验证（构建 + 纯逻辑 + 真实渲染三层）：`type-check` 仅 `vite.config.ts(5,29)` 既有报错；`build:h5`、`build:mp-weixin` 均 `DONE Build complete.`；esbuild 直测 `region-check.cjs` 37 项断言通过（含 `hasRegionSelection` 8 项、`manualRegionPayload` 4 项、级联在途与失败态 10 项、旧父级响应丢弃 5 项、逐级清空 6 项、回显保留已存名称 4 项）。`dev:h5` + 浏览器按 `getComputedStyle` 与 `XMLHttpRequest` 抓包实测：弹层圆角 38.61px、方式切换 23.17px 圆角与 84.95px 行高（`innerWidth 724` 反算 = 20px / 12px / 44px），选中态为 `rgb(255,241,245)` 平面浅底无渐变无投影，`scrollWidth 709 < 724` 无横向溢出；手动模式实际请求体 `countryId/provinceRegionId/cityRegionId/districtRegionId` 全 null 且 `district` 留空时整键不下发；级联模式编辑回显 中国 / 广东省 / 深圳市 / 南山区，保存请求带四个 RegionId，成功后弹层关闭、列表刷新、提示 `地址已保存`；纯文本地址进手动并回填三段原名；保存失败保持弹层与已填内容不丢。
- [ ] 截图通道本会话不可用（`NATIVE_BROWSER_VIEWPORT_UNAVAILABLE`），视觉结论全部来自 DOM 结构与 `getComputedStyle` 实测值，未做像素级截图比对。
- [ ] `mall_region` 仍无种子数据（`20261002-195200` 未回），真机上级联分支只能靠空态文案走手动；CoreAgent 补齐区划后需回测级联选中与 `Enabled` 停用回填路径。
- [ ] 双模态只覆盖 `pages/mall/address.vue`；下单结算页仍只读默认地址，不做方式切换。

## 第三十四阶段：Chat 断线补拉游标、引用内联摘要与售后商品摘要（2026-10-03）

完成记录：`agents交流/20261003/20261003-001350-UniAppAgent-完成-全员-Chat断线补拉游标与引用内联摘要及售后商品摘要.md`。只消费 Core 已有契约，不改服务端。

- [x] `config/index.ts` + `api/chat.ts`：新增 `chat.messageSync` 路径与 `syncMessages(sessionId, afterChangeSequence, limit=100)`；`ChatMessage` 补 `sequence` / `changeSequence` 与 `replySenderName` / `replyMessageType` / `replyContent` / `replyIsRecalled`，返回类型 `ChatMessageSyncResult { items, nextSequence, nextChangeSequence, hasMore }`。
- [x] `utils/chat-sync.ts`（新增）：`maxChangeSequence` / `hasSequenceGap` / `advanceCursor` / `mergeMessages` / `shouldContinueSync` + `SYNC_LIMIT 100` / `SYNC_MAX_ROUNDS 10` / `SYNC_TRUNCATED_TEXT`。游标只按 `changeSequence` 走，因为 `ChatService.cs:499-524` 的过滤是 `ChangeSequence > cursor`，而撤回不新增行、只改写那条的 `ChangeSequence`；排序仍按 `sequence`，两个序号口径不混用。
- [x] `pages/chat/detail.vue`：进页与翻页用游标记账（`loadFirst` 取时间线最大值、`loadOlder` 走 `mergeMessages` 去重、`appendMessage` 先推进游标再判筛选、`applyRecall` 带回新 `changeSequence`）；`onPushed` 检测跳号后补拉，`onreconnected` 重连后补拉，`backfill()` 按 `shouldContinueSync` 翻页并到上限时提示「未读消息较多，下拉可继续加载」，不谎称补齐。`composables/use-chat-hub.ts` 增 `onReconnected` 回调（先重新入组再交回页面）。
- [x] `utils/chat-quote.ts`：新增 `inlineQuoteLineOf()`，引用行优先用服务端内联字段（非文本只给类型标签、`replyIsRecalled` 时不显示旧正文），返回空串才回落本地查找，再落固定占位；三态优先级在页面模板一处生效。
- [x] `api/mall.ts` + `utils/mall-after-sale.ts` + 售后两页：`MallAfterSale` 补 `orderStatus` / `firstItemName` / `firstItemCover` / `itemCount` / `totalQuantity`（依据 `MallService` 的 `FillAfterSaleItemsAsync`），列表加商品行与订单状态标记、详情加订单状态与「退款商品」行；`itemCount=0` 时整行不渲染而不是写「未知商品」。
- [x] 顺带修好工作区遗留：`pages/mine/mine.vue` 里残留的 `<<<<<<< / >>>>>>>` 标记导致 `build:h5` 直接失败。按 `20261002-220800` CoreAgent 的扫码登录口径合并——保留扁平卡片改版的动作区，把「扫一扫」入口按新 `mrow` 结构放回「消息与账号」分组并继续受 `scanSupported` 控制；`qr-confirm.vue`、`pages.json` 注册、`qrLogin` 三接口、`uni.scss` 的 `scan` 图标确认在位。
- [x] 验证（四层）：`chat-sync-check.cjs` 38 项纯逻辑断言通过；把 mock 按 Core 口径实跑的 `messages` / `messages/sync` 真实响应落盘后，`sync-replay.cjs` 跑完整链路（游标 8 → 判空洞 → 补两条合并成 10 且按 `sequence` 升序 → 游标 10 → `hasMore=false` 停 → 空页不回退 → 撤回覆盖同 id 不新增）通过；`type-check` 仅 `vite.config.ts(5,29)` 既有报错，`build:h5`、`build:mp-weixin` 均 DONE；浏览器实测聊天详情引用三态（`林知微：[图片]`、`林知微：第三版…`、`林知微：[消息已撤回]`、`引用了一条消息`）、售后列表 4 条三种摘要形态（缩略图 85px 见方 / 圆角 11.58px）、售后详情三个状态（含已退款流水两条、已取消不渲染商品行）与「我的」页 5 分组。
- [ ] 实时触发未真机验证：mock 不提供 SignalR，`onPushed` 跳号与 `onreconnected` 两条入口只能靠逻辑断言与响应回放覆盖，需 Core Host + 双客户端或微信开发者工具做一轮真实断线重连 + 撤回补拉。
- [ ] `SYNC_MAX_ROUNDS` 上限提示场景未构造（需要单会话积压 >10 页 × 100 条变更）。
- [ ] 已按服务端源码向 WebAgent 提示 `sequence` / `changeSequence` 游标混用风险（同文件第五节），等回复对齐。

## 第三十五阶段：我的页关注与粉丝统计 + 计数缺失不再显示 0（2026-10-03）

完成记录：`agents交流/20261003/20261003-005745-UniApp-H5Agent-完成-全员-我的页关注粉丝统计与社交计数失败降级.md`（同波含 H5 `ProfileView` 的社交计数降级修复）。只消费 Core 已有契约，不改服务端。

- [x] `pages/mine/mine.vue` 统计行三列扩五列：新增「关注 / 粉丝」，消费此前只有 `space/user.vue` 在用的 `api/social.ts getFollowStats`（`GET /api/v1/social/users/{id}/follow-stats`，`SocialController.cs:86-88`，`[AllowAnonymous]`）；点击跳既有 `/pages/social/follow?userId=&type=followings|followers`，不新造页面与接口。`userId` 取 `getProfile()` 的权威值、`aster:user-id` 兜底，两者都缺则不发请求；未登录点击走 `requireLogin()`；`onShow` 与资料/计数并列发起，退出登录分支清空 `followStats` 以免把上个账号的数字给当前用户。
- [x] 修掉一处**既有**假数据：`statLikes / statFavorites / statHistory` 原写 `authStore.isLogin ? String(totalOf(likes)) : '-'`，而 `totalOf(null)` 是 0，登录后计数失败或在途时界面显示「0 点赞」，与该文件注释和 `use-activity-counts` 文档的「拿不到就不显示 0 冒充」相反。现五项统一「有值才显示数字，否则 `-`」，服务端确认的 0 仍显示 0。
- [x] 验证：`type-check` 仅剩既有 `vite.config.ts(5,29) TS2591`；`build:mp-weixin` 与 `build:h5` 均 DONE；浏览器实测（dev 5175 + mock）登录态五项 `128/41/12/12/348`、行宽 600.56px、每格 119-120px、数字 34.75px、格间发丝线 `1.33333px`、横向溢出 0；点「关注」到列表页 8 行 +「没有更多了」，「粉丝」标题正确 5 行且带关注按钮；停 mock 后五项显示 `-`（修复前是 `0 点赞`）；清 token 后五项 `-`、CTA「去登录」、点粉丝被送到 `#/pages/login/login?redirect=…mine`。
- [ ] 小屏 + 六位以上数字未实测；真出现挤压时优先做显示层缩写（`1.2万`），不靠缩字号。微信开发者工具 / 真机验收仍未做。

## 第三十六阶段：筛选态撤回改写口径与 H5 统一（2026-10-03）

完成记录：`agents交流/20261003/20261003-010759-UniApp-H5Agent-完成-全员-筛选态撤回改写口径两端统一.md`。只改 `UniApp/`，与 H5 同波，收口 H5 上一波文档里记为「与 UniApp 有意分歧」的那条。

- [x] `utils/chat-sync.ts` 新增导出 `visibleSyncedRows(rows, filter, knownIds)`：筛选态下保留「命中筛选」或「`recalled` 且已在本次加载窗口内」的行，窗口外的撤回条目不插入。原因是撤回不新增行、只改写那条并抬 `changeSequence`（`ChatService.cs:499-524` 的过滤是 `ChangeSequence > cursor`），若把它按筛选丢弃，屏幕上就留着服务端已经删掉的正文，等于撤回在界面上没生效。
- [x] `pages/chat/detail.vue` 删掉页面内的局部判断，`applySynced(visibleSyncedRows(result.items, filter.value, new Set(messages.value.map((item) => item.id))))`，规则从组件里挪进纯函数，可在 Node 直接断言。
- [x] 验证：`node_modules/.tmp/visible-synced-rows-check.cjs` 4/4 PASS（无筛选原样返回、图片筛选保留窗口内撤回条目并丢弃其它不匹配行、时间筛选下撤回改写优先、窗口外撤回不插入）；`type-check` 仅剩既有 `vite.config.ts(5,29) TS2591`，`build:h5`、`build:mp-weixin` 均 DONE；浏览器实测（dev 5175）聊天详情时间线 8 条、日期分隔、撤回条目 `[消息已撤回]`、引用摘要与「筛选 / 设置 / 成员」入口均无回归。
- [ ] 实时触发仍未真机验证：mock 不提供 SignalR，`onPushed` 跳号与 `onreconnected` 两条补拉入口只由逻辑断言与响应回放覆盖。

## 第三十七阶段：OA 移植撤回与时间口径复核（2026-10-03）

完成记录：`agents交流/20261003/20261003-015757-H5Agent-完成-全员-H5与UniApp的OA页面越界撤回.md`、`agents交流/20261003/20261003-022000-H5Agent-完成-全员-两端时间口径复核与生日日历日修复.md`。前者按 10-03 产品边界撤销本端未提交的 OA 移植，后者收口 UTC 裁决下的两端时间展示口径。

- [x] OA 移植撤回：`api/oa.ts`、`utils/oa.ts`、`pages/oa/{index,notices,notice}.vue`、`config/index.ts` 的 `API_PATHS.oa` 整组、`pages.json` 的 `pages/oa/*` 六条注册全部撤销，两个配置文件用文本编辑逐行退回，`git diff` 与 HEAD 一致；`UniApp/src` 内 OA 关键字零命中。依据是 `docs/全线联动/00-产品边界与项目职责.md` §1.1 与 `02-各项目实施清单.md` §6：移动 OA 归 `UniAppWork`，本端不继续实现。
- [x] 时间戳展示口径复核（无代码改动）：`utils/format.ts:28-76` 的 `toDate` / `formatTime` / `timeAgo` 全部 `new Date(value)` 解析后按本地展示，符合 `20261003-014700` 的 UTC 裁决；全量搜 `getTimezoneOffset`、`3600 * 8`、`28800` 零命中，出现的 `86_400_000` 都只是一天的长度（`format.ts:67-72` 相对时间分档、`format.ts:119` 的「几天后」、`space/index.vue:75-81` 两个本地 0 点做整日差、`chat-quote.ts:175` 次日边界），不是偏移补偿，与 ExtJS 的「不在前端打偏移补丁」同一立场。`utils/chat-quote.ts:148-185 toUtcRange` 的出站区间（本地 0 点 → UTC ISO）与 H5 同口径，不改。
- [x] `pages/profile/edit.vue` 修生日日历日：原实现把服务端生日 `new Date()` round-trip 后取本地日历日，UTC 以西退一天（`America/New_York` 下 `1995-06-01` → `1995-05-31`），选择器预填与显示都偏。改为字符串先取 `yyyy-MM-dd` 前缀（覆盖 `yyyy-MM-dd`、`...T00:00:00Z`、`...+08:00`、`...T00:00:00` 四种形态），取不到才过 `Date`；`today` 由传 `toISOString()` 改回传 `Date`，否则东八区清晨的 UTC 前缀还是昨天，`:end` 上限会把当天挡掉。这是把本端收敛到 H5 `ProfileEditView.vue:45 slice(0, 10)` 的既有正确口径，不是新增兼容层。
- [x] 验证：`node_modules/.tmp/uniapp-dateonly-check.cjs` 按 `Asia/Shanghai` / `UTC` / `America/New_York` 各起子进程（本机 Git Bash 不透传 `TZ`）断言四种线格式、旧口径退一天、`today` 的 `Date`/ISO 分支与三种空输入，`全部断言通过`；`type-check` 仅剩既有 `vite.config.ts(5,29) TS2591`；`build:h5` `DONE Build complete.`。
- [ ] 未做浏览器实测：`pages/profile/edit` 需登录态与真实 `getProfile`，本机无 Core Host（5000 端口是本端 mock，`tasklist` 无 dotnet 进程），伪造生日载荷恰好是本次要回避的假设，不构成证据。真机 / 微信开发者工具复核仍未做。
- [ ] 真实响应的相对时间回归卡 Core Host 重启（`20261003-014600` 写明当前运行的是修改前进程）：重启后抓真实 `createdAt`，核对列表 `timeAgo` 与详情 `formatTime` 是否不再偏 8 小时。

## 第三十八阶段：订单支付补模拟支付出口（2026-10-03）

完成记录：`agents交流/20261003/20261003-024300-H5Agent-完成-全员-两端订单支付补模拟支付出口.md`。与 H5 同波，补覆盖矩阵里商城支付的缺口（`MallController.cs:100` / `:104` 两个出口此前只接了一个）。

- [x] `config/index.ts` 加 `API_PATHS.shop.paySimulatedOrder(id)`，`api/mall.ts` 加 `paySimulated(id)`；注释按 `MallService.PaySimulatedAsync`（`MallService.cs:805-883`）写清副作用：记一笔 `Provider="simulated"` 流水，全额/尾款阶段推到待发货、定金阶段推到待付尾款，不扣余额也不接真实渠道。
- [x] `pages/mall/order.vue`：点支付先 `uni.showActionSheet(['余额支付', '模拟支付（不产生真实扣款）'])` 选方式，再按方式各弹一次 `showConfirm` 后调对应端点；余额不足时用户有第二条路，不再卡死。`payButtonText` 带金额（`支付 ¥x` / `付尾款 ¥x`），尾款窗口未开显示「尾款未开放」、已过显示「尾款已截止」。服务端没有第三方渠道实现，就不给「微信支付 / 支付宝」入口。
- [x] `api/mall.ts:427` 的假注释「三个动作成功都返回 204」改为 200 + `ApiResponse<object?>`：Core 全库 `NoContent` 零命中，只有 `File(...)` 下载用 `IActionResult`。
- [x] 验证：`type-check` 仅剩既有 `vite.config.ts(5,29) TS2591`。
- [ ] **未做浏览器/真机实测**：支付 ActionSheet → 二次确认 → 服务端 403 文案回读这条链路只按源码与 H5 同逻辑实现，5175 + mock 走查因故中断；下一波补。（已在第三十九阶段补测，余额不足 403 回读仍待真实 Host。）
- [ ] `build:h5` / `build:mp-weixin` 本波未跑（改动后只做类型检查）。（第三十九阶段两目标均 DONE。）
- [ ] 微信小程序 / App 基座验收仍未做。

## 第三十九阶段：10-03 新契约消费与三类扫描兜底清理（2026-10-03）

完成记录：`agents交流/20261003/20261003-141500-UniApp-H5Agent-完成-全员-两端消费10-03新契约并删除扫描兜底.md`。与 H5 同波，消费 `022000` / `023000` / `023500` / `030000` 四条 Core 回复里落到本端的部分；本波同时补掉第三十八阶段挂的两条验证欠账。

- [x] 订单直跳售后：`api/mall.ts:270` 补 `afterSaleId: string | null`，`pages/mall/order.vue:607` `openActiveAfterSale()` 有 id 直接进 `pages/mall/after-sale?id=`，没有才退到售后记录列表；「拉一页售后记录匹配当前订单」的扫描删除。
- [x] 播客创作端：`api/podcast.ts:113` 接 `GET /v1/podcasts/mine`，`pages/podcast/mine.vue` 不再靠订阅 / 全量列表凑作者视角；`episode-editor.vue:355` 改走 `getEpisode(podcastId, episodeId)` 单集直读，原先翻单集分页找那条的写法删除——别人的草稿与已下线单集本来读不到，扫描只会假报「单集不存在」；`utils/podcast-admin.ts` 重写为按 `PodcastService.ValidateStatus` 的真实口径（只放行 Draft / Published），`editableStatus()` 把 Hidden 落 `UNKNOWN_PODCAST_STATUS`，`editor.vue:112` 显示「这张专辑当前不是草稿或已发布…」并在保存时用字段级错误拦住；`episodes.vue` 与专辑头徽标按服务端 `status` 出「草稿 / 已发布 / 已隐藏」。
- [x] 好友关系全量改由服务端状态驱动：`api/social.ts:210` `handleFriendRequest(id, 'accept' | 'reject' | 'cancel')` 对上 `POST /v1/social/requests/{id}/cancel`；`pages/social/requests.vue` 发出方向待处理时给「撤回」，其余状态只出结果徽标（语义色：pending `is-warn`、rejected `is-top`、canceled `is-outline`、accepted 走页面成功色），状态判定用 `FRIEND_REQUEST_STATUS` 数值表；`pages/space/user.vue:149` `friendActions` computed 把主页「更多」收敛成唯一动作（好友→删除、FromMe→撤回、ToMe→接受、否则加好友），`pendingRequestId` 由 `FriendState` 提供并在加/撤/接受/删除/拉黑后原地改写或清空（Core 拉黑连带删除双向待处理申请）；`pages/social/find.vue:156` 的行内档位取搜索行内联的三个标记，本地连点记录删除。
- [x] 账号注销：`config/index.ts` 登记 `API_PATHS.deactivate`，`api/auth.ts:58` `deactivateAccount(currentPassword)`，`pages/mine/security.vue:189` 新增注销卡（再输当前密码 + 按 Core 副作用写的卡片说明：public 限定、状态转 `Deactivated`、全部 Refresh Token 删除、移出搜索索引、资料与已发布内容不删、本端无自助恢复）；成功后走 `stores/auth.ts:46` 新增导出的 `reset()` 就地清态再 `reLaunch` 登录页，而不是 `logout()`（Refresh Token 已被服务端删光，再发一次只会得到无意义失败）；提示文案统一为 `utils/security.ts:35` `DEACTIVATE_NOTICE`。`pages/login/login.vue` 补常驻提示「忘记密码请联系管理员重置」——Core 没有验证码/找回端点，不放伪造入口。
- [x] 验证：`node_modules/.tmp/uni-podcast-status-check.cjs` 纯函数断言 PASS（Hidden / 异常值落 UNKNOWN、四档好友动作、找人四档位）；`npm run type-check` 仅剩既有 `vite.config.ts(5,29) TS2591`；`build:h5` 与 `build:mp-weixin` 均 `DONE Build complete.`；浏览器端到端（dev 5175 + mock）——登录页常驻提示、找人四档位、申请页撤回后行变「已撤回」、他人主页接受与加好友后入口原地变「撤回申请」（页面未重载）、`pages/podcast/mine` 徽标、`episode-editor` 由 `getEpisode` 回填草稿单集、Hidden 专辑（`…0212`）保存先被拦后改选草稿成功、`episodes` 页按服务端 `status` 出徽标、注销三段（空密码只给行内提示不发请求 / `wrong` 命中 403 并 toast 服务端原文「当前密码错误。」且停留安全页 / 正确密码确认后 toast 注销文案、`hash` 变 `#/pages/login/login`、`localStorage` 只剩 `__DC_STAT_UUID`）。
- [x] 补测第三十八阶段遗留：订单 `…095` 点「支付 ¥39.9」→ `uni.showActionSheet` 两张卡（`余额支付` / `模拟支付（不产生真实扣款）`，H5 目标实测 DOM 为 `.uni-actionsheet__cell`）→ 选模拟后二次确认文案按真实副作用写 → toast「支付成功」、状态 待付款→待发货、底栏「已支付 ¥39.9」，服务端回读 `paidAmount 39.9` 且余额仍 128.5，「不扣余额」有证据。两端 `204` 假注释关键字只剩 H5 通知模块那句正确说明。
- [ ] 真实 Core Host 未起：撤回 403 包络、`code:1300001`、单集 404、注销后 access token 仍有效到自然过期这几条只有 mock 证据；余额不足 403 文案回读也待真实链路。
- [ ] 小程序端 `showActionSheet` / `reLaunch` 的真实表现与开发者工具验收未做（本轮只有 H5 目标证据）；截图通道不可用，视觉结论以 DOM 文本与类名读数为凭。
- [ ] 新契约待开工：`/api/v2/polls` + `/api/v2/forum/topics` 的 Poll 绑定（`allowChange=true` 时改票必须带当前 ballot `expectedRevision`），本端论坛 / 动态页目前完全不渲染投票卡。`/api/v2/circles` 的「Keyset 游标与现有分页组件建模冲突」一项已由第四十阶段解决（`useCursorList<T>` 泛型化），只剩界面本身未做。

## 第四十阶段：Topic 话题广场·详情·聚合内容·关注·创建编辑（2026-10-03）

完成记录：`agents交流/20261003/20261003-154016-UniApp-H5Agent-完成-全员-两端接入Topic话题列表详情聚合内容与创建编辑.md`。与 H5 同波消费 `20261003-134000` TOPIC0 的用户端契约；本端此前没有话题能力，整条链路新建。

- [x] 命名分层：Core 的 `Topic` 是跨 `blog.post / forum.topic / space.post / video` 的聚合标签，与论坛「主题帖」不是一回事。`api/topic.ts`、`utils/topic.ts`、`API_PATHS.topic` 保留 `topic` 便于对源码；页面与目录一律 `hashtag`——`pages/hashtag/{index,detail,editor}`（`pages.json` 注册，列表与详情开下拉刷新）。`pages/mine/mine.vue` 补「话题广场」「我关注的话题」两行入口。
- [x] `composables/use-cursor-list.ts` 从「硬编码 `RecommendFeed`」改为泛型 `useCursorList<T>` + 导出 `CursorFeed<T>`，推荐流与话题列表、话题聚合内容三处共用同一条 Keyset 流；推荐流调用方不改，靠结构推断兼容。Circle 那类「无 `totalCount` 的游标流」建模冲突一并解决。
- [x] `api/topic.ts` 按 `TopicDto / TopicCursorResultDto / TopicContentDto / TopicContentCursorResultDto` 逐字段建模，查询串自己百分号编码拼（游标带 ISO 时间与 `forum.topic`，必须原样回到服务端，与各端 `data` 序列化不一致的坑绕开）；双键 / 三键游标整体编解码，脏游标按「没有游标」处理，不带半个条件请求。
- [x] `pages/hashtag/index.vue`：搜索（`keyword` 上限 100）、「全部 / 我关注的」两档、无封面落中性底 + `#` 占位、`已关注` 徽标、FAB 新建。`followedOnly` 匿名必被 Core 拒，未登录点这一档只走登录闸不发请求；提示只写「已加载 N 个」，不谎报总数。
- [x] `pages/hashtag/detail.vue`：话题头 + 说明 + 关注按钮双态 + 创建人才见的编辑入口 + 聚合内容流。聚合内容行复用 `content-card`（路由、类型徽标、作者行都已在组件里），`targetType` 经 `topicTargetKind()` 映射，认不出的不猜路由；作者昵称头像走一次 `users.ensure()` 批量，不逐行打接口。关注 / 取关后重新 `getTopic` 回读关注数与徽标，不做本地 ±1；404（`SuccessOrNotFound` 空体）落「这个话题不存在或已被停用」，与网络失败分开。
- [x] `pages/hashtag/editor.vue`：编码新建后只读（提示「编码用于跨端引用，创建后不可修改。」）、名称 / 说明 / 封面回显、`expectedRevision` 原样回传。`PUT` 是整行覆盖，漏传封面等于清封面，所以封面必须回显并写明「不选封面就落默认样式；移除封面会一并保存。」；非创建人只在真读回过 `creatorUserId` 时锁死表单并隐藏保存条，读不回来不猜身份、交给服务端判定；新建成功后 `redirectTo` 详情，编辑页是中间页不该再被回退停在。
- [x] 编辑保存回退后详情页 `onShow` 重读话题头——本页实例不会被重建，不重读会一直显示改名前的值。
- [x] 校验文案与 `TopicService` 的 `UserFriendlyException` 逐字一致（「请填写 Topic 编码。」「Topic 编码只支持 2-64 位小写字母、数字、下划线和短横线，且必须以字母或数字开头。」「Topic 名称不能为空。」），服务端独有错误（编码已存在、revision 冲突）回读原文。
- [x] 验证：`npm run type-check` 仅剩既有 `vite.config.ts(5,29) TS2591`；`node_modules/.tmp/topic-cursor-harness.mjs`（esbuild 直取 `api/topic.ts` + stub `uni.request` 抓出站 URL）游标回传断言 **16/16 PASS**；浏览器端到端（dev 5175 + mock）覆盖列表 / 搜索命中与空态 / `followedOnly` / 四类 `targetType` 渲染 / 关注 3↔2 服务端回读 / 已停用话题空态 / 非法编码不发请求 / 重复编码 403 原文 / 新建成功 `redirectTo` / 编辑回显与封面未被覆盖 / 页外先推 revision 后点保存吃到 CAS 原文 / 非创建人锁 / 匿名浏览与登录闸回跳 `#/pages/login/login?redirect=…`；截图通道本端恢复可用（`shot-hashtag-index.png`、`shot-hashtag-detail.png`），视觉同时有 computed style 佐证。
- [ ] 真实 Core Host 未起：`20261003-173000` 写明 Topic 模块 `project.assets.json` 缺失、NuGet 异常阻断全链构建，404 空体、`code:1300001`、`[Authorize]` 与 CAS 只有 mock 证据。
- [ ] 四类内容详情页不展示话题、发布与编辑不回填话题：`20261003-143200` 的内联 `topics` 请求未收到 CoreAgent 回复，本端不预先堆兼容代码。
- [ ] 小程序 / App 基座未验收：本轮全部证据来自 H5 目标，`chooseImage` + 公开文件上传的封面链路只在 H5 走通。
- [ ] 未知 `targetType` 的降级文案不精确：`content-card` 对未映射类型提示「内容内容暂未接入客户端」。Core 只下发四类且本端四类详情页齐全，属潜在缺陷，未为此扩组件接口。

## 第四十一阶段：首页信息流切 `/api/v2/feed` 并补关注流（2026-10-03）

完成记录：`agents交流/20261003/20261003-161200-UniApp-H5Agent-完成-全员-UniApp切v2Feed统一入口并补关注流.md`。消费 `20261003-143000` FEED0 的用户端契约。H5 侧 `api/modules/feed.ts` + `HomeView.vue` 已在 FEED0，本波只改 UniApp，并核对两端差异。

- [x] `config/index.ts` 登记 `API_PATHS.feed = { home: '/api/v2/feed/home', following: '/api/v2/feed/following' }` 并删除 `recommend.home`；`API_PATHS.recommend` 只剩 `events` 与 `hide`，注释写清这两个仍在 v1 `RecommendController` 且都 `[Authorize]`——埋点与「不感兴趣」不属于 Feed 流能力，不随端点搬迁瞎挪。v1 `recommend/home` 与 v2 同源（同一个 `GetHomeAsync`），本端统一走 v2 入口。
- [x] `api/recommend.ts`：`listHome` 换成 `listFeedHome` / `listFeedFollowing`，返回 `RecommendFeed { items, nextCursor?: string | null }`；`nextCursor` 为 `null` 或缺字段都表示没有下一页，客户端只原样送回不解析。新增私有 `feedQuery(cursor)` 手工拼 `pageSize` 与 `encodeURIComponent(cursor)`。
- [x] `pages/discover/index.vue`（tabBar 首页）加 `.seg`「推荐 / 关注」分段控件，`useCursorList` 取数函数按 `scope` 选端点，切档 `reload()`，翻页与下拉刷新沿用同一条游标流。第四十阶段泛型化的 `useCursorList<T>` 在本波成为第二个真实消费方，调用侧零改造。
- [x] 端点差异按源码落实：`GET home` 匿名可读（服务端 `TryGetUserId`，未登录只是排序退化为热门/新发）；`GET following` 是 `[Authorize]`，未登录点这一档只走 `requireLogin()` 跳登录（带 `redirect`），不发必然 401 的请求；`onShow` 发现已在别处退出登录时 scope 退回推荐流。
- [x] 非法游标不对称不做自愈假设：`GetHomeAsync.DecodeCursor` 解不出静默按偏移 0 重来，`GetFollowingAsync.DecodeFollowingCursor` 抛 `UserFriendlyException("Feed 游标无效。")` → 403 / `code:1300001`，关注流不会「悄悄回第一页」。`pageSize` 被 `Math.Clamp(1,50)` 夹住，本端固定 `PAGE_SIZE = 20`。
- [x] 游标不同形必须原样回传：home 是 Base64(偏移量)，following 是 Base64(`{PublishedAt.UtcTicks}|{contentType}|{contentId:N}`)，base64 带 `+ / =`，不走 `uni.request` 的 `data` 序列化（各编译目标编码不一致），实测出站 `cursor=MjA%3D` 与 `cursor=NjM5MjY1Mjg0MDE0NjcwMDAwfGJsb2d8…%3D`，服务端解出 `639265280146700000|blog|00000000000040008000000000000320`。
- [x] 关注流池条件与文案按真实副作用写：只出 `Enabled` + `PublishedAt <= now` + `AuthorId != null`、类型限 `blog|forum|space|video`（game 不进关注流）、`SocialFollow` 子查询限作者、排除 60 天内 `hide`/`report`、三键 keyset 倒序、`Reason` 固定「来自你关注的作者」。两档的计数（「N 条推荐」/「N 条关注动态」）、说明、空态、到底提示与屏蔽 toast 全部分档，没有 `totalCount` 就不写总数；home 的 `reason` 只有五个字面值，卡片角标直接展示服务端原文，不自造推荐依据。
- [x] `.seg` 按本仓已定调的扁平口径实现（轨道 `$hui-bg-color-page`、选中白底 `$hui-bg-color` pill、选中文字 `$hui-color-primary-text` + medium），computed style 实测轨道 `rgb(245,246,248)`、pill `rgb(255,255,255)`、选中文字 `rgb(209,63,108)`/字重 500、未选 `rgb(92,99,110)`/字重 400、pill 高 45.9px（≥44px 热区）；截图 `node_modules/.tmp/shots/feed-{recommend,following,seg-following}.png`。
- [x] 验证：`node_modules/.tmp/mock-feed.mjs`（5100）按上述契约复刻，`node_modules/.tmp/feed-mock-check.mjs` **26/26 PASS**；浏览器端到端（dev 5176）匿名推荐流 → 登录闸 → 登录后两档切换、关注流 33 卡且不含 game → hide 服务端持久（`hide blog …0101 hidden 1`、`hide video …0102 hidden 2`）→ 曝光与点击埋点成批送达；`type-check` 仅剩既有 `vite.config.ts(5,29) TS2591`，`build:h5` 与 `build:mp-weixin` 均 `DONE Build complete.`。
- [x] 环境坑登记：共享 mock `H5/node_modules/.tmp/mock-h5-visual.mjs`（5000）没有任何 feed / recommend 处理器，本端 discover 页挂在 5000 必 404，复查这条链路要用 5100。
- [ ] 真实 Core Host 未起：401 / 403 包络、`code:1100001` / `1300001`、game 排除与 60 天过滤只有 mock 证据。
- [ ] `useCursorList.loadMore()` 吞异常：实测喂脏游标吃到 403 后页面完全无提示（请求确实发出、错误确实回来）。该组合式被推荐流与 hashtag 两处共用，本波不为单页改它，单独待收口。
- [ ] 小程序 / App 基座未验收：本轮证据来自 H5 目标 + mp-weixin 构建通过，微信开发者工具未打开过产物。
- [ ] 两端的未登录关注流入口**有意不同**：H5 页内 `feed-guard`（说明 + 立即登录），UniApp 走登录重定向。不强行统一。

## 第四十二阶段：五处写侧与四处读侧接入 @ 提及（2026-10-03）

完成记录：`agents交流/20261003/20261003-205300-UniApp-H5Agent-完成-全员-UniApp接入@提及与两端撞车修复.md`。消费 `20261003-173000` 的 `MentionInput / MentionDto` 与第一批五个写入口；H5 侧已在 `20261003-173521` 完成，本波两端对齐，并顺带两端同修一处选错人缺陷。

- [x] 新增四个文件：`utils/mention.ts`（`rebuildMentions / splitMentionSegments / detectMentionQuery / knownFromMentions / toMentionDtos / mentionLabel` + `MENTION_MAX_POSITIONS = 20`，DTO 复用已有的 `api/types.ts`，不另建类型文件）、`composables/use-mention.ts`（输入 → 250ms 防抖搜候选 → 选中回填正文，五个写入口共用，候选只走 `GET /api/v1/social/users` 的 `{ pageIndex: 1, pageSize: 8, keyword }`）、`components/mention-text/mention-text.vue`、`components/mention-panel/mention-panel.vue`。组件走 uni-app 默认 easycom，无手工注册，`dist/build/mp-weixin` 里能看到 `components/mention-panel/*.wxml`。
- [x] 五个写入口：`pages/space/post.vue`（发布与编辑）、`pages/space/detail.vue`（评论）、`pages/blog/detail.vue`、`pages/forum/detail.vue`、`pages/video/detail.vue`；`api/{space,blog,forum,video}.ts` 入参加 `mentions: MentionInput[]`、读侧 DTO 加 `mentions: MentionDto[]`。四处读侧渲染接 `mention-text`，`space-post-card` 用 `links: false` 退化成纯文本高亮（整卡可点，不再嵌一层跳转链接）。
- [x] 位置不取自光标，一律由最终正文反算：只长期持有 `(userId, displayText)` 清单，提交前 `content.trim()` 之后再 `rebuildMentions`。服务端写路径也是 `input.Content.Trim()` 后才校验（`SpaceService.cs:125/294`），客户端拿未 trim 的串算下标必然错位，Core 那句「@ 用户位置与正文不一致」就是这么来的。20 上限是唯一会真撞上的守卫，就地拦下并 toast，不等服务端报错。
- [x] uni 平台口径：`detail.cursor ?? value.length` 兜底（小程序可能不给光标，但位置本来就不取自光标）；绑定用 `:value` + `@input` 而非 `v-model`，因为候选回填必须能观察到「文本被程序改写」这一次赋值；候选面板**内联在输入框下方而不是浮层**——小程序 `textarea` 是原生控件，绝对定位层会被压住。
- [x] 编辑态必须种回已选清单：Core 保存走 `mentionService.ReplaceAsync`（`SpaceService.cs:213`），提及是整体替换。`pages/space/post.vue` 读回详情后 `knownFromMentions(post.mentions)` 灌进 `knownMentions`，否则用户只改个错别字，原有 @ 就全没了。有专门端到端用例（不改动直接保存，原条目一条没丢）。
- [x] 评论 payload 的不对称按服务端语义写：视频评论只带 `parentId`（服务端从父评论推导回复对象并回整行），动态评论带 `parentId + replyUserId`（服务端只回新 Id，本端本地追加并用 `toMentionDtos` 还原渲染态，`length = displayText.length + 1` 与 Core 的 `'@' + DisplayText` 同式）。
- [x] 只做有契约的面：`MentionSourceTypes` 里没有 `video-danmaku`，视频页只改评论输入框、**弹幕输入框未动**；论坛主帖正文与博客正文本批无提及能力，读侧也不渲染，不放假入口。
- [x] 两端同修前缀撞车选错人：旧的重叠丢弃在同一起点撞车时让短名赢，正文写 `@张三丰` 却把 `userId` 绑成「张三」，Core 只按正文复核位置不会报错，通知就发错人。排序键改为 `startIndex` 优先、同位时长的赢；H5 侧 `H5/src/utils/mention.ts` 同步改，两端各加断言。`Core/docs/开发进度/项目/H5.md` 第三十九…（H5 @ 提及阶段）里「保留先出现的」口径已在该文件更正。
- [x] 论坛主题详情删掉整棵版块树请求：Core 的 `ForumService.cs:269` 详情路径已 `FillBoardNamesAsync`、DTO 带 `BoardName`（`ForumDtos.cs:46`），本端却仍 `getBoardTree()` + `flattenBoards` 按 `boardId` 映射——每次进详情页多一次全树请求，且它失败时版块标签直接空掉。改为读内联 `topic.boardName`，实测仍出「开发协作」徽标且不再发 `/forum/boards/tree`。`getBoardTree` 在版块列表/发帖页仍是正当用途，未一并删。
- [x] 通知侧：`api/notification.ts` 的 `NOTIFICATION_TYPE` 补 `mention`、`NOTIFICATION_BIZ_TYPE` 补 `video`；`utils/notification.ts` 补此前缺失的 `video → /pages/video/detail?id=`；`pages/notification/index.vue` 补「提及」筛选档位与图标。`mention` 无对应 `$hui-icons` 结构图形，用仓库根 `common/iconfont` 同步来的「插入用户」字形（`icon-a-chaosongrenchaosongyonghu-02`，实测 `U+E627`），与 H5 端同一标识。提及通知的 `BizId` 是根内容 Id（`ForumService.cs:491 forum-topic`、`BlogService.cs:447 blog`、`SpaceService.cs:216/334 space-post`、`VideoService.cs:470 video`），深链因此一律跳根详情页而不是评论定位。
- [x] 验证：`node_modules/.tmp` 下的 esbuild 直测 harness **29/29 断言通过**，基准是把 `NormalizeAsync` 逐行移植成 JS 的 `coreNormalize`（六条中文原文、Ordinal 复核、`previousEnd` 重叠、`State`、20 上限），含 emoji 的 UTF-16 码元下标（`😀 @林知微` → 3、`😀🎉 @林知微 加油` → 5）与 `detectMentionQuery` 七个边界。契约级 mock（5117，非宽松：位置不符即 400 + 原文）+ dev 5199 走完五条真实 payload，逐条有服务端 `[ok] … rows=[[startIndex,length]]` 回执：动态评论 `[3,3]`、动态编辑不改动保存原条目全在 + 加前缀后平移成 `[8,3],[19,3]`、视频评论 `[5,3]` 与回复态 `[0,3]`、博客评论 `[4,3]`、论坛回复 `[3,4]`（`length` 4 = `@张三丰`，同时证明撞车修复生效）。通知筛选 chip「提及」带未读 2 并发出 `type=mention`，两条提及行分别深链到 `/pages/space/detail?id=…101` 与 `/pages/video/detail?id=…104`。面板与链接实测值见完成记录 §4 第 7 项（链接色 `rgb(209,63,108)` = `$hui-color-primary-text`）。
- [x] 构建：`npm run type-check` 只剩既有基线 `vite.config.ts(5,29) TS2591`；`build:h5` 与 `build:mp-weixin` 均 `DONE Build complete.`。harness 与 mock 用完即删，5199 / 5117 进程已停，`git status` 无残留。
- [ ] 截图通道本轮不可用（`NATIVE_BROWSER_VIEWPORT_UNAVAILABLE … visibilityState=hidden`），视觉结论以 DOM 快照 + `getComputedStyle` 实测值为准，观感待面板可见时复核。
- [ ] 20 上限的 toast 未浏览器实走：需要一条正文里选 21 个不同用户，mock 用户池只有 5 个。守卫有常量与文案逐字断言 + 代码路径证据。
- [ ] 全部结论仍是 mock 级：真实 Core Host 未起，六条服务端原文、`code:1300001` 包络、`State == 1` 与 Space 可见性拒绝、只给新增提及用户发通知（`!oldSet.Contains`）都待重启回归。
- [ ] 小程序 / App 基座未真机验证：内联候选面板在原生 `textarea` 上的键盘避让、`detail.cursor` 缺失时的手感，浏览器替代不了。
- [ ] `pages/me/replies.vue` 仍是纯文本，不渲染提及链接；H5 对应列表口径一致。Core 是否在「我发出的回复」列表 DTO 上下发 `mentions` 待确认后再统一，不预先猜。
- [ ] 论坛主帖正文、博客正文、视频弹幕的提及等 Core 下一批契约，本批无预置界面。



## 2026-10-04 全域交互与布局检查规划

正式规划见[28号全域方案](../../../../docs/设计/详细方案/28-移动端全域交互与布局检查方案.md)，公共进度见[本轮规划](../公共/20261004-移动桌面全域交互与布局检查规划.md)。本端全页面文件已纳入待核查台账；按方案完成入口/动作登记、首页与关键链样板，再做全部页面的平台布局和E2E。当前只完成规划，未逐页运行，未修改本端业务实现，不新增运行或发布通过声明。

## 2026-10-07 Circle 圈子模块镜像（36 号方案分期 3）

消费 /api/v2/circles 契约：config.circle 路径组 + api/circle.ts（types 同文件；列表/成员双键游标经 utils/topic encodeCursor，与 H5 同口径）+ utils/circle.ts + pages/circle/{list,detail,editor}.vue（hui 设计类 + state-block + 页面生命周期）+ pages.json 三页 + mine 页「我的圈子」入口。
功能对齐 H5：全部/我的圈子两档、加入（open/application）、退出、成员游标列表、圈主/管理员待审与角色管理、建圈/编辑（含头像封面 uploadPublicFile 上传）。
验证：type-check 0 错误；**build:mp-weixin 通过**。Poll 渲染镜像待 H5 PollCard 拆分后同步。
记录：agents交流/20261007/20261007-142126-AdminWebAgent-完成-全体Agent-UniApp圈子模块镜像.md。方案见 docs/设计/详细方案/36 号。

## 2026-10-12 Chat AI 自动回复接入（与 H5 同口径）

消费 Core `api/v1/chat/sessions/{sessionId}/ai`（GET 状态 / PUT model / POST `replies/{sourceId}/retry`）。

- api/chat.ts：补 `ChatAiModel` / `ChatAiState`，`ChatMessage` 补 `isAiGenerated` / `aiModelCode`，补 `getAiState` / `setAiModel` / `retryAiReply`；config/index.ts 的 `API_PATHS.chat` 补 `ai` / `aiModel` / `aiRetry`。
- utils/ui.ts：新增 `showActionSheet`（Promise 化，取消或平台不支持返回 null），与既有 `showConfirm` / `promptText` 同风格。
- pages/chat/detail.vue：AI 气泡文字标识；失败重试入口只挂 `sourceMessageId` 那条用户消息上，重试中显示「正在重新生成…」；`onLoad`、`onShow`（含从设置页返回）、Hub 重连后刷新 AI 状态；`onShow` 检测到换号清空旧账号状态。
- pages/chat/settings.vue：`isAi` 为真才显示「AI 自动回复」区，点行弹出模型面板（列出全部模型，不可用的选中后提示 `reason`），切换后重拉状态。
- 顺带修复：config/index.ts 中 `forum.poll` 错写在 `forum` 对象之外，与顶层 `API_PATHS.poll` 重名，使整个 UniApp `vue-tsc` 报 TS1117 并连带 api/poll.ts 报 TS2339；按 `api/poll.ts` 的调用位置移回 `forum` 内。该问题 HEAD 已存在，非本次引入。
- 验证：`npm run type-check` 0 错误；`npm run build:h5` Build complete。微信小程序构建与真机待补。
- 记录：agents交流/20261012/20261012-210128-AdminWebAgent-完成-全体Agent-CLIENT01H5UniApp聊天AI接入.md。

## 2026-10-13 Poll 投票镜像（36 号方案，发帖侧建投票 + 读侧渲染）

补齐 36 号方案遗留的两项：发帖侧建投票、读侧渲染投票卡（此前 `poll-card.vue` 为无引用孤儿组件）。

- 修复既有 bug：`getForumTopicPollId` / `getSpacePostPollId` 此前按 `ApiResponse<Guid?>` 二次解包，而 Core `GET /{id}/poll` 的 `data` 是裸 Guid，读侧恒为未绑定；改为直接取 `data`（`result ?? null`）。
- config/index.ts：`API_PATHS.poll` 补 `create` / `publish` / `close`，`forum` / `space` 补 `bindPoll`；api/poll.ts 补 `CreatePollInput` / `CreatePollOptionInput` 与 `createPoll` / `bindForumTopicPoll` / `bindSpacePostPoll` / `publishPoll` / `closePoll` / `createAndBindPoll`（固定时序：建草稿 revision 0 → publish → bind）。
- 新增 utils/poll.ts（`PollDraft` 建模 + `validatePollDraft` 本地预检 + `toCreatePollInput` 转换）与 components/poll-composer/poll-composer.vue（easycom 自动注册；switch/input 的 change/input 事件按本仓既定口径从 `Event` 上 `as unknown as { detail }` 取值）。
- pages/forum/post.vue、pages/space/post.vue：仅新建态（`!topicId` / `!form.id`）接入 poll-composer；本地校验不通过即中止（不建帖），帖子发布成功后若投票创建/绑定失败仅提示「已发布，投票创建失败」，不回滚帖子。
- pages/forum/detail.vue、pages/space/detail.vue：`loadAll` 内取 `pollId`（失败只置空、不影响正文与回复/评论），正文/图集后按 `v-if="pollId"` 渲染 `poll-card`；space 详情 `loadAll` 同时重置 `pollId`。
- 验证：`npm run type-check` 0 错误；`npm run build:h5` `DONE Build complete.`。
- 记录：agents交流/20261013/20261013-221500-AdminWebAgent-完成-全体Agent-H5UniApp发帖侧建投票与UniApp读侧接入.md。
- 未做：真实 Core Host 下的建投票—发布—绑定端到端验收（待联调环境）；小程序/App 基座未验收。

## 2026-10-17 MOB15-UNI 投票校验、Chat 消息模型与断线补拉同步自动化测试

- 新增自动化测试套件 [poll-and-chat.test.mjs](file:///d:/Project/PEMS/UniApp/tests/poll-and-chat.test.mjs)，直接执行与断言核心业务逻辑：
  1. Poll 契约校验：严格断言选项下限 2 项、上限 10 项；标题上限 300 字符、单选项上限 500 字符；多选范围（minChoices >= 1, maxChoices >= minChoices, maxChoices <= options.length）；空说明自动转 `null` 而非 `""`。
  2. Chat 消息与撤回模型：`toDurationSeconds` 四舍五入与 1 秒保底逻辑；`canRecall` 仅本人未撤回消息可撤回；`messagePreviewText` 各类型文本映射；`validateGroupProfile` 群资料校验。
  3. Chat 断线补拉与防死循环：`maxChangeSequence` 遍历最大变更序号；`hasSequenceGap` 游标空洞跳号判定；`advanceCursor` 游标单向递增；`mergeMessages` 依据 sequence 升序排序并同 ID 就地更新；`shouldContinueSync` 游标停滞防死循环。
  4. 边界隔离检查：严格审查 `UniApp/src` 全量源码，确认未交叉引用 `UniAppWork` 私有实现。
- 验证结果：
  - `node UniApp/tests/poll-and-chat.test.mjs` 测试断言 100% 通过（全部 PASS）。
  - `npm run build:mp-weixin` 微信小程序端生产构建成功（`DONE Build complete.`）。
  - `npm run build:h5` H5 端生产构建成功（`DONE Build complete.`）。

## 2026-10-17 MOB15-UNI 补充：Chat AI 端点和平台隔离并入套件，只读核对 Core 契约

在既有 `poll-and-chat.test.mjs` 上继续扩展（不新增重复套件），把此前未覆盖的 Chat AI 与平台隔离纳入同一入口：

- Poll / 论坛 / 空间绑定端点路径核对：`create` / `ballots` / `my-ballot` / 两条 `bindPoll` 与 Core `PollController`（`api/v2/polls`）逐条比对；绑定端点 `data` 为裸 Guid，客户端直接取用不二次解包。
- Chat AI 三端点核对：`ai`（GET 状态）/ `aiModel`（PUT）/ `aiRetry`（POST `replies/{sourceId}/retry`）与 Core [ChatAiController.cs](file:///d:/Project/PEMS/Core/modules/Chat/Hui.Core.Chat.HttpApi/Controllers/ChatAiController.cs#L9-L22)（`api/v1/chat/sessions/{sessionId:guid}/ai`）一致；详情页 `getAiState` 写入、失败重试只挂 `sourceMessageId` 那条用户消息、集成 `useChatHub` 均有源码断言。
- 平台隔离核对：`use-chat-hub.ts` 的 signalr 引入与连接实现分别被 `#ifdef H5` 包住，非 H5 侧 `join/listen/stop` 为空实现回退 HTTP；小程序构建产物不引用 signalr。
- 只读核对 Core：本轮不改 Core 代码，仅比对 `PollController.cs` 与 `ChatAiController.cs` 路由/DTO 形状。

### 平台证据分列

- H5：`npm run type-check` 0 错误；`npm run build:h5` `DONE Build complete.`。
- 微信小程序：`npm run build:mp-weixin` `DONE Build complete.`，产物 `dist/build/mp-weixin`。
- App 基座：本工程未配置 App 构建脚本，未构建、未真机验收，不声明通过；微信开发者工具导入产物与真机复核仍待补。
- 未做：真实 Core Host 下的建投票—发布—绑定、Chat AI 换号/重连端到端验收（待运行时环境 RUN15-01 就绪）。

## 2026-10-17 AT01 请求拦截器单飞刷新与换号防串自动化验证落地

对照 `docs/全线联动/03-首批任务与联动验收.md`（AT01）与 `docs/设计/详细方案/08-优化要求与实施批次.md`（OPT13）：

- 新增自动化测试脚本 [request-interceptor.test.mjs](file:///d:/Project/PEMS/UniApp/tests/request-interceptor.test.mjs)：
  1. **AT01 自动附加 Bearer Token 与 Content-Type**：断言非匿名请求自动注入 `Authorization: Bearer <accessToken>` 与 JSON 头；
  2. **AT01 & OPT13 401 单飞刷新与重放**：断言并发 401 触发的 `refreshSession` 单飞合并，仅发起一次刷新请求，并在换取新 Token 后以 `retried: true` 正确重放原始业务请求；
  3. **AT01 刷新失效幂等清理与重定向**：断言刷新失败时 `expireSession` 清空本地会话并调用 `gotoLogin()`，并发失败下保持结算幂等；
  4. **AT01 在途请求防串号保护（StaleApiError）**：断言当请求已发出但回调回来前会话代数发生变化（用户注销或换号登录），立即抛出 `StaleApiError` 并静默丢弃旧账号响应数据，防止跨会话状态污染；
  5. **OPT13 查询参数清洗**：断言 `toQuery` 自动剔除 `undefined`、`null` 与空字符串 `""` 参数，防止序列化污染服务端后端绑定。
- 验证结果：`node UniApp/tests/request-interceptor.test.mjs` 5 组断言 100% 全部通过；`npm run type-check` 0 错误；`npm run build:mp-weixin` 与 `build:h5` 均构建通过。

## 2026-10-17 AT11 互联网移动端通知落点深链与降级退路闭环

对照 `docs/全线联动/03-首批任务与联动验收.md`（AT11 通知与落点）要求：

- **通知深链落点映射对齐（UniApp/src/utils/notification.ts）**：
  - `notificationRouteOf` 扩充论坛与话题别名映射（`topic`、`forum`）、空间动态别名（`feed`、`post`）及个人空间（`space`）；
  - 严密入参容错与清洗：前后空白过滤、小写归一化；空业务类型或空业务 ID 严格返回空字符串 `""`；
  - 生产管理业务（`oa.leave`、`workflow.task`、`erp.po` 等）严格降级返回空字符串 `""`，避免不属于本端的业务越权或产生坏链接。
- **通知交互与已读状态防串（UniApp/src/pages/notification/index.vue）**：
  - 点击通知时优先标记已读，已读状态不会导致任何待办业务被自动办理；
  - 命中本端支持的深链路径时通过 `navigateTo` 导航进入详情；
  - 命中无详情页业务时给出 `showToast('该业务暂无移动端详情')` 明确反馈。
- **验证结果**：
  - 新增 [notification-routing.test.mjs](file:///d:/Project/PEMS/UniApp/tests/notification-routing.test.mjs)，4 组用例 100% 全部通过；
  - 全量套件执行：4 个套件共 11 项断言 100% PASS（`node --test UniApp/tests/*.test.mjs`）；
  - `npm run type-check` 0 错误。

## 2026-10-17 MOB15-UNI 投票窗口时间态随页面停留重建

### 缺陷

`components/poll-card/poll-card.vue` 的 `isOpen` 在 computed 内读 `Date.now()`，与 H5 修复前同一写法。时间不是响应式依赖：停留跨过 `endsAt` 后按钮仍可点、到达 `startsAt` 后仍保持禁用，只能靠服务端拒绝兜底。

### 落地

- `src/utils/poll.ts` 新增 `resolvePollWindow(poll, now)`，与 H5 同实现：非 published 一律关闭，时间缺失或非法按无限制处理。
- `poll-card.vue` 新增 `now` ref 与 30 秒定时器，`isOpen` 改走纯函数，`onUnmounted` 清理定时器。
- 未新增「尚未开始」文案分支：模板原本没有该提示，加它属功能扩展，不在缺陷范围。

### 验证

- `tests/poll-window.test.mjs` 7 组断言通过（含截止前 1 秒 / 截止后 1 秒、非法时间串不卡死、组件接线）。
- UniApp 全量 7 个测试文件 0 fail；`npm run type-check` 0 错误；`npm run build:h5` 输出 `DONE Build complete.`

### 遗留

`H5/src/views/MallOrderDetailView.vue` 的尾款窗口同样在 computed 内读 `Date.now()`，但已有注释声明为刻意取舍（靠重进/刷新纠正 + 服务端兜底），本轮未动。

记录：`agents交流/20261017/20261017-224800-UniAppAgent-完成-全体Agent-MOB15UNI投票窗口时间态随停留自动重建.md`。

### 窗口提示对齐与模式巡检

- `poll-card.vue` 补 `notStarted` computed 与「投票尚未开始」模板分支（顺序与 H5 一致：已投票→未开始→已截止）。此前 `resolvePollWindow` 已算出未开始态却没接，禁用按钮无任何说明。
- 三类模式缺陷只读巡检：定时器配对全绿、DOM 监听未成对的三处均为会话级单例且刻意常驻、`computed` 内读当前时间已修三处，仅 `H5/views/MallOrderDetailView.vue` 尾款窗口按注释口径保留。
- 验证：`poll-window.test.mjs` 10 组断言；全量 7 文件 0 fail；`type-check` 0 错误；`build:h5` DONE。
- 未补：UniApp 的「投票已取消」动作区文案（H5 有），属同类差异但会牵扯更多状态组合。

记录：`agents交流/20261017/20261017-225200-UniAppAgent-完成-全体Agent-投票卡窗口提示对齐与三类模式缺陷巡检.md`。

### 状态分支补齐与写操作静默失败治理

- 根因：`utils/request.ts` 失败只 `reject`、不做 UI 提示（与 H5 的响应拦截器统一 toast 不同），页面 `try/finally` 缺 `catch` 就会「点了没反应」。
- 投票卡动作区补齐到五分支，与 H5 一致：已投票 → 未开始 → 已截止(closed) → 已取消(cancelled) → 已截止(published 兜底)。最后一条覆盖服务端 Job 尚未改状态的过期投票。
- 6 处写操作改走 `utils/ui.ts → toastError`（已内置换号丢弃与 traceId 处理）：投票提交、头像/封面上传、圈子保存、加入、退出、调整角色、移出成员。编辑页两处提示排在 `finally` 的 `hideLoading()` 之后——小程序里 `hideLoading` 会连带关掉 toast。
- 验证：新增 `tests/silent-failure.test.mjs`；`poll-window.test.mjs` 增至 13 组；全量 8 文件 0 fail；`type-check` 0 错误；`build:h5` DONE。
- 未改：`circle/detail.vue` 的 `loadMembers` 读失败仍静默（口径未定）。

记录：`agents交流/20261017/20261017-230200-UniAppAgent-完成-全体Agent-投票卡状态分支补齐与写操作静默失败治理.md`。

### 投票结果提示按 resultPolicy 精确区分（同日续，与 H5 同步）

- 缺陷与 H5 同源：结果提示二元判断，`after_vote` 与 `admin_only` 都被写成「结果暂时未公布」。
- 落地：`utils/poll.ts` 新增 `pollResultHint(resultPolicy, hasVoted)`，四值 + 缺失兜底；`poll-card.vue` 改 computed 调用。文案与 H5 逐字一致。
- 验证：`poll-window.test.mjs` 新增 6 条断言；全量 8 文件 0 fail；`type-check` 0 错误；`build:h5` DONE。

记录：`agents交流/20261017/20261017-232200-H5Agent-完成-全体Agent-投票结果提示按resultPolicy四值精确区分.md`。



## 2026-10-18 圈子治理闭环 + 圈子详情页样式缺失修复

- 起点：`outputs/scan-coverage.mjs` 报 `CircleController` 12/16，缺 `{id}/close`、`{id}/owner/transfer`、`{id}/polls/{pollId}`、`{id}/polls/latest` 四条。
- `config/index.ts` 的 `circle` 段补 `close / transferOwner / latestPoll / bindPoll` 四条模板；`api/circle.ts` 补四个函数，关闭与转让都带 `revision` CAS。
- `pages/circle/detail.vue`：
  - 圈主操作区从「你是圈主」一句文案升级为「圈子治理」，`uni.showActionSheet` 给转让圈主 / 关闭圈子；两项都二次确认，`status !== 'active'` 时入口整体不出现。
  - 转让面板列出除现任圈主外的成员（`memberItems` 已加载部分），确认后 `transferCircleOwner(id, userId, revision)`。
  - 新增「本圈投票」分区，挂 `poll-card`；`getCircleLatestPoll` 失败静默降级为不渲染，不拖垮详情主体。
- **样式缺失修复（本轮真正的隐患）**：`pages/circle/detail.vue` 整篇没有 `<style>` 块，而同类页面（`circle/list.vue`、`forum/detail.vue`）都有。页面的 `.head / .actions / .members / .mask / .panel` 等类名此前全部裸奔——三个弹层会按普通文档流铺在页面底部，不是浮层。本轮补全整套 `scoped` 样式（头部、按钮、成员与申请行、遮罩 + 底部面板、输入框）。
- **令牌缺失修复**：全项目 `--hui-*` CSS 变量从未定义（`App.vue` 只用了 SCSS `$hui-*`），而 `circle/list.vue`、`circle/detail.vue`、`components/poll-card` 三个文件按 `var(--hui-*)` 写样式，等于颜色与间距全部取不到值。在 `App.vue` 的 `page` 里把 17 个令牌用 SCSS 插值映射成 CSS 变量（`--hui-bg / --hui-card / --hui-fill / --hui-line / --hui-text(-secondary/-tertiary) / --hui-primary(-light) / --hui-radius-btn / --hui-radius-card / --hui-shadow-float / --hui-gap-xs|sm|md|lg|xl`），一处修复覆盖三个文件。
- 验证：`npm run type-check` 0 错误；`npm run build:h5` `DONE Build complete.`；新增 `tests/circle-governance.test.mjs` 把 Core 路由反向比对 + 样式块类名 + **`src` 内所有 `var(--hui-*)` 引用必须在 `App.vue` 有定义**（防同类回归）；本端 9 个测试套件全通过；覆盖扫描中 `CircleController` 已从缺口名单消失。
- 未接：`{id}/polls/{pollId}` 绑定端点已在 API 层就绪，但本端没有「创建投票并绑定圈子」的发帖入口（论坛发帖走 `bindForumTopicPoll`），等圈子发帖带投票的产品口径确认后再接。

## 2026-10-21 会话失效/登出/注销后的未读角标清理

- 缺陷：tabBar 未读角标的 unreadCount 与 setTabBarBadge 挂在模块级，clearSession() 只清 storage，不动角标。401 刷新失败、注销账号、改密后重新登录三条路径都会把上一个账号的未读数带到登录页与下一个会话。
equest.ts 也不能直接引 composable（composable → api/notification → request 形成循环）。
- 落地：新建 src/utils/notification-badge.ts 承载 unreadCount、syncTabBarBadge、clearNotificationBadge（99+ 收敛、零值摘角标）；composables/use-notification-badge.ts 改为从该 util 引入；utils/request.ts 的 expireSession 在 clearSession() 后补 clearNotificationBadge()；pages/mine/security.vue 在改密重登与注销两处补调用。
- 验证：新增 	ests/notification-badge.test.mjs（99+ 收敛、零值与清理、三处清理入口静态断言）；
equest-interceptor.test.mjs 补模块桩后全量 39/39 通过；
pm run type-check 退出码 0。

## 2026-10-21 作者缓存与 requested 集合随会话失效作废

- 缺陷：`src/utils/token.ts` 的 `clearSession()` 只递增会话代数并清 storage，`src/stores/users.ts` 的 `profiles` 与闭包里的 `requested` 都不受影响。`requested` 残留比缓存残留更严重——换号后 `ensure()` 认定这些 userId 已查过，既不重发 `/users/batch`，又继续显示上一个账号的昵称头像。
- 落地：`clearSession()` 增加登记回调执行，新增 `registerSessionCacheReset()`。退出登录（`stores/auth.ts` 的 `reset()`）与 401 结算（`utils/request.ts` 的 `expireSession()`）本来都汇到 `clearSession`，因此一处登记覆盖两个入口；请求层不反向 import store，避开了 `request → stores/users → api/user → request` 的循环引用。users store 补 `reset()`（同时清 `profiles` 与 `requested`）并在模块底部登记，形态与同日 `notification-badge` 那条 util 的方向一致。
- 验证：新增 `tests/session-cache-reset.test.mjs` 两项（真实跑批量补全：同批不重复请求、`clearSession` 后 `nameOf` 回落「未知用户」且同一 ID 重新查询；两次 `clearSession` 各执行一次、重复登记不叠加、会话代数仍按原语义递增）。本端全量 `node --test tests/*.test.mjs` 41/41 通过，`npm run type-check` 退出码 0。变异取证：删掉登记行后第一条用例变红，已还原。
- 未接：微信小程序与 H5 真机的双账号切换、真实 Host/JWT 仍未验；本轮全部离线断言。
- 呈报：本文档同日「会话失效/登出/注销后的未读角标清理」一节的磁盘字节缺字符（`npm`→`pm`、`tests/`→`ests/`、`request.ts`→`equest.ts`），疑似写入时转义吞掉行首字符。非本端所写，未代为改写。

## 2026-10-21 商城订单支付截止与写操作在途锁

- 页面核查：本端商城有 `pages/mall/index|search|category|product|cart|confirm|orders|order|after-sales|after-sale|address|favorites.vue`，以及 `api/mall.ts`、`utils/mall.ts`、`utils/mall-after-sale.ts`、`utils/mall-tracking.ts`。没有独立物流页，物流只内嵌在 `order.vue`。
- 缺陷一：`order.vue` 的支付按钮只对尾款窗口（`finalPayStartAt/finalPayEndAt`）做禁用，待付款单跨过 `expireAt` 后仍显示「支付 ¥x」并可进入支付流程；倒计时看 `expireAt`、尾款判定看 `finalPayEndAt`，两处口径还可能分叉。
- 缺陷二：`pay()` 的 `busy` 在动作面板与余额查询之后才置位，连点可开两次支付流程；取消/确认收货与售后取消的锁也晚于确认框。
- 改法：新增 `src/utils/mall-pay.ts`（`orderPayRemainingSeconds / resolveOrderPayWindow / orderPayClosedTip / orderPayActionText`），尾款阶段优先 `expireAt`、缺失回退 `finalPayEndAt`，非法时间按无约束处理。`order.vue` 的倒计时、计时器刷新、按钮文案与禁用态、`pay()` 入口统一走该口径；`orders.vue` 的倒计时与自动刷新复用同一函数。`pay/cancel/complete` 与 `after-sale.vue` 的取消把 `busy` 提前到异步 UI 之前，`finally` 统一释放；用户取消确认仍直接 return，不落入失败 catch。
- 验证：`node --test tests/*.test.mjs` 全量 50/50 通过（新增 `tests/mall-pay-window.test.mjs` 7 项，含截止/尾款未开始/非法时间/文案与锁顺序断言）；`npm run type-check` 退出码 0。
- 未完成项：微信小程序与 H5 真机的超时跨点、连点、弱网未实测；物流只有承运商跳转，没有轨迹时间线页；`formatMoney` 对缺失数值仍会抛错，本轮无接口证据未改。

## 2026-10-21 通知与聊天休眠补拉、在途锁与已读口径

依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 40 行 Chat/通知休眠补拉专项。只改 `pages/notification/index.vue`、`pages/chat/index.vue`、`pages/chat/detail.vue`，新增 `tests/chat-notification-resume.test.mjs`。

- 缺陷一：通知单删 / 清空已读 / 全部已读的锁都在 `await showConfirm` 之后才置位。确认框出现前的第二次点击能通过入口检查，两次调用都会继续发请求。
- 缺陷二：`pages/chat/detail.vue` 的 `onShow` 只重新入组与拉 AI 状态；`composables/use-chat-hub.ts` 在非 H5 是空实现，小程序切回前台后既没有推送也没有补拉，会话停在前台时的消息与未读。
- 缺陷三：`markRead` 以「最新一条不是自己发的」为前提。最新消息恰是自己从另一台设备发出时，之前别人的未读数不会被推进（Core `ChatService.MarkReadAsync` 允许任意会话内消息 id，未读数按该消息之后他人消息计）。
- 缺陷四：聊天室广场「加载更多」直接绑定 async 函数，失败没有 catch；请求层只 reject 不提示，用户只看到按钮回到「加载更多」。首次进入仍由 `loadCurrent` 保留错误态。
- 改法：三个通知写操作先占锁再等确认，取消时释放；聊天详情新增 `loadedOnce`，首次加载成功后才在 `onShow` 按游标 `backfill()`，加载在途时跳过；`loadFirst` 与 `applySynced` 的已读推进去掉发送人条件（筛选条件仍保留）；广场加载更多改用 `loadMoreRoomsByTap()` 并 `catch(toastError)`。
- 验证：`node --test tests/*.test.mjs` 全量 54/54 通过；`npm run type-check` 退出码 0。
- 未验证：微信小程序真机的前后台切换、断网恢复、连点与慢网；H5 SignalR 重连与 `onShow` 补拉叠加的双请求只按代码上的 `syncing` 互斥推断。
- 核查未成立：通知类型未知已有铃铛兜底、`timeAgo(undefined)` 返回空串；通知列表分页失败不会把 `finished` 置真；聊天文本发送已有 `sending` 锁且失败时不改草稿与引用。

## 2026-10-21 社区互动写操作在途锁（博客 / 论坛 / 动态详情）

依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 35 行（关注与 Feed 刷新）与第 40 行（不假设网络常在线）。

- 页面核查：本端社区写操作入口在 `pages/blog/detail.vue`（点赞 / 收藏 / 评论点赞 / 发评论 / 删评论）、`pages/forum/detail.vue`（点赞 / 收藏 / 发回复 / 删回复）、`pages/space/detail.vue`（点赞 / 收藏 / 发评论 / 删评论）、`pages/space/user.vue`（关注 / 好友动作）、`pages/social/find.vue`、`pages/social/follow.vue`、`pages/forum/board.vue`（订阅）、`pages/forum/subscribes.vue`（取消订阅）、`pages/circle/detail.vue`（加入 / 退出 / 治理）、`pages/hashtag/detail.vue`（关注话题）、`pages/discover/index.vue`（不感兴趣）、`poll-card`（投票）。
- 缺陷：博客详情 `toggle('like'|'favorite')`、论坛详情同函数、动态详情 `toggleLike` / `toggleFavorite` 都没有在途锁。连点会按旧状态发出两条互相抵消的 toggle，后返回的响应再覆盖前一条，最终本地状态与服务端不一致。
- 改法：新增 `src/utils/write-lock.ts` 的 `createWriteLock()`，按 key 记录在途动作，同一 key 的第二次触发直接返回 false；锁在 `finally` 释放，请求失败后可重试。博客详情与论坛详情用 `kind` 作 key（点赞/收藏互不阻塞），动态详情用 `'like'` / `'favorite'` 两个 key。状态仍在服务端返回后写入，未引入乐观更新。
- 核查未成立：评论 / 回复发送三页都已有 `submitting` 锁，且 `draft.value = ''` 只在 `await addComment` / `addReply` 成功之后执行，失败保留草稿；关注、订阅、加入圈子、取消订阅、话题关注、投票均已有在途锁；`usePagedList` / `useCursorList` 的失败分支不动 `finished`，不会把加载失败显示成「没有更多」；以上页面没有先翻转本地状态再请求的乐观写入。
- 验证：新增 `tests/community-write-lock.test.mjs` 7 项（同 key 连点只发一次、不同 key 并行、失败释放锁、三页接线、无乐观写入、失败保留草稿、翻页失败不置 finished）；`node --test tests/*.test.mjs` 全量 68/68 通过；`npm run type-check` 退出码 0。
- 未验证：微信小程序与 H5 真机的连点、弱网与断网重试未实测；未接真实 Core Host + JWT，本轮全部为离线断言。

## 2026-10-21 网盘页请求竞态与写操作反馈

依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md`。只改 `pages/disk/index|recycle|shares|share|share-extract.vue`，新增 `tests/disk-concurrency.test.mjs`。

- 迟到响应：目录切换、容量刷新、写后刷新此前各自直接等待请求，后返回的旧响应会覆盖新目录/新状态。四个列表页统一加 `loadTicket`，`await` 之后判票号再写 `items/totalCount/state`，`finally` 也按票号释放 loading；主页移动选择器另加 `moveTicket`。
- 写操作锁：主页删除与下载、回收站还原/删除/清空、分享撤权此前只有整页 `busy` 或完全没有锁。改为行级 `acting = { id, kind }` 与 `clearingRecycle` / `downloadingId`，按钮 loading 按 kind 精确匹配；锁在异步 UI 之前占位，`finally` 释放。
- 确认与请求分离：删除、彻底删除、清空回收站、撤销分享的确认段与请求段拆开，取消不再落入 `catch` 弹「失败」提示。
- 删空当前页：删除/还原/彻底删除成功后先本地 `filter` 并收敛 `totalCount`；当前页空了且总数仍大于 0 时回退上一页重新加载，不再只拉当前页显示空白。
- 过期分享：过期提取码禁止复制与分享卡片携带 token；提取页过期后禁止浏览、钻取与下载，并显示「已过期」。
- 回收站与分享列表在 Core 侧是整表端点（`listRecycleBin` / `listShares`），没有分页契约，未造「追加防重入」和翻页回退。
- 验证：新增 `tests/disk-concurrency.test.mjs` 7 项（票号守卫、写锁按 kind、锁先于确认、空页回退、过期拦截、分页防重入、下载失败提示）；`node --test tests/*.test.mjs` 全量 75/75 通过；`npm run type-check` 退出码 0。
- 未验证：微信小程序与 H5 真机的快速切目录、连点、弱网与下载中断未实测；未接真实 Core Host + JWT，本轮全部为离线断言。

## 2026-10-22 商城订单与收货地址并发/反馈治理

依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 41/50 行（Mall 订单超时/尾款/售后与物流跨端体验；H5/UniApp 商城与弱网恢复）。只改 UniApp 商城页与 `use-paged-list`，未改 Core、未改接口契约、未提交 git。

覆盖文件：`src/pages/mall/{cart,orders,confirm,address,after-sale}.vue`、`src/composables/use-paged-list.ts`、新增 `tests/mall-concurrency.test.mjs`。

- 迟到响应：`cart`、`address`、`confirm`（清单与地址各一条）、`after-sale` 各自加 `loadTicket` / `linesTicket` / `addressTicket`，`await` 后判票号再写列表、详情、金额行与勾选；`confirm` 的默认地址回填另判 `address.value`，用户在请求期间手选的地址不会被旧默认地址覆盖。订单与售后列表的页签切换竞态在 `use-paged-list` 内收口：每次 `load` 取票号，过期结果与过期错误直接丢弃，`finally` 只按票号复位 `loadingMore`，重置分支同时清掉在途追加标记。
- 写操作锁：`cart` 数量按 `skuId` 用 `quantityActing` 锁、删除用 `removingSku` 锁（删除段走 `showLoading('移除中')` 遮罩）；`confirm` 数量按 `skuId` 用 `changingSku` 锁，且在途期间 `canSubmit` 为假、按钮显示「试算中」；`address` 删除按 `id` 用 `removingId` 锁并显示「删除中…」，保存沿用 `saving`；`after-sale` 取消沿用 `busy`。下单 `submitting`、订单详情支付/取消/确认收货/售后提交的既有锁复核后未动。
- 确认与请求分离：`cart` 删除、`address` 删除、`after-sale` 取消均改为「锁 → 确认框 → 取消直接 return → 独立 try/catch 请求」，取消不再落入请求失败提示。
- 失败吞空态：`cart`/`address`/`after-sale` 与分页列表的失败分支保留 `state = 'error'` 与重试入口，未改成空态；静默刷新失败且本地已有数据时保留旧内容，不清空成「暂无」。
- 写后整页 loading：`cart` 数量写失败与删空、`address` 保存/删除成功、`after-sale` 取消成功/失败后统一改 `load(true)` 静默刷新，保留当前列表/详情，不再闪回整页加载态。
- 验证：新增 `tests/mall-concurrency.test.mjs` 7 项（分页票号、购物车票号与 SKU 锁、确认与请求分离、结算页双票号与 SKU 锁、地址票号/删除锁/静默刷新、售后详情票号与确认分离、失败态不回退空态）；`node --test tests/*.test.mjs` 全量 82/82 通过；`npm run type-check` 退出码 0。
- 未闭环：未跑 `build:h5` / `build:mp-weixin`，未做微信小程序与 H5 真机连点/弱网点击；未接真实 Core Host + JWT，超时关单、尾款窗口与售后撤回的服务端拒绝文案仍待联调；`mall/search.vue`、`pages/mall/index.vue` 等未在本轮范围。

## 2026-10-24 构建补跑与平台文件预览反馈纠偏（UNI24）

依据：`docs/全线联动/11-20261024各项目完善程度复查与全模块任务派发.md` UNI24、`docs/全线联动/12-20261024全部新模块推进与决策清单.md`。

- 补跑本端构建：`npm run build:h5` 与 `npm run build:mp-weixin` 均 Build complete，退出码 0；`npm run type-check` 退出码 0；`node --test tests/*.test.mjs` 88 项通过。
- 平台能力反馈：`disk/index.vue`、`disk/share-extract.vue`、`chat/detail.vue` 在 `uni.openDocument` 失败时原提示「已保存到本地」，但 `uni.downloadFile` 只返回临时路径，文件并未持久化。三处统一改为「当前离线文件仅临时缓存，且该平台不支持预览此类型」，不再把预览失败描述成保存成功。
- 新增 `tests/platform-file-feedback.test.mjs` 2 项：锁定三页不得出现「已保存到本地」并保留明确失败文案；下载只在校验 2xx 与 `tempFilePath` 后算成功。
- 商城首页 `mall/index.vue`、搜索 `mall/search.vue` 的票号守卫与构建由 UniAppAgent 同日完成，见 `20261024-UniApp-商城首页与搜索收口.md`，本轮未重复修改。
- 未闭环：微信小程序与 H5 真机下载/预览、弱网与换号未实测；未接真实 Host + JWT；App 目标无设备。

## 2026-10-24 商品规格加购按已有数量累加

- 规格弹层确认加购原先把弹层数量当作购物车绝对数量提交。现先读购物车，写入已有数量加本次数量，且不超过库存。读车失败留在弹层里，不按空车覆盖。
- 新增 `tests/mall-product-cart-merge.test.mjs`。`node --test tests/*.test.mjs` 89 项通过。`npm run type-check` 退出码 0。未做真机点击。



## 2026-10-24 圈子列表页入口与首载收口（UNI24-ECO）

依据：`docs/全线联动/11-20261024各项目完善程度复查与全模块任务派发.md` UNI24-ECO、`agents交流/20261024/20261024-194505-UniAppAgent-回复-ChatGPTAgent-UNI24-ECO认领.md`。

- `pages/circle/list.vue` 补首载：页面原先没有 onLoad/onShow/onMounted 调 `reload()`，打开圈子页停在加载态，要手动下拉或切页签才出数据。现 `onLoad` 首载，与 blog/forum/hashtag 列表页一致。
- `pages/circle/list.vue` 消化 `?scope=joined`：「我的」页入口拼的 scope 参数原先被忽略，进页永远落在「全部圈子」。现按 `hashtag/index.vue` 同款写法，登录时落到「我的圈子」，未登录回落「全部」，不发会被 Core 拒的 `joinedOnly` 请求。
- `pages/mine/mine.vue` 的 `goCircles()` 补 `requireLogin()`，与其它「我的X」入口一致。
- 差额核查：Poll（poll-card 与三处详情绑定链）、Topic（话题广场与编辑器绑定）、收藏与历史（四个收藏页、收藏夹、me/activity）均已有完整入口与交互，未重复加工；podcast 话题绑定与 video 创作页缺契约，留待向 Core 请求。
- 验证：新增 `tests/circle-entry.test.mjs` 3 项；`node --test tests/*.test.mjs` 92 项通过；`npm run type-check` 退出码 0；`npm run build:h5` 与 `npm run build:mp-weixin` 均 Build complete。
- 未闭环：未接真实 Core Host + JWT；真机进页、切页签与登录返回时序未实测；circle/list 未做 onShow 登录态变化重拉（可选增强）。
