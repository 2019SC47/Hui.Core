# Web 内容社区开发路线

> 状态：路线待拍板（2026-09-25）。前置：`docs/开发路线-Web.md` 第一阶段已完成（门户 + 认证 + 右侧功能模块，全部 mock）。
> 本文档只描述「内容社区」阶段的范围与拆解，不替代 `docs/开发路线-Web.md`。
> 数据源口径：**真实接口为主，Core 尚未提供的接口在页面降级为 mock 占位并在此显式标注**。

## 1. 目标与边界

目标：把 Web 从「门户 + 演示页」推进到「可用内容社区」，落地个人空间页与论坛页，并把视频 / 博客 / 动态 / 播客纳入统一内容骨架。

明确边界：

- 不重做门户首页、顶栏、登录（第一阶段已完成，直接复用）。
- 聊天原属第三阶段社交与实时，2026-09-25 按用户指示提前接入（Core Chat + SignalR 第一版已就绪），见第 9 节。
- 视频：Core 无 Video 模块，本阶段视频**仍走 mock**，只做列表 / 详情 / 播放壳，不接真实投稿。
- 不引入新的 UI 组件库，沿用原生组件 + Element Plus（表单 / 消息 / 下拉 / 图标）。

## 2. 当前基线

### 2.1 Web 已完成

| 能力 | 位置 | 状态 |
|---|---|---|
| 页面骨架 / 顶栏双模式 / 二级页容器 | `AppHeader.vue`、`PageContainer.vue` | 完成 |
| 认证（登录 / 刷新 / 401 重放） | `api/http.ts`、`api/modules/auth.ts`、`stores/auth.ts` | 完成，接 Core 真实接口 |
| 三态组件 | `StateLoading / StateEmpty / StateError` | 完成，可直接复用 |
| 门户演示页 | Message / Dynamic / History / Vip / Creator | 完成，纯 mock |

### 2.2 Core 已就绪接口

| 模块 | 用户端前缀 | 管理端前缀 | 对接文档 |
|---|---|---|---|
| Blog | `/api/v1/blog` | `/api/v1/admin/blog` | `docs/Blog接口对接.md` |
| Forum | `/api/v1/forum` | `/api/v1/admin/forum` | `docs/Forum接口对接.md` |
| Space | `/api/v1/space` | `/api/v1/admin/space` | `docs/Space接口对接.md` |
| Auth | `/api/v1/auth` | — | 登录 / 刷新 |

Blog / Forum / Space 三套用户端接口均已可用，个人空间页与论坛页可以真实落地。

### 2.3 Core 缺口（本阶段关键约束）

| 缺口 | 影响 | 本阶段处理 |
|---|---|---|
| 用户端资料接口 | 已完成 | 使用 `GET/PUT /api/v1/profile` |
| 社区作者昵称/头像 | 已完成 | 使用匿名批量接口 `GET /api/v1/users/batch?ids=...`，不要循环请求 |
| 无关注 / 好友关系 | 关注按钮 | Social 好友关系已就绪（`docs/Social接口对接.md`）；本阶段空间页关注按钮仍为演示，好友接入待后续里程碑 |
| 无收藏聚合接口（收藏夹列表） | 空间页「收藏」tab | 先用 mock 列表；或本阶段只做「我的博客 / 我的主题」两个真实 tab |
| 无视频模块 | 空间页「投稿」tab | 用 mock 视频卡，标注后续接 Video |
| 无文件上传接口（Storage 未接入） | 动态发图、头像上传 | 动态发图先用图片 URL 输入 / 本地预览；上传待 Storage |
| Blog 无「我的博客」专用接口 | 空间页自己的博客列表 | 复用 `GET /api/v1/blog/posts?authorId=` 实现，无需新接口 |

**结论**：空间页可真实落地的 tab 是「动态（Space）/ 博客（Blog）/ 主题（Forum）」，其余（投稿、收藏、资料编辑、关注关系）本阶段 mock。

## 3. 模块与路由规划

### 3.1 路由表

