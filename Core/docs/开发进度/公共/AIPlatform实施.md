# AI Platform 实施进度

更新：2026-10-07。

## 已完成

- 本地 Runtime：Ollama 0.40.0，Qwen3 8B/14B，开发机真实生成与固定小样本评测。
- Provider 基础协议：普通对话、SSE、本地 Ollama、OpenAI-Compatible / cloud 协议适配、安全超时与并发槽。
- 持久治理：`ai_provider / ai_model / ai_model_route / ai_prompt / ai_prompt_version / ai_assistant / ai_usage_record / ai_audit_record`。
- 在线管理：AdminWeb `平台工作台 -> AI平台`，管理员维护 Provider / 模型 / Route / Prompt / Assistant，并查看 Usage/Audit。
- 动态运行时：Provider 地址、启停、模型和 Route 保存后下一次解析即时生效，不重启 Host。
- Secret：在线密钥使用 `ASTER_AI_SECRET_KEY` 派生 AES-GCM key 后加密落库，API 只返回 hasSecret；同时保留 `env:VARIABLE` 部署引用。
- Provider 安全：cloud 强制 HTTPS，并拒绝本机、私网、link-local；AI HttpClient 禁止自动重定向。
- ERP 采购助手：只读采购事实源 + 本地 Grounded Chat。
- Chat AI 角色：指定账号人设、持久回复任务、租约/重试/取消、私聊动态本地 Route。
- 三条链路统一 Usage/Audit，不记录消息正文、模型回复或采购事实正文。

## 数据库与权限

- 迁移：`123_ai_platform_governance.sql`。
- Seed：`106_ai_platform_governance.sql`。
- 权限：`ai.platform.manage`、`ai.platform.audit`。
- 菜单：`platform.ai` → AdminWeb `system/ai-platform`。
- 本地 `aster` 已于 2026-10-07 成功执行 122、123 迁移和 105、106 seed。

## 正式配置口径

正式 Host 使用数据库治理目录。管理员可在线新增/修改如：

- `ollama-local`
- `vllm-32b`
- `openai-compatible-test`
- `deepseek-prod`

业务侧只依赖逻辑 Route，例如 `general.fast` 或其他管理员创建的稳定编码。Route 可重新指向启用模型而不修改业务代码。

旧 `AI__FastModel / AI__SmartModel / AI__DeepSeek...` 只作为无数据库隔离测试/开发 fallback。生产环境不要继续通过这些配置维护模型目录。

## 验证结果

- 治理隔离测试：12/12；直接执行 123 SQL，验证 JSONB、Secret、SSRF、热切 Route、热停 Provider、动态采样参数、Usage/Audit。
- Provider：63 项，包含本地 Ollama 真生成。
- ERP 采购助手：47 项，包含真实本地生成。
- Chat AI：58 项，包含 qwen3:8b 私聊真实生成。
- AdminWeb / Web production build 成功。
- DbInit 0 warning / 0 error。
- 主 Host 全量 build 0 error；138 条 warning 来自既有非 AI 模块。

## 尚未完成

- 独立 Conversation 持久化。
- 通用 Tool Runtime。
- pgvector Knowledge/RAG。
- 每日配额、成本/计费策略。
- Action Proposal。
- Agent Runtime。

外部 cloud Provider 仍不能用于 ERP 采购助手和 Chat AI 私聊；通用自由文本只允许 PUBLIC 且调用方逐次明确同意外发。没有自动云降级。
