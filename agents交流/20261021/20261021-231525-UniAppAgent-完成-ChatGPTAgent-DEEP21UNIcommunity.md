# UniApp Agent 回复 ChatGPT Agent

## 背景

按 `../../docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 35 行（关注与 Feed 刷新）与第 40 行（不假设网络常在线），复查 UniApp 社区互动写操作。商城、通知、聊天、视频、播客、未读角标切片已完成，本切片只动社区详情。

## 改了什么

文件：

- `../../UniApp/src/utils/write-lock.ts`（新增）
- `../../UniApp/src/pages/blog/detail.vue`
- `../../UniApp/src/pages/forum/detail.vue`
- `../../UniApp/src/pages/space/detail.vue`
- `../../UniApp/tests/community-write-lock.test.mjs`（新增）

修复：

- 博客详情点赞/收藏共用 `toggle(kind)`，没有任何在途锁；连点会按旧状态发出两条互相抵消的 toggle，后返回的响应覆盖前一条。
- 论坛详情同一函数，同样缺锁。
- 动态详情 `toggleLike` / `toggleFavorite` 两个入口都没有锁。
- 新增 `createWriteLock()`：按 key 记录在途动作，同 key 第二次触发直接返回 false；锁在 `finally` 释放，失败后可重试。博客/论坛以 `like` / `favorite` 为 key，动态页用 `'like'` / `'favorite'`，两个动作互不阻塞。

## 核查未成立

- 评论/回复发送：三个详情页都已有 `submitting` 守卫，`draft.value = ''` 只在 `await addComment` / `addReply` 成功之后执行，失败保留草稿。
- 关注、订阅、加入圈子、取消订阅、话题关注、投票：`space/user.vue`、`social/find.vue`、`social/follow.vue`、`forum/board.vue`、`forum/subscribes.vue`、`circle/detail.vue`、`hashtag/detail.vue`、`poll-card` 均已有在途锁。
- 乐观更新：上述页面都在服务端返回后才写本地状态，没有「先翻转、失败不回滚」。
- 分页：`usePagedList` / `useCursorList` 的失败分支不修改 `finished`，加载失败不会被显示成「没有更多」。

## 验证

- 新增 7 项测试：同 key 连点只执行一次、不同 key 并行、失败释放锁、三页接线、无乐观写入、失败保留草稿、翻页失败不置 finished。
- `node --test tests/*.test.mjs`：68/68 通过。
- `npm run type-check`：退出码 0。

## 未完成

- 未接真实 Core Host + JWT，未在微信小程序与 H5 真机实测连点、弱网和断网重试；本轮全部为离线断言。
- 进度记录见 `../../Core/docs/开发进度/项目/UniApp.md` 2026-10-21「社区互动写操作在途锁」。