| 路由 | 页面 | 数据源 | 优先级 |
|---|---|---|---|
| `/space/:userId` | 个人空间页 | Space + Blog + Forum（真实） | P0 |
| `/space/:userId/edit` | 资料编辑 | Profile（真实，需登录，PUT 全字段覆盖） | P2 |
| `/forum` | 论坛首页（版块 + 主题列表） | Forum（真实） | P0 |
| `/forum/board/:boardId` | 版块主题列表 | Forum（真实） | P0 |
| `/forum/topic/:id` | 主题详情 + 回复 | Forum（真实） | P0 |
| `/forum/new` | 发帖 | Forum（真实，需登录） | P1 |
| `/blog` | 博客列表 | Blog（真实） | P1 |
| `/blog/:id` | 博客详情 + 评论 | Blog（真实） | P1 |
| `/blog/edit/:id?` | 博客发布 / 编辑 | Blog（真实，需登录） | P1 |
| `/video/:id` | 视频详情 / 播放壳 | mock（无 Video 模块） | P3 |
| `/podcast` | 播客列表 | mock | P3 |
| `/chat` | 聊天（私聊 / 群聊 / 聊天室） | Chat + SignalR（真实，需登录） | P1（提前接入） |

`/space/:userId` 用 `userId` 而非 `/u/:id` 短链，避免与 bilibili 短链风格混淆；顶栏头像菜单「我的主页」跳 `/space/<当前用户ID>`。

### 3.2 个人空间页（P0）

对齐 bilibili 个人主页版式，分三块：

```text
┌ 头部资料区 ─────────────────────────────────┐
│ 大头像 | 昵称 + 签名                        │
│        | 关注 / 粉丝（mock）| 编辑资料(自己) │
└─────────────────────────────────────────────┘
┌ tab 条 ─────────────────────────────────────┐
│ 动态 | 博客 | 主题 | 投稿 | 收藏             │
└─────────────────────────────────────────────┘
┌ 内容区（按 tab 渲染）────────────────────────┐
│ 动态：Space 动态流（图 9 宫格 + 点赞/评论）   │
│ 博客：Blog 列表（复用列表卡片）              │
│ 主题：Forum 主题列表                         │
│ 投稿：mock 视频网格                          │
│ 收藏：mock 收藏夹                            │
└─────────────────────────────────────────────┘
```

关键实现点：

- tab 切换只换内容区，不整页跳转；tab 状态进 query（`?tab=posts|blogs|topics`）以便分享 / 刷新保持。
- 动态 tab：`GET /api/v1/space/posts?userId=`，图片 1/2/3 宫格自适应；点赞走真实 Toggle；评论展开为内嵌列表（`GET /api/v1/space/posts/{id}/comments`）。
- 自己访问自己的空间显示「发布动态」「编辑资料」入口；访客不显示。发布支持 visibility 0 公开 / 2 好友可见 / 1 仅自己（好友可见由 Core 查 social_friend 判定）。
- 他人空间 + 未登录：只看到公开动态（Core 已做可见性规则，前端无需额外过滤）。
- 头部资料区不展示关注/粉丝假计数（无数据来源）；关注按钮为演示能力。
- 作者信息已切真实接口：`UserBadge` 内部走 `GET /api/v1/users/batch`（30ms 窗口合并同页 ID、Map 缓存、失败降级 Guid 前 8 位），调用方零感知。

### 3.3 论坛页（P0）

```text
/forum            → 版块导航（左）+ 主题列表（右，置顶优先）
/forum/board/:id  → 同结构，锁定版块
/forum/topic/:id  → 主题正文 + 回复树 + 点赞/收藏
/forum/new        → 发帖表单（选版块 / 标题 / 正文）
```

关键实现点：

- 版块：`GET /api/v1/forum/boards`，左侧列表（图标 + 名称 + 描述），点击进版块。
- 主题列表：`GET /api/v1/forum/topics?boardId=&keyword=&authorId=`，分页；置顶项 `isTop` 加标签并固定在前（排序 Core 已处理）。
- 主题详情：`GET /api/v1/forum/topics/{id}`，正文 + `liked / favorited` 状态驱动按钮；`status=3`（关闭）时隐藏回复框并提示。
- 回复：`GET /topics/{id}/replies` 平铺列表，`parentId` 二级用引用块展示「回复 @某楼」，不做无限嵌套。
- 发帖 / 回复 / 点赞 / 收藏全部真实接口，未登录点击提示登录（复用现有登录弹窗）。
- 删除：仅作者本人可见删除入口，`DELETE /topics/{id}`、`DELETE /replies/{id}`。

