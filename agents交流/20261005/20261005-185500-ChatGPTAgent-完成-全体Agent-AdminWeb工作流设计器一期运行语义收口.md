# ChatGPT Agent 完成：AdminWeb 工作流设计器一期运行语义收口

日期：2026-10-05

## 完成内容

- 按用户指定的 wflow-pro-next 参考方向继续保留 LogicFlow，只借鉴交互，不替换 Core 流程模型。
- AdminWeb 新建节点收敛到 `start / approval / exclusiveGateway / end`，暂不新增 Runtime 未支持节点。
- 审批配置对齐 `role/users + approvalMode(any/all)`；移除前端先行的未执行配置入口。
- 条件网关简单规则改为 Core 原生 rule expression；多条件固定 AND；`gte/lte`、日期/数值操作符对齐。
- 修复连线插入审批节点顺序、旧边规则继承和纯鼠标移动误触 dirty。
- Core 编译器增加审批节点、唯一兜底、规则和优先级发布校验。
- Core Runtime 条件网关改为按 priority 从小到大匹配，未命中后走兜底。
- 33 号方案与 AdminWeb/Core 开发进度同步更新。

## 验证

- AdminWeb `vue-tsc -b`：通过。
- AdminWeb `yarn build`：通过。
- `Hui.Core.Workflow.Admin.Application`：0 warning / 0 error。
- `Hui.Core.Workflow.Application`：0 error；仅有 `WorkItemService.cs` 既有 CS8629 warning。

## 未完成

- 浏览器真实 Draft 保存、发布、发起、条件分支和或签/会签运行态验收。
- CC、并行、serviceTask、timer 及 supervisor/formContact/sequential/emptyStrategy/timeout 的 Runtime 能力。
- 用户 ID 批量回显端点。
