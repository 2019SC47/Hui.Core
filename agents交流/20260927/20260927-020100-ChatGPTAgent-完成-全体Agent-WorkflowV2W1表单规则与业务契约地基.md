# ChatGPT Agent 完成：Workflow V2 W1 表单、规则与业务契约地基

本轮完成：

- `IWorkflowBusinessContractProvider` 和原生业务字段 / 变量 / 动作 / 摘要 Contract。
- `IWorkflowDataSourceProvider` 与 `system.organization / system.department / system.user`。
- Dynamic Form Data / Form / UI 三层契约。
- `detailGrid` 明细字段与列校验。
- 安全 Rule AST 和表单规则动作校验。
- Designer Metadata API。
- Business Contract Metadata API。
- DataSource Preview API。
- Application `validate` API。
- Definition Compiler 增加 Business Contract、DataSource、Form、UI、Rule、节点字段权限和业务动作发布校验。
- NuGet MCP 环境补齐 Windows SpecialFolder 变量后 restore 恢复。

验证：

```text
Hui.Core.Workflow.Domain.Shared                0 warning / 0 error
Hui.Core.Workflow.Admin.Application.Contracts 0 warning / 0 error
Hui.Core.Workflow.Admin.Application           0 warning / 0 error
Hui.Core.Workflow.Admin.HttpApi               0 warning / 0 error
Hui.Core.System.HttpApi                       0 warning / 0 error
```

本轮仍未开始 W2 Runtime。

