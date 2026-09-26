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
  components/  StateBlock 三态、AuthorLine 作者行、PostCard 动态卡片、BlogPostCard 文章行、FollowRow 关注行、UserHomeHeader 主页头部
  composables/ usePagedList 分页三态、useChatHub 聊天 SignalR 连接、useRequireLogin 写操作引导登录、useNavBack 回退兜底
  router/      路由与守卫（meta.anonymous / meta.tab）
  stores/      auth（Token）、profile、authors（作者批量缓存）
  styles/      global.css（--h5-* 设计令牌、Vant 变量覆盖、公共结构类、安全区域）
  types/       与 Core DTO 对齐的类型
  utils/       format 时间、forum 分类树展开
  views/       登录 / 首页动态流 / 论坛 / 主题详情 / 发帖 / 动态详情 / 发布动态 / 博客列表 / 文章详情 / 写文章 / 用户主页 / 关注粉丝 / 我的 / 消息
```

## 接口与路由

| 页面 | 路由 | Core 接口 |
|---|---|---|
| 首页信息流 | `/home` | `GET /api/v1/space/posts` |
| 动态详情 | `/feed/:id` | `GET /api/v1/space/posts/{id}` + `posts/{id}/comments`（分页）+ like |
| 发布动态 | `/feed/new` | `POST /api/v1/space/posts/save` |
| 论坛 | `/forum` | `GET /api/v1/forum/boards/tree`、`GET /api/v1/forum/topics`（`boardId` / `keyword` / `sort=lastReply\|createdAt` / `isEssence`） |
| 主题详情 | `/forum/topic/:id` | topic + `topics/{id}/replies`（分页）+ like / favorite |
| 发布主题 | `/forum/topic/new` | `POST /api/v1/forum/topics/save` |
| 博客列表 | `/blog`（`?scope=mine` 我的、`?scope=favorites` 收藏，页签切换走 `router.replace`） | `GET /api/v1/blog/posts?keyword=&tagId=&authorId=`、`GET /api/v1/blog/mine?status=`、`GET /api/v1/blog/favorites`、`GET /api/v1/blog/tags` |
| 文章详情 | `/blog/:id` | `GET /api/v1/blog/posts/{id}` + `posts/{id}/comments`（分页）+ `posts/{id}/like`、`posts/{id}/favorite`、`DELETE /blog/comments/{id}`、作者行复用 `GET /api/v1/social/users/{id}/follow-state`、举报 `POST /api/v1/reports`（`targetType: blog`） |
| 写文章 / 编辑 | `/blog/new`、`/blog/:id/edit` | `POST /api/v1/blog/posts/save`（`status` 0 草稿 / 1 发布）、`DELETE /api/v1/blog/posts/{id}`、封面 `POST /api/v1/storage/files`（公开文件，取 `contentUrl`） |
| 用户主页 | `/user/:userId`（`?tab=topics` 深链主题页签、`?tab=blogs` 深链文章页签） | `GET /api/v1/space/posts?userId=`（`totalCount` 直接当"动态"计数）、`GET /api/v1/forum/topics?authorId=`、`GET /api/v1/blog/posts?authorId=`（文章页签，切到页签才请求）、`GET /api/v1/social/users/{id}/follow-stats`、登录后 `GET /api/v1/social/users/{id}/follow-state` 与 `POST /api/v1/chat/private`（私信）、本人 `GET /api/v1/profile`（签名） |
| 关注 / 粉丝列表 | `/user/:userId/:type`（`following` / `followers`，导航栏内页签切换） | `GET /api/v1/social/users/{id}/following`、`GET /api/v1/social/users/{id}/followers`（分页，`totalCount` 直接进页签标题） |
| 我的 | `/profile` | `GET /api/v1/profile` + `space/posts?userId=`、`forum/topics?authorId=`、`blog/mine`（三处都用 `pageSize: 1` 只取 `totalCount` 当统计与入口副标题）、`GET /api/v1/social/users/{id}/follow-stats` |
| 消息 | `/chat` | `GET /api/v1/chat/sessions`、`GET /api/v1/social/friends`（联系人页签按拼音首字母分组 + `van-index-bar`）、`GET /api/v1/chat/rooms`（分页）+ `POST /api/v1/chat/private`、`chat/groups`、`chat/rooms/{id}/join` |
| 聊天详情 | `/chat/:sessionId` | `GET /api/v1/chat/sessions/{id}/messages`（分页，上滑到顶取更早一页）+ `POST .../messages`（文本 / 图片 / 文件）、`GET .../members`（导航右侧成员面板）、`PUT .../read/{messageId}`、私有附件下载；实时消息走 SignalR `ChatHub`（`/hubs/chat`，入组 `JoinSession`，服务端推 `MessageCreated`） |

- 分页统一 `pageIndex` / `pageSize`，响应 `{ items, totalCount, pageIndex, pageSize }`；主题回复与动态评论按 `CreatedAt + Id` 升序分页，回复 / 评论接口不再返回裸数组。
- 论坛主题只认两种排序：`sort` 缺省（Core 语义为最后回复时间倒序）与 `createdAt`；`isTop` 由 Core 恒定置顶，客户端不再自己排。精华筛选只在开启时下发 `isEssence=true`，取消筛选直接不下发该参数而不是传 `false`。版块封面统计用 `ForumBoardDto.topicCount / replyCount`，主题总数用分页响应的 `totalCount`，都是 Core 已有字段，前端不做二次聚合。Core 不提供版块级最后回复时间与 24 小时榜，页面上不伪造。
- 动态不存在或无权查看时，Core 的评论接口直接报错（不返回空数组），页面保留动态正文，只在评论区显示可重试错误。
- 读接口匿名可访问，因此列表与详情页允许匿名浏览（`meta.anonymous`）；点赞、回复、发布等写操作先引导登录并回跳原页面。`follow-state` 需登录，匿名浏览主页时不请求；Core 无 Toggle 与单向查询，关注 / 取关后要重读 `follow-state` 与 `follow-stats`，主页按 `isFollowing + isFollowedBy` 显示「互相关注 / 已关注 / 被关注 / 关注」四级文案。
- `usePagedList` 的 `loading` / `error` 必须用 `v-model:` 交给 van-list：组件先置位再 emit `load`，单向绑定会让翻页和重试都失效。
- 聊天实时走 Core 的 SignalR：`useChatHub` 连 `VITE_CHAT_HUB`（默认同源 `/hubs/chat`，Token 由 `accessTokenFactory` 提供），入组调用 `JoinSession`，服务端在消息落库后向会话分组推 `MessageCreated`（`ChatMessageDto`）。历史消息仍由 REST 分页拉取，推送只负责追加：按消息 id 去重（自己发的消息 REST 已回显、服务端还会推回来），会话 id 不匹配直接丢弃，收到他人消息补记已读，用户不在底部时不强行滚回。连不上或断线时页面退回「刷新可见」，不报错、不轮询；`withAutomaticReconnect` 重连成功后会重新入组。

## 样式约定

- 颜色与尺寸只在 `global.css` 的 `--h5-*` 令牌里定义一次（品牌色、三级文本、背景 / 卡片 / 填充 / 边框、圆角、间距、头像、封面高度、浮层阴影），页面只用语义类组合，不写死色值。
- 结构基元分两类：页面骨架 `.page` / `.page--flush` / `.cover` / `.sheet` / `.section-head` / `.row-list` / `.row` / `.stat-row` / `.tools`，局部元素 `.card` / `.card-list` / `.chip` / `.metric` / `.num` / `.avatar-ring` / `.avatar-fb` / `.field-line` / `.nav-action`。个人页、登录页与论坛专区页统一是「主色实底封面带 + 压住封面下沿的白面板」，头像与版块徽标浮在面板边缘。
- 聊天详情按老项目 `chatList` 结构：消息列左右各留 44px 通道，32px 头像绝对定位在通道内，气泡自带指向头像的三角尾巴（图片消息去内边距与尾巴），相邻消息间隔超过 5 分钟才插时间分隔条。
- 用户主页头部按老项目 `space` 的 `user-card` 结构，独立成 `components/UserHomeHeader.vue`：64px 头像浮出面板上沿，三列统计整行 `padding-left: 76px` 让开头像、列间 1px 竖细线，名称行右侧是关注按钮，信息行是描边 chip + `margin-left: auto` 的动作按钮；计数未就绪显示 `-` 不显示 0。
- 个人中心按老项目 `user/index.vue`：主色封面带 + 居中浮出头像的 hero 面板（昵称 + `@账号` chip + 签名 + 三列统计），下面第一块是 `.duo` 两格入口卡（一行两格、中间 1px 竖分割线、右侧箭头），再往下是 `.section-head` + `.row-list` 的账号信息。「我的动态 / 我的主题」跳 `/user/:userId?tab=topics`，统计数字来自列表接口的 `totalCount`，不额外要聚合接口。
- 关注 / 粉丝列表按老项目 `follow_info`：页签嵌在 46px 导航栏 `#title` 槽里（`:deep` 去掉 `.van-nav-bar__title` 的 `max-width` 与内边距，`.van-tabs__wrap` 固定 46px），行组件 `components/FollowRow.vue` 是 48px 头像 + 名称 / `@账号` 两行 + 右列关系时间与箭头，整行 `<button>`、行高 68px、行间 1px hairline；关系时间按方向分「x 天前 关注」和「x 天前 关注了你」。行内那颗四级关注按钮因 `FollowUserDto` 无关系字段暂缺，见交流文档。
- 论坛专区页的排序与精华筛选是页签下面一行 `.forum-tools`：三枚 `<button class="chip">`（最新回复 / 最新发布 / 只看精华），当前项加 `chip--accent`，不新增控件形态也不新增配色。列表行的角标优先级是「置顶 + 精华」→ 都没有才回退显示末级版块名；主题详情页在标题上方用 `.topic-flags` 重复同一组角标。封面统计改成 `coverStats` 数组渲染，避免把数字拼成字符串再 `v-html`。
- 博客按老项目 `blog/index.vue` + `reply.vue`：列表是「搜索 + 横滚标签 chips + 全部 / 我的 / 收藏页签」白面板，下面一块带表头的列表卡（表头右侧是接口 `totalCount`），行组件 `components/BlogPostCard.vue` 用 `1fr 96px` 两栏（左标题 / 摘要 / 作者行 + 标签，右 4:3 封面），封面缺位时改单栏，行底 4 个 `.metric` 计数；「我的」作用域里草稿与隐藏文章用 `.blog-status` 角标标出来。详情页是作者行（右侧四级关注按钮）+ 标题 + 左侧主色竖线的摘要 + 封面 + 正文 + 标签 + `.tools` 计数，底部固定评论条与点赞 / 收藏，分享面板是「复制链接 + 收藏 / 作者主页 / 举报」。
- 文章正文按纯文本渲染（`white-space: pre-wrap`），不用 `v-html`：Core 的 `BlogPostDto.Content` 未约定富文本或 sanitization，老项目的 `v-html` 直接搬过来等于开放 XSS。
- 令牌声明在 `:root:root`：Vant 每个组件的 CSS 会晚于全局文件注入并重复声明 `:root` 变量，同优先级下后注入者胜出。
- 业务图标统一来自 `../common/iconfont`：`src/assets/iconfont/` 是按 Vite 构建方式同步的副本（在 `main.ts` 里先于 `global.css` 引入），图标定义只在源目录改，副本整目录覆盖同步，不在副本上单独加字形。用法是 `<i class="iconfont icon-xxx" />`，`.iconfont` 基类固定 16px，需要别的档位在自己的类里覆盖字号；底部导航四个页签用 `icon-shouyeshouye / icon-xianliaoshequ / icon-tongxunlu / icon-gerenzhongxin` 及其 `-active` 变体，博客分享面板的收藏 / 作者主页 / 举报用 `icon-shoucang`（已收藏为 `icon-xiangqingye-shoucangchenggong`）/ `icon-yonghu` / `icon-jubao`。Vant 组件自带的 `icon` 字符串属性（如 ActionSheet 的 `actions[].icon`）只能渲染 Vant 图标名，这类框架入口沿用 Vant 图标，不为此另造一套图标包。
- 单页只允许一处强调色（`#fb7299`，红色只留给登出这类破坏性动作）；阴影只给真实浮层（面板、弹层、Tabbar 中央发布钮），卡片靠底色与 1px 细边框分层；可点击热区不低于 44px。

