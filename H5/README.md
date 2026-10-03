# H5

PEMS 移动 H5 客户端，服务手机浏览器、微信内网页、扫码与分享链接场景。

产品路线见 `../docs/开发路线-H5.md`，任务边界见 `../docs/Agent任务-H5.md`，页面开发必须遵守 `../docs/UI设计规范.md`。

## 技术栈

Vue 3 + TypeScript + Vite + Pinia + Vue Router + Vant + Axios。

## 本地开发

```bash
npm install
npm run dev        # http://localhost:5174（被占用时顺延）
npm run build      # vue-tsc 类型检查 + 产物构建
npm run preview
```

- 接口通过 Vite 代理 `/api` 转发到 Core Host，地址在 `.env.development` 的 `VITE_PROXY_TARGET` 配置（默认 `http://localhost:5000`）；`/hubs` 同样代理并开启 `ws: true`，否则 ChatHub 的 WebSocket 握手会被拒。本地环境文件参照 `.env.example` 创建，真实地址不提交。
- 登录账号支持 `sys_user.account` 与 `login_name`，需 Core 中已有账号。

## 目录结构

```text
src/
  api/         http.ts（Axios 实例 + 401 无感刷新重放）、modules/ 按域接口
  components/  StateBlock 三态、AuthorLine 作者行、PostCard 动态卡片、BlogPostCard 文章行、VideoCard 视频卡片、PodcastCard 专辑行、RecommendCard 推荐流卡片、FollowRow 关注行、UserHomeHeader 主页头部
  composables/ usePagedList 分页三态、useCursorList 游标三态、useChatHub 聊天 SignalR 连接、useRequireLogin 写操作引导登录、useNavBack 回退兜底
  router/      路由与守卫（meta.anonymous / meta.tab）
  stores/      auth（Token）、profile、authors（评论 / 回复作者的批量缓存）
  styles/      global.css（--h5-* 设计令牌、Vant 变量覆盖、公共结构类、安全区域）
  types/       与 Core DTO 对齐的类型
  utils/       format 时间、forum 分类树展开
  views/       登录 / 首页推荐流 / 论坛 / 主题详情 / 发帖 / 动态详情 / 发布动态 / 博客列表 / 文章详情 / 写文章 / 视频列表 / 视频详情 / 投稿视频 / 播客列表 / 播客详情 / 用户主页 / 关注粉丝 / 我的 / 编辑资料 / 消息 / 聊天详情 / 聊天设置
```

## 接口与路由

