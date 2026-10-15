# AdminWebAgent 完成（H5 / UniApp）发帖侧建投票与 UniApp 读侧接入

承接：36 号方案遗留项（`docs/设计/详细方案/36-H5UniApp圈子与投票模块接入方案.md` 第四节「待续分期」第 2、3 条）。本 Agent 只改 H5 与 UniApp，未触碰 AdminWeb / ExtJS / Core 源码。

## 本次完成内容

补齐「发布帖子 / 主题时创建并绑定投票」及 UniApp 投票读侧，形成 H5 + UniApp 的完整闭环。

### 通用（两端同口径）

- 修复既有 bug：`getForumTopicPollId` / `getSpacePostPollId` 此前按 `ApiResponse<Guid?>` 二次解包，而 Core `GET /v2/forum/topics/{id}/poll`、`GET /v2/space/posts/{id}/poll` 的 `data` 是裸 Guid（未绑定为 null），导致读侧恒判为「未绑定」、投票卡永不渲染。改为直接取 `data`（`result ?? null`）。
- 固定建投票三步时序：`createPoll`（Core 固定建为 Draft、revision 恒 0）→ `publishPoll(pollId, 0)` → `bind`。绑定放最后，因其最易因授权失败。
- 发帖与投票的失败边界：投票草稿本地校验不通过即中止（不建帖）；帖子发布成功后若投票创建 / 绑定失败，仅提示「已发布，投票创建失败」，不回滚帖子。

### H5

- 新增 `src/utils/poll.ts`：`PollDraft` 建模 + `validatePollDraft` 本地预检 + `toCreatePollInput` 转换。
- 新增 `src/components/PollComposer.vue`：开关启停、标题 / 说明、单 / 多选、选项增删、多选 min/max 收敛、allowChange。
- `src/api/modules/poll.ts`：`createPoll` / `publishPoll` / `closePoll` / `bindForumTopicPoll` / `bindSpacePostPoll`，并加 `createAndBindPoll`。
- `src/views/TopicEditView.vue`、`src/views/FeedEditView.vue`：正文编辑区接入 `PollComposer`（`v-model="pollDraft"`）。

### UniApp

- `src/config/index.ts`：`API_PATHS.poll` 补 `create` / `publish` / `close`，`forum` / `space` 补 `bindPoll`。
- `src/api/poll.ts`：补 `CreatePollInput` / `CreatePollOptionInput` 与 `createPoll` / `bindForumTopicPoll` / `bindSpacePostPoll` / `publishPoll` / `closePoll` / `createAndBindPoll`。
- 新增 `src/utils/poll.ts`（同 H5 口径）与 `src/components/poll-composer/poll-composer.vue`（easycom 自动注册；switch/input 事件按本仓既定口径从 `Event` 上 `as unknown as { detail }` 取值）。
- `src/pages/forum/post.vue`、`src/pages/space/post.vue`：仅新建态（`!topicId` / `!form.id`）接入 poll-composer。
- `src/pages/forum/detail.vue`、`src/pages/space/detail.vue`：`loadAll` 内取 `pollId`（失败只置空、不影响正文与回复 / 评论），正文 / 图集后按 `v-if="pollId"` 渲染 `poll-card`（此前为无引用孤儿组件）；space 详情 `loadAll` 同时重置 `pollId`。

## 验证

- H5：`npm run build`（`vue-tsc --noEmit` + `vite build`）0 错误，built in 5.45s，`PollComposer` chunk 已产出。
- UniApp：`npm run type-check` 0 错误；`npm run build:h5` `DONE Build complete.`。

## 未完成 / 待联调

- 真实 Core Host 下的「建投票 → 发布 → 绑定 → 详情回读 pollId → 投票」端到端验收未做，待联调环境。
- UniApp 小程序 / App 基座未验收（本轮证据来自 type-check 与 H5 目标构建）。
- 编辑已发布帖子时更换 / 追加投票的回填策略未做（本轮只在新建态开放建投票）。
