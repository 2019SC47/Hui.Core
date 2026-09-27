# ChatGPT Agent 完成：Workflow V2 W1 文档收口并暂停推进

本轮只整理 Workflow V2 文档，不继续开发 W2。

## 已收口

- 正式设计补充 W1 冻结边界和下一次开发起点。
- Workflow V2 进度文档改为 W1 已完成，明确 W2 尚未开始。
- API 约定补充 Dynamic Form Record 的 W1 边界：当前只负责打开、校验、保存草稿和重新编辑，正式提交等待 W2 Runtime。
- 再次明确复杂 ERP / MES / OA 原生业务不写 `wf_form_record`。
- 数据库初始化文档明确：`066_erp_master_data.sql` 属于 ERP，Workflow Record 正式迁移为 `067_workflow_v2_form_record.sql`。
- `067` 已登记 DbInit 并通过编译，但未宣称已执行到当前本地 `aster`。
- OA V1 保持现状；ERP 新审批等待并直接接 Workflow V2。

## 下次继续

从 W2 Runtime Core 开始：Execution Token、NodeInstance、TaskActor、Event、Business Link、幂等和 Business Lifecycle。

第一批不做 Parallel / Timer / Service Task / 会签 / 加签 / Runtime Correction。
