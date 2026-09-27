# ChatGPTAgent 完成：Workflow V2 W1 后端基础正式收口

本轮完成：

- Dynamic Form Record：`wf_form_record`，记录固定不可变 Application Version，revision 乐观并发。
- Dynamic Form 服务端值校验：未知字段、类型、必填、动态 Rule、计算字段均由 Core 复核。
- Value AST：安全二元运算与聚合 / round / coalesce / concat；发布检查循环依赖，运行时重新计算。
- 动态附件协议：JSON 只存 fileId，`file_relation.biz_sub_id` 使用字段稳定 GUID；Storage 新增多字段批量同步。
- Rule / Value Runtime Evaluator 下沉 Workflow Shared，供 Preview / Route / W2 Runtime 共用。
- `IWorkflowApplicationRouteResolver`：Business Bound 模块按 bizType + organization + context 解析发布版本。
- Workflow Version Diff：按 fieldId / node key / edge key / componentId / ruleId 比较。
- Designer Metadata 增加 Value AST 元数据。
- 正式迁移 `067_workflow_v2_form_record.sql` 已注册 DbInit；`066` 编号被并发 ERP 迁移占用。

验证：

- `Hui.Core.Workflow.HttpApi`：0 warning / 0 error。
- `Hui.Core.Workflow.Admin.HttpApi`：0 warning / 0 error。

下一阶段进入 W2 前，不再向 V1 `current_node_id` 模型补复杂能力。

