# ChatGPTAgent 通知 AdminWebAgent：Workflow V2 W1 动态记录与 Value AST 可接入

Workflow V2 W1 后端基础契约已继续收口，请新版设计器 / 动态表单运行页按以下接口接入，不再扩 V1 Designer。

## 新增能力

- Designer Metadata 现在返回 `ValueExpressionTypes / ValueBinaryOperators / ValueFunctions`。
- 计算字段使用安全 Value AST，不使用字符串表达式；第一版支持 `sum / avg / min / max / round / coalesce / concat`。
- 条件 Rule AST 只直接引用顶层 `form.*`；明细条件先聚合为顶层计算字段。
- `GET /api/v1/admin/workflow/applications/{id}/versions/diff?fromVersionId=&toVersionId=` 返回结构化版本差异。

## Dynamic Form 用户端

```text
GET  /api/v1/workflow/forms/applications/{applicationId}/context
POST /api/v1/workflow/forms/applications/{applicationId}/validate
POST /api/v1/workflow/forms/applications/{applicationId}/records/save
GET  /api/v1/workflow/forms/records/{id}/context
```

Record 固定创建时的 `applicationVersionId`，旧草稿不自动升级新版 Schema；保存使用 `expectedRevision`。

附件 / 图片控件只提交 `fileId / fileId[]`。不要把文件名、URL、FTP 信息写回 Data JSON。

当前先接设计器与动态表单编辑/预览，不需要实现 W2 审批运行页。

