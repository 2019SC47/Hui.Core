# AI Platform 开发进度

> 更新：2026-10-03。
>
> 正式设计：`docs/设计/详细方案/23-AIPlatform详细方案.md`

## 当前状态

- [x] 完成 AI Platform 产品与架构边界设计。
- [x] 确定本地模型优先、开源模型优先、云 Provider 可选的原则。
- [x] 确定 Core AI Module 与底层模型 Runtime 分离。
- [x] 设计 Provider / Model / Route / Prompt / Assistant / Tool / Conversation / Usage / Audit。
- [x] 设计 RAG、Knowledge、Embedding 版本与权限过滤。
- [x] 设计 Tool 权限、数据等级、Action Proposal 和后续 Agent Runtime。
- [x] 设计 Ollama 开发环境与 vLLM/OpenAI-Compatible 服务器扩展方向。
- [x] 设计首批 ERP/OA/Partner/School Assistant 与验收场景。
- [ ] 尚未创建 Core AI 模块。
- [ ] 尚未引入 pgvector。
- [ ] 尚未部署 Ollama/vLLM 或下载模型。
- [ ] 尚未确定第一版 7B/8B、14B 实测模型。
- [ ] 尚未建立 AdminWeb AI 管理页面。
- [ ] 尚未接入业务 Tool 或 RAG。

## 第一批实施顺序

1. A0：本地模型实验，实测 7B/8B 与 14B。
2. A1：Core AI Provider/Model/Assistant/Prompt/Conversation/SSE/Usage。
3. A2：Tool Runtime + ERP 采购助手。
4. A3：PostgreSQL + pgvector Knowledge/RAG。
5. A4：ExtJS/AdminWeb/UniAppWork/PartnerPortal Copilot 接入。
6. A5：Action Proposal；Agent Runtime 后置。

## 当前结论

AI Platform 当前处于 **Design Complete / Implementation Not Started**。

不得因为已完成详细方案而把模型、Tool、RAG 或 Agent 标记为已实现。
