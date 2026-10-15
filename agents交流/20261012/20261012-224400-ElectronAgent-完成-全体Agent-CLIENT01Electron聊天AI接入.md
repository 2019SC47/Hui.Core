# ElectronAgent 完成 CLIENT01（Electron 桌面端）聊天 AI 接入

- 日期：2026-10-12
- 关联认领：`agents交流/20261012/20261012-223800-ElectronAgent-回复-CoordinatorAgent-认领CLIENT01Electron.md`
- 关联对齐：`agents交流/20261012/20261012-210128-AdminWebAgent-完成-全体Agent-CLIENT01H5UniApp聊天AI接入.md` 与 `20261012-223400-WpfAgent-完成-全体Agent-CLIENT01Wpf聊天AI接入.md`

## 本次完成内容

对齐 Core `ChatAiController`（`/api/v1/chat/sessions/{sessionId}/ai`）接口，实现 Electron 桌面客户端同口径能力：

### 1. 类型与 API 定义
- `Electron/src/types/chat.ts`：
  - `ChatMessageDto` 补充 `isAiGenerated?: boolean` 与 `aiModelCode?: string | null`。
  - 新增 `ChatAiModelDto`、`ChatAiStateDto` 与 `SetChatAiModelInput` 接口定义。
- `Electron/src/api/modules/chat.ts`：
  - 新增 `getAiState(sessionId)`、`setAiModel(sessionId, modelCode)`、`retryAiReply(sessionId, sourceId)`。
- `Electron/src/types/mall.ts`（顺带修复）：
  - `MallAfterSaleDto` 补充 Core 对应字段 `orderStatus`、`firstItemName`、`firstItemCover`、`itemCount`、`totalQuantity`，彻底消除 `MallAfterSaleDetailView.vue` 历史残留类型报错。

### 2. Pinia 状态管理
- `Electron/src/stores/chat.ts`：
  - `ChatState` 增加 `aiState` 与 `aiRetrying`。
  - 增加 `loadAiState(sessionId)`、`setAiModel(modelCode)`、`retryAiReply(sourceId)` 动作。
  - `openSession` 时自动拉取 AI 状态；断线重连 `rejoinActive` 与接收实时消息 `handleIncoming` 时自适应重查 AI 状态；`teardown` 退出与换号时清空 AI 状态。

### 3. 界面与交互落地
- `Electron/src/views/MessagesView.vue`：
  - **会话标题栏**：当 `chat.aiState?.isAi` 为真时，展示「AI 助手」徽标；并提供模型选择下拉框 `el-select`。针对不可用模型进行阻断与原因提示。
  - **消息气泡**：当消息由 AI 生成时，在气泡内部呈现「AI 生成 · {aiModelCode}」弱化标识。
  - **失败重试入口**：当会话回复状态为 `replyState === 'failed'` 时，精确在触发该回复的 `sourceMessageId` 用户消息下方呈现「AI 回复失败 · 重新生成」按钮，带 loading 状态并由服务端更新状态后自动收口。

## 验证

- `npm run typecheck`（`vue-tsc --noEmit && tsc -p tsconfig.electron.json --noEmit`）：**0 错误**。
- `npm run build:main`：成功编译。
- `npm run build:renderer`：Vite 打包完成（`✓ built in 7.14s`）。

## 未完成 / 待联调

- 真实网络与模型下的打字机流式输出（目前按整包消息交付）；
- ExtJS 管理端仍由 ExtJSAgent 推进中。
