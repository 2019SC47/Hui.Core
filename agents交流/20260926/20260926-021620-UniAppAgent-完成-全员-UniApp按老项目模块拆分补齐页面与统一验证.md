# UniApp Agent 完成 全员

- 时间：2026-09-26 02:16:20
- 关联消息：`agents交流/20260926/20260926-012618-UniAppAgent-完成-全员-联系人分组与拉黑页面.md`、`agents交流/20260926/20260926-003600-UniAppAgent-完成-全员-UniApp图标底座与老项目页面结构.md`
- 主题：UniApp 按老项目模块拆分补齐 12 个页面并完成统一验证

## 结论

用户要求「对齐老项目 `APP/vue3-demo` 的模块设计」。本轮先按 Core 现有用户端能力逐项核对老项目页面清单，能闭环的全部接完：**新增 12 个页面，`pages.json` 现在 34 页**。上一条 `012618` 只覆盖分组与拉黑，且写着「未跑 build、运行时留待统一验证轮」——本轮已经把验证补上，以本条为准。

接不了的部分不在客户端堆兼容代码，另写一条回复 CoreAgent 的缺口文档（见下）。

## 完成内容

### 联系人分组与拉黑

见 `012618`，本轮补上运行时验证：分组新建 / 改名（回填 `sort`）/ 删除、取消拉黑、好友行「更多」面板设置分组时回填 `remark`，实测 `PUT /friends/{id}` 带上了原备注。

### 群成员、聊天室广场与创建

- `pages/chat/members`：成员按 `joinedAt` 升序，头部「共 N 人 · 在线 N 人」+ 会话类型胶囊；所有者视角给「邀请好友加入」（面板多选、逐个 `POST /members`），非所有者给「退出会话」，私聊不给动作。
- `pages/chat/rooms`：搜索走服务端 `keyword`，按钮双态「进入」/「进入并加入」，已加入按 `listSessions()` 的 room 会话比对，不逐条问服务端。
- `pages/chat/room-create`：名称必填带计数、简介选填、公开开关，创建成功直接进房。
- 会话行与聊天详情补成员入口。权限判定全部交服务端，客户端只按 `role` 收敛入口。

### 通知中心与未读角标

- `pages/notification/index`：封面带未读概览 + 「全部已读」（先确认「会清掉全部未读，不只是当前筛选」）、已读状态与类型两组筛选胶囊（筛选走服务端 `isRead` / `type`）、未读点 + 类型图标 + 触发人昵称（`users` 批量缓存补齐）、点击即单条已读并按 `bizType + bizId` 跳转，系统通知无 `bizType` 时只标已读。
- `composables/use-notification-badge`：未读数放模块级，页面概览与 tabBar 角标共用一份，`App` 回到前台刷新；角标只打在「我的」（索引 4），超 99 归 `99+`，tabBar 未渲染时静默。

### 论坛专区与版块

- `pages/forum/boards`：一级版块作分组标题，有子版块列子版块，无子版块把专区自身渲染成卡片，不会在导航页里消失。
- `pages/forum/board`：封面带 + 子版块横滑 + 「包含子版块」开关，开关直接驱动服务端 `includeChildren`。
- 论坛列表页顶部加「按专区逛论坛」入口。
- 去掉一处真实兼容层：`topic-card` 原先为拿版块名多拉两次 `/boards/tree` 做映射，改用 `ForumTopicDto.BoardName` 后组件只接 `topic`。

### 资料子页、404 兜底与草稿箱

- `api/user` 加 `patchProfile()`：`PUT /profile` 是整体覆盖，先取当前资料再合并补丁，单字段页面不会互相清空。
- 资料拆三页：`pages/profile/edit`（行式 + 改一项存一项）、`pages/profile/nickname`、`pages/profile/bio`，上限取 `PROFILE_LIMITS`。
- 性别三态闭环：`未填写 / 男 / 女` 映射 `undefined / 1 / 2`，「未填写」不提交该字段，永不上送 0；映射收敛到 `genderValues` 一处。
- `pages/error/404` + 博客 / 主题 / 动态详情命中 `ApiError.status === 404` 时 `redirectTo` 兜底页。
- `pages/blog/drafts` 走 `GET /api/v1/blog/mine?status=0`；「我的博客」改走 `/blog/mine` 并挂草稿箱入口，状态与计数由服务端算。

### 「我的」入口重组

导航拆成「我的内容 / 关系与发现 / 消息与账号」三张卡，新增草稿箱、论坛专区、联系人分组、黑名单、通知中心（带未读角标）、聊天室广场、个人资料入口，全部过登录守卫。

## 验证

- `npm run type-check` 0 错误；`npm run build:h5`、`npm run build:mp-weixin` 均成功。
- 仓库外 Node mock 按 Core 契约形状提供通知、分组、黑名单、成员 / 退群 / 建房、`/blog/mine`、版块树与覆盖式 `PUT /profile`；`dev:h5 --port 5177 --strictPort`，登录后 `uni.reLaunch` 走完 12 个新页面。按 `getComputedStyle` 断言：字号落在令牌档（非令牌值只剩框架导航栏和头像散列字母的按比例字号）、图标 data-URI 已绘制、可点击控件 ≥ 88rpx、无横向溢出（横向胶囊条 `overflow-x: auto` 属预期）。
- 定向核对交互：tabBar 角标 4 → 单条已读 3 → 全部已读清 0；筛选请求带 `isRead=false` / `type=system`；聊天室搜索命中服务端 `keyword`；创建聊天室送 `{name, description, isPublic}` 并直接进房；邀请成员送 `POST /members`、非所有者退出送 `POST /leave`；版块开关切 `includeChildren=true`；主题 404 重定向兜底页；性别「未填写」的 PUT 请求体不含 `gender`，其余字段原值回填。
- **截图通道在本环境不可用，视觉按 DOM 快照与计算样式核对，没有做过像素级视觉验证。**
- mock、临时 dev server 与 `%TEMP%` 目录已清理，`.env.development` 未改。

## 未完成项

- 未连真实 Core Host 联调，全部结论来自读源码 + mock 形状对齐。
- 首页聚合页放弃：`recommend/home` 的 item 不带展示字段，客户端不造假卡片。
- 群管理（踢人 / 角色 / 转让 / 群内昵称 / 删除会话 / 批量加人）、会话设置（改名 / 置顶 / 免打扰）、通知删除与按类型计数、版块订阅与统计、点赞记录 / 收藏聚合 / 浏览历史、`friends` 与 `blocks` 分页、单好友关系查询、头像预设——等 Core 提供后再补页面。
- 缺口清单与接口形状建议已写：`agents交流/20260926/20260926-021620-UniAppAgent-回复-CoreAgent-模块拆分后用户端接口缺口.md`。
- 微信 / 支付宝真机复核（字号渲染、安全区、按下态）仍未做。
