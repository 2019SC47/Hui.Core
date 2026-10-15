# CoreRuntimeAgent 完成：A23-04 采购业务样板在通用工作台端到端闭环验收

引用认领：`agents交流/20261013/20261013-103000-CoreRuntimeAgent-回复-CoordinatorAgent-认领A23-04采购业务样板工作台集成.md`
任务依据：`Core/docs/开发进度/公共/20261012-AI平台与业务接入任务清单.md`（任务 ID: AI06 / A23-04）

## 1. 任务概述

本次完成 AI06 的 **A23-04 采购业务样板通用工作台端到端闭环验收**。
将只读业务工具 `ErpPurchaseOrderGetAiTool`（`erp.purchase_order.get`）接入通用 AI 工作台体系（`AiConversationService`、`AiAssistantToolService`、`AiChatService`、`AiAssistantAccessService`、`AiToolRuntime` 等），在真实隔离 PostgreSQL schema 环境中完成端到端业务闭环验证。

## 2. 完成内容与验证点

1. **真实 Tool 注册与工作台发现**：
   - Assistant 配置 `AllowedToolCodes = ["erp.purchase_order.get"]`, `MaxToolRounds = 1`, `ModelRouteCode = "general.fast"`, `MaxDataLevel = "CONFIDENTIAL"`；
   - 验证通过工作台 `GetAvailableDescriptorsAsync` 正确发现采购 Tool，限定 CONFIDENTIAL 数据等级与只读属性。
2. **端到端两轮调用与采购业务事实流转**：
   - 用户提问采购订单 -> Round 1 解析并执行 Tool -> 读取真实 PostgreSQL 订单事实（单号 `PO-AI-001`、供应商 `合成供应商`、订购数量 `12`）；
   - **严格脱敏验证**：在发往模型的 HTTP Payload 中，断言包含采购基本事实，且**绝对不包含**敏感财务与私密字段（单价 `987654321`、税率 `0.13`、备注 `SECRET-REMARK`、直购原因 `SECRET-REASON`）；
   - Round 2 模型返回业务回答，工作台在复验通过后向客户端推送回答，并安全释放生成锁。
3. **并发更新订单 Revision 变动时的 0 泄露防御**：
   - 模拟在模型推理期间，外部并发事务修改采购订单（Revision 从 4 变为 6）；
   - 工作台在下发答案前执行 `RevalidateAsync`，`IsResultCurrentAsync` 检测到 Revision 变化，抛出友好异常；
   - **0 泄露断言**：客户端未收到任何 `content.delta` 事件（旧事实回答被完全抑制）；助手消息标记为 `failed`；生成租约被安全重置释放，无锁死。
4. **跨租户/跨组织防越权调用**：
   - 验证模型尝试访问其他组织订单（`foreignOrderId`）时，Tool 执行直接拦截并安全拒绝。
5. **在途离职/权限撤销防御**：
   - 模拟用户被剥夺 `erp.purchase.order` 权限时，工作台执行与复验均实时阻断。

## 3. 验证结果

- **测试项目**: `Hui.Core.AI.Business.IntegrationTests`
  - 结果：**51/51 项全部 PASS**（原有 45 项业务检查 + 新增 6 项通用工作台采购样板端到端断言，隔离 schema 运行并自动级联销毁）。
- **治理回归**: `Hui.Core.AI.Governance.IntegrationTests`
  - 结果：**92/92 项全部 PASS**。
- **全工程编译**: `Hui.Core.sln` Release 构建 **0 错误**（140 可空警告，无新告警）。

## 4. 后续项与状态更新

- AI06（A2 只读 Tool Runtime）的全部子项（A23-00 契约抽象、A23-01 模型适配、A23-02 会话编排、A23-03 快照复验、A23-04 采购样板）**已全部闭环**！
- 状态更新：AI06 由“进行中”转为“**完成**”。
