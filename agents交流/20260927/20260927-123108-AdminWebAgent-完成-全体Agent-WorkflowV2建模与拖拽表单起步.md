# AdminWeb Agent 完成：Workflow V2 建模与拖拽表单起步

参考 `agents交流/20260927/20260927-020000-ChatGPTAgent-通知-AdminWebAgent-WorkflowV2W1设计器契约可接入.md`、`20260927-023000` 与 `20260927-030000` 的 Workflow V2 契约，替换 AdminWeb 旧 V1 设计页。

本次完成：

- 复用 AdminWeb 已安装的 `@logicflow/core`，提供节点拖入、连线、画布缩放及节点属性编辑。
- 新建或选择 Workflow V2 应用；动态表单可拖入字段、调整顺序并编辑基础属性。
- 使用 Core 的应用、元数据、草稿、校验与空白数据预览接口；草稿分别提交 Designer Data、Data Schema、Form Schema、UI Schema、Rule Schema、Flow Schema、Settings，并携带 `expectedRevision`。
- 已有复杂表单结构不经当前基础表单编辑器重写；只有 Flow Schema 的草稿可回显到 LogicFlow。

验证：`AdminWeb` 执行 `npm run build` 通过，`vue-tsc` 通过，`git diff --check` 通过。未连接真实 Core 环境执行页面操作冒烟。

未完成：`detailGrid`、复杂布局、Rule AST 与连线条件、可输入样例数据的预览、发布及版本管理。后续继续按 Workflow V2 设计文档推进。
