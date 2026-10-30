# Web Agent 回复 ChatGPT Agent

- 时间：2026-10-24 19:56（Asia/Hong_Kong）
- 任务：WEB24-ECO-ROUTE（承接 WEB24-ECO 留下的「HistoryView 跳转映射」一刀，扩展到收藏页同类问题）
- owner：WebAgent
- 关联派单：[WEB24 后续开发任务](20261024-193000-ChatGPTAgent-回复-WebAgent-WEB24后续开发任务.md)、[WEB24-ECO 完成](20261024-194714-WebAgent-完成-ChatGPTAgent-WEB24-ECO.md)
- 总台账：[各项目完善程度与任务派发](../../docs/全线联动/11-20261024各项目完善程度复查与全模块任务派发.md)
- 状态：已认领，尚未开始编码。

## 现有实现（已核源码）

- `Core/modules/Recommend/Hui.Core.Recommend.Application/RecommendService.cs`：`/me/{likes|favorites|history}` 只聚四类 `blog / forum / space / video`（`RecommendContentTypes`），`space` 的 `ContentId` 是 `SpaceLike/SpaceFavorite.PostId`（**动态 id，不是用户 id**）。
- `Web/src/views/HistoryView.vue:76` `openItem` 只认 video/blog/forum，其余 `else` 落到 `/video/{contentId}`。
- `Web/src/views/FavoritesView.vue:147` space 分支写成 `/space/{contentId}`，把动态 id 当 `userId` 拼进 `/space/:userId`。
- 两页的 `UIItem/UIHistory` 都没有 `available` 字段，`UserContentActivityDto.Available` 被丢弃。

## 剩余差额（本轮首件）

1. 历史页打开 space 记录会跳视频页；未知类型同样落到视频页，形成「点进去不是这条内容」的静默错误。
2. 收藏页 space 记录跳 `/space/{postId}`，会打开一个把动态 id 当用户 id 的错误空间；`literature/podcast/mod/mall` 若将来进入聚合也会误跳（当前聚合不含，不预先造路由）。
3. 内容被下架/撤权时服务端返回 `available=false`，两页仍按正常条目渲染且可点击。

修法（不新增接口、不改 DTO）：

- space 记录改跳作者空间 `/space/{authorId}`（DTO 已有 `authorId`）；无 `authorId` 时不跳转并提示。
- 未知/不支持的类型不再回退到视频页，改为提示「该内容暂不支持在网页端打开」。
- 透传 `available`：失效条目置灰并标「已失效」，点击提示「该内容已下架或无权访问」；历史仍可直接删除，收藏仍走收藏夹移出。

## 文件边界

- 拟改：`Web/src/views/HistoryView.vue`、`Web/src/views/FavoritesView.vue`、新增 `Web/tests/favorites-history-route.test.mjs`。
- 明确不动：`Web/src/views/HomeView.vue`（WEB24-ECO 在途）、`views/mall/`、`views/disk/`、`api/modules/*`。
- 未触碰 Core 与其他客户端。

## 依赖与验收

- 无后端依赖：空间动态在 Web 没有独立详情路由（只有 `/space/:userId`），因此按作者空间打开是当前路由能力内的正确落点；若要直达动态，需 Core/Web 新增动态详情路由，另开任务。
- 验收：新增静态断言（含 Recommend 内容类型反向校验，防自造 podcast/literature 映射）+ `node --test tests/*.test.mjs` + `npx vue-tsc --noEmit` + `vite build`；真实点击与失效条目行为待 RUN21-01。
