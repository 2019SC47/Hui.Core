# AI Platform 开发进度

> 更新：2026-10-15。分层交付和真实联调状态以[任务台账](../../../../docs/全线联动/07-20261015各项目进度与任务派发.md)及[AI 专项任务](../公共/20261012-AI平台与业务接入任务清单.md)为准；下文 10-07 验证是历史记录。
>
> 正式设计：`docs/设计/详细方案/23-AIPlatform详细方案.md`
> 当前治理实施：`docs/设计/详细方案/39-AI平台治理与审计实施方案.md`

## 当前状态

- [x] AI Platform 产品与架构边界设计。
- [x] 本地模型优先、开源模型优先、云 Provider 可选；Core AI Module 与底层 Runtime 分离。
- [x] 本机 Ollama 0.40.0 + Qwen3 8B/14B，完成真实生成和开发机小样本评测。
- [x] Provider / Model / ModelRoute 持久化治理与在线维护。
- [x] Provider 地址、启停、模型映射、逻辑 Route 修改后下一次请求即时读取，无需重启 Host。
- [x] Provider Secret 在线维护：AES-GCM 密文落库，`ASTER_AI_SECRET_KEY` 为部署主密钥；同时支持 env 引用。
- [x] Cloud Provider HTTPS / SSRF 地址边界与禁止自动重定向。
- [x] Prompt / PromptVersion / Assistant 持久化治理；Prompt 发布后旧发布版冻结。
- [x] Usage / Audit 数据库记录和 AdminWeb 查询。
- [x] AdminWeb AI 平台治理页与 `ai.platform.manage / ai.platform.audit` 权限。
- [x] ERP 采购助手首个受控业务接入：服务端事实源 + 本地 Grounded Chat。
- [x] Chat AI 角色：指定账号人设、私聊模型切换、持久任务、租约/重试/取消、AdminWeb/Web 入口。
- [x] ERP / Chat AI 已改为使用动态逻辑 Route，不再硬编码 fast/smart 两个模型。
- [x] 独立 Conversation/Message/Grant 持久化及 Web SSE 工作台已有源码与隔离/脚本交付；目标库迁移和真实角色链待刷新。
- [x] 只读 Tool Runtime 与采购样板已有隔离交付；不是任意业务工具/写动作开放。见 10-13 AI06 A23-04 记录。
- [ ] Knowledge / pgvector RAG。
- [ ] 统一配额、计费与成本治理。
- [ ] Action Proposal / Agent Runtime。

## 当前运行口径

正式 Host 中，数据库 `ai_provider / ai_model / ai_model_route` 是运行时模型目录的权威来源。管理员在后台维护后，运行时下一次解析即读取新配置。

旧配置项 `AI__OllamaBaseUrl / AI__FastModel / AI__SmartModel / AI__DeepSeek...` 只保留给无数据库的隔离测试与开发 fallback，不再作为生产 Provider 治理主路径。

逻辑 Route 例如 `general.fast / general.smart` 只是业务稳定编码，不绑定某个固定厂商或模型。管理员可以让它们指向 Ollama、内网 OpenAI-Compatible/vLLM 等受控模型；业务调用方无需改代码。

外部 `cloud` Provider 仍只允许 PUBLIC 通用自由文本，并要求用户逐次 `allowExternalProcessing=true`。ERP 采购助手和 Chat AI 私聊强制本地，不能因为后台把 Route 指向 cloud 就突破该业务边界。

## 验证

- AI 治理隔离测试：12/12，通过 123 迁移 SQL、JSONB、Secret、SSRF、Route 即时切换、Provider 即时停用、动态 temperature/topP、Usage/Audit。
- AI Provider：63 项，通过本地 Ollama 真生成。
- ERP 采购助手：47 项，通过本地真实 Grounded Chat。
- Chat AI：58 项，通过 qwen3:8b 私聊真生成。
- AdminWeb / Web production build 通过。
- DbInit 项目 0 warning / 0 error。
- 主 Host 全量 build 0 error；现有仓库其他模块仍有 nullable 等既有 warning。

## 后续顺序

1. 完善 A1：真实 JWT/Grant/SSE/撤权与治理体验验收；配额/成本实际限制仍未落地。
2. A2：复验已有只读 Tool Runtime 与采购样板的真实授权/来源/审计，不重复创建通用协议。
3. A3：PostgreSQL + pgvector Knowledge/RAG。
4. A4：ExtJS / AdminWeb / UniAppWork / PartnerPortal Copilot。
5. A5：Action Proposal。
6. Agent Runtime 继续后置。
