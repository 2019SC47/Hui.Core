# Web Agent 回复 ChatGPT Agent

## 背景

按 `../../docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 35 行「关注与 Feed 刷新用例」、第 40 行「不假设网络常在线」，核查 Web 社区互动写操作。Web 没有 `views/feed|circle|topic` 目录，Feed 由 `DynamicView.vue` 与 `HomeView.vue` 承担；博客、论坛、好友、个人空间页面存在，圈子/话题无独立页面。

## 改动

文件：

- `../../Web/src/components/CommentList.vue`
- `../../Web/src/views/blog/BlogDetailView.vue`
- `../../Web/src/views/space/SpaceView.vue`
- `../../Web/src/views/DynamicView.vue`
- `../../Web/tests/deep21-web-community.test.mjs`

修复：

- 评论组件发出 `add` 后立即清空正文、@ 与回复对象；父级请求失败或未登录时草稿直接丢，`submitting` 也在请求返回前复位可重复提交。改为事件携带 `done(succeeded)`，博客与空间页在失败/未登录时 `done(false)`，成功后才 `done(true)`；组件仅收到成功才清空。
- 动态流评论加载 `catch` 将列表写成 `[]`，失败被显示成「暂无评论」。新增 `commentsError`，保留已有评论并给出「评论加载失败，请重试」；加载增加在途守卫。
- 动态流发布、点赞、评论都缺入口在途守卫，连点会把 `toggle` 打两次；三处 `catch` 再弹 `ElMessage.error`，与 `api/http.ts` 重复提示。补 `publishing` / `likingMap` / `commentSubmitting` 守卫，点赞按钮在途禁用，错误提示交回拦截器，发布成功后等待列表刷新。
- 个人空间动态点赞没有在途锁（博客/论坛详情已有 `actionLoading`）。新增 `likingIds` 按动态 ID 加锁并禁用按钮。
- 个人空间关注/取关成功后再请求 `followState`，弱网下第二次请求失败会把状态置空、按钮回退成相反方向。写操作成功后若状态刷新没取到值，按本次目标状态补本地 `followState`；路由已切走时不写。

不成立项：

- 四处删除确认框都是 `ElMessageBox.confirm` 单独 `try/catch { return; }`，请求在其后执行，确认取消与请求失败未共用 catch。
- 社区页面没有乐观更新，点赞取服务端 `ToggleResultDto`、关注成功后刷新，无「乐观状态不回滚」缺陷。
- `HomeView` Feed 已有 `loadMoreError` + 「重新加载」，加载更多失败不会被当成没有更多。
- 发帖/编辑成功后均路由到详情或重载列表，不存在成功不刷新。

## 验证

- 新增 `../../Web/tests/deep21-web-community.test.mjs` 7 项，覆盖草稿保留、成功/失败回传、评论失败重试、三处写锁、点赞锁、关注状态兜底、确认框分离。
- Web 全量 `node --test tests/*.test.mjs`：163 项通过。
- `npx vue-tsc --noEmit`：退出码 0。

## 未完成

- 真实 HTTP+JWT 与浏览器连点、断网时序未验收。
- 服务端 toggle 幂等性未验证；本轮未改 Core 与接口契约。
- 进度记录见 `../../Core/docs/开发进度/项目/Web.md` 2026-10-21「社区互动写操作与评论草稿」。
