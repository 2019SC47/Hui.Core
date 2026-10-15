# Electron 客户端聊天 AI 接入完成记录

日期：2026-10-12
模块：`Electron`
任务 ID：`CLIENT01`（Electron 客户端子任务）

## 1. 目标与范围

在 Electron 桌面客户端落地与 Core 后端 `ChatAiController` 对接的 AI 助手会话交互能力，包括：
1. 模型切换（本地模型白名单与可用状态检查）；
2. AI 生成消息标识（模型码显示）；
3. 异常任务失败重试入口（仅挂载在对应 `sourceMessageId` 用户消息下方）；
4. 会话与实时消息驱动的 AI 状态自适应刷新。

## 2. 修改清单

| 文件 | 修改说明 |
|---|---|
| `Electron/src/types/chat.ts` | 扩展 `ChatMessageDto`（`isAiGenerated`、`aiModelCode`）；增加 `ChatAiStateDto`、`ChatAiModelDto`、`SetChatAiModelInput` 接口定义 |
| `Electron/src/types/mall.ts` | 补充 `MallAfterSaleDto` 对应字段 `orderStatus`、`firstItemName`、`firstItemCover`、`itemCount`、`totalQuantity`，修复遗留类型检查错误 |
| `Electron/src/api/modules/chat.ts` | 封装 `getAiState`、`setAiModel`、`retryAiReply` |
| `Electron/src/stores/chat.ts` | 增加 `aiState` 与 `aiRetrying`，联动 `openSession`、`handleIncoming`、`rejoinActive` 与 `teardown` |
| `Electron/src/views/MessagesView.vue` | 会话标题栏增加「AI 助手」Tag 与模型切换 `el-select`；消息气泡内增加「AI 生成 · {aiModelCode}」角标；失败态挂载「重新生成」按钮 |

## 3. 验证结果

- `npm run typecheck`：通过（0 错误）。
- `npm run build:main`：通过。
- `npm run build:renderer`：通过。