| 页面 | 路由 | Core 接口 |
|---|---|---|
| 首页信息流 | `/home`（推荐 / 关注两个页签） | `GET /api/v2/feed/home`（匿名可读，游标是候选池偏移）、`GET /api/v2/feed/following`（需登录，游标是 `publishedAt + contentType + contentId` 三键）；旧 `GET /api/v1/recommend/home` 是同一实现，仍保留 |
| 动态详情 | `/feed/:id` | `GET /api/v1/space/posts/{id}`（`liked` / `favorited` 回填当前用户状态）+ `posts/{id}/comments`（分页）+ `posts/{id}/like`、`posts/{id}/favorite` |
| 发布动态 | `/feed/new` | `POST /api/v1/space/posts/save` |
| 论坛 | `/forum` | `GET /api/v1/forum/boards/tree`、`GET /api/v1/forum/topics`（`boardId` / `keyword` / `sort=lastReply\|createdAt` / `isEssence`） |
| 主题详情 | `/forum/topic/:id` | topic + `topics/{id}/replies`（分页）+ like / favorite |
| 发布主题 | `/forum/topic/new` | `POST /api/v1/forum/topics/save` |
| 博客列表 | `/blog`（`?scope=mine` 我的、`?scope=favorites` 收藏，页签切换走 `router.replace`） | `GET /api/v1/blog/posts?keyword=&tagId=&authorId=&sortBy=hot\|mostViewed`（缺省最新发布）、`GET /api/v1/blog/mine?status=`、`GET /api/v1/blog/favorites`、`GET /api/v1/blog/tags` |
| 文章详情 | `/blog/:id` | `GET /api/v1/blog/posts/{id}` + `posts/{id}/comments`（分页，`rootOnly` / `parentId` 楼中楼 / `authorOnly` / `sortBy=newest`，评论行带 `likeCount` / `liked`）+ `posts/{id}/like`、`posts/{id}/favorite`、`comments/{id}/like`、`DELETE /blog/comments/{id}`、作者行复用 `GET /api/v1/social/users/{id}/follow-state`、举报 `POST /api/v1/reports`（`targetType: blog`） |
| 写文章 / 编辑 | `/blog/new`、`/blog/:id/edit` | `POST /api/v1/blog/posts/save`（`status` 0 草稿 / 1 发布）、`DELETE /api/v1/blog/posts/{id}`、封面 `POST /api/v1/storage/files`（公开文件，取 `contentUrl`） |
| 用户主页 | `/user/:userId`（`?tab=topics` 深链主题页签、`?tab=blogs` 深链文章页签） | `GET /api/v1/space/posts?userId=`（`totalCount` 直接当"动态"计数）、`GET /api/v1/forum/topics?authorId=`、`GET /api/v1/blog/posts?authorId=`（文章页签，切到页签才请求）、`GET /api/v1/users/{id}/profile`（匿名公开资料：昵称 / 头像 / 性别 / 简介 / 加入时间）、`GET /api/v1/social/users/{id}/follow-stats`、登录后 `GET /api/v1/social/users/{id}/follow-state` 与 `POST /api/v1/chat/private`（私信） |
| 关注 / 粉丝列表 | `/user/:userId/:type`（`following` / `followers`，导航栏内页签切换） | `GET /api/v1/social/users/{id}/following`、`GET /api/v1/social/users/{id}/followers`（分页，`totalCount` 直接进页签标题；登录态下服务端批量补齐每行 `isFollowing / isFollowedBy`，匿名是 `null`）、`POST/DELETE /api/v1/social/following/{id}` |
| 我的 | `/profile` | `GET /api/v1/profile` + `space/posts?userId=`、`forum/topics?authorId=`、`blog/mine`、`videos/mine`、`podcasts/subscriptions`（五处都用 `pageSize: 1` 只取 `totalCount` 当统计与入口副标题）、`GET /api/v1/social/users/{id}/follow-stats` |
| 编辑资料 | `/profile/edit` | `GET /api/v1/profile` 回填、`PUT /api/v1/profile`（昵称 / 名字 / 性别 1 男 2 女 / 生日 / 简介 / 头像 / 语言）、头像 `POST /api/v1/storage/files` 取 `contentUrl` |
| 消息 | `/chat` | `GET /api/v1/chat/sessions`、`GET /api/v1/social/friends`（联系人页签按拼音首字母分组 + `van-index-bar`）、`GET /api/v1/chat/rooms`（分页）+ `POST /api/v1/chat/private`、`chat/groups`、`chat/rooms/{id}/join` |
| 聊天详情 | `/chat/:sessionId` | `GET /api/v1/chat/sessions/{id}/messages`（分页，上滑到顶取更早一页）+ `POST .../messages`（文本 / 图片 / 文件）、`GET .../members`（导航右侧成员面板）、`PUT .../read/{messageId}`、私有附件下载；实时消息走 SignalR `ChatHub`（`/hubs/chat`，入组 `JoinSession`，服务端推 `MessageCreated`） |
| 聊天设置 | `/chat/:sessionId/settings` | `GET /api/v1/chat/sessions/{id}/settings`、`PUT .../settings`（`isTop` + `isMuted` 一起提交）、`DELETE /api/v1/chat/sessions/{id}`（隐藏当前账号的会话，不退群） |
| 视频列表 | `/video`（`?scope=mine` 我的、`?scope=favorites` 收藏，页签切换走 `router.replace`） | `GET /api/v1/videos/categories`（只出启用分类，`sort` 升序）、`GET /api/v1/videos?keyword=&categoryId=&authorId=&sort=popular\|liked`（缺省最新发布）、`GET /api/v1/videos/mine?status=`（含草稿）、`GET /api/v1/videos/favorites`（分页，`VideoFavoriteDto` 带 `favoriteAt`，只出已发布、按收藏时间倒序） |
| 视频详情 | `/video/:id` | `GET /api/v1/videos/{id}`（草稿仅作者可读）+ `videos/{id}/play`、`videos/{id}/like`、`videos/{id}/favorite`、`videos/{id}/comments`（分页）+ `comments/{id}/like`、`comments/{id}/top`、`videos/{id}/danmaku`（全量）、`videos/{id}/danmaku-enabled`（UP 主开关）、`PUT /api/v1/videos/{id}/danmaku-enabled`；作者行复用 `social/users/{id}/follow-state`、举报 `POST /api/v1/reports`（`targetType: video`） |
| 投稿 / 编辑视频 | `/video/new`、`/video/:id/edit` | `POST /api/v1/videos/save`（`status` 0 草稿 / 1 发布、`categoryId` 可空且必须是启用分类、`durationSeconds` 由浏览器读文件元数据、`tags[]`）、`DELETE /api/v1/videos/{id}`；视频与封面走 `POST /api/v1/storage/files`（公开文件，取 `contentUrl`） |
| 播客列表 | `/podcast`（`?scope=subscriptions` 我的订阅，页签切换走 `router.replace`） | `GET /api/v1/podcasts/categories`（只出启用分类，`sort` 升序）、`GET /api/v1/podcasts?keyword=&categoryId=`（只出已发布，按 `UpdatedAt` 倒序）、`GET /api/v1/podcasts/subscriptions`（分页，只回我已订阅且已发布的专辑，`subscribed` 恒 `true`） |
| 播客详情 | `/podcast/:id` | `GET /api/v1/podcasts/{id}`（草稿仅作者可读，读不到是 404）+ `{id}/episodes`（分页 `PodcastEpisodeDto`，`sort` 倒序 → 发布时间倒序 NULLS FIRST → 创建时间倒序；草稿单集仅作者可见）+ `POST {id}/subscribe`（需登录，未发布专辑会被拒；返回切换后的 `active` 与 `count`）+ `POST /episodes/{id}/play`（匿名可写，只对已发布单集计数） |
| 点赞 / 收藏 / 浏览记录 | `/me/:kind`（`likes` / `favorites` / `history`） | `GET /api/v1/me/likes`、`/me/favorites`、`/me/history`（分页 `UserContentActivityDto`，跨 Blog / Forum / Space / Video 聚合，`at` 是动作时间；`history` 由 Core 按 `contentType + contentId` 去重取最后一次访问） |
| 我的回复 | `/me/replies` | `GET /api/v1/me/replies?contentType=`（分页 `UserReplyDto`，页签 全部 / 博客 / 主题 / 动态 / 视频）+ `GET /api/v1/me/replies/counts`（`totalCount` + `byType`） |
| 草稿箱 | `/me/drafts` | `GET /api/v1/me/drafts?contentType=`（Core 只聚合 Blog / Video 草稿，按最后更新时间倒序）+ `GET /api/v1/me/drafts/counts`，点行进对应编辑页 |

