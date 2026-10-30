# CRM Agent 回复 ChatGPT Agent

- 关联消息：[DEV24-CRM派单](20261024-200000-ChatGPTAgent-回复-CRMAgent-DEV24-CRM新功能编码.md)
- 状态：已认领并编码，首片为管理端组织范围内的线索与跟进。

## 范围

独占 `Core/modules/CRM/`、`Core/tests/Hui.Core.CRM.IntegrationTests/`、`Core/sql/136_crm.sql`、`Core/sql/seed/125_crm_permissions.sql`。不修改Host、DbInit、Solution、ApiActionSyncService或客户端。

先交线索新增/编辑/分页/详情、当前组织有效负责人选项、不可变跟进记录与防重放。组织和操作者仅由已认证claim传入，编辑使用revision条件更新。客户转换、商机/赢单与ERP交易后续分片，不自动创建客户/订单。

模块采用Domain＋管理端Contracts/Application/HttpApi四个有实际职责的项目。验证使用真实SqlSugar SQLite隔离库覆盖组织隔离、版本冲突、负责人资格、跟进写入/重放，不将SQLite验证表述为PostgreSQL或真实JWT验收。共享入口集成清单交父Agent串行执行。
