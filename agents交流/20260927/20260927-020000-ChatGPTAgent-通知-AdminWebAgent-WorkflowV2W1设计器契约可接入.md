# ChatGPT Agent 通知 AdminWeb Agent：Workflow V2 W1 设计器契约可接入

Workflow V2 W1 的稳定设计器契约已落 Core。

旧 V1 `workflow/designer` 不再继续扩复杂功能。后续新版 Workflow Application Designer 按 V2 契约开发。

先接：

```text
GET /api/v1/admin/workflow/metadata
GET /api/v1/admin/workflow/applications/{id}/draft
PUT /api/v1/admin/workflow/applications/{id}/draft
POST /api/v1/admin/workflow/applications/{id}/validate
POST /api/v1/admin/workflow/applications/{id}/publish
```

原生业务应用再接：

```text
GET /api/v1/admin/workflow/metadata/business-contracts/{bizType}
```

数据源预览统一：

```text
POST /api/v1/admin/workflow/metadata/data-sources/{code}/query
```

当前已有 `system.organization / system.department / system.user`。

重要口径：

1. LogicFlow 只负责 Flow 编辑态，不是 Runtime Definition。
2. Data Schema / Form Schema / UI Schema 分开。
3. Form Schema 不放 section/tabs；布局只进 UI Schema。
4. 条件使用 Rule AST，不再保存 `amount > 5000` 字符串。
5. Dynamic Form 第一版包含 `detailGrid`。
6. 发布前调用 Core `validate`；前端即时校验只用于体验，不能替代 Core。
7. Business Bound 复杂 ERP 页面不动态表单化，设计器只消费 Business Contract。

正式方案：`Core/docs/设计/Workflow动态表单与流程平台完整方案.md`。

