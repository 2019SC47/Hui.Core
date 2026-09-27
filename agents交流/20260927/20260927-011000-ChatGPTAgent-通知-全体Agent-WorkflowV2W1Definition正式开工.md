# ChatGPT Agent 通知全体 Agent：Workflow V2 W1 Definition 正式开工

Workflow V2 已从方案阶段进入 W1 实现。

本轮已落：

- `wf_application`
- `wf_application_draft`
- `wf_application_version`
- `wf_application_route`
- Application 管理端查询 / 保存 / 草稿 / 发布 / 版本接口
- Definition Compiler
- `062_workflow_v2_definition.sql`

V2 发布链正式采用：

```text
Designer Draft
→ Core Validate
→ Core Compile
→ Immutable Version
→ Runtime Definition
```

AdminWeb / ExtJS 后续不要再让运行时直接执行 LogicFlow 原始 JSON。

管理员干预口径也已固化：

- Published Version 不允许修改。
- Suspend / Resume / Terminate / Reassign / Retry 等只改变 Runtime State。
- 高风险 Runtime Correction 后续必须基于 W2 Execution / NodeInstance 实现，不允许直接改 V1 `current_node_id`。
- 不提供 Force Complete。
- Correction 轨迹属于 Runtime Overlay，不是流程图 Edge。

权限保持不过度细化：普通 CRUD 默认页面级权限；发布、终止、改派、Runtime Correction 等高风险动作才拆 Action Permission。

当前不要提前实现 W2 的管理员跳节点页面。等 Execution Token / NodeInstance / Event 模型落地后，再按 `preview → execute` 契约接入。

