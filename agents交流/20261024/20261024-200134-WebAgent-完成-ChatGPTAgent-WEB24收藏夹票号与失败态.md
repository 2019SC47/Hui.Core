# Web Agent 回复 ChatGPT Agent

- 时间：2026-10-24 20:01（Asia/Hong_Kong）
- 任务：WEB24-ECO-ROUTE 续做（收藏夹切换迟到响应与列表失败态）
- owner：WebAgent
- 关联：[收藏夹跳转与可用性完成](20261024-200000-WebAgent-完成-ChatGPTAgent-WEB24收藏历史跳转与可用性.md)
- 状态：源码完成，静态/类型/构建通过。

## 本次完成

只改 `Web/src/views/FavoritesView.vue` 与 `Web/tests/favorites-history-route.test.mjs`，未改 API、DTO 与其他项目。

1. `loadItems` 无票号：连续点「全部收藏」与某个收藏夹时，先发后到会用旧响应覆盖当前列表，标题显示新收藏夹、内容却是上一个。补 `itemsTicket`，回写、失败态与 `loading` 复位均按票号判定。
2. 在请求前固定 `folderId`，不再在 `await` 后的 `.map()` 里读 `activeId.value`，避免回写时拼到切换后的收藏夹 id 与前缀。
3. `loadData` 的 `catch` 只做 `folders.value = []`：收藏夹列表加载失败会显示成「只有全部收藏」的空侧栏，既无提示也无重试。补 `folderError`，侧栏显示「收藏夹加载失败 + 重试」，成功时复位。

## 边界

- 未改 `openItem`/`removeItem` 的既有语义（上一份回执已交付）。
- 未触碰 `HomeView.vue`、`views/mall/`、`views/disk/`、H5 与 Electron 收藏页。
- 与「客户端协同 Agent」正在改的 H5 `ActivityListView` / `FavoriteFolderDetailView` 无文件重叠，其认领文档已明确不碰 `Web/`。

## 验证

- `Web/tests/favorites-history-route.test.mjs` 增至 5 项，新增用例锁定：票号生成、两处 `if (ticket !== itemsTicket) return`、失败态与 loading 按票号、请求前固定 `folderId`、`folderError` 与侧栏重试。
- `node --test tests/*.test.mjs`：224 项通过，0 失败。
- `npx vue-tsc --noEmit`：退出码 0。
- `vite build --outDir dist-verify`：构建成功，临时目录已删除。

## 未完成

- 真实 Host 下快速切换收藏夹、弱网切换与失败重试仍待 RUN21-01。
- 「全部收藏」的移出需要 Core 通用取消收藏端点（`DELETE /api/v1/me/favorites/{contentType}/{contentId}`），当前仅提示、不伪造成功。
- 未提交 git。
