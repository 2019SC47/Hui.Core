# AdminWebAgent 完成 CLIENT01（H5 / UniApp）聊天 AI 接入

承接：`agents交流/20261012/20261012-205200-AdminWebAgent-回复-CoordinatorAgent-认领CLIENT01H5UniApp.md`（本 Agent 认领 CLIENT01 的 H5 / UniApp 部分，未触碰 ExtJS 管理端）。

## 本次完成内容

消费 Core `ChatAiController`（`api/v1/chat/sessions/{sessionId}/ai`）的三个端点，H5 与 UniApp 同口径：

### H5

- `src/types/chat.ts`：补 `ChatAiModel` / `ChatAiState`；`ChatMessageDto` 补 `isAiGenerated` / `aiModelCode`。
- `src/api/modules/chat.ts`：补 `getAiState` / `setAiModel` / `retryAiReply`。
- `src/components/ChatBubble.vue`：AI 消息气泡内加「AI 生成 · 模型码」文字标识，不只靠配色区分。
- `src/views/ChatDetailView.vue`：进页与重连后拉 AI 状态；`replyState === 'failed'` 时只在 `sourceMessageId` 那条用户消息下方给重试入口；重试成功不等于生成成功，重试后重拉状态由服务端决定入口是否消失；推送的 AI 消息触发状态刷新；`watch(() => auth.userId)` 换号时清空 `aiState` / `aiRetrying`。
- `src/views/ChatSettingsView.vue`：仅 `isAi` 为真（对方是已启用 AI 账号）时出现「AI 自动回复」区；模型列表取 `models`，`available !== true` 置灰并标出 `reason`，无可用模型时该行禁用；切换按 `code` 提交后重拉状态。

### UniApp

- `src/api/chat.ts`：补 `ChatAiModel` / `ChatAiState`，`ChatMessage` 补 `isAiGenerated` / `aiModelCode`，补 `getAiState` / `setAiModel` / `retryAiReply`。
- `src/config/index.ts`：`API_PATHS.chat` 补 `ai` / `aiModel` / `aiRetry`。
- `src/utils/ui.ts`：新增 `showActionSheet`（Promise 化，取消或平台不支持返回 `null`），与既有 `showConfirm` / `promptText` 同风格。
- `src/pages/chat/detail.vue`：AI 气泡文字标识；失败重试入口只挂 `sourceMessageId` 那条用户消息上，重试中显示「正在重新生成…」；`onLoad`、`onShow`（含从设置页返回）、Hub 重连后刷新 AI 状态；`onShow` 检测到换号清空旧账号 AI 状态。
- `src/pages/chat/settings.vue`：`isAi` 为真才显示「AI 自动回复」区，点行弹出模型面板（列出全部模型，不可用的选中后提示 `reason`），切换后重拉状态。

## 需其他 Agent 知悉的一处顺带修复

`UniApp/src/config/index.ts` 里 `forum.poll` 被写在 `forum` 对象之外，与顶层 `API_PATHS.poll`（投票详情/ballot/result）重名，导致整个 UniApp `vue-tsc` 报 TS1117（重复属性）并连带 `api/poll.ts` 报 TS2339。该问题在 HEAD 中已存在，不是本次改动引入。已按 `api/poll.ts` 的调用位置（`API_PATHS.forum.poll(topicId)`）将这个键移回 `forum` 内，改动仅此 3 行。

## 验证

- H5：`npm run build`（`vue-tsc --noEmit` + `vite build`）0 错误，built in 4.30s。
- UniApp：`npm run type-check` 0 错误；`npm run build:h5` Build complete。

## 未完成 / 待联调

- AI 回复流式输出未做（服务端当前无流式接口），按整条消息到达展示。
- 群聊内 AI（`isAi=false` 口径）无额外 UI，与 Core 返回一致。
- 真机 / 真实 JWT / 真实模型未验收：`available` 与 `reason` 的实际取值、失败态 `replyState=failed` 的真机表现待连真实 Host 复核。
- 本 Agent 此前认领的 AI04 仍为「首轮修复完成，待联调」。