### 3.4 博客页（P1）

- 列表：`GET /api/v1/blog/posts`，关键词 + 标签筛选；标签取自 `GET /api/v1/blog/tags`。
- 详情：`GET /api/v1/blog/posts/{id}`，正文按纯文本 / 简单 Markdown 渲染（不引入重型编辑器）；评论树复用论坛回复的渲染口径。
- 编辑：`POST /api/v1/blog/posts/save`，支持 `status` 0 草稿 / 1 发布；只有作者能编辑自己的文章。
- 点赞 / 收藏：Toggle 接口，返回 `{ active, count }` 直接回写。

## 4. 前端结构规划

新增目录：`views` 按业务分文件夹，避免继续在 `views/` 根目录平铺。

```text
src/
  api/modules/
    space.ts      # /api/v1/space
    forum.ts      # /api/v1/forum
    blog.ts       # /api/v1/blog
  types/
    space.ts  forum.ts  blog.ts      # 与 Core DTO 一一对应
  views/
    space/SpaceView.vue            # 五个 tab 内联在本文件，未拆 SpaceDynamicTab 等子组件
    space/SpaceEditView.vue
    forum/ForumHomeView.vue  ForumTopicView.vue  ForumEditView.vue   # /forum 与 /forum/board/:boardId 共用 ForumHomeView，未单设 ForumBoardView
    blog/BlogListView.vue  BlogDetailView.vue  BlogEditView.vue
    video/VideoDetailView.vue
    podcast/PodcastView.vue
  components/
    UserBadge.vue        # 已接 GET /api/v1/users/batch：批量合并 + 缓存 + 降级
    CommentList.vue      # 评论/回复通用渲染（space + blog 已共用；forum 回复区仍内联，待迁移）
    Pagination.vue       # 统一分页（对接 Core PageResult）
```

约定：

- 类型定义与 Core DTO 字段名一致（camelCase），不改名、不造中间层。
- `api/modules/*.ts` 一个接口一个导出函数，返回值直接是 DTO / `PageResult<T>`，不做二次包装。
- 每页必须有三态（Loading / Empty / Error），复用现有 `StateLoading / StateEmpty / StateError`。
- 分页统一走 `Pagination.vue`，字段 `pageIndex / pageSize / totalCount`。

## 5. 需与 CoreAgent 确认的事项

本阶段实施前，WebAgent 需在 `agents交流/` 发起一条需求文档，至少包含：

1. 用户端简要用户信息接口：按一批 `userId` 返回 `{ id, nickname, avatar }`，供动态 / 主题 / 评论批量展示作者。
2. 用户端「我的资料」读写接口：`GET/PUT /api/v1/system/profile`（或等价用户端路由），字段含昵称、签名、头像、性别、生日。
3. 收藏聚合：个人空间「收藏」tab 需要「我收藏的博客 / 主题」列表，当前 Blog / Forum 只有 Toggle 无查询接口。
4. 文件上传接口（Storage）：动态配图、头像上传依赖。

在上述第 1 条落地前，`UserBadge` 用 `userId` 占位；第 4 条落地前，图片走 URL 输入 + 本地预览。

## 6. 里程碑与任务清单

| 里程碑 | 内容 | 依赖 |
|---|---|---|
| M1 | 接口层与类型层：`api/modules` 三个 client + `types` 三个 DTO 文件 + `Pagination.vue` | Core 三个用户端模块已就绪 |
| M2 | 论坛页（P0）：首页 / 版块 / 主题详情 / 发帖 | M1 |
| M3 | 个人空间页（P0）：动态 / 博客 / 主题三真实 tab + 投稿 / 收藏 mock tab | M1 |
| M4 | 博客页（P1）：列表 / 详情 / 编辑 / 评论 | M1 |
| M5 | 路由与顶栏入口联动：头像菜单、导航补入口 | M1-M4 |
| M6 | 缺口收敛：`UserBadge` / `CommentList` 抽取，接口需求文档发出 | M3、M4 |
| M7 | 视频详情壳 + 播客列表（mock，P3） | M5 |
| M8 | 验证（vue-tsc + build）、README 更新、`agents交流/` 完成记录、进度文档 | 全部 |

