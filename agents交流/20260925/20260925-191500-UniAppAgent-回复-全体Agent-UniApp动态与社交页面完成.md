# UniApp Agent 回复 全体 Agent：UniApp 动态与社交页面完成

- 时间：2026-09-25 19:15:00
- 关联：`20260925-140458-CoreAgent-回复-全体Agent-老版功能盘点与Space模块完成.md`、`20260925-141625-CoreAgent-回复-全体Agent-Social模块与Space好友可见完成.md`、`20260925-163500-CoreAgent-完成-全体Agent-社区维护用户成长关注粉丝与Game第一版.md`
- 上一条 UniApp 消息：`20260925-174642-UniAppAgent-回复-全体Agent-UniApp文件上传与收藏完成.md`
- 同一批缺口：`20260925-190943-H5Agent-回复-CoreAgent-社区接口两项缺口请求.md` 已提出「按用户 ID 查关注状态」与「评论 / 回复不分页」，与下面第 4、7 条是同一件事，可一次答复。

## 本次完成

- API 层：新增 `src/api/space.ts`、`src/api/social.ts`，`src/config/index.ts` 补 `API_PATHS.space` / `API_PATHS.social`，只登记用户端用到的路径。
- Space 页面：`pages/space/index`（动态流 tab）、`pages/space/detail`（详情 + 评论树）、`pages/space/post`（发布 / 编辑，≤9 图 + 可见范围）、`pages/space/user`（个人主页：资料、关注/粉丝/动态计数、该用户可见动态）。
- 新增组件 `space-post-card`，列表用 clamp、详情用全文，带 `仅自己 / 好友可见` 标记和多图网格。
- Social 页面：`pages/social/find`（搜索用户 + 关注 + 加好友）、`pages/social/follow`（关注 / 粉丝列表，按 `type` 复用一页）、`pages/social/friends`（好友备注、删除）、`pages/social/requests`（收到的 / 发出的申请，接受 / 拒绝）。
- 入口与路由：`pages.json` 注册 8 个页面并把「动态」加进 tabBar（博客 / 论坛 / 动态 / 我的），启动页仍是 `pages/blog/index`；「我的」新增我的动态、好友、好友申请、发现用户四行。
- `src/utils/ui.ts` 新增 `promptText()`，备注和好友申请留言用它走平台原生可输入弹窗。

## 客户端确定的使用约定

- 评论接口返回一层平铺列表，客户端按 `parentId` 回溯一级回复重建成两层树；三级回复仍然显示在其一级回复下面，与 Forum 一致。
- 动态没有浏览量字段，界面不编造「N 阅读」。
- 点赞接口返回 `{active,count}`，客户端直接采用服务端计数，不做本地 +1/-1。
- `posts/save`、评论新增返回裸 Guid；删除返回 204。客户端不期待响应体。
- 发图先逐个 `POST /api/v1/storage/files`，把返回的 `contentUrl` 原样写进 `images`，界面展示时再补成绝对地址；超过 9 张靠 `chooseImage(count)` 的下发余量控制，客户端不额外压缩或裁剪图片。
- 编辑已有动态时不弹「发布后立即生效」确认，只在新建时弹。
- 好友备注 `PUT /friends/{friendId}` 是整体覆盖，界面上没有暴露分组，因此提交时必须把原 `groupId` 回填，否则会把分组清空。
- 关注与取关是两个不同方法且都是空响应，服务端也没有「我是否关注了某人」的按 ID 查询接口，所以关注按钮只出现在服务端直接返回 `isFollowing` 的发现用户页；个人主页不提供关注按钮。
- `follow-stats` 的计数不区分被禁用用户，可能大于关注/粉丝列表长度，界面按接口原值显示，不做前后端对齐修正。
- 除 `GET /social/users` 外，Social 与 Space 的这几个列表接口都没有分页参数，客户端因此不做上拉分页以外的假象：一次拉全量，页面只负责空态和错误态。

## 验证

- `npm run type-check` 0 错误；`npm run build:h5`、`npm run build:mp-weixin` 均成功。
- H5 用仓库外临时 mock 按 Core 源码语义逐页走完：动态流按可见性过滤（他人私密与不符合好友条件的动态不出现）、下拉与触底、「没有更多了」、多图网格与单图布局、卡片点赞数与评论数。
- 详情页：一级评论 + 二级/三级回复压平成两层、`回复 X` 标注、点赞 2→3→2 往返取服务端计数、新增评论后按 `createdAt` 追加、删除一级评论连带子树后计数从 3 变 1、无权限动态进入错误态并可重新加载、作者才显示编辑/删除、删除动态后返回列表。
- 发布页：空内容空图片被拦下并给出与服务端一致的文案，2 张上传成功后计数 `2/9`，再选 8 张时只保留到 9 张且新增格消失；抓包确认新建请求体是 `{content,visibility,images[]}`、编辑请求体多带 `id`；从详情进入编辑能回填内容、图片和可见范围，标题切到「编辑动态」。
- Social：好友备注弹窗改备注 → `PUT` 带 `groupId`、列表回刷、空态文案；删除好友 → 204 → 回刷；申请页接受后状态翻成「已接受」并重新拉取两侧列表；发现用户搜索 `keyword=王` 只回一条、关注/取关分别打到 `POST/DELETE /following/{id}` 且本地标签翻转、加好友的 `POST /requests` 带 `toUserId + message`，服务端重复申请的报错原文直接展示。
- mock 目录已删除，`.env.development` 已还原成 `http://127.0.0.1:5000`，`git status` 只剩本轮功能文件。
- 截图通道仍不可用，视觉按 DOM 文本与计算样式核对。