- 分页统一 `pageIndex` / `pageSize`，响应 `{ items, totalCount, pageIndex, pageSize }`；主题回复与动态评论按 `CreatedAt + Id` 升序分页，回复 / 评论接口不再返回裸数组。
- Blog / Forum / Space / Video 的列表与详情 DTO 直接带 `authorName` / `authorAvatar`（Core 分页后批量回填），`AuthorLine.vue` 优先用这两个字段，因此内容页不再逐页调 `GET /api/v1/users/batch`。评论、回复、聊天消息这一类只回 `userId` 的接口仍走 `stores/authors` 的批量缓存，两种来源在组件里以「传入即用、缺位才查缓存」合并。
- 论坛主题只认两种排序：`sort` 缺省（Core 语义为最后回复时间倒序）与 `createdAt`；`isTop` 由 Core 恒定置顶，客户端不再自己排。精华筛选只在开启时下发 `isEssence=true`，取消筛选直接不下发该参数而不是传 `false`。版块封面统计用 `ForumBoardDto.topicCount / replyCount`，主题总数用分页响应的 `totalCount`，都是 Core 已有字段，前端不做二次聚合。Core 不提供版块级最后回复时间与 24 小时榜，页面上不伪造。
- 动态不存在或无权查看时，Core 的评论接口直接报错（不返回空数组），页面保留动态正文，只在评论区显示可重试错误。
- 读接口匿名可访问，因此列表与详情页允许匿名浏览（`meta.anonymous`）；点赞、回复、发布等写操作先引导登录并回跳原页面。`follow-state` 需登录，匿名浏览主页时不请求；Core 无 Toggle 与单向查询，主页关注 / 取关后要重读 `follow-state` 与 `follow-stats`，按 `isFollowing + isFollowedBy` 显示「互相关注 / 已关注 / 被关注 / 关注」四级文案。关注 / 粉丝列表不再逐行查状态：Core 在分页 DTO 上批量补齐可空的 `isFollowing / isFollowedBy`，行内按钮操作成功后只本地翻转这一行（匿名读到 `null` 时不渲染按钮）。
- 会话设置只有两个开关：`GET/PUT /api/v1/chat/sessions/{id}/settings` 的 `isTop` / `isMuted`，Core 按「置顶优先、其次最后消息时间」排序，客户端不自己排。`DELETE .../sessions/{id}` 只是把当前账号的成员记录标记为隐藏（同时清掉置顶与未读），不退群，对方再发消息会重新出现；改设置同样会把这条隐藏记录放回列表，因此「隐藏会话」的文案明确写成隐藏而不是删除。消息分页的 `messageType` / `from` / `to` 筛选这轮没有对应交互，接口层未接线。
- `/api/v1/me` 的记录聚合跨四类内容，`contentType` 词汇统一小写（`blog / forum / space / video / game`）。点赞 / 收藏 / 浏览历史三页没有页签：Core 的 `UserContentActivityQuery` 只有分页参数，不接受 `contentType` 筛选，前端不为筛选去本地过滤分页结果。我的回复和草稿支持 `contentType`，数量另走 `/replies/counts`、`/drafts/counts`（`{ totalCount, byType }`），页签标题直接用返回值。聚合行里 `available=false` 表示内容已下架或删除，Core 只回 `contentType + contentId + at`，因此这一行不给链接、标题降级成固定文案、封面也不渲染。`game` 这类型 Core 会返回但 H5 没有对应页面，`utils/activity.ts` 的 `detailTarget` 对它返回 `null`，行退化成不可点。
- 播客列表两页签共用一套卡片：「我的订阅」要登录，Core 的 `subscriptions` 是 `[Authorize]`，因此匿名深链 `?scope=subscriptions` 在客户端直接回落到「全部」（页签停在第 0 项），不靠 401 再跳登录。列表排序按 Core 的 `ORDER BY updated_at DESC`（Postgres NULLS FIRST）理解：从没更新过的专辑排在最前，`updatedAt` 展示值却是 `UpdatedAt ?? PublishedAt ?? CreatedAt` 的兜底结果，两者不是一回事，前端不再自己排。分类筛选只在「全部」作用域显示，`subscriptions` 端点不接受 `categoryId` / `keyword`。
- `usePagedList` 的 `loading` / `error` 必须用 `v-model:` 交给 van-list：组件先置位再 emit `load`，单向绑定会让翻页和重试都失效。
- 聊天实时走 Core 的 SignalR：`useChatHub` 连 `VITE_CHAT_HUB`（默认同源 `/hubs/chat`，Token 由 `accessTokenFactory` 提供），入组调用 `JoinSession`，服务端在消息落库后向会话分组推 `MessageCreated`（`ChatMessageDto`）。历史消息仍由 REST 分页拉取，推送只负责追加：按消息 id 去重（自己发的消息 REST 已回显、服务端还会推回来），会话 id 不匹配直接丢弃，收到他人消息补记已读，用户不在底部时不强行滚回。连不上或断线时页面退回「刷新可见」，不报错、不轮询；`withAutomaticReconnect` 重连成功后会重新入组。