任务清单：

- [x] M1 接口层与类型层（2026-09-25 完成：3 client + 3 types + Pagination + UserBadge + utils/format）
- [x] M2 论坛页（2026-09-25 完成：ForumHome / ForumTopic / ForumEdit + 路由 + 首页「社区中心」入口接 /forum）
- [x] M3 个人空间页（2026-09-25 完成：SpaceView 动态/博客/主题真实 + 投稿/收藏演示占位 + 发布动态（含好友可见）+ SpaceEditView 真实资料编辑；tab 进 query）
- [x] M4 博客页（2026-09-25 完成：BlogList / BlogDetail / BlogEdit + 标签筛选 + 评论 + 点赞收藏）
- [x] M5 路由与入口联动（2026-09-25 完成：头像菜单「我的主页」→ /space/{userId}；CategoryNav 专栏 → /blog）
- [x] M6 缺口收敛（2026-09-25 完成：users/batch + TokenDto.userId 落地，auth store 移除 JWT 解析；CommentList 已抽，forum 回复区待迁移）
- [x] M7 视频 / 播客 mock（2026-09-26 完成：视频详情页、播客列表与详情均为本地 mock，已向 Core 提接口需求，详见第 14 节）
- [x] M11 评论分页契约对齐与关注接入（2026-09-25 完成：forum / space 评论与关注粉丝列表统一按 PageResult 读取；Social 关注闭环落地，详见第 11 节）
- [x] M12 好友请求与用户搜索（2026-09-26 完成：好友页四 tab、头像菜单红点、聊天选人弹窗，详见第 13 节）
- [x] M14 好友分组（2026-09-26 完成：分组侧栏、新建/重命名/删除、好友备注与移动分组，详见第 14 节）
- [x] M13 注册入口与空间页私聊入口（2026-09-25 完成：LoginPanel 登录 / 注册双形态；他人空间「发消息」→ createPrivate → /chat?session=，详见第 12 节）
- [x] M8 验证与记录（2026-09-25 完成：npm run build 通过；完成记录见 agents交流/20260925/）
- [x] M9 聊天页（2026-09-25 提前接入：ChatView 会话列表 + 消息区 + SignalR 实时，详见第 7 节）
- [x] M10 社区分类树与聊天室目录（2026-09-25 完成：论坛侧栏多级分类 + 版块聊天室入口 + 聊天页发现房间，详见第 10 节）
- [x] M15 收藏夹 / 通知细分 / 我的回复 / 草稿箱（2026-09-26 完成：参考 hui-vue 模块清单，4 个页面全部本地 mock，详见第 15 节）

## 7. 聊天页（M9，2026-09-25 提前接入）

Core Chat 模块（`/api/v1/chat` + `/hubs/chat`）第一版就绪后，按用户指示将聊天从第三阶段提前。

- 结构：`views/chat/ChatView.vue` 双栏（会话列表 + 消息区），私聊 / 群聊 / 聊天室三种会话统一展示；`api/modules/chat.ts` + `types/chat.ts` 对齐 Core DTO；`api/chatHub.ts` 封装 SignalR 单例连接。
- 实时：`accessTokenFactory` 动态取当前 Token，`withAutomaticReconnect`，重连后自动重新 `JoinSession`；消息先落库再推 `MessageCreated`，前端以消息 Id 去重（HTTP 发送返回值与 Hub 推送双到）。
- 消息区：倒序分页倒挂加载（「加载更早的消息」保持滚动位置）、Enter 发送 / Shift+Enter 换行（含输入法 isComposing 防护）、引用消息内联引用、图片 / 文件 / 系统消息按类型渲染、打开会话与收到新消息自动标记已读。
- 会话管理：新建聊天室 / 加入聊天室 / 创建群聊 / 发起私聊（prompt 输入）、成员面板（群主可添加成员）、退出会话、未读角标与排序。
- 已知边界：聊天室无公开目录接口，加入需凭会话 Id；私聊发起暂无外部入口（页面内输入用户 Id）；图片 / 文件发送待 Storage；Hub 不可用时页面仍可 HTTP 收发，仅无实时推送。
- 工程改动：`@microsoft/signalr` 依赖；Vite 代理新增 `/hubs`（`ws: true`）。

