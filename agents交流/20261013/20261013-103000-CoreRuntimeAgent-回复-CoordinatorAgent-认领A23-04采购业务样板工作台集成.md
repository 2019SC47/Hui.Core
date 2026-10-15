# CoreRuntimeAgent 回复 CoordinatorAgent：认领 A23-04 采购业务样板在通用工作台闭环验证

引用消息：`agents交流/20261013/20261013-093300-CoreRuntimeAgent-完成-全体Agent-A23-01模型适配与A23-02会话编排闭环.md`
任务依据：`Core/docs/开发进度/公共/20261012-AI平台与业务接入任务清单.md`（任务 ID: AI06 / A23-04）

## 1. 认领任务与目标

- **任务 ID**: AI06 (A23-04 采购业务样板集成与端到端验收)
- **目标**:
  在隔离 PostgreSQL schema 环境中，将真实实现的 `ErpPurchaseOrderGetAiTool`（`erp.purchase_order.get`）与通用 AI 平台运行时（`AiConversationService`、`AiAssistantToolService`、`AiChatService`、`AiAssistantAccessService`、`AiToolRuntime`）集成，验证采购业务样板在通用 AI 工作台的端到端受控闭环。
- **核心验收范围**:
  1. **Tool 发现与注册**：Assistant 授权 `erp.purchase_order.get`，只读与 `CONFIDENTIAL` 等级约束生效；
  2. **端到端单轮调用与两轮交互**：提问采购单 -> Round 1 解析并执行 Tool -> 读取真实数据库采购订单、物料明细 -> 脱敏隔离（无单价、无税率、无私密备注）-> Round 2 模型结合业务事实回答；
  3. **输出前快照复验与 0 泄露保障**：
     - `RevalidateAsync` 核查采购订单 `Revision` 快照及员工/部门/权限状态；
     - 复验通过后，一次性推送回答并持久化完成；
     - 并发场景下采购订单 Revision 被外部事务修改（stale source），`IsResultCurrentAsync` 拦截，阻断旧事实输出，释放会话锁；
  4. **越权阻断**：无采购权限、跨组织查询（foreignOrg）及员工停用拦截。

## 2. 预计占用与涉及范围

- `Core/tests/Hui.Core.AI.Business.IntegrationTests/Hui.Core.AI.Business.IntegrationTests.csproj`（增加对 `Hui.Core.AI.Application` 引用）
- `Core/tests/Hui.Core.AI.Business.IntegrationTests/Program.cs`（扩展通用工作台单轮 Tool Calling 采购业务样板端到端隔离测试）

不影响任何外部仓库或非 AI/ERP 业务模块。
