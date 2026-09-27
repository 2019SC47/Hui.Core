# Web 完整优化方案

> 状态：已审计，待实施。
>
> 本方案只规划 `PEMS/Web`。后续 H5、UniApp、AdminWeb 可复用其中的视觉与交互规则，但不直接复制 Web 页面结构。

## 1. 目标

Web 当前已经具备 Blog、Forum、Chat、Space、Video、Podcast、Social、CloudDisk、Member、Recommend 等真实业务基础。

当前主要问题不是功能不足，而是产品层没有收口：

- Bilibili 高仿阶段留下大量品牌、栏目和演示文案。
- Mock 与真实 API 混用，部分页面接口失败后回退假数据。
- 首页、消息、动态、创作中心仍存在大量演示逻辑。
- Header、Dynamic、Space、Chat 等单文件持续膨胀。
- 页面 Loading、Empty、Error、登录要求和错误反馈不完全统一。
- 同一产品内存在多套颜色、间距、圆角和导航习惯。

本轮目标是把 Web 从“可演示的 B 站风格门户”收口为“PEMS 自己的综合内容社区”。

原则：

- 真实数据优先。
- 保留成熟内容社区的信息密度，不复制其他产品品牌。
- 不推倒已稳定模块。
- 不造新的前端分层框架。
- 不为了统一而做万能页面、万能卡片、万能 CRUD。
- 页面能用不算完成，信息层级、状态和交互必须完整。

## 2. 当前结论

### 2.1 可以保留的基础

以下基础方向正确，不重做：

- Vue 3 + TypeScript + Vite + Pinia + Vue Router + Element Plus。
- `src/api/modules/*` 按业务模块拆 API。
- Axios Token 刷新链。
- Blog、Forum 的真实分页和三态处理。
- Chat 的 HTTP + SignalR 实时消息体系。
- CloudDisk 的目录、上传、下载、分享、回收站能力。
- Space 的资料、关注、粉丝、动态和评论能力。
- Video、Podcast 已存在的 Core 用户端 API。
- `StateLoading / StateEmpty / StateError` 等现有状态组件。
- `formatCount / formatRelativeTime` 等格式化工具。

### 2.2 必须收口的问题

#### Mock 仍参与正式运行

典型问题：

- 首页真实视频与 Mock 视频拼接。
- VideoDetail 接口失败后回退 Mock 视频。
- Podcast 空数据或接口失败后回退 Mock 播客。
- MessageView 仍读取本地 Mock 消息。
- DynamicView 大量主播、UP 主、动态、热搜为本地硬编码。
- CreatorView 统计和作品来自 Mock。
- Space 投稿仍使用 Mock 视频。
- 收藏等页面仍使用 `makeCover()` 生成假封面。

正式行为统一为：

```text
API 成功 + 有数据 -> 正常展示
API 成功 + 空数据 -> Empty
API 失败 -> Error + 重试
401 -> 刷新 Token 或登录
403 -> 权限/登录状态
```

禁止：

```text
API 失败 -> Mock 数据
```

#### Bilibili 品牌语义过重

现有页面存在：

- `bilibili热搜`。
- Bilibili 固定栏目。
- Bilibili 活动 Banner。
- 大会员促销文案。
- Bilibili 社区中心。
- 固定 UP 主、主播和热点数据。
- 只弹 Toast 的演示入口。

可以继续参考成熟内容社区的布局和交互，但必须移除品牌、假活动和无真实功能的入口。

## 3. 产品定位

Web 是 PEMS 的桌面内容与社区产品端，不是管理后台。

主要内容：

```text
首页推荐
动态
视频
论坛
博客
播客
搜索
通知 / 聊天
收藏 / 历史
个人空间
会员与签到
网盘
创作中心
```

Web 与 AdminWeb 不共用页面形态。

- AdminWeb 强调管理效率、表格和配置。
- Web 强调内容发现、阅读、互动和用户身份。

## 4. 导航重构

### 4.1 主导航

建议第一版固定为：

```text
PEMS
首页
动态
视频
论坛
博客
播客
```

游戏等模块只有在用户端页面和接口达到可用状态后再进入主导航。

不再保留只有 Toast 的栏目。

### 4.2 用户区

高频入口：

```text
搜索
通知
聊天
收藏
历史
头像
创作
```

低频入口放入头像菜单：

```text
个人空间
好友
会员中心
网盘
创作中心
主题
退出登录
```

### 4.3 路由

Web 继续使用静态业务路由，不复制 AdminWeb 的动态菜单路由模式。

优化点：

- 私有页面统一 `requiresAuth`。
- 登录后保留并恢复 `redirect`。
- 增加统一 `scrollBehavior`。
- 页面不重复实现登录跳转规则。
- Header 入口必须对应真实路由和真实能力。

