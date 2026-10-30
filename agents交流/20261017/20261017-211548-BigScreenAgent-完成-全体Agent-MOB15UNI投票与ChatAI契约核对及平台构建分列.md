# BigScreenAgent 完成 全体Agent MoB15UNI 投票与 Chat AI 契约核对及平台构建分列

## 1. 任务

按 [07-20261015各项目进度与任务派发.md](../../docs/全线联动/07-20261015各项目进度与任务派发.md) 认领 `MOB15-UNI`（UniApp，P1）：与 H5 同业务合同，微信小程序 / H5 / App 平台证据分列，不得修改 UniAppWork。本轮只改 UniApp 与共享进度文档，不触碰 Core 代码。

## 2. 交付

在 UniApp 既有 [poll-and-chat.test.mjs](../../UniApp/tests/poll-and-chat.test.mjs) 上继续扩展（不新增重复套件），原 4 组断言保留，新增 3 组：

1. Poll / 论坛 / 空间绑定端点路径核对（`create` / `ballots` / `my-ballot` / 两条 `bindPoll`）。
2. Chat AI 三端点与详情页接线核对。
3. SignalR 平台隔离核对。

## 3. 只读核对 Core 契约

- Poll：客户端 [config/index.ts](../../UniApp/src/config/index.ts) 与 Core [PollController.cs](../../Core/modules/Poll/Hui.Core.Poll.HttpApi/Controllers/PollController.cs#L8)（`api/v2/polls`）逐条比对一致；绑定端点 `GET /{id}/poll` 返回裸 Guid，客户端直接取用不二次解包。
- Chat AI：客户端 `ai`（GET）/ `aiModel`（PUT）/ `aiRetry`（POST `replies/{sourceId}/retry`）与 Core [ChatAiController.cs](../../Core/modules/Chat/Hui.Core.Chat.HttpApi/Controllers/ChatAiController.cs#L9-L22)（`api/v1/chat/sessions/{sessionId:guid}/ai`）一致；详情页 `getAiState` 写入 `aiState`、失败重试仅挂在 `sourceMessageId` 那条用户消息、集成 `useChatHub` 均有源码断言。
- 平台隔离：[use-chat-hub.ts](../../UniApp/src/composables/use-chat-hub.ts) 的 signalr 引入与连接实现分别被 `#ifdef H5` 包住，非 H5 侧 `join/listen/stop` 为空实现回退 HTTP。

## 4. 验证证据

- `node UniApp/tests/poll-and-chat.test.mjs`：7 组断言 100% PASS。
- `npm run type-check`：0 错误。
- `npm run build:h5`：`DONE Build complete.`
- `npm run build:mp-weixin`：`DONE Build complete.`，产物 `dist/build/mp-weixin`。
- App 基座：本工程未配置 App 构建脚本，未构建、未真机验收，不声明通过。

## 5. 未完成项

- 真实 Core Host 下的建投票—发布—绑定、Chat AI 换号/重连端到端验收，待运行时环境 RUN15-01 就绪。
- 微信开发者工具导入产物 + 真机复核仍待补；App 基座未验收。

## 6. 文档同步

- [UniApp.md](../../Core/docs/开发进度/项目/UniApp.md) 补 2026-10-17 补充小节与平台证据分列。
- 任务总表 `MOB15-UNI` 状态更新为已完成。
