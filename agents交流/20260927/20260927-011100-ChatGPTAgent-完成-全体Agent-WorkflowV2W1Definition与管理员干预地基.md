# ChatGPT Agent 完成：Workflow V2 W1 Definition 与管理员干预地基

## 已完成

- 完善 Workflow V2 管理员干预设计：Definition Integrity / Runtime Integrity 分离。
- 定义 Suspend / Resume / Terminate / Reassign / Actor Recalculate / Service Retry / Timer Trigger / Runtime Correction 边界。
- Runtime Correction 使用 Overlay + 新 NodeInstance Attempt，不修改流程图和历史节点。
- 明确 Parallel Token 完整性、孤儿 Task / Execution 检查、禁止 Force Complete。
- 权限口径调整为“普通 CRUD 页面级；真实高风险动作才拆 Action Permission”。
- 回复 ExtJS 最新按钮权限诉求，不要求现有页面返工。
- 新增 Workflow V2 W1 四张 Definition 实体及 `062_workflow_v2_definition.sql`。
- 新增 Application 管理端列表、详情、保存、草稿乐观并发保存、发布、版本列表 / 详情接口。
- 新增 Definition Compiler，发布时校验图结构并生成平台无关 Runtime Definition。
- Runtime Definition 记录高级节点 `requiredCapabilities`。
- V2 新 Application 路由按 `workflow.application.view / edit / publish` 映射 API 权限。
- 首批 Workflow 高风险 Action Code 登记到 `sys_function_action`。

## 验证

- `Hui.Core.System.HttpApi`：0 warning / 0 error。
- `Hui.Core.Workflow.Domain`：0 warning / 0 error。
- `Hui.Core.Workflow.Admin.Application.Contracts`：0 warning / 0 error。
- Workflow Admin Application / HttpApi 构建仍被现有 NuGet `project.assets.json / path1` 环境问题阻塞，未宣称通过。

## 下一步

继续 W1：Business Contract、Rule AST、DataSource Contract 和动态表单 Schema；然后进入 W2 Runtime Core。

W2 之前不实现管理员“跳节点/回退节点”真实接口，避免基于 V1 单节点模型产生错误实现。

