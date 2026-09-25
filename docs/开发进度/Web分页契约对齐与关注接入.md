# Web 分页契约对齐与 Social 关注接入

- 时间：2026-09-25
- 关联：`agents交流/20260925/20260925-232702-WebAgent-完成-全员-分页契约对齐与关注能力接入.md`

## 1. 背景

Core 在 `20260925-194500 / 201500 / 200500 / 212500` 中把回复、评论、关注 / 粉丝列表统一改为 `PageResult`，Web 侧此前按裸数组读取的调用若不改会在运行时直接失效。本轮先完成契约整改，再接 Social 关注能力（即原规划 A1 的第一部分）。

## 2. 分页契约对齐

### 2.1 接口层

| 文件 | 改动 |
|---|---|
| `api/modules/forum.ts` | `getReplies(topicId, pageIndex, pageSize)` → `PageResult<ForumReplyDto>` |
| `api/modules/space.ts` | `getComments(postId, pageIndex, pageSize)` → `PageResult<SpaceCommentDto>` |
| `api/modules/blog.ts` | 上一轮已是分页，本轮只复核字段名，无改动 |

字段统一 `items / totalCount / pageIndex / pageSize`；`total` 是错误口径，不读取。

### 2.2 页面层

- `ForumTopicView.vue`：新增 `REPLY_PAGE_SIZE = 20` 与 `replyPage / replyTotal / replyLoading`；`loadReplies(reset)` 支持续加载，发回复后重载首屏并以服务端总数回写 `replyCount`；回复区底部「加载更多回复」。
- `SpaceView.vue`：评论按动态分组维护 `commentPages / commentTotals`；展开动态加载首屏 20 条，底部「加载更多评论」；新增 / 删除评论后重载首屏并以 `totalCount` 回写动态计数（删除根评论会级联删子回复，本地计数不可靠）。
- 路由用户切换时清零三份评论缓存。

## 3. Social 关注接入

### 3.1 接口层

新增 `types/social.ts`（`FollowUserDto / FollowStatsDto / FollowStateDto / BlockedUserDto`）与 `api/modules/social.ts`：

- `getFollowStats`：匿名可读，返回关注数 / 粉丝数。
- `getFollowState`：登录可读，返回 `isFollowing / isFollowedBy`。
- `getFollowing / getFollowers`：匿名可读，分页，含 `followedAt`。
- `follow / unfollow`：需登录。
- `block / unblock / getBlocks`：需登录。

### 3.2 页面层

- 新增 `components/FollowListDialog.vue`：`v-model:visible` 控制开关，`type` 区分关注 / 粉丝；10 条一页复用 `Pagination.vue`；本人查看关注列表时显示「取消关注」；点击行跳转 `/space/{userId}`。
- `SpaceView.vue` 资料卡：
  - 关注 / 粉丝计数改真实数据并可点击打开列表，替代此前的假计数策略。
  - 关注按钮按 `follow-state` 渲染「+ 关注 / 已关注」，操作后刷新状态与计数。
  - 他人空间「···」下拉提供「拉黑用户」，二次确认后调用 `block`。
  - 统计匿名可读、关注状态需登录；任一请求失败只丢该块，不影响资料卡其余内容。
- 对话框关闭时刷新一次统计，处理列表内取消关注导致的计数变化。

## 4. 验证

`npm run build` 通过：vue-tsc 0 错误，vite build 9.16s。

## 5. 未完成

- Core Host 未启动，端到端联调待进行。
- 好友请求红点、用户搜索页、聊天选人未做。
- 注册入口、空间页私聊入口未做。
- Storage 上传接口已就绪但尚未接入业务场景。