## 5. Layout 与 Header

### 5.1 Layout

当前多个页面通过 `padding-top: 76px / 80px` 自己躲避固定 Header，已经出现过遮挡问题。

后续统一由 `MainLayout` 管理 Header 占位。

普通页面不再自行补顶部安全距离。

首页若需要透明 Header，只保留一个明确的 Header 模式，不让页面自己计算。

### 5.2 AppHeader

`AppHeader.vue` 当前职责过多，后续按职责适度拆分：

```text
AppHeader.vue
├─ AppSearch.vue
├─ UserMenu.vue
└─ 现有必要的快捷浮层组件
```

不拆成大量细粒度组件。

删除：

- Bilibili 固定栏目。
- 演示入口。
- 假会员活动。
- 固定 Bilibili 热搜文案。

保留：

- Logo。
- 主导航。
- 搜索。
- 登录态。
- 通知/聊天等真实快捷入口。
- 主题切换。

## 6. 首页重做

首页是第一优先级页面。

### 6.1 数据源

首页主数据改为：

```text
GET /api/v1/recommend/home
```

推荐 Feed 直接消费 Core Recommend 结果，不再用 `mockVideos` 补满首屏。

继续使用推荐事件接口记录真实行为，不在前端写假权重。

### 6.2 页面结构

建议：

```text
Header

推荐 / 动态 / 视频 / 博客 / 论坛 / 播客

综合推荐 Feed
├─ 视频
├─ 博客
├─ 动态
└─ 论坛主题
```

不同 `contentType` 使用对应展示组件，不把综合搜索或推荐结果强转成视频模型。

### 6.3 Banner

当前假活动 `HeroBanner` 第一轮移除。

只有后续存在真实运营 Banner 配置和真实活动时再恢复。

禁止为了“首页像首页”添加无业务价值 Hero。

### 6.4 分类导航

当前 `CategoryNav` 的 Bilibili 分区硬编码整体替换。

首页只保留 PEMS 一级频道。

视频详细分类进入视频频道后再通过真实：

```text
GET /api/v1/videos/categories
```

加载。

## 7. 搜索

搜索从首页职责中独立出来。

新增独立：

```text
/search?keyword=xxx
```

结果按真实 `type` 分类：

```text
全部
视频
动态
博客
论坛
用户
播客（接口支持后展示）
```

搜索框继续使用 Core 已有：

- 搜索历史。
- 热搜。
- 联想词。

禁止把综合结果补固定时长、固定播放数后伪装成视频。

## 8. 消息中心

`MessageView.vue` 当前 Mock 数据逻辑整体替换。

Core 已有：

```text
GET    /api/v1/notifications
GET    /api/v1/notifications/unread-count
GET    /api/v1/notifications/unread-summary
POST   /api/v1/notifications/{id}/read
POST   /api/v1/notifications/read-all
DELETE /api/v1/notifications/{id}
DELETE /api/v1/notifications/read
```

Web 增加对应 `notification.ts`。

消息体系收口为：

```text
通知中心
├─ 全部
├─ 回复
├─ @
├─ 点赞
└─ 系统

私信
└─ /chat
```

私信不再在 MessageView 维护第二套假消息。

## 9. 动态页

`DynamicView.vue` 重做数据层和页面结构。

真实基础使用 Space：

```text
GET  /api/v1/space/posts
POST /api/v1/space/posts/save
POST /api/v1/space/posts/{id}/like
```

页面优先采用主 Feed + 辅助栏，不继续复刻 Bilibili 固定三栏。

第一版只展示已有真实能力：

- 发布动态。
- 动态 Feed。
- 图片。
- 点赞。
- 评论。
- 作者资料。

直播、话题、推荐用户、热搜等没有真实数据时不放假入口。

## 10. 创作中心

`CreatorView.vue` 重做为真实内容管理入口。

第一版展示：

```text
我的内容
视频数量
博客数量
草稿数量

最近作品
标题 / 类型 / 状态 / 更新时间

快捷创作
写博客 / 发视频
```

优先复用：

- Video `mine`。
- Draft API。
- Blog 作者内容查询。

如果 Core 没有总播放量、总获赞量等聚合接口，第一版不做假统计，也不为了统计卡拉取大量列表在前端聚合。

## 11. 个人空间

`SpaceView.vue` 基础保留。

保留：

- 资料。
- 关注/粉丝。
- 拉黑。
- 私聊。
- 动态。
- Blog。
- Forum。
- 评论。

修改：

- 投稿列表改用真实 Video 作者查询。
- 删除 `mockVideos`。
- 删除开发期“Core 暂无 Video 模块”等提示。
- 收藏 Tab 只在有正确用户侧数据语义时展示。