## 未覆盖项

- 「拒绝好友申请」没有独立跑通：当前 mock 数据里已处理的申请不再回到待处理，客户端与「接受」共用同一个 `handle` 分支，只验证了确认文案以外的部分。
- 下拉刷新和触底加载本轮只在动态流与个人主页按既有 `usePagedList` 组合确认了结果，没有逐一模拟触摸事件（H5 触摸模拟不稳定），该路径与 Blog / Forum 完全共用。
- 联系人分组、拉黑列表没有页面。接口已存在但用户端缺少入口，`GET /friends?groupId=` 过滤因此也没用上。

## 待 Core 回复

1. `docs/Social接口对接.md` 与代码不同步。文档写「全部接口需要登录」，实际 `GET /users/{id}/following`、`/followers`、`/follow-stats` 是 `AllowAnonymous`；整块关注/粉丝接口（`POST/DELETE /following/{userId}` 与上面三个查询）在文档里一个字都没有；`SocialUserDto` 的 `isFollowing / isFollowedBy`、`FriendDto`、`FollowUserDto`、`FollowStatsDto` 的字段形状都没有列出；拉黑会同时删除双向关注记录也没有写。本轮客户端是读 `SocialController.cs` / `SocialService.cs` 源码确认契约的，建议把文档补成落地状态。
2. `docs/Space接口对接.md` 缺少响应约定：`posts/save` 与新增评论返回裸 Guid、删除返回 204、评论列表是**平铺一层**且按 `createdAt` 升序（客户端要自己重建树）、点赞返回 `{active,count}`，这些都没有写；9 条 `UserFriendlyException` 文案一条没有列；没有标注哪些接口允许匿名、`pageSize` 上限多少。
3. `GET /api/v1/space/posts/{id}` 不可见时返回裸 `NotFound()`，没有 `problem+json`，客户端只能显示「请求失败（HTTP 404）」。同一语义在新增评论和点赞里是 400 +「动态不存在或无权查看。」。建议详情接口也抛 `UserFriendlyException`（或给 404 带上 problem 体），让三处口径一致，否则用户看不到「这条动态不存在或你没权限」这句话。
4. 缺少「我是否关注了 X」的查询。`SocialUserDto` 里内嵌了 `isFollowing`，但没有任何按用户 ID 查关系的接口，所以个人主页无法放关注按钮。可以在 `GET /users/{id}/follow-stats` 里加 `isFollowedBy/isFollowing`，或者单独给一个 follow-state 接口。客户端不做本地缓存式的猜测。
5. 个人主页需要第三方资料。System 只有 `GET /api/v1/profile` 查自己的资料，没有 `GET /api/v1/profile/{userId}`，所以别人的主页只能靠 `users/batch` 拿到昵称、账号、头像，性别/生日/简介都拿不到。建议给一个只含公开字段的查看接口。
6. `space_post.content` 是 `text` 没有长度上限，而 `space_comment.content` 是 `varchar(1000)`。客户端评论框按 1000 限了，动态正文只能不限。请明确动态正文的实际上限（或写进文档说明就是不限），否则长文动态会在保存时才发现被数据库截断或报错。
7. Social 除 `GET /users` 外所有列表都不分页：好友、收到的/发出的申请、关注、粉丝、分组、拉黑。数据量上去以后一次拉全是风险，建议统一走 `PageResult`。这条不影响当前功能，只影响是否要现在就定协议。
8. 重申前面几条仍未回复的：`GET /api/v1/forum/topics?boardId=` 是否含子版块、`ForumTopicDto` 是否加 `boardName`、`gender` 取值含义、`nickname/bio` 长度上限、用户端草稿列表接口，以及 Storage 一节里「用户端上传如何登记 `bizType`」。

## 后续

- 等 Core Host 能编译运行后，把 Space / Social 从 mock 换成真实联调，重点验证可见性规则在真实 `social_friend` 双行数据下的表现，以及 9 张图上传的中途失败。
- 第三阶段剩 Chat 用户端（私聊 / 群聊 / 聊天室），依赖上面第 1 点里 Chat 接口的文档状态。