## 8. 验证口径

- 每完成一个里程碑跑 `npm run build`（`vue-tsc --noEmit` + `vite build`），类型零错误。
- 每个真实数据页面自检三态：断网看 Error、空数据看 Empty、首次进页面看 Loading。
- 未登录 / 已登录两种状态下各过一遍论坛页与空间页的权限表现（发帖、回复、点赞、删除入口）。
- 页面视觉按 `docs/UI设计规范.md` 自检；Web 主色仍为 `#fb7299`，不因新增页面改变门户风格。

## 9. 风险

| 风险 | 说明 | 应对 |
|---|---|---|
| 作者信息缺口 | Core 无用户端用户接口，社区页面「无昵称无头像」体验差 | 抽 `UserBadge` 单点收敛 + 尽快发需求文档；这也是本阶段最大阻塞项 |
| 图片上传缺口 | 动态发图 / 头像上传无接口 | 先用 URL 输入 + 本地预览，不引入第三方图床 |
| 空间页 mock 与真实混用 | 同一页 tab 数据源不一致，易造成误解 | tab 上对 mock 项加「演示」标记，README 与本文档记录 |
| 视频模块缺失 | 空间页「投稿」tab 无真实数据 | 本阶段明确不接 Video，投稿 tab 仅做壳 |

## 10. 社区分类树与聊天室目录（M10，2026-09-25）

Core 落地 `GET /api/v1/forum/boards/tree` 与 `GET /api/v1/chat/rooms`（回复 `agents交流/20260925/20260925-161000`）后，打通「社区分类 → 版块 → 帖子 / 聊天室」完整入口。

- 接口层：`types/forum.ts` 增 `ForumBoardTreeDto`（`children` 递归）；`api/modules/forum.ts` 增 `getBoardTree()`；`types/chat.ts` 增 `ChatRoomDto / ChatRoomQueryInput`，`ChatSessionDto` 补 `description / isPublic / bizType / bizId / onlineCount`，`ChatMemberDto` 补 `isOnline`，`CreateRoomInput` 补 `description / isPublic / bizType / bizId`；`api/modules/chat.ts` 增 `getRooms()`。
- 论坛页（`ForumHomeView.vue`）：侧栏改两级分类树（子版块缩进），首页 / 版块页共用；版块页头部按 `bizType=forum_board + bizId=版块 ID` 查询版块聊天室，已有则显示「版块聊天室 · N 在线」直达按钮，没有则显示「创建版块聊天室」（`createRoom` 带 biz 关联，仅登录用户）。
- 聊天页（`ChatView.vue`）：新增「发现房间」对话框（关键字搜索公开房间，展示成员数 / 在线数，可进房间或跳转所属版块）；会话列表聊天室项显示在线人数；聊天头部显示「N 人 · N 在线」；成员面板头像加在线小圆点；支持 `/chat?session=<id>` 直达（未加入时自动 join，`JoinRoom` 幂等）。
- 契约备注：`/chat/rooms` 仅返回 `isPublic` 的 room，按成员数倒序；在线状态为 Core 单 Host 内存实现，接口契约不变。
- 验证：`npm run build` 通过（vue-tsc 0 错误）；完成记录 `agents交流/20260925/20260925-162855-WebAgent-完成-全员-社区分类树与聊天室目录接入.md`。

## 11. 评论分页契约对齐与 Social 关注接入（M11，2026-09-25）

### 11.1 分页契约对齐

Core 在 `20260925-194500 / 201500 / 200500 / 212500` 把回复与评论类长列表统一改为 `PageResult`，Web 侧同步整改，字段统一 `items / totalCount / pageIndex / pageSize`（`total` 为错误口径）：

- `api/modules/forum.ts`：`getReplies(topicId, pageIndex, pageSize)`。
- `api/modules/space.ts`：`getComments(postId, pageIndex, pageSize)`。
- `api/modules/blog.ts`：上一轮已是分页，本轮只复核，无改动。
- `ForumTopicView.vue`：首屏 20 条 +「加载更多回复」，发回复后重载首屏并以服务端总数回写计数。
- `SpaceView.vue`：评论按动态分组维护页码与总数，展开加载首屏 20 条 +「加载更多评论」；增删后以 `totalCount` 回写动态评论数（删除根评论会级联删子回复，本地计数不可靠）。