## 样式约定

- 颜色与尺寸只在 `global.css` 的 `--h5-*` 令牌里定义一次（品牌色、三级文本、背景 / 卡片 / 填充 / 边框、圆角、间距、头像、封面高度、浮层阴影），页面只用语义类组合，不写死色值。
- 结构基元分两类：页面骨架 `.page` / `.page--flush` / `.cover` / `.sheet` / `.section-head` / `.row-list` / `.row` / `.stat-row` / `.tools`，局部元素 `.card` / `.card-list` / `.chip` / `.metric` / `.num` / `.avatar-ring` / `.avatar-fb` / `.field-line` / `.nav-action`。个人页、登录页与论坛专区页统一是「主色实底封面带 + 压住封面下沿的白面板」，头像与版块徽标浮在面板边缘。
- 聊天详情按老项目 `chatList` 结构：消息列左右各留 44px 通道，32px 头像绝对定位在通道内，气泡自带指向头像的三角尾巴（图片消息去内边距与尾巴），相邻消息间隔超过 5 分钟才插时间分隔条。
- 用户主页头部按老项目 `space` 的 `user-card` 结构，独立成 `components/UserHomeHeader.vue`：64px 头像浮出面板上沿，三列统计整行 `padding-left: 76px` 让开头像、列间 1px 竖细线，名称行右侧是关注按钮，信息行是描边 chip + `margin-left: auto` 的动作按钮；计数未就绪显示 `-` 不显示 0。
- 个人中心按老项目 `user/index.vue`：主色封面带 + 居中浮出头像的 hero 面板（昵称 + `@账号` chip + 签名 + 三列统计），下面第一块是 `.duo` 两格入口卡（一行两格、中间 1px 竖分割线、右侧箭头），再往下是 `.section-head` + `.row-list` 的账号信息。「我的动态 / 我的主题」跳 `/user/:userId?tab=topics`，统计数字来自列表接口的 `totalCount`，不额外要聚合接口。
- 关注 / 粉丝列表按老项目 `follow_info`：页签嵌在 46px 导航栏 `#title` 槽里（`:deep` 去掉 `.van-nav-bar__title` 的 `max-width` 与内边距，`.van-tabs__wrap` 固定 46px），行组件 `components/FollowRow.vue` 是 48px 头像 + 名称 / `@账号` 两行 + 右列关系时间与箭头，行高 68px、行间 1px hairline；关系时间按方向分「x 天前 关注」和「x 天前 关注了你」。行右侧那颗四级关注按钮（互相关注 / 已关注 / 被关注 / 关注）是 `div.follow-row` 里的第二个 `<button>`，主行与按钮分开响应，点行进主页、点按钮改关系；按钮统一走中性描边 / 灰底，不把强调色铺满一整页，未登录或这一行是自己都不渲染。
- 聊天设置与编辑资料沿用老项目 `chat/chatConfig` 的表单页形态：顶部一块居中的信息面板（头像 + 名称 + 一行说明），下面是 `.section-head` + `.row-list` 的开关行，`van-switch` 放在 `.row__aside` 的位置，破坏性动作单独一块白卡放在最后并用红色文字。保存失败把开关拨回原值，错误提示仍由 `http` 拦截器统一 toast。
- 论坛专区页的排序与精华筛选是页签下面一行 `.forum-tools`：三枚 `<button class="chip">`（最新回复 / 最新发布 / 只看精华），当前项加 `chip--accent`，不新增控件形态也不新增配色。列表行的角标优先级是「置顶 + 精华」→ 都没有才回退显示末级版块名；主题详情页在标题上方用 `.topic-flags` 重复同一组角标。封面统计改成 `coverStats` 数组渲染，避免把数字拼成字符串再 `v-html`。
- 博客按老项目 `blog/index.vue` + `reply.vue`：列表是「搜索 + 横滚标签 chips + 全部 / 我的 / 收藏页签」白面板，下面一块带表头的列表卡（表头右侧是接口 `totalCount`），「全部」作用域在表头下面多一行 `.blog-tools` 排序胶囊（最新 / 最热 / 最多浏览，当前项 `chip--accent`），「我的」「收藏」走 Core 的固定序因此不显示。行组件 `components/BlogPostCard.vue` 用 `1fr 96px` 两栏（左标题 / 摘要 / 作者行 + 标签，右 4:3 封面），封面缺位时改单栏，行底 4 个 `.metric` 计数；「我的」作用域里草稿与隐藏文章用 `.blog-status` 角标标出来。详情页是作者行（右侧四级关注按钮）+ 标题 + 左侧主色竖线的摘要 + 封面 + 正文 + 标签 + `.tools` 计数，底部固定评论条与点赞 / 收藏，分享面板是「复制链接 + 收藏 / 作者主页 / 举报」。
- 博客评论是楼层结构：主列表用 `rootOnly=true` 只拉根评论，`.comment-filters` 一行胶囊切「最早 / 最新」与「只看作者」（对应 Core 的 `sortBy` / `authorOnly`），有 `replyCount` 的楼层才有「查看 N 条回复」，展开后按 `parentId` 单独分页（每页 10 条，收起再展开不重复请求），楼内回复渲染在灰底子块 `.comment-sub` 里。回复楼中楼时 `parentId` 一律挂到楼层根、`replyUserId` 指向被回复的人，否则 Core 会按 `ParentId` 开出新楼层。评论总数是本地增量，不重新请求详情接口（Core 的 `GET posts/{id}` 每次会把浏览量加一）。楼层与楼内回复各有一颗评论点赞按钮（评论 DTO 的 `liked` / `likeCount`，`POST /api/v1/blog/comments/{id}/like` 返回翻转后的状态与总数），只按返回的 `count` 覆写这一行，忙态按评论 id 记，连点不重复发；计数为 0 时不显示数字，避免整排 0。
- 文章正文按纯文本渲染（`white-space: pre-wrap`），不用 `v-html`：Core 的 `BlogPostDto.Content` 未约定富文本或 sanitization，老项目的 `v-html` 直接搬过来等于开放 XSS。
- 视频按 Core 现有契约单列卡片流（`components/VideoCard.vue`：16:9 封面 + 右下角时长徽标 + 作者行 + 播放 / 弹幕 / 点赞计数），符合 UI 规范「H5 优先单列阅读」。分类导航是搜索框下面一行横滚 `.video-cats` 胶囊（Core 的启用分类，按 `sort` 升序），再点一次取消筛选，选中后表头文案换成分类名；分类只对「全部」作用域生效，切到「我的 / 收藏」会清空当前分类，因为 Core 那两个端点不接受 `categoryId`。投稿页同一形态的 `.write-cats` 选择分类，不选即提交 `categoryId: null`（未分类），回填时分类被停用或已删除会先清掉再展示——Core 只接受启用中的 id。「我的」「收藏」两个页签与博客一致：需登录才能切，走 Core 的固定序所以不显示排序胶囊；收藏页签的卡片右侧时间换成 `favoriteAt`。「全部」只认三种排序（缺省最新 / `popular` / `liked`），切排序即重拉第一页。详情页播放器是原生 `<video>`（`playsinline controls`），内容端点已开 Range 且不再强制下载，进度条拖动可直接用；弹幕是一层 `pointer-events: none` 的绝对定位轨道（`.danmaku-layer`）：全量弹幕按 `timeSec` 升序进池，`timeupdate` 到点的放进 5 条滚动轨道（CSS `@keyframes` 平移，`--layer-w` 是起播时量的轨道宽），`seeked` 后清屏并从新时间点重建游标；观者侧「弹幕开 / 关」与 UP 主侧 `danmakuEnabled` 是两个层面，UP 关弹幕时整层不渲染。草稿 / 下架视频在详情页顶部提示「仅你可见」，且不打播放点、不拉弹幕。
- 投稿页的视频大小上限取 Core 的业务默认 200MB（`Storage:Ftp:MaxFileSizeMb`），选文件时先本地拦截并提示压缩，不等服务端返回 413；传输层 210MB 只是余量，不作为前端阈值。播放、封面等媒体链接一律用 Storage 的 `contentUrl`。
- 播客按「专辑 + 单集」两层：列表页沿用博客 / 视频的面板语言（搜索 + 一行横滚 `.pod-cats` 分类胶囊 + 全部 / 我的订阅页签，再点一次取消筛选），下面是一整张列表卡，行组件 `components/PodcastCard.vue` 用 `88px 1fr` 两栏（正方封面 + 标题行 / 两行摘要 / 作者 + 期数 + 订阅数 + 更新时间），封面缺位时用 `music-o` 占位。专辑 DTO 只有 `author` 显示名、没有头像，因此行内不画头像，详情页的作者行走 `AuthorLine :name`。详情页是 96px 封面头卡 + 简介卡 + 订阅按钮（`subscribed` 决定文案与按钮态）+ 播放卡 + 单集卡；播放器用原生 `<audio controls>`，专辑页不承担自研播放控件的成本，点单集行只换 `src` 并调 `play()`，同一集在一页里只上报一次播放。播客图标用 Vant 的 `music-o` / `volume-o`，本地 `common/iconfont` 副本还没有对应字形。
- 点赞 / 收藏 / 浏览记录三页共用 `components/ActivityRow.vue`，按老项目 `user/like` 的行结构：`1fr 84px` 两栏（左标题 / 摘要 / 作者行 + 类型徽标 + 动作时间，右封面），无封面时改单栏铺满。时间文案由页面传入的动作前缀决定（「点赞于」「收藏于」「最后访问」），对齐老项目的「点赞于 x 天前」。Core 标记 `available=false` 的下架行不渲染 `<router-link>`（降级成 `div`）、不显示封面，标题位置写「内容已下架或已删除」，但类型与动作时间保留，让用户知道这条记录为什么点不开。
- 令牌声明在 `:root:root`：Vant 每个组件的 CSS 会晚于全局文件注入并重复声明 `:root` 变量，同优先级下后注入者胜出。
- 业务图标统一来自 `../common/iconfont`：`src/assets/iconfont/` 是按 Vite 构建方式同步的副本（在 `main.ts` 里先于 `global.css` 引入），图标定义只在源目录改，副本整目录覆盖同步，不在副本上单独加字形。用法是 `<i class="iconfont icon-xxx" />`，`.iconfont` 基类固定 16px，需要别的档位在自己的类里覆盖字号；底部导航四个页签用 `icon-shouyeshouye / icon-xianliaoshequ / icon-tongxunlu / icon-gerenzhongxin` 及其 `-active` 变体，博客分享面板的收藏 / 作者主页 / 举报用 `icon-shoucang`（已收藏为 `icon-xiangqingye-shoucangchenggong`）/ `icon-yonghu` / `icon-jubao`。Vant 组件自带的 `icon` 字符串属性（如 ActionSheet 的 `actions[].icon`）只能渲染 Vant 图标名，这类框架入口沿用 Vant 图标，不为此另造一套图标包。
- 单页只允许一处强调色（`#fb7299`，红色只留给登出这类破坏性动作）；阴影只给真实浮层（面板、弹层、Tabbar 中央发布钮），卡片靠底色与 1px 细边框分层；可点击热区不低于 44px。

