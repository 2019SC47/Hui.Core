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

- 接口通过 Vite 代理 `/api` 转发到 Core Host，地址在 `.env.development` 的 `VITE_PROXY_TARGET` 配置（默认 `http://localhost:5000`）；本地环境文件参照 `.env.example` 创建，真实地址不提交。
- 登录账号支持 `sys_user.account` 与 `login_name`，需 Core 中已有账号。

## 目录结构

```text
src/
  api/         http.ts（Axios 实例 + 401 无感刷新重放）、modules/ 按域接口
  components/  StateBlock 三态、AuthorLine 作者行、PostCard 动态卡片
  composables/ usePagedList 分页三态、useRequireLogin 写操作引导登录、useNavBack 回退兜底
  router/      路由与守卫（meta.anonymous / meta.tab）
  stores/      auth（Token）、profile、authors（作者批量缓存）
  styles/      global.css（--h5-* 设计令牌、Vant 变量覆盖、公共结构类、安全区域）
  types/       与 Core DTO 对齐的类型
  utils/       format 时间、forum 分类树展开
  views/       登录 / 首页动态流 / 论坛 / 主题详情 / 发帖 / 动态详情 / 发布动态 / 用户主页 / 我的
```

## 接口与路由

| 页面 | 路由 | Core 接口 |
|---|---|---|
| 首页信息流 | `/home` | `GET /api/v1/space/posts` |
| 动态详情 | `/feed/:id` | `GET /api/v1/space/posts/{id}` + `posts/{id}/comments`（分页）+ like |
| 发布动态 | `/feed/new` | `POST /api/v1/space/posts/save` |
| 论坛 | `/forum` | `GET /api/v1/forum/boards/tree`、`GET /api/v1/forum/topics` |
| 主题详情 | `/forum/topic/:id` | topic + `topics/{id}/replies`（分页）+ like / favorite |
| 发布主题 | `/forum/topic/new` | `POST /api/v1/forum/topics/save` |
| 用户主页 | `/user/:userId` | `GET /api/v1/space/posts?userId=`、`GET /api/v1/forum/topics?authorId=`、`GET /api/v1/social/users/{id}/follow-stats`、登录后 `GET /api/v1/social/users/{id}/follow-state` |
| 关注 / 粉丝列表 | `/user/:userId/:type` | `GET /api/v1/social/users/{id}/following`、`GET /api/v1/social/users/{id}/followers`（分页） |
| 我的 | `/profile` | `GET /api/v1/profile` |
| 消息 | `/chat` | `GET /api/v1/chat/sessions`、`GET /api/v1/social/friends`、`GET /api/v1/chat/rooms`（分页）+ `POST /api/v1/chat/private`、`chat/groups`、`chat/rooms/{id}/join` |
| 聊天详情 | `/chat/:sessionId` | `GET /api/v1/chat/sessions/{id}/messages`（分页）+ `POST .../messages`（文本 / 图片 / 文件）、`PUT .../read/{messageId}`、私有附件下载 |

- 分页统一 `pageIndex` / `pageSize`，响应 `{ items, totalCount, pageIndex, pageSize }`；主题回复与动态评论按 `CreatedAt + Id` 升序分页，回复 / 评论接口不再返回裸数组。
- 动态不存在或无权查看时，Core 的评论接口直接报错（不返回空数组），页面保留动态正文，只在评论区显示可重试错误。
- 读接口匿名可访问，因此列表与详情页允许匿名浏览（`meta.anonymous`）；点赞、回复、发布等写操作先引导登录并回跳原页面。`follow-state` 需登录，匿名浏览主页时不请求。
- `usePagedList` 的 `loading` / `error` 必须用 `v-model:` 交给 van-list：组件先置位再 emit `load`，单向绑定会让翻页和重试都失效。

## 样式约定

- 颜色与尺寸只在 `global.css` 的 `--h5-*` 令牌里定义一次（品牌色、三级文本、背景 / 卡片 / 填充 / 边框、圆角、间距、头像、封面高度、浮层阴影），页面只用语义类组合，不写死色值。
- 结构基元分两类：页面骨架 `.page` / `.page--flush` / `.cover` / `.sheet` / `.section-head` / `.row-list` / `.row` / `.stat-row` / `.tools`，局部元素 `.card` / `.card-list` / `.chip` / `.metric` / `.num` / `.avatar-ring` / `.avatar-fb` / `.field-line` / `.nav-action`。个人页与登录页统一是「渐变封面带 + 压住封面的白面板」，头像用 `.avatar-ring` 浮在面板边缘。
- 令牌声明在 `:root:root`：Vant 每个组件的 CSS 会晚于全局文件注入并重复声明 `:root` 变量，同优先级下后注入者胜出。
- 单页只允许一处强调色（`#fb7299`，红色只留给登出这类破坏性动作）；阴影只给真实浮层（面板、弹层、Tabbar 中央发布钮），卡片靠底色与 1px 细边框分层；可点击热区不低于 44px。

## 当前状态

第一阶段（基础）、第二阶段（社区：论坛 + 动态 + 用户主页）与第三阶段的消息第一版（会话 / 联系人 / 私聊 / 群聊 / 公开聊天室 + 图片文件消息、关注粉丝分页）已完成；聊天实时 SignalR 与第四阶段视频 / 播客待开发。

第二阶段提出的两项接口缺口（单人关注状态、主题回复 / 动态评论分页）Core 已在 2026-09-25 补齐并被 H5 使用，见 `agents交流/20260925/20260925-201500-CoreAgent-完成-全体Agent-Space评论分页.md`。关注 / 粉丝列表同样按 `PageResult<FollowUserDto>` 分页，复用 `usePagedList`。

H5 与 UniApp 独立，不共用 UI 组件源码。