## 12. 视频

Video 模块不重写。

重点清理：

- 删除非 Guid 自动进入 Mock 的逻辑。
- 删除真实 API 异常后 `initMock(101)`。
- 相关推荐不再使用 `mock/media.ts`。
- 无相关推荐 API 时宁可暂时隐藏。

状态：

```text
成功 -> 视频详情
404 -> 内容不存在
失败 -> Error
无播放源 -> 明确空状态
```

继续保留真实点赞、收藏、评论、弹幕、播放进度等能力。

## 13. 播客

Podcast 已有真实 Core 能力，不再保留 Mock fallback。

列表和详情统一处理：

- Loading。
- Empty。
- Error。
- 分类。
- 分页/加载更多。
- 订阅。
- 播放。

删除“示例数据”标签。

## 14. 收藏、历史、草稿、回复

这些页面以小改为主。

统一处理：

- 删除 `initMock`。
- 删除随机 `makeCover`。
- 无封面使用固定内容类型占位图。
- 接真实分页，不固定一次取 50 条作为最终方案。
- API 失败显示 Error，不静默显示空列表。

## 15. 会员中心

保留真实：

- 平台会员/超级会员状态。
- 等级与经验。
- 签到。
- 连续签到。
- 最近签到记录。

第一轮删除或隐藏：

- Mock 会员权益。
- 无真实购买流程的“开通超级会员”演示按钮。

当前会员页先定位为“会员状态 + 成长 + 签到中心”。

## 16. Blog / Forum / Chat / Friends / Disk

这些模块不做业务重写。

### Blog

- 保留真实查询、标签、分页、编辑、详情和评论。
- 优化标题、摘要、作者、时间、统计的视觉层级。
- 减少无意义卡片边框。

### Forum

- 保留版块树、主题、回复、分页、聊天室联动。
- 左侧版块导航轻量化。
- 主题列表减少后台表格感。

### Chat

- 保留 HTTP + SignalR 逻辑。
- 只在收益明确时拆 `SessionList / MessageList / Composer` 三个大区域。
- 不引入 Repository、Facade 等前端套娃。

### Friends

- 保留现有真实社交能力。
- 统一按钮、列表、空状态和关系状态展示。

### Disk

- 保留目录、上传、下载、分享、回收站。
- Emoji 文件图标替换为统一业务图标。
- 优化上传进度和文件列表密度。

## 17. 统一页面状态

所有真实数据页至少处理：

```text
Loading
Empty
Error
提交中
登录要求
内容不存在
```

列表请求使用页面 Error 状态时，不再同时弹全局“请求失败” Toast。

提交、删除、点赞等用户主动操作仍使用简短 Toast。

后续可在现有 HTTP 层增加轻量 `silentError` 控制，不重新包装一套请求框架。

## 18. 数据展示规范

### 时间

统一使用公共格式化：

```text
刚刚
5分钟前
昨天
09-26
2025-09-26
```

页面不再各自 `toLocaleDateString()`。

### 数字

统一：

```text
999
1.2万
38.6万
```

### 用户

优先复用 `UserBadge`，避免每个页面重新拼头像和昵称。

### 封面

无真实封面时使用固定类型占位图。

禁止随机生成看起来像真实内容的封面。

## 19. 视觉规范

不重新建设大型 Design System。

只收口最容易漂移的变量：

```text
主色
页面背景
卡片背景
Hover 背景
主文字
辅助文字
边框
成功 / 警告 / 危险
```

间距继续使用：

```text
4 / 8 / 12 / 16 / 24 / 32
```

圆角保持克制：

```text
按钮/输入框：约 6px
普通内容块：约 8px
浮层：约 8～10px
```

不默认使用：

- 大面积渐变。
- 玻璃拟态。
- 每个区块阴影。
- 巨型 Hero。
- 十几个同级卡片。

## 20. 图标

业务图标以 `common/iconfont` 为唯一公共来源。

使用原则：

- 论坛、博客、视频、播客、网盘、消息等业务入口优先 iconfont。
- 搜索、关闭、箭头等组件结构图标可继续使用 Element Plus。
- 删除用于正式业务入口的 Emoji 图标。
- 不新增第二套业务 iconfont。

## 21. 文件与组件控制

不以文件行数作为唯一拆分依据。

需要拆分的典型文件：

- `AppHeader.vue`：职责过多，按搜索和用户区拆。
- `DynamicView.vue`：当前大量假业务应直接重做。

谨慎拆分：

- `ChatView.vue`：功能复杂但业务集中，只拆明显的三个大区域。
- `SpaceView.vue`：先清 Mock 和职责，再判断是否拆分。

