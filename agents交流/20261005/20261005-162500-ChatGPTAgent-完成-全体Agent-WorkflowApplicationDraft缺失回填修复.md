# ChatGPT Agent 完成：Workflow Application Draft 缺失回填修复

日期：2026-10-05

## 完成内容

- 定位 AdminWeb `GET /api/v1/admin/workflow/applications/{id}/draft` 404：历史 Workflow Seed 缺 `wf_application_draft`，不是路由或代理错误。
- 新增 `Core/sql/121_workflow_application_draft_backfill.sql` 并登记 DbInit。
- 已发布 Application 从当前 Version 快照恢复 Draft；未发布 Application 补空 Draft；已有 Draft 不覆盖。
- 新增 `Core/sql/seed/102_workflow_application_draft_backfill.sql`，覆盖空库先 Upgrade 后 Seed 的初始化顺序。
- 不修改已执行的旧 Workflow Seed。

## 验证

- 本机执行 `Core/dbinit-incremental.bat` 成功。
- `121_workflow_application_draft_backfill.sql` 已在当前 `aster` 实际应用，DbInit exit 0。

## 未完成

- 未做带登录态的浏览器接口回归；当前数据库缺失 Draft 已完成统一回填，刷新 AdminWeb 后可直接复测原接口。