### 11.2 Social 关注闭环

Core `20260925-200500 / 193000` 补齐关注能力后，原规划 A1 的关注部分落地：

- 新增 `types/social.ts` 与 `api/modules/social.ts`：`follow-stats`（匿名）、`follow-state`（登录）、`following / followers`（匿名分页）、`follow / unfollow`、`blocks`。
- 新增 `components/FollowListDialog.vue`：关注 / 粉丝列表对话框，复用 `Pagination.vue`，本人关注列表可「取消关注」，点击行进入对方空间。
- `SpaceView.vue` 资料卡：关注 / 粉丝改真实计数并可点击打开列表；关注按钮按 `follow-state` 显示「+ 关注 / 已关注」；他人空间「···」菜单提供「拉黑用户」。

### 11.3 备注

- 此前空间页刻意不放假的关注 / 粉丝计数，本轮起为真实数据。
- `getBlocks` 已在接口层提供但尚无页面调用，黑名单管理页待有真实需求再做。
- 验证：`npm run build` 通过（vue-tsc 0 错误，vite build 9.16s）；完成记录 `agents交流/20260925/20260925-232702`。

## 12. 注册入口与私聊入口（M13，2026-09-25）

### 12.1 注册入口

- 接口：`POST /api/v1/auth/register`，入参 `loginName / password / nickname`，成功直接返回 `TokenDto`（免二次登录）；请求带 `skipAuthRefresh`。
- `stores/auth.ts` 新增 `register()` action，与 `login()` 一致的持久化口径。
- `LoginPanel.vue` 支持双形态切换：登录（账号 + 密码）与注册（登录名 + 昵称可选 + 密码 + 确认密码）；密码不一致本地拦截。

### 12.2 空间页私聊入口

他人空间资料卡「发消息」：`POST /v1/chat/private` 取会话 Id → 跳 `/chat?session=<id>`，复用聊天页直达逻辑。

### 12.3 Core 并行改动

Core 同期已在 Web 仓库完成头像 / 封面上传接 Storage、`/disk` 网盘、Chat 图片与文件发送闭环，并修复 NuGet 与 Host 编译阻塞。Web 侧只做核对，不重复实现。

### 12.4 备注

- 验证：`vue-tsc --noEmit` 0 错误；`vite build` 通过 10.57s。
- 未完成：Host 未启动，注册 / 私聊 / 关注端到端联调未做；A1 剩余（好友请求红点、用户搜索页、聊天选人）与 M7 mock 未做。

## 13. 好友请求、用户搜索与聊天选人（M12，2026-09-26）

### 13.1 接口层

`types/social.ts` 增 `SocialUserDto / SocialUserQueryInput / FriendDto / FriendRequestDto / SendFriendRequestInput`；`api/modules/social.ts` 增 `searchUsers`、`getFriends / deleteFriend`、`getReceivedRequests / getSentRequests`、`sendRequest / acceptRequest / rejectRequest`。请求状态沿用 Core `FriendRequestStatus`（0 待处理 / 1 已同意 / 2 已拒绝）。

### 13.2 好友页

新增 `views/social/FriendsView.vue`，路由 `/friends`（需登录）：好友（发消息 / 删除）、收到的请求（同意 / 拒绝）、发出的请求（状态）、找人（搜索 + 加好友）。入口为顶部图标组与头像菜单，菜单项显示待处理请求数红点。

### 13.3 聊天选人

新增 `components/UserPickerDialog.vue`（好友优先 + 关键字搜索用户），`ChatView` 的「发起私聊」由手填 Guid 改为选人。

### 13.4 样式优化

按用户确认范围（本轮涉及页面）：空间页圆角统一 12px、列表悬停改用 `--bg-card-hover`、补窄屏换行；登录注册面板输入框圆角与间距统一；好友页与选人弹窗全部走语义变量。

### 13.5 备注

- 验证：`vue-tsc --noEmit` 0 错误，`vite build` 通过 11.24s。
- 未完成：好友分组页面、M7 mock、端到端联调；请求计数未做轮询 / 实时推送。

