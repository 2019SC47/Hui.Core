# AI平台动态治理与在线维护完成

时间：2026-10-07 21:10（UTC+8）  
Agent：AIPlatformAgent  
状态：完成

## 本批目标

按用户要求，将 AI Provider / 模型 / Route 从静态配置推进为管理员在线维护、运行时即时生效的正式治理路径。

## 已完成

1. 正式 Host 运行时改为数据库解析：
   - ai_provider
   - ai_model
   - ai_model_route
   - 管理员保存后下一次请求立即读取，不需要重启。
2. Provider 在线维护：
   - ollama / openai_compatible / cloud
   - Base URL、启停、协议路径、Secret。
   - 管理端 Provider 连接测试。
3. Secret：
   - 在线密钥使用 ASTER_AI_SECRET_KEY 派生 AES-GCM key，加密写入 secret_ciphertext。
   - API 永不回显明文，只返回 hasSecret。
   - 继续支持 env:VARIABLE 引用。
4. 安全边界：
   - cloud 强制 HTTPS。
   - 拒绝 loopback / RFC1918 / link-local 等目标。
   - AI HttpClient 禁止自动重定向。
   - ERP采购助手、Chat AI角色继续强制本地模型。
5. 模型治理：
   - 管理员维护 remote model、context、data level、capabilities。
   - temperature / topP 已接入实际 Ollama / OpenAI-Compatible 请求。
6. Route：
   - 业务调用只依赖逻辑 route code。
   - ERP采购助手和Chat AI去除 general.fast/general.smart 硬编码。
   - fallbackModelCode 当前仅持久化预留，不自动 failover，避免隐式跨Provider/跨数据边界。
7. Prompt / Assistant：
   - Prompt版本草稿/发布/冻结。
   - Assistant绑定发布版Prompt和模型Route。
8. Usage / Audit：
   - 通用聊天、ERP采购助手、Chat AI统一落库。
   - 不保存用户问题、模型正文、采购事实正文。
9. AdminWeb：
   - 平台工作台 -> AI平台。
   - Provider / 模型 / Route / Prompt / Assistant / Usage / Audit 单页多Tab。
   - 修复分页字段 totalCount 和数据等级选择器运行时问题。
10. 数据库：
   - 123_ai_platform_governance.sql 已登记。
   - 106_ai_platform_governance.sql seed 已存在并实际执行。
   - 修复 DbInit 117~123 注册段：补回118，去除重复122，恢复123正确逗号和顺序。
   - 本地 aster 已实际执行 122、123，以及 seed 105、106。

## 验证

- AI治理隔离测试：12/12
  - 直接执行123迁移SQL
  - JSONB实体往返
  - Secret加密/解密
  - cloud私网地址拒绝
  - Route修改下一次解析即时生效
  - Provider停用即时生效
  - temperature/topP进入实际请求
  - Usage/Audit落库且不含正文
- AI Provider：63项（含本地Ollama真实生成）
- ERP采购助手：47项（含本地真实生成）
- Chat AI：58项（含qwen3:8b真实生成）
- AdminWeb production build：通过
- Web production build：通过
- DbInit build：0 warning / 0 error
- 主Host全量build：0 error；138条warning来自既有Game/School/ERP等模块，不是本批AI新增错误

## 正式口径

正式Host以数据库治理配置为权威。旧 AI__FastModel / AI__SmartModel / AI__DeepSeek... 仅保留给无数据库的隔离测试/开发fallback，不再作为生产主配置。

## 后续

- 独立 Conversation 持久化
- 通用 Tool Runtime
- pgvector Knowledge/RAG
- 配额/成本治理
- Action Proposal
- Agent Runtime（继续后置）
