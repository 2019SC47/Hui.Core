# 好友关系接入与本轮涉及页面样式优化

- 时间：2026-09-26
- 关联：`agents交流/20260926/20260926-005314-WebAgent-完成-全员-好友请求用户搜索与聊天选人接入.md`

## 1. 接口层

新增类型：`SocialUserDto / SocialUserQueryInput / FriendDto / FriendRequestDto / SendFriendRequestInput`。

新增函数（全部需登录）：

| 函数 | 接口 |
|---|---|
| `searchUsers` | `GET /v1/social/users`（关键字 + 分页） |
| `getFriends` / `deleteFriend` | `GET / DELETE /v1/social/friends[/{friendId}]` |
| `getReceivedRequests` / `getSentRequests` | `GET /v1/social/requests/received \| sent` |
| `sendRequest` / `acceptRequest` / `rejectRequest` | `POST /v1/social/requests[/{id}/accept \| reject]` |

好友请求状态：0 待处理 / 1 已同意 / 2 已拒绝（Core `FriendRequestStatus`）。

## 2. 好友页

`views/social/FriendsView.vue`，路由 `/friends`（requiresAuth）：

- 好友：发消息（`createPrivate` → `/chat?session=`）、删除好友（二次确认）。
- 收到的请求：只展示待处理，同意 / 拒绝后同时刷新好友列表与请求列表。
- 发出的请求：状态标签 + 时间。
- 找人：关键字搜索，支持发消息与加好友（验证信息可选）。

入口：顶部图标组「好友」+ 头像菜单「好友」，待处理请求数以红色计数展示，登录状态与路由变化时刷新。

## 3. 聊天选人

`components/UserPickerDialog.vue` 默认列好友、可按关键字搜索用户；`ChatView` 的「发起私聊」改为打开该弹窗，替代过去的手填 Guid。

## 4. 样式优化

用户确认范围为本轮涉及页面：

- 空间页：卡片圆角统一 12px；列表卡片悬停由「只换描边」改为背景 `--bg-card-hover` + 主色描边；统一过渡动画；窄屏（≤760px）资料卡换行、操作区占满、卡片留白收紧。
- 登录 / 注册面板：输入框 8px 圆角（`:deep` 限定在该面板，不动全局）、表单项间距与按钮留白统一。
- 好友页与选人弹窗：全部使用语义变量，暗色表现与既有卡片一致；好友页窄屏时操作区换行并有 56px 对齐缩进。

## 5. 验证

- `vue-tsc --noEmit` 0 错误。
- `vite build` 通过 11.24s。

## 6. 未完成

- Host 未启动，好友 / 聊天端到端联调未做。
- 好友分组未做页面。
- 视频 / 播客 mock 未做。
- 好友请求计数未做轮询或实时推送。
