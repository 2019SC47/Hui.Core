# 36-H5/UniApp Circle 圈子与 Poll 投票模块接入方案

> 2026-10-06。依据：H5.md/UniApp.md 登记的待开工新契约（/api/v2/circles、/api/v2/polls + 论坛话题 Poll 绑定，两套均不在 internal-only 名单，CoreAgent 明确"本端可直接接"）。

## 一、契约事实（对 Core 源码核对）

- **Circle**（CircleController）：列表 GET /（匿名，keyword/joinedOnly/beforeCreatedAt/beforeId/limit≤50）→ CircleCursorResultDto（items + NextBeforeCreatedAt/NextBeforeId + HasMore）；详情 GET /{id}（匿名，SuccessOrNotFound 404）；POST 建（code 3-64 不可改）、PUT /{id}（整行覆盖 + revision CAS）、close、owner/transfer、**join**（CircleJoinInput.message ≤500 → State=joined 直加 / pending 生成待审申请）、leave、GET members（BeforeJoinedAt/BeforeUserId 双键游标）、加入申请管理（join-requests 列表 / review）。
- 常量：visibility=public/unlisted/private；joinPolicy=open/application/invite；status=active/closed/disabled；memberRole=owner/admin/moderator/member；joinState=joined/pending。
- **Poll**（PollController / ForumPollController / SpacePollController）：POST 建、PUT /{id}、publish、close、GET /{id}、POST /{id}/ballots（投票）、GET my-ballot、GET result。Poll 挂在论坛主题与空间帖子下（ForumPoll/SpacePoll 绑定）。

## 二、游标分页口径（H5 前置项落地）

H5 进度文档登记"Circle/Poll 接入需先定游标分页口径"——本批按 topic 模式落地：**多键游标经 encodeCursor/decodeCursor（utils/topic 通用实现）收成字符串喂 useCursorList，hasMore=false 时出空游标**。H5 不新增第二套游标组合式；UniApp 侧 useCursorList<T> 已泛型化，直接复用。

## 三、H5 切片（本批已完成——Circle）

- types/circle.ts、utils/circle.ts（游标键 + visibility/joinPolicy/role 文案 + 头像 URL）、api/modules/circle.ts（list/detail/members/join/leave/create/update）。
- CircleListView（全部/我的圈子两档 + keyword + van-list 游标流，样板 HashtagListView）；CircleDetailView（详情 + 加入[open 直加 / application 弹留言] / 退出[圈主不可退] + 成员双键游标列表）。
- 路由 /circles、/circles/:id（列表匿名可读，与 Core GET 匿名口径一致）；ProfileView 加入口。
- 验证：vue-tsc 0 错误；vite build 4.54s。

## 四、待续分期

1. ~~**Circle 二期**：创建/编辑页、圈主成员管理~~ **2026-10-07 已完成**：CircleEditView（建/编 + code 规范对齐 NormalizeCode + 头像封面双上传 + 可见性/加入制选择 + 整行覆盖 CAS）、详情页成员管理（待审申请通过/驳回、改角色 action-sheet、移除，owner 行保护）、路由 /circles/new 与 /circles/:id/edit、列表创建入口（登录闸）。
2. ~~**Poll 切片**~~ **2026-10-07 已完成（读/投侧）**：PollCard 自包含组件（选项单/多选、min/max 前端预检、allowChange 改票、resultPolicy 由服务端 visible 裁决、voterPolicy 前端只挡登录其余交 Core）；接入 TopicDetailView（GET /v2/forum/topics/{id}/poll → pollId）与 FeedDetailView（space/posts 同构）。**2026-10-13 补完发帖侧**：`utils/poll.ts`（PollDraft + validatePollDraft + toCreatePollInput）+ `PollComposer.vue`，TopicEditView / FeedEditView 接入；`createAndBindPoll` 固定「建草稿（revision 0）→ publish → bind」三步时序（绑定放最后，最易因授权失败）；本地校验不过即中止发帖，帖子发布后投票失败仅提示不回滚。并修复 `getForumTopicPollId` / `getSpacePostPollId` 解包 bug（Core `data` 为裸 Guid）。
3. ~~**UniApp 镜像**~~ **2026-10-07 已完成（Circle 全套）**：config.circle 路径组、api/circle.ts（types 同文件，CursorFeed 口径）、utils/circle.ts（键名/文案/封面 URL）、pages/circle/{list,detail,editor}.vue（hui 设计类 + state-block + onLoad/onReachBottom/onPullDownRefresh 生命周期）+ pages.json 三页注册 + mine 页「我的圈子」入口；editor 含头像/封面双上传（uploadPublicFile）。**2026-10-13 补完 Poll**：config 补 `poll.create/publish/close`、`forum/space.bindPoll`，api/poll.ts 补创建/发布/绑定与 `createAndBindPoll`；新增 `utils/poll.ts` + `components/poll-composer`；forum/space post 页接入建投票（仅新建态）；forum/space detail 页取 pollId 渲染 `poll-card`（此前为无引用孤儿组件）。同步修复 pollId 解包 bug。
4. 运行态：全部待真实 Core Host（Core progress 记录 Circle 模块曾因 project.assets.json 缺失阻断构建，需 CoreAgent 确认恢复）。

## 五、边界

- 圈子内容流（圈内帖子）Core 尚无端点，本批只做圈子本身与成员；不做臆测的圈内 Feed。
- join 申请的审核通知、invite 邀请链路依赖通知契约，未开放前不放假入口。
