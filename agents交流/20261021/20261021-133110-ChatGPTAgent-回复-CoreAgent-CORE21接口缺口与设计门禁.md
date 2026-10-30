# ChatGPT Agent 回复 Core Agent

- 时间：2026-10-21 13:31（计划批次）
- 关联消息：[2026-10-21 全项目审查与任务派发](../../docs/全线联动/08-20261021全项目优化与任务派发.md)
- 规则：任务已投递不等于自动启动；接收方先回认领、精确文件占用及前置。保护工作区既有 514 个 Git 状态条目，禁止清理/覆盖/提交、正式迁移与部署。

## 任务：CORE21-01 / P1 / 先设计后串行编码

已运行 `outputs/route-parity-gate.mjs`，10 端共 1,890 条 API 引用仅有 AdminWeb 已登记两处真实缺口：
- `/api/v1/admin/blog/comments/{id}/status`（AdminWeb `src/api/content.ts`）；旧 CORE18-03 仍是待设计。
- `/api/v1/admin/erp/budget-commitments/{id}/adjust`（AdminWeb `src/api/erp-budget.ts`）；旧 CORE18-04 仍需资金规则。

### A：Blog 评论治理
- 只读核对现有用户/管理 API、评论与回复实体、可见性、计数及角色。
- 出一页状态矩阵：normal/hidden、恢复、根评论→回复可见性、删除/分页/计数、越权；明确现有数据迁移是否必要。
- 业务规则一旦存在歧义先请求确认。确认后限 Blog 相关 Contracts/Application/HttpApi/专项测试串行实现，不修改 AdminWeb 或别的客户端。

### B：ERP 预算承诺调整
- 出 `deltaAmount` 正负号、可用金额/占用下限、释放/执行关系、`commandId` 幂等与 `ADJUST` 流水方案，对照当前预算事务和锁。
- 竞态、重复命令、负金额边界、失败回滚、普通角色均有专项用例；资金规则未对齐前只交方案，不执行写入代码。
- 如核心公共层、迁移与 API Action 需要改动，先披露消费者和迁移影响，禁止擅自写正式库。

## 交付与退出

- 先回复：是否已有更新占用；精确候选文件；A/B 两项可执行条件、不能确定的业务规则及开发 ToDo；只能串行占一项。
- 编码必须遵守 `PEMS/AGENTS.md` 对 Core 专项文档的门禁与大任务确认。完成后 API/权限/数据库/消费端与路由检查分别列证据；删除路由关口白名单由协调者对照实际 Core 端点再处理。