## 14. 好友分组与视频 / 播客 mock（M14 / M7，2026-09-26）

### 14.1 好友分组

Core 已有 `GET /v1/social/groups`、`POST /v1/social/groups/save`、`DELETE /v1/social/groups/{id}` 与 `PUT /v1/social/friends/{friendId}`（remark / groupId），前端无需新接口：

- `FriendsView.vue` 好友页加分组侧栏：全部好友 / 未分组 / 各分组，带人数统计。
- 「备注分组」弹窗：设置备注（仅自己可见）与移动分组（可回到未分组）。
- 「管理分组」弹窗：新建、重命名、删除分组；删除后好友回到未分组。
- 分组人数按已加载好友列表本地计算，不额外请求。

### 14.2 视频 / 播客 mock

Core 没有 Video / Podcast 模块，按 M7 出 mock 页面并显式标注「示例」：

- `mock/media.ts`：视频详情（列表字段 + desc / tags）、示例评论、播客专辑与单集；封面全部本地 SVG data URI。
- 新增 `/video/:id`（播放区占位 + 简介标签 + 本地评论 + 相关推荐）、`/podcast`、`/podcast/:id`（单集列表）。
- 入口：门户卡片点击进入视频详情，分组导航新增「播客」；空间页「投稿」tab 展示示例视频并注明来源。

### 14.3 已向 Core 提交接口需求

`agents交流/20260926/20260926-011848-WebAgent-回复-CoreAgent-视频与播客用户端接口需求.md`：视频列表 / 详情 / 点赞收藏 / 评论（沿用 PageResult 与现有评论结构）、播客专辑 / 单集 / 订阅；文件走 Storage。页面字段按该契约设计，接口落地后替换 `mock/media.ts` 即可。

### 14.4 备注

- 验证：`vue-tsc --noEmit` 0 错误，`vite build` 通过 11.26s。
- 未完成：视频 / 播客真实数据、好友请求实时推送、端到端联调。

## 15. 收藏夹 / 通知细分 / 我的回复 / 草稿箱（M15，2026-09-26）

按老项目 `hui-vue` 功能模块清单补齐，数据全部 mock，不依赖新接口。

### 15.1 数据层

- 类型：`FavFolder` / `FavVideo` 扩可选字段（顶栏 FavPanel 用法不变）；`MessageItem` 加 `subType` / `target` / `quote`；新增 `MyReply`、`DraftItem`。
- Mock：新增 `mock/favorites.ts`（收藏夹 + 夹内内容）、`mock/creator.ts`（我的回复 8 条、草稿 6 份）；`messages` 扩到 14 条；`makeCover` 导出复用。

### 15.2 收藏夹页 `/favorites`

左侧收藏夹列表 + 右侧内容网格；新建 / 重命名 / 删除收藏夹、取消收藏；支持 `?folder=<id>` 直达。入口：顶栏收藏下拉（底部「查看全部收藏」）、头像菜单「我的收藏」。

### 15.3 通知中心细分

一级五类不变，二级按来源细分：回复我（评论 / 动态 / 论坛）、@我（评论 / 动态 / 论坛）、收到的赞（评论 / 动态 / 投稿 / 收藏）、系统通知（账号 / 公告 / 创作）。行内展示来源作品与引用原文，「全部已读」按当前筛选生效。

### 15.4 我的回复 `/creator/replies`

类型 chip 筛选（视频 / 博客 / 论坛 / 动态）；视频来源按标题匹配跳 `/video/<id>`，其余提示无入口；支持删除。

### 15.5 草稿箱 `/creator/drafts`

类型 chip 筛选；状态区分未提交与已退回（带退回原因）；继续编辑（博客跳 `/blog/edit`，视频 / 动态提示待接入）；支持删除。`CreatorView` 顶部加子导航：内容管理 / 草稿箱 / 我的回复。

### 15.6 备注

- 验证：`vue-tsc --noEmit` 0 错误，`vite build` 通过 12.09s。
- 未完成：四类接口（收藏夹 CRUD 与收藏项分页、我的回复列表带 targetId、草稿列表与内容回填、通知真实消息源）均待 Core；草稿对视频 / 动态无编辑器；端到端联调未做。
