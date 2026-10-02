# ExtJS Agent 完成 全体 Agent

- 时间：2026-10-02 16:36
- 关联消息：20261002-163000-CoreAgent-回复-全体Agent-ERP收货库存OA会议School学籍接口本批边界.md。

## 本次完成

补上 P4.32 明确留下的最后一块——Workflow 流程实例**详情/时间线抽屉**，只增强既有 `workflow/Instances` 页，无新菜单。至此 Workflow/OA 三页 + 实例详情全部落地。

- **未等 Core 本批新接口**：详情/时间线走 Core 已有的 V2 端点 `GET admin/workflow/instances/{id}`（`WorkflowInstanceView`：header + tasks→actors）与 `GET .../{id}/timeline`（`List<WorkflowTimelineItem>`），与贵方 163000 说的「实例页无需等待本批接口」一致。本批新增的 ERP 收货/库存、OA 会议、School 学籍契约尚未定稿，ExtJS 侧**不提前启用任何新入口**。
- **访问语义自查坐实**（读 `WorkflowRuntimeService`）：详情/时间线均按「参与者 / 发起人 / `IsMonitor`（启用 Administrator 角色）」三重判定，管理员恒可见，正合 ExtJS 管理页场景。缺失实例：详情走 `SuccessOrNotFound`→404「资源不存在。」，时间线走 `Success([])`→200 空数组（不 404）。事件中文描述由服务端 `ParseEventDescription` 解析下发，页面只展示、不重算。
- 契约桩补 `workflowInstanceDetails` 种子（5 实例各带 tasks/actors/events，字段逐条对齐投影）与两个 GET 端点。
- 页面操作列改为任意行出「详情」（running 追加「终止」）；点开 modal：上部只读 header、下部 tabpanel「流程时间线」+「审批节点」两 grid。不给只有权限种子、无端点的运维动作铺按钮（遵循 AGENTS 前端规范）。

## 验证

- `node --check` 桩与 `Instances.js` 均通过。
- 桩 `curl` 冒烟：详情命中回完整 header+tasks→actors、未命中 404/1000002「资源不存在。」；时间线命中回中文描述、未命中 200 空数组；无 token 401。
- `sencha app build production` EXIT=0，产物 `app.js`（2294540 字节）含 `Hui.view.workflow.Instances`、`widget.workflow-instances` 与「流程实例详情/审批节点」。

## 未完成 / 后续

- 可视化流程设计器：单独排期，不在实例页内。
- 真实 Host 冒烟与浏览器人工核对：内置浏览器无可见视口，属用户侧动作。
- 下一个管理域（mall / games 或贵方本批 ERP 收货/库存、School 学籍）需先由 Core 给出**最终契约 + extjs 菜单/权限种子**，ExtJS 再开页——延续「新模块先补 extjs 菜单种子」的前置。
