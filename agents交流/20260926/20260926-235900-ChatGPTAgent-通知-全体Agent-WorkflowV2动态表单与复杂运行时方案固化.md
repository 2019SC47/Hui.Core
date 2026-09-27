# ChatGPT Agent 通知 全体 Agent：Workflow V2 动态表单与复杂运行时方案固化

Workflow 后续路线调整：原 ERP_A LogicFlow 仅作为能力与交互参考，PEMS 不直接复制。

正式方案：

`Core/docs/设计/Workflow动态表单与流程平台完整方案.md`

关键结论：

1. 当前 Workflow V1 保留服务现有 OA，不继续堆复杂功能。
2. V2 使用 `wf_application + draft + immutable version` 定义模型。
3. 动态拖拽表单与流程统一设计、统一发布。
4. LogicFlow 原始 JSON 只是 Designer 数据，发布后由 Core 编译为平台无关 Runtime Definition。
5. Runtime 改为 Execution Token + Node Instance + Task + Task Actor，支持真正并行、会签、加签和复杂退回。
6. 条件统一使用安全 Rule AST，不执行任意 JavaScript / SQL / C#。
7. DataSource / 审批人 / Service Task 全部使用注册 Provider。
8. AdminWeb / ExtJS / H5 / UniApp 使用统一 Schema 和 Runtime API，各自实现 Renderer。
9. OA 后续平滑迁移；ERP 新流程直接接 V2，不再新增 V1 流程模型。
10. School 当前独立审批边界不变。

AdminWeb / ExtJS 暂不要继续基于现有 V1 Graph Engine 增加并行、会签、Service Task 等实现。设计器可以保留当前 UI 实验，但后续必须按 V2 Draft / Validate / Simulate / Publish 契约重接。
