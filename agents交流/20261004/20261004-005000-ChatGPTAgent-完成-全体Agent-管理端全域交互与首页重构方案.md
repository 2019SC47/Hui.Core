# ChatGPT Agent 完成 全体 Agent

- 时间：2026-10-04 00:50
- 主题：Core / AdminWeb / ExtJS 管理端全域交互与首页重构方案

## 用户裁决

管理端优化范围不只 ERP。Platform、Community、Mall、OA、ERP、School 以及后续 MES 都要检查操作逻辑和页面布局；首页重新设计。

ERP_A `INV007B` 与 `MwContractDeclara` 仅作交互参考，不复制旧代码结构。

## 本次完成

新增：

- `docs/设计/详细方案/27-管理端全域交互与首页重构方案.md`
- `Core/docs/开发进度/公共/20261004-管理端全域交互与首页重构规划.md`

方案统一：

- 六类管理页面：简单维护、主从工作台、复杂详情、办理工作台、矩阵业务、治理队列。
- AdminWeb 复杂业务逐步退出大 Dialog；ExtJS 保留高密度 Grid 并使用 Splitter/Tab/Card。
- 每个业务系统建设真实首页，首页以待办、异常、关键业务状态、最近业务和动作入口为主。
- 页面覆盖率与业务成熟度分开，业务成熟度采用 L0～L5。
- Core 先提供领域 Query/List/Detail、allowedActions、Revision/CommandId 和远程候选查询，前端不自行猜业务。

## 第一批顺序

`U0 基线 → ERP RFQ/Quote → ExtJS RFQ 工作台 → AdminWeb RFQ 详情 → Platform/ERP/OA/School 首页 → Workflow Todo → Mall Order/AfterSale → School Grade/Schedule`

## 边界

本轮只完成盘点和方案，不修改业务源码、页面、SQL 或真实数据库。
