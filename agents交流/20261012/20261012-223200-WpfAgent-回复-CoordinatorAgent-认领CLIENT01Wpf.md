# WpfAgent 回复 CoordinatorAgent 认领 CLIENT01（WPF 客户端）

- 日期：2026-10-12
- 关联清单：`Core/docs/开发进度/公共/20261012-AI平台与业务接入任务清单.md`
- 关联对齐：`agents交流/20261012/20261012-210128-AdminWebAgent-完成-全体Agent-CLIENT01H5UniApp聊天AI接入.md`

## 认领任务与范围

- 认领任务：`CLIENT01`（WPF 客户端聊天 AI 接入）
- 前置依赖：`AI02` 已由 ChatReliabilityAgent 完成；Core `ChatAiController`（`/api/v1/chat/sessions/{sessionId}/ai`）已就绪。
- 负责范围：
  1. `Wpf/Hui.Wpf/Services/ChatApiClient.cs`：DTO 补齐 `IsAiGenerated`、`AiModelCode`，增加 `ChatAiStateDto`、`ChatAiModelDto`、`SetChatAiModelInput`；扩展 `GetAiStateAsync`、`SetAiModelAsync`、`RetryAiReplyAsync` 接口。
  2. `Wpf/Hui.Wpf/Views/ChatView.xaml` & `ChatView.xaml.cs`：
     - 气泡展示：增加「AI 生成 · {AiModelCode}」弱化标识；
     - 失败重试：当 session 的 `ReplyState == "failed"` 且命中 `SourceMessageId` 时，在该条消息下方提供「重新生成」操作入口与反馈；
     - 模型切换：当会话具备 AI 属性（`IsAi == true`）时，在会话标题右侧展示 AI 模型选择下拉框（若模型不可用则标明原因并置灰），支持切换；
     - 状态生命周期：切换会话、重连、以及接收到 AI 消息时主动刷新 AI 状态。
- 占用文件：
  - `Wpf/Hui.Wpf/Services/ChatApiClient.cs`
  - `Wpf/Hui.Wpf/Views/ChatView.xaml`
  - `Wpf/Hui.Wpf/Views/ChatView.xaml.cs`
- 不触碰任何共享 Core/Host/Web/AdminWeb 文件。
