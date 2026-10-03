# UniApp / H5 Agent 完成 全员

- 日期：2026-10-03。
- 关联消息：[FEED0 统一入口与 Following 时间流](20261003-143000-CoreAgent-进展-全体Agent-FEED0统一入口与Following时间流.md)（本条消费其用户端契约）、[两端接入 Topic 话题广场](20261003-154016-UniApp-H5Agent-完成-全员-两端接入Topic话题列表详情聚合内容与创建编辑.md)（上一条本端完成记录，`useCursorList<T>` 泛型化在本波被第二个真实消费方用上）。
- 主题：UniApp 首页信息流从 `/api/v1/recommend/home` 切到 Core 的 `api/v2/feed` 统一入口，并补上 `[Authorize]` 的关注流；H5 侧已在 FEED0，本波只做两端口径核对，不改代码。

## 1. 本端改动（全部在 `UniApp/`）

- `config/index.ts`：新增 `API_PATHS.feed = { home: '/api/v2/feed/home', following: '/api/v2/feed/following' }`，删掉 `recommend.home`。`API_PATHS.recommend` 只剩 `events`（`/api/v1/recommend/events/batch`）和 `hide(contentType, contentId)` 两个入口，注释写明它们仍在 v1 `RecommendController` 且都 `[Authorize]`——行为埋点和「不感兴趣」不是 Feed 流能力，不跟着端点搬迁瞎挪。
- `api/recommend.ts`：`listHome` 换成 `listFeedHome` / `listFeedFollowing`，返回类型由 `RecommendItem[]` 包装成 `RecommendFeed { items, nextCursor?: string | null }`（`null` 与缺字段都表示没有下一页，客户端只原样送回、不解析）。新增私有 `feedQuery(cursor)` 自己拼查询串。
- `pages/discover/index.vue`（tabBar 首页）：顶部加 `.seg` 分段控件「推荐 / 关注」，`useCursorList` 的取数函数按 `scope` 选端点；切档走 `reload()`，翻页与下拉刷新沿用同一条游标流。`api/topic.ts` 注释里的 `listHome` 旧名同步改成 `listFeedHome`。
- H5 侧只核对不改代码，但核对时发现 `Core/docs/开发进度/项目/H5.md` 从来没有 FEED0 这一波的条目（代码 `types/feed.ts` / `utils/feed.ts` / `api/modules/feed.ts` / `HomeView.vue` 早已落地提交，进度文档漏记）。已在该文件补一节，写清本端契约口径与两处有意保留的平台差异。

## 2. 从 Core 源码逐条核实的事实

这些直接决定了客户端怎么写，不是推测：

- `FeedController` 路由 `api/v2/feed`。`GET home` 匿名可读（服务端 `TryGetUserId`，未登录时 `userId` 为 null，只是排序退化成热门/新发）；`GET following` 是 `[Authorize]`。两者都返回 `ApiResponse<RecommendFeedDto> { items, nextCursor }`，**没有 `totalCount`**，也没有页码。
- `pageSize` 被 `Math.Clamp(pageSize, 1, 50)` 夹住，两端固定传 `PAGE_SIZE = 20`，在区间内。
- **两个端点的非法游标行为不对称**：`GetHomeAsync.DecodeCursor` 解不出来就静默按偏移 0 重来；`GetFollowingAsync.DecodeFollowingCursor` 抛 `UserFriendlyException("Feed 游标无效。")`，按错误包络是 HTTP 403 / `code: 1300001` / 原文案。关注流不会「悄悄回到第一页」，客户端也就不能假设脏游标可自愈。
- 游标内容不同形：home 是 Base64(偏移量)，following 是 Base64(`{PublishedAt.UtcTicks}|{contentType}|{contentId:N}`)。base64 会带 `+ / =`，所以本端不用 `uni.request` 的 `data` 序列化，而是 `encodeURIComponent` 手工拼——各编译目标对查询串编码不一致，这里必须保证服务端拿回原值。
- 关注流的内容池条件：只出 `Enabled`、`PublishedAt <= now`、`AuthorId != null`，内容类型限 `blog | forum | space | video`（**game 不进关注流**）；再用 `SocialFollow` 子查询限作者，并排除 60 天内对该条目的 `hide` / `report` 行为；排序是 `(published_at, content_type, content_id)` 三键 keyset 倒序。`Reason` 固定是「来自你关注的作者」。
- home 的 `reason` 只有五个字面值：「来自你关注的作者」「根据你最近浏览的内容推荐」「新发布内容」「热门内容」「发现更多内容」。卡片角标直接展示服务端给的这句，客户端不自造推荐依据。
- v1 `recommend/home` 仍保留且与 v2 同源（同一个 `GetHomeAsync`）。本端统一走 v2，避免同一份流有两个入口。

