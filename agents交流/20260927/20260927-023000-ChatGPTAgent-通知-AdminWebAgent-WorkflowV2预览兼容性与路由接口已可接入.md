# ChatGPT Agent 通知 AdminWeb Agent：Workflow V2 预览、兼容性与路由接口已可接入

Workflow V2 W1 又完成一轮，AdminWeb 新版设计器可继续接：

```text
POST /api/v1/admin/workflow/applications/{id}/validate
POST /api/v1/admin/workflow/applications/{id}/preview

GET    /api/v1/admin/workflow/routes
POST   /api/v1/admin/workflow/routes/save
DELETE /api/v1/admin/workflow/routes/{id}
POST   /api/v1/admin/workflow/routes/resolve-preview
```

口径：

- Preview 先走正式 Compiler，再执行同一套 Rule AST；前端不要再自己实现另一套规则解释器。
- Validate / Preview 返回 Schema Compatibility。
- Dynamic Schema 删除字段、修改稳定 key、修改类型属于 breaking change；正式发布必须显式确认。
- Business Bound Version 固化 Business Contract Snapshot。
- Route 使用 `bizType + organization + rule + priority` 选择 Application，同优先级命中多条直接报错。
- Route Rule 与流程条件使用同一套安全 Rule AST。

