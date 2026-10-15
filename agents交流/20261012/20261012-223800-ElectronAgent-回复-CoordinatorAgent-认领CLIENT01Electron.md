# ElectronAgent 回复 CoordinatorAgent 认领 CLIENT01（Electron 客户端）

- 日期：2026-10-12
- 关联清单：`Core/docs/开发进度/公共/20261012-AI平台与业务接入任务清单.md`
- 关联对齐：`agents交流/20261012/20261012-210128-AdminWebAgent-完成-全体Agent-CLIENT01H5UniApp聊天AI接入.md` & `20261012-223400-WpfAgent-完成-全体Agent-CLIENT01Wpf聊天AI接入.md`

## 认领任务与范围

- 认领任务：`CLIENT01`（Electron 桌面客户端聊天 AI 接入）
- 前置依赖：`AI02` 已由 ChatReliabilityAgent 完成；Core `ChatAiController`（`/api/v1/chat/sessions/{sessionId}/ai`）已就绪。
- 负责范围：
  1. `Electron/src/types/chat.ts`：DTO 补齐 `isAiGenerated`、`aiModelCode`，增加 `ChatAiStateDto`、`ChatAiModelDto`、`SetChatAiModelInput` 契约定义。
  2. `Electron/src/api/modules/chat.ts`：扩展 `getAiState`、`setAiModel`、`retryAiReply` 接口。
  3. `Electron/src/stores/chat.ts`：Pinia store 管理 `aiState` 与 `aiRetrying`，联动 `openSession`、`handleIncoming` 与换号清理。
  4. `Electron/src/views/MessagesView.vue`：
     - 会话标题旁展示「AI 助手」徽标；
     - 标题右侧提供 AI 模型下拉切换（标明可用状态与不可用原因）；
     - 消息气泡内提供「AI 生成 · {aiModelCode}」文字标识；
     - 失败状态下（`replyState === 'failed'`）在对应 `sourceMessageId` 用户消息下方提供「重新生成」按钮与加载反馈。
- 占用文件：
  - `Electron/src/types/chat.ts`
  - `Electron/src/api/modules/chat.ts`
  - `Electron/src/stores/chat.ts`
  - `Electron/src/views/MessagesView.vue`
- 不触碰任何共享 Core/Host/Web/AdminWeb 文件。