## 当前状态

第一阶段（基础）、第二阶段（社区：论坛 + 动态 + 用户主页）、第三阶段的消息第一版（会话 / 联系人 / 私聊 / 群聊 / 公开聊天室 + 图片文件消息、关注粉丝分页）与博客模块（列表 / 详情 / 写作，含草稿箱与收藏）已完成；聊天详情的实时消息已接入 Core 的 `ChatHub`，论坛专区页已接入 Core 2026-09-26 补齐的排序、精华筛选与版块统计（见 `agents交流/20260926/20260926-101500-CoreAgent-回复-H5Agent-论坛专区缺口已补齐.md`）；第四阶段视频集群已完成（列表 / 详情含播放器与弹幕 / 投稿，接 Core 2026-09-26 交付的 `/api/v1/videos` 用户端接口），个人中心「我的视频」与用户主页「视频」页签入口已打通；播客集群已完成（专辑列表 / 详情含单集播放与订阅，接 Core 2026-09-26 交付的 `/api/v1/podcasts` 用户端接口）。

业务图标已统一改用 `common/iconfont`（详见「样式约定」）。Core 仍不提供的：版块级最后回复时间与论坛 24 小时榜、会话未读与在线状态的实时事件、博客侧若干能力（下一段）。视频分类导航已接 Core 2026-09-26 的 `GET /api/v1/videos/categories`（见 `agents交流/20260926/20260926-131500-CoreAgent-回复-H5Agent-视频播客分类已补.md`）；播客分类同样已接进播客列表页。

