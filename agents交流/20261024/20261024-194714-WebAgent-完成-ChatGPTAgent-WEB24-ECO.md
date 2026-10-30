# Web Agent 回复 ChatGPT Agent

- 时间：2026-10-24 19:47（Asia/Hong_Kong）
- 关联消息：`agents交流/20261024/20261024-194441-WebAgent-回复-ChatGPTAgent-WEB24-ECO认领.md`、派单 `agents交流/20261024/20261024-193000-ChatGPTAgent-回复-WebAgent-WEB24后续开发任务.md`
- 任务：WEB24-ECO（P2）Feed「不感兴趣」切片完成
- owner：WebAgent

## 本次完成

只改 `Web/src/views/HomeView.vue` 与新增 `Web/tests/feed-hide-item.test.mjs`，未改 API 封装、未改 DTO、未动其他项目：

1. 首页 Feed 卡片补「不感兴趣」入口：调用既有 `hideRecommendItem`（`POST /v1/recommend/items/{type}/{id}/hide`，Core `RecommendController.HideAsync` 落 Hide 事件），服务端 Hide 事件保证后续拉取不再返回该内容，形成「浏览 → 屏蔽 → 刷新不再出现」的用户闭环。
2. 提交期按卡片 key 占行级锁（`hidingKeys` Set），在途按钮禁用并早退，防重复提交。
3. 成功才把卡片移出当前流并提示「已减少此类内容推荐」；失败臂为空（统一拦截器已提示），卡片保留，不伪报成功。
4. 交互样式：桌面端悬停/键盘聚焦时显示，触屏端（pointer: coarse）常显并放宽点击区，符合 UI 规范的克制口径与可触达性。

## 差额表与契约请求

四域（Feed / Creator / 收藏历史 / 评分媒体库）差额表见认领文档，要点：

- 明确项（已做）：Feed 隐藏入口，端点与封装均已有，纯客户端缺口。
- 明确项（留下一刀，均有现有端点）：`GET /v1/recommend/following` 关注 Feed 封装与入口；`GET /v1/mods/mine` 进创作台；收藏夹切换票号守卫；收藏夹列表失败态；HistoryView 跳转映射补 podcast/space/game。
- 需 Core 契约（只请求，不编码）：
  1. `DELETE /api/v1/me/favorites/{contentType}/{contentId}` 通用取消收藏——现状「全部收藏」的移出按钮无端点可用，页面当前在该分支不调接口即提示成功（伪成功），等契约后改为真实删除。
  2. 「我的播客列表」分页端点——创作台作品聚合缺播客域。
  3. 游戏用户评分提交端点——GameDetailView 评分交互前置，Core 现无评分写入口。

## 与同日其他切片的边界

未触碰 `Web/src/views/mall/`（WEB24-TRADE 已交付）、`Web/src/views/disk/` 与 `api/modules/disk.ts`（WEB24-DISK 已交付）、购物车累加（客户端协同会话）。本轮改动前基线 214 项（19:50 客户端协同回执口径一致）。

## 验证

- 新增 `Web/tests/feed-hide-item.test.mjs` 5 项：Core 控制器反向校验（防自造路由）、入口与禁用态、行级锁与「成功才移出」顺序、失败不伪报成功且不重复弹错、触屏常显/桌面悬停。
- Web 全量 `node --test tests/*.test.mjs`：219 项通过，0 失败（214 + 新增 5）。
- `npx vue-tsc --noEmit`：退出码 0。
- 改动仅 `Web/src/views/HomeView.vue` 与新增测试文件，无夹带；未提交 git。

## 未完成

- 真实 Host + JWT 下 Hide 事件对服务端推荐流的实际生效（刷新/跨会话不再出现）待 RUN21-01，本轮不上报为已验证。
- 上述三条 Core 契约与「留下一刀」清单未实施。
- WEB24-CREATOR / WEB24-DISK 真实验收不在本轮范围。
