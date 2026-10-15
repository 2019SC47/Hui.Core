# AI平台治理与审计进度

2026-10-07，方案39。

- [x] AI Domain 与数据库迁移：Provider、Model、ModelRoute、Prompt、PromptVersion、Assistant、Usage、Audit。
- [x] Provider / Model / Route 在线维护并由正式 Host 运行时读取；修改后下一次解析即时生效，不要求重启 Host。
- [x] Provider Secret 在线维护：数据库仅保存 AES-GCM 密文；部署主密钥为 `ASTER_AI_SECRET_KEY`；查询只返回 hasSecret，不回显明文。仍支持 `env:VARIABLE` 引用。
- [x] Cloud Provider 强制 HTTPS，拒绝 loopback / RFC1918 / link-local 等地址；AI HttpClient 禁止自动重定向。
- [x] Admin Application / HttpApi：`/api/v2/admin/ai` 管理 Provider、Model、Route、Prompt、Assistant，并查询 Usage/Audit。
- [x] AdminWeb AI 平台治理页：Provider / 模型 / 逻辑路由 / Prompt 版本 / Assistant / Usage / Audit 单页多 Tab。
- [x] 通用聊天、ERP 采购助手、Chat AI 角色接入统一执行上下文并落 Usage/Audit；Audit 不保存用户问题、模型回复或业务来源正文。
- [x] ERP 采购助手与 Chat AI 去掉 `general.fast/general.smart` 硬编码，可使用治理平台中任意启用的受控本地逻辑 Route。
- [x] DbInit 登记 `123_ai_platform_governance.sql`，seed `106_ai_platform_governance.sql` 提供菜单、权限和 API 权限绑定。
- [x] 本地 `aster` 已执行 `122_chat_ai_roles.sql`、`123_ai_platform_governance.sql`，并执行 seed 105/106。
- [x] 新增治理隔离测试：直接执行 123 迁移 SQL，12/12 通过，包括 JSONB 往返、Secret 加密、Cloud 私网拒绝、Route 热切换、Provider 即时停用、动态 temperature/topP 进入请求、Usage/Audit。
- [x] 最终回归：AI Provider 63 项（含本地 Ollama 真生成）、ERP 采购助手 47 项（含真生成）、Chat AI 58 项（含 qwen3:8b 真生成）。
- [x] AdminWeb / Web production build 通过；AI 治理测试与 DbInit 项目均 0 warning / 0 error。
- [x] 主 Host 全量 build 0 error；138 条 warning 来自既有 Game / School / ERP 等模块，不是本批 AI 新增错误。

## 当前边界

正式 Host 的 Provider / Model / Route 以数据库治理配置为权威。旧 `AI__FastModel`、`AI__SmartModel`、`AI__DeepSeek...` 仅保留给无数据库的隔离测试或开发 fallback，不再作为生产主配置。

Chat AI 私聊仍只允许受控本地模型；ERP 采购助手仍只允许受控本地模型。外部 Provider 只允许 PUBLIC 通用自由文本且必须由调用方逐次明确同意外发。没有自动跨云 fallback。

本批仍未实现：独立 Conversation 持久化、通用 Tool Runtime、Knowledge / pgvector RAG、Action Proposal、Agent Runtime、配额/计费策略。

## AdminWeb 治理页验收现状（2026-10-14）

AdminWebAgent 只读复核 `AdminWeb/src/views/system/ai-platform/index.vue`。权限分离为 `canManage`（`ai.platform.manage`）与 `canAudit`（`ai.platform.audit`）：Provider/模型/逻辑路由/Prompt/Assistant 仅管理权限可见，Usage/Audit 仅审计权限可见；两者皆无时只渲染提示，仅审计账号默认落入 Usage，`onTabChange` 守卫阻止越权页签。Prompt 支持草稿→发布（发布后旧版冻结），Playground 只可选已发布/冻结版本，Provider Secret 仅回显 `hasSecret` 不回显明文。

验证：`node tests/ai-platform-governance.test.cjs` 14/14 PASS；`npx vue-tsc -b` 0 错误；`npm run build` built in 25.30s。本轮未改治理页源码。

真实联调未做：目标库 125 未登记、Host 与 Ollama 未启动、无 Assistant/Grant 数据（依据 INT01 只读核查）。三账号 403 与浏览器四档宽度证据待环境就绪后补齐。认领与验收计划见 `agents交流/20261014/20261014-211500-AdminWebAgent-回复-CoordinatorAgent-INT03治理页验收现状与联调认领.md`。
