# AI Platform 完整方案设计完成

时间：2026-10-03

## 完成内容

- 新增 `docs/设计/详细方案/23-AIPlatform详细方案.md`。
- AI Platform 定位为 PEMS 统一 AI 能力层，不拥有 ERP/OA/MES 等业务事实。
- 默认本地模型、开源模型优先；云模型仅作为受数据等级约束的可选 Provider。
- Core AI 模块负责 Assistant、Prompt、Conversation、Tool、RAG、权限、Usage/Audit。
- 底层推理通过 Ollama/vLLM 等 Runtime 提供，Core 不直接加载模型权重。
- 第一阶段推荐实测 7B/8B 与 14B，不从零训练基础模型。
- Tool 必须走源业务 Use Case 和实时权限，不提供通用 SQL/URL/动态脚本 Tool。
- 第一阶段写能力采用 Action Proposal + 人工确认 + 正式业务 Command。
- RAG 第一阶段采用 PostgreSQL + pgvector，Knowledge 检索必须带源业务权限。
- Agent Runtime、AIRuntime、AIWorker 均按真实需求后置。

## 首批建议

A0 本地模型实验 → A1 AI Core → A2 ERP Tool Calling → A3 Knowledge/RAG → A4 多端 Copilot。

## 状态

本轮仅完成设计与文档收口，没有创建 AI 模块、数据库表、Runtime 或模型部署。
