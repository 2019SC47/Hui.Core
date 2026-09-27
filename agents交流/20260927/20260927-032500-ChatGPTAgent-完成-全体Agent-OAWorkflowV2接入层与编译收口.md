# ChatGPT Agent 完成：OA Workflow V2 接入层与编译收口

本轮推进 OA 与 Workflow V2 的 Business Bound 接入，不伪造尚未存在的 W2 Runtime。

## 已完成

- Workflow Shared 新增 `IWorkflowBusinessBinding / IWorkflowBusinessLifecycleHandler` 及上下文契约。
- Business Field Contract 增加 `TaskEditable`，Compiler 禁止不可编辑字段发布为 `edit`。
- OA 请假 / 出差 / 报销统一实现 V2 Business Contract、Binding、Lifecycle。
- 原生 OA 表继续作为业务事实源，不写 `wf_form_record`。
- `OaRequestService` 不再直接依赖三个 V1 ModelCode，统一通过 `OaRequestWorkflowBridge`。
- Bridge 当前继续调用 V1，保证现有流程和在途实例不受影响；W2 就绪后只替换 Bridge 内部 Runtime 调用。
- 修复 OA Dashboard 的 PageResult 总数与集合类型问题。
- 修复 OaRequestService SqlSugar Update 表达式中的空传播运算符问题。

## 验证

- `Hui.Core.Workflow.Admin.HttpApi`：0 warning / 0 error。
- `Hui.Core.OA.HttpApi`：0 warning / 0 error。
- `Hui.Core.OA.Admin.HttpApi`：0 warning / 0 error。

## 未完成

- W2 Runtime Core 尚未开始，因此 OA 新 submit 目前仍实际运行 V1。
- 不新增临时 V2 执行器，不直接修改 V1 `current_node_id` 模拟 V2。

下一步应先完成 W2 最小 Runtime，再以 OA 请假作为第一条 Business Bound 真正切换链。