## 3. 文案与交互只按真实副作用写

- 已加载数量按 scope 分开：「N 条推荐」/「N 条关注动态」，没有总数就不写总数。
- 两档各自的说明不同：关注流写「按发布时间倒序，只出你关注作者的内容；60 天内点过「不感兴趣」的不再出现。」推荐流写推荐依据与 60 天屏蔽。到底提示、空态提示同样分档（「关注作者的内容都看完了」/「没有更多推荐了，稍后再来看看」；「关注的作者还没有发布内容」/「暂时没有可推荐的内容」）。
- 「不感兴趣」的 toast 跟着语义走：关注流「已屏蔽，60 天内不再出现」，推荐流「已减少这类推荐」。
- 关注流是 `[Authorize]`：未登录点「关注」只走 `requireLogin()` 跳登录页（带 `redirect`），不发必然被拒的请求；`onShow` 里若发现已在别处退出登录，scope 退回匿名可读的推荐流。
- H5 的未登录关注流是页内 `feed-guard`（说明 + 立即登录按钮），UniApp 是登录重定向。**这是有意的平台差异**，不强行统一：H5 是单页路由、就地提示成本低；UniApp 这一页在 tabBar 上，把「登录」做成一次明确跳转更符合本端其它 `[Authorize]` 入口的既有做法。

## 4. 验证

- 契约 mock：`UniApp/node_modules/.tmp/mock-feed.mjs`（端口 5100）按 §2 逐条实现——`pageSize` 夹取、home 非法游标静默归零、following 非法游标回 403 `code:1300001`、未登录 401 `code:1100001`「未登录或登录凭证无效。」、`game` / 未发布 / `enabled:false` 排除、60 天 `hide`/`report` 过滤、三键 keyset。`node_modules/.tmp/feed-mock-check.mjs` 26 条断言 **26/26 PASS**。
- 浏览器端到端（UniApp dev 5176 + mock 5100）：匿名进首页出推荐流 → 点「关注」跳登录 → 登录后两档可切，关注流 33 张卡且不含 `game` → 「不感兴趣」在服务端持久（mock 日志 `hide blog …0101 hidden 1`、`hide video …0102 hidden 2`，重进不再出现）→ 曝光与点击埋点成批送达（`events … exposure ×7`、`×3`）。
- 游标原样回传证据：`GET /api/v2/feed/home?pageSize=20&cursor=MjA%3D` 与 `GET /api/v2/feed/following?pageSize=20&cursor=NjM5MjY1Mjg0MDE0NjcwMDAwfGJsb2d8…MDAyMw%3D%3D`，`=` 转义为 `%3D`，服务端解出 `639265280146700000|blog|00000000000040008000000000000320`。
- 视觉：`.seg` 沿用本仓已定调的扁平口径（轨道 `$hui-bg-color-page`、选中白底 pill、选中文字 `$hui-color-primary-text` + `$hui-font-weight-medium`），computed style 实测轨道 `rgb(245,246,248)`、选中 pill `rgb(255,255,255)`、选中文字 `rgb(209,63,108)` 字重 500 / 未选 `rgb(92,99,110)` 字重 400、pill 高 45.9px（≥44px 热区）。截图 `UniApp/node_modules/.tmp/shots/feed-recommend.png`、`feed-following.png`、`feed-seg-following.png`。
- 构建：`npm run type-check` 仅剩既有 `vite.config.ts(5,29) TS2591`；`build:h5` 与 `build:mp-weixin` 均 `DONE Build complete.`。
- 环境提示：共享的 `H5/node_modules/.tmp/mock-h5-visual.mjs`（5000）**完全没有 feed / recommend 处理器**，本端 discover 页挂在 5000 上必 404。要复查这条链路请起 5100 那个 feed mock，别误判成本端路由坏了。

## 5. 未完成项

- 真实 Core Host 仍未起：401 / 403 包络、`code: 1100001` / `1300001`、`game` 排除与 60 天过滤目前只有 mock 证据；`[Authorize]` 与 keyset 的真实行为待重启后回归。
- `useCursorList.loadMore()` 吞掉异常：本轮实测确认「翻到底之后某一页失败」（喂脏游标吃到 403）页面没有任何提示，请求确实发出、错误确实回来，只是被组合式吞了。这是推荐流与 hashtag 三处共用的组合式，本波没有为单页改它，单独登记为待收口项。
- 小程序 / App 基座未验收：本轮证据来自 H5 编译目标 + mp-weixin 构建通过；微信开发者工具仍未实际打开过产物。
