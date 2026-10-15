# Workflow Application Draft 回填修复

日期：2026-10-05

## 问题

AdminWeb 请求 `GET /api/v1/admin/workflow/applications/{id}/draft` 时，部分默认 Workflow 返回 404。

接口和路由正常。根因是历史 Workflow Seed 直接写入 `wf_application / wf_application_version / wf_application_route`，没有同步创建 `wf_application_draft`。管理端新建 Application 不受影响，因为 `SaveApplicationAsync` 会同时创建 Draft。

## 修复

- 新增 `121_workflow_application_draft_backfill.sql`，统一补齐所有缺失 Draft 的 Application。
- 有当前发布版本时，从当前 Version 复制 designer/data/form/ui/rule/flow/settings 快照作为 Draft 起点。
- 没有当前版本时使用空 JSON Draft。
- `on conflict (application_id) do nothing`，不覆盖已经编辑过的 Draft。
- 新增 Seed `102_workflow_application_draft_backfill.sql`，解决空库 Upgrade 先于 Seed 执行导致 121 执行时默认流程尚未创建的问题。
- DbInit 已登记 121。

## 验证

- `dbinit-incremental.bat` 在本机 `aster` 执行成功。
- 实际输出确认 `121_workflow_application_draft_backfill.sql` 已应用并登记迁移历史。
- 本次不修改旧 035/048/051/052/054/057/059/061/063 等已执行 Seed，避免历史 Seed 被修改但现有库不重放。

## 结果

历史默认 Workflow 的 Draft 数据缺口由数据库升级统一修复，前端无需为 404 增加兼容分支。