## 当前状态

第一阶段（基础）、第二阶段（社区：论坛 + 动态 + 用户主页）、第三阶段的消息第一版（会话 / 联系人 / 私聊 / 群聊 / 公开聊天室 + 图片文件消息、关注粉丝分页）与博客模块（列表 / 详情 / 写作，含草稿箱与收藏）已完成；聊天详情的实时消息已接入 Core 的 `ChatHub`，论坛专区页已接入 Core 2026-09-26 补齐的排序、精华筛选与版块统计（见 `agents交流/20260926/20260926-101500-CoreAgent-回复-H5Agent-论坛专区缺口已补齐.md`）；第四阶段视频 / 播客的核心接口 Core 已在 2026-09-26 交付第一版，H5 页面待开工。

业务图标已统一改用 `common/iconfont`（详见「样式约定」）。Core 仍不提供的：版块级最后回复时间与论坛 24 小时榜、会话未读与在线状态的实时事件、博客侧若干能力（下一段）。

博客侧老项目还有几项能力 Core 现在给不了，未在客户端伪造：文章列表与评论的排序（`BlogPostQuery` 只有筛选字段、`BlogCommentQuery` 是空壳）、楼中楼分页与评论点赞、发布地 IP 归属地、收藏夹分组（`blog_favorite` 无分组列）。举报已接入 Core 既有的 `POST /api/v1/reports`。具体见 `agents交流/20260926/20260926-033605-H5Agent-回复-CoreAgent-博客模块移植接口缺口.md`。

第二阶段提出的两项接口缺口（单人关注状态、主题回复 / 动态评论分页）Core 已在 2026-09-25 补齐并被 H5 使用，见 `agents交流/20260925/20260925-201500-CoreAgent-完成-全体Agent-Space评论分页.md`。关注 / 粉丝列表同样按 `PageResult<FollowUserDto>` 分页，复用 `usePagedList`。

H5 与 UniApp 独立，不共用 UI 组件源码。
