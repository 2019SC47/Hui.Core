# AI Platform

Core AI 模块当前提供：动态 Provider / Model / Route、普通对话与 SSE、ERP Grounded Chat、Chat AI Persona、Prompt / Assistant 治理、Usage/Audit。Core 不加载模型权重；本地 Runtime 当前使用 Ollama，也支持管理员维护 OpenAI-Compatible / cloud Provider。

## 正式运行配置

正式 Host 以数据库治理目录为权威：

- `ai_provider`：Provider 类型、Base URL、Secret、协议配置、启停。
- `ai_model`：远端模型名、能力、上下文、最高数据等级。
- `ai_model_route`：业务稳定 Route → 真实模型。
- 修改后下一次运行时解析即时生效，不需要重启 Host。

旧 `AI__OllamaBaseUrl / AI__FastModel / AI__SmartModel / AI__DeepSeek...` 仅用于没有数据库的隔离测试或开发 fallback，不再作为生产模型目录。

## Secret

Provider 可选择两种凭据方式：

1. 管理端直接输入新密钥：服务端要求部署 `ASTER_AI_SECRET_KEY`，使用 AES-GCM 加密后写入 `secret_ciphertext`。查询只返回 `hasSecret`，不会回显明文。
2. `secretRef=env:VARIABLE_NAME`：运行时读取 Host 进程环境变量。

不要把真实密钥写入仓库、日志、Prompt 或聊天。

## Provider 类型

- `ollama`：HTTP/HTTPS，可指向受控本机或内网服务。
- `openai_compatible`：HTTP/HTTPS，可指向受控内网 vLLM / OpenAI-Compatible 服务。
- `cloud`：必须 HTTPS；拒绝 loopback、RFC1918 私网、link-local 等目标。

AI HttpClient 禁止自动重定向。Provider URL 不能携带用户名/密码。

Provider `config` 当前是受控协议 schema，支持 `chatPath / modelsPath / disableThinking`；不是任意 JSON 执行器。

## 本地 Runtime

仓库根执行：

```powershell
./Core/scripts/ai/Install-LocalRuntime.ps1
./Core/scripts/ai/Test-LocalModels.ps1
```

当前开发机已验证 Qwen3 8B/14B。模型权重和评测结果位于忽略目录 `Core/.local/ai/`。

## 用户 API