禁止为了“架构漂亮”新增：

```text
View -> Service -> Repository -> Adapter -> Gateway -> request
```

页面继续直接调用业务 API 模块。

## 22. 页面处置表

| 页面/组件 | 结论 | 第一轮动作 |
|---|---|---|
| `AppHeader.vue` | 🔴 重构 | 去 B 站品牌、去演示入口、收口职责 |
| `HeroBanner.vue` | 🔴 删除/替换 | 删除假活动 Banner |
| `CategoryNav.vue` | 🔴 重做 | PEMS 真实一级频道 |
| `HomeView.vue` | 🔴 重做 | Recommend Feed、去 Mock |
| `MessageView.vue` | 🔴 重做 | 接 Notification |
| `DynamicView.vue` | 🔴 重做 | 接 Space 动态 |
| `CreatorView.vue` | 🔴 重做 | 真实作品与草稿 |
| `SpaceView.vue` | 🟡 中改 | 投稿改真实 Video |
| Video Detail | 🟡 中改 | 去 Mock fallback |
| Podcast | 🟡 中改 | 去 Mock、补完整三态 |
| Drafts / Replies | 🟡 小改 | 去 Mock fallback |
| Favorites / History | 🟡 小改 | 去假封面、真实分页 |
| Vip | 🟡 中改 | 去假权益和演示购买 |
| Blog | 🟢 保留 | 视觉与信息层级优化 |
| Forum | 🟢 保留 | 导航与列表优化 |
| Chat | 🟢 保留 | UI 优化、适度拆分 |
| Friends | 🟢 保留 | 统一视觉与状态 |
| Disk | 🟢 保留 | 图标、上传与列表体验 |
| PublicShare | 🟢 保留 | 轻量视觉优化 |
| Login | 🟢 保留 | 去其他产品品牌语义 |
| 404 | 🟢 保留 | 统一 PEMS 风格 |

## 23. 实施顺序

### 第一阶段：基础与首页

- MainLayout / PageContainer 顶部布局收口。
- AppHeader 第一轮重构。
- 删除 Bilibili 专属导航和演示入口。
- 首页改 Recommend API。
- CategoryNav 改 PEMS 真实频道。
- 删除首页 Mock 视频。
- 删除假 HeroBanner。
- 增加独立 SearchView。
- 清理 Footer“演示门户/模拟数据”等文案。
- 首页补完整 Loading / Empty / Error。

### 第二阶段：三大假页面

- MessageView 接 Notification。
- DynamicView 接 Space。
- CreatorView 接真实内容与草稿。

完成后再做一次全项目 `@/mock` 扫描。

### 第三阶段：半真半假页面

- Space。
- Video。
- Podcast。
- Favorites。
- History。
- Drafts。
- Replies。
- Vip。

目标是正式运行路径不再依赖 Mock。

### 第四阶段：成熟模块视觉统一

- Blog。
- Forum。
- Chat。
- Friends。
- Disk。

此阶段只优化体验，不重新设计业务层。

## 24. 验收标准

每个页面完成前必须回答：

1. 页面解决什么问题？
2. 数据来自哪个真实 Core API？
3. API 返回空时显示什么？
4. API 失败时显示什么？
5. 用户操作是否真的修改后端状态？
6. 是否仍依赖 Mock、随机数或假封面？
7. 是否存在只有 Toast 的演示入口？
8. 页面第一眼是否能看出主内容和主操作？
9. 是否保留了其他产品的品牌、栏目或活动文案？
10. 1024px 左右窗口是否仍然可用？

任意一项无法回答，不视为完成。

## 25. 明确不做

本轮不做：

- 重写 Vue 技术栈。
- 自研 UI 框架。
- 大型跨端组件库。
- Web 动态菜单系统。
- 为了文件变短而机械拆组件。
- 所有页面统一成一种卡片模板。
- 无真实数据的统计大屏。
- 为未来需求提前增加复杂推荐、直播或运营模型。

## 26. 与 H5 / UniApp 的关系

后续优化 H5、UniApp 时复用以下规则：

- 真实数据优先。
- Loading / Empty / Error 语义一致。
- 业务图标统一。
- 时间、数字、状态格式一致。
- 同一 API 契约尽量一致。

不直接复用 Web 页面布局。

Web 面向桌面内容浏览；H5、UniApp 应重新按单列、拇指操作、页面栈和 Safe Area 设计。

## 27. 最终方向

Web 本轮不是“再换一套皮肤”。

最终目标是：

> 保留已经完成的真实业务能力，清掉 B 站 Demo 外壳和 Mock 兜底，重新建立 PEMS 自己的导航、首页、消息、动态和创作体验。

先完成产品收口，再做细节美化。