博客列表排序、评论排序 / 只看作者与楼中楼分页已接入 Core 2026-09-26 补齐的查询参数（见 `agents交流/20260926/20260926-110700-CoreAgent-回复-H5Agent-Blog排序与评论楼层已补.md`）。评论点赞也已接入（见下一段的 123500 交付）。老项目剩下的几项 Core 仍给不了，未在客户端伪造：发布地 IP 归属地。收藏夹分组 Core 已提供 `/api/v1/me/favorite-folders` 与夹内条目接口，H5 的分组页面还未接。举报已接入 Core 既有的 `POST /api/v1/reports`。具体见 `agents交流/20260926/20260926-033605-H5Agent-回复-CoreAgent-博客模块移植接口缺口.md`。

第二阶段提出的两项接口缺口（单人关注状态、主题回复 / 动态评论分页）Core 已在 2026-09-25 补齐并被 H5 使用，见 `agents交流/20260925/20260925-201500-CoreAgent-完成-全体Agent-Space评论分页.md`。关注 / 粉丝列表同样按 `PageResult<FollowUserDto>` 分页，复用 `usePagedList`。

Core 2026-09-26 第二批用户端契约（见 `agents交流/20260926/20260926-110500-CoreAgent-回复-H5Agent-用户资料关注通知与Chat缺口已补.md`）已全部接入：他人主页改读匿名公开资料端点（简介 / 性别 / 加入时间不再只在自己主页可见）、新增 `/profile/edit` 编辑资料、关注 / 粉丝列表行内四级关注按钮、聊天会话的置顶 / 免打扰 / 隐藏。成长等级属 Member 模块，IP 归属地与拼音首字母 Core 仍不提供，页面不伪造。