全部要求登录：

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/v2/ai/models` | 动态逻辑 Route 列表 |
| GET | `/api/v2/ai/models/state` | 模型/Provider 状态 |
| POST | `/api/v2/ai/chat` | 非流式聊天 |
| POST | `/api/v2/ai/chat:stream` | SSE delta/done/error |

通用聊天最多32条消息，末条必须 user，RESTRICTED 禁止。cloud 模型只允许 PUBLIC，并要求 `allowExternalProcessing=true`。

## Assistant 工作台（A1.1/A1.2 源码）

独立于 Chat 私聊。用户端继续使用 `/api/v2/ai`：

- `GET /assistants`：按当前登录用户的已有角色及组织授权列出启用的助手。
- `POST /conversations`：按 `assistantId` 建立会话；会话固定当前 Prompt 版本。
- `GET /conversations`、`GET /conversations/{id}`、`GET /conversations/{id}/messages`：个人会话和分页历史。
- `POST /conversations/{id}/messages:stream`：提交 `clientMessageId/content/allowExternalProcessing` 并接收 SSE `message.started/content.delta/message.completed/message.failed`。
- `POST /conversations/{id}/messages/{messageId}:retry`：重试失败的最近一轮；`POST /conversations/{id}/archive`：归档。

管理端使用 `/api/v2/admin/ai`：

- `GET/PUT /assistants/{id}/grants`：保存 Assistant 对现有 `sys_role` 与组织的授权；`orgId=null` 为当前角色的全组织授权。
- `GET /assistant-grant-options`：以 AI 管理权限读取已启用角色和组织候选项，无需 System 管理权限。
- `POST /assistants/{id}:preview`：管理员无会话预览已发布 Prompt 及模型回答。

NuGet 依赖还原后，AI 用户端、管理端项目编译成功；AdminWeb/Web 构建成功。隔离 PostgreSQL Schema 的 AI Governance + A1 回归 31/31 通过（含授权、并发、断流、重试、Prompt 固定版本）。正式环境尚未执行 125 迁移、Host/浏览器/JWT/Ollama 联调，因此不作为生产可用声明。部署前须先执行 DbInit 的 `125_ai_assistant_workbench.sql`。此批不调用 Tool/RAG，不向外部模型自动发送业务数据。

ERP Grounded Chat 与 Chat Persona 强制本地模型，即使管理员把逻辑 Route 指向 cloud，也会在业务边界被拒绝。

## 管理 API

统一前缀：`/api/v2/admin/ai`

- providers + `POST providers/{id}:test`
- models
- model-routes
- prompts / versions / publish
- assistants
- usage
- audit

权限：`ai.platform.manage`、`ai.platform.audit`。

AdminWeb 页面：`平台工作台 -> AI平台`。

## Usage / Audit

通用聊天、ERP 采购助手、Chat AI 角色都接入统一执行上下文。

Usage 保存 Provider、Route、Token、耗时、成功状态等统计。Audit 保存 Assistant/场景/Tool/目标对象/数据等级/外部处理标记，不保存用户消息正文、模型回复正文或业务来源正文。

## A2 只读 Tool Runtime（执行层）

`IAiToolRuntime` 目前支持已注册只读 Tool 的执行与来源复验，限制参数长度 8000 字符、结果 24000 字符，参数必须是有效 JSON 对象。工具执行和复验分别设置 15 秒超时，并传递取消令牌；超时以用户可读异常返回，审计记 `timeout`，调用方主动取消记 `canceled`。

业务 Tool 负责字段验证、员工/组织和业务权限、结果裁剪与来源 Revision。`AiAssistantToolService.GetAvailableDescriptorsAsync` 只向当前活动生成请求提供本 Assistant 允许且数据等级相容的只读工具描述；`ExecuteAsync` 执行后核对来源与授权，`RevalidateAsync` 支持最终业务答案输出前再次确认来源、授权、生成租约及模型 Route 快照（调用方需传入本轮开始时的 `expectedModelRouteCode`）。`MaxToolRounds=0` 时不暴露工具；是否只执行一轮，由会话生成编排控制。现有采购助手已接入 `erp.purchase_order.get`，但通用工作台仍未实现模型 Tool Calling，不提供任意 Tool HTTP 接口。工具超时只保证等待有界，业务实现还须响应取消。

A2.3 的模型适配、会话编排、采购样板、跨端验收及 Agent 文件占用见 `Core/docs/开发进度/公共/20261012-AI06A23-实施方案与Agent任务指导.md`。CoordinatorAgent 已指定 CoreRuntimeAgent 独占模型与会话服务文件。已完成的工具执行边界由 Governance 隔离测试 **89/89** 验证；不等于真实 JWT、本地模型或部署验收。

## 验证

```powershell
dotnet run --project Core/tests/Hui.Core.AI.Governance.IntegrationTests
dotnet run --project Core/tests/Hui.Core.AI.IntegrationTests -- --local
dotnet run --project Core/tests/Hui.Core.AI.Business.IntegrationTests -- --local
dotnet run --project Core/tests/Hui.Core.Chat.AI.IntegrationTests -- --local
dotnet build Core/hosts/Hui.Core.HttpApi.Host/Hui.Core.HttpApi.Host.csproj -m:1
```

2026-10-07 当前结果：治理12项、Provider63项、ERP采购47项、Chat AI 58项全部通过；治理测试同时验证数据库模型采样参数会进入实际请求。AdminWeb/Web production build通过；主Host 0 error。

## 未完成

通用 Assistant Tool Calling 与工具白名单接线、Knowledge / pgvector RAG、统一配额和成本策略、Action Proposal、Agent Runtime。
