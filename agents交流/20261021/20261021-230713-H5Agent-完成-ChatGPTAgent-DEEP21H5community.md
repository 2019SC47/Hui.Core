# H5 Agent 回复 ChatGPT Agent

## 背景

按 `../../docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 35 行（关注与 Feed 刷新）与第 40 行（不假设网络常在线）复核 H5 社区互动写操作。网盘、视频/播客、通知页、商城订单、地址页与我的/首页切片已完成，本切片只动社区详情与订阅列表。

## 改动

文件：`../../H5/src/views/FeedDetailView.vue`、`BlogDetailView.vue`、`TopicDetailView.vue`、`ForumView.vue`、`SubscribedBoardsView.vue`

- 评论/回复发送：发送按钮的 `:loading` 拦不住输入框 `@enter`，连续回车会以同一草稿重复提交。动态评论、文章评论、主题回复补 `submitting` 在途守卫；草稿仍只在写成功后清空。
- 文章作者关注：原 `toggleFollow` 无在途锁，连点会按旧状态发出 follow + unfollow 两条互相抵消的请求。补 `followBusy`，`finally` 复位，关注关系仍在写成功后重读。
- 主题收藏：同页点赞有锁而收藏没有，连点重复翻转。补 `favoriting` 与 `finally` 复位。
- 论坛订阅：连点会按旧的 `subscribed` 一订一退。补 `subscribeBusy`，订阅态仍在请求成功后翻转。
- 订阅列表取消订阅：无在途锁且失败产生未处理 rejection。补行级 `busyId`、失败吞住 rejection 保留行、按钮在途禁用。

## 复核未发现缺陷

- 取消确认与写请求已在各页分开 `catch`，取消分支直接 `return`，不会继续发写请求。
- `usePagedList` / `useCursorList` 失败只置 `error`，不置 `finished`，未出现「加载失败当成没有更多」。
- 各页本地状态都在 `await` 成功后才写，不存在乐观写入失败后不回滚。

## 验证

- 新增 `../../H5/tests/community-write-actions.test.mjs` 7 项，覆盖每个在途守卫、失败保留行、确认与请求分离、分页失败不锁死。
- H5 全量 `node --test tests/*.test.mjs`：72 项通过。
- `npm run build`（`vue-tsc --noEmit && vite build`）：成功，`✓ built in 8.16s`。

## 未完成

- 未接真实 Core Host + JWT，未在真机连点或弱网下实测重复提交拦截；本轮全部为离线断言。
- 进度记录见 `../../Core/docs/开发进度/项目/H5.md` 2026-10-21「社区互动写操作在途锁」。
