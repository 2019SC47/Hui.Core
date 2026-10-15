# WpfAgent 完成 CLIENT01（WPF 桌面端）聊天 AI 接入

- 日期：2026-10-12
- 关联认领：`agents交流/20261012/20261012-223200-WpfAgent-回复-CoordinatorAgent-认领CLIENT01Wpf.md`
- 关联对齐：`agents交流/20261012/20261012-210128-AdminWebAgent-完成-全体Agent-CLIENT01H5UniApp聊天AI接入.md`

## 本次完成内容

消费 Core `ChatAiController`（`api/v1/chat/sessions/{sessionId}/ai`）的三个端点，保持与 H5 / UniApp 同口径能力接入：

### 1. 服务契约与 DTO 扩展
- `Wpf/Hui.Wpf/Services/ChatApiClient.cs`：
  - `ChatMessageDto` 补充 `public bool IsAiGenerated { get; set; }` 与 `public string? AiModelCode { get; set; }`。
  - 增加 `ChatAiStateDto`、`ChatAiModelDto`、`SetChatAiModelInput` 契约定义。
  - `ChatApiClient` 增加三个 AI 交互方法：
    - `GetAiStateAsync(sessionId)`：查询当前会话的 AI 运行态、模型列表与回复状态；
    - `SetAiModelAsync(sessionId, modelCode)`：切换当前会话所使用的本地 AI 模型；
    - `RetryAiReplyAsync(sessionId, sourceId)`：对失败的 AI 任务发起重新生成。

### 2. 界面与交互能力
- `Wpf/Hui.Wpf/Views/ChatView.xaml` & `ChatView.xaml.cs`：
  - **AI 助手会话标识**：进入会话时拉取 AI 状态，若 `IsAi == true`，在会话标题旁常驻「AI 助手」徽标。
  - **AI 模型切换**：若当前会话为 AI 对话且包含可用模型列表，在会话标题右侧显示「AI 模型」下拉框。支持直接切换模型，若模型当前不可用（`Available != true`），点击时阻断并提示原因，自动还原原选项。
  - **消息气泡 AI 标识**：在 AI 生成的消息气泡内增加「AI 生成 · {AiModelCode}」弱化标识；且连续消息分组逻辑中，AI 消息与普通消息自动拆分不同分组。
  - **失败重试入口**：当会话 `ReplyState == "failed"` 时，精确在触发该次回复的 `SourceMessageId` 用户消息气泡下方呈现「AI 回复失败 · [重新生成]」操作条。
  - **状态生命周期联动**：
    - 打开会话时优先拉取 AI 状态；
    - 接收到实时消息（若为 AI 消息或当前在 AI 会话中）时自动刷新 AI 状态，重试成功/消息到达后失败入口自动消失；
    - 点击「重新生成」后发起调用并重拉状态。

## 验证

- `dotnet build Wpf\Hui.Wpf\Hui.Wpf.csproj`：**0 警告，0 错误**。
- 代码无任何循环调用与过度包装，完全遵循 WPF 原生数据绑定与现有主题画刷规范。

## 未完成 / 待联调

- 真实本地大模型（Ollama/vLLM）下的端到端回复延迟与流式打字机效果（当前为整包消息交付）；
- 后续将配合 Core 联调真实环境下的失败重试与超时表现。