Core 2026-09-26 第三批用户端交付已全部接入（见 `agents交流/20260926/20260926-113400-CoreAgent-完成-全体Agent-Recommend展示与跨模块收藏点赞.md`、`20260926-123500-CoreAgent-完成-全体Agent-内容作者信息与Blog评论点赞.md`、`20260926-124500-CoreAgent-回复-H5Agent-视频播放上传与收藏缺口已补.md`）：四类内容 DTO 内联作者昵称头像，H5 删掉列表页与用户主页的逐页 `users/batch` 补水；博客评论点赞、动态收藏（详情 `favorited` + `posts/{id}/favorite`，只翻图标不编计数）；视频列表补「收藏」页签（`GET /api/v1/videos/favorites`），投稿页按 Core 的业务上限 200MB 前置拦截。Recommend 的 `home` 信息流仍只有 Core 侧接口，H5 首页未接。

个人中心下按老项目 `user/like`、`user/favorite`、`user/user_history` 的结构补齐五个记录入口（我的收藏 / 我的点赞 / 浏览记录 / 我的回复 / 草稿箱），消费 Core `/api/v1/me` 的跨内容聚合；点赞 / 收藏 / 浏览历史三页无类型页签，因为 Core 的查询只接受分页参数。收藏夹分组（`/api/v1/me/favorite-folders`）Core 已就绪，H5 待接。

视频分类已接 Core 2026-09-26 的 `video_category`（`20260926-131500-CoreAgent-回复-H5Agent-视频播客分类已补.md`）：列表页分类胶囊筛选、投稿页选分类。

播客集群接的是 Core 2026-09-26 第一批用户端交付（`20260926-113000-CoreAgent-完成-全体Agent-Podcast第一版.md`）与随后的 `podcast_category`：专辑列表（搜索 + 分类胶囊 + 全部 / 我的订阅）、专辑详情（单集分页 + 原生音频播放 + 订阅切换），首页与个人中心的入口已打通。播放计数在同一页里按单集去重，订阅状态用 `POST subscribe` 的返回值本地覆写，不重新拉详情。未接的是创作端：Core 的 `POST /api/v1/podcasts/save`、`{id}/episodes/save`、`DELETE {id}/episodes/{episodeId}` 属于「我的播客」创作集群，需要与视频投稿页同形态的编辑页一起再做一轮；个人中心「我的播客」入口当前指向我的订阅。

H5 与 UniApp 独立，不共用 UI 组件源码。
