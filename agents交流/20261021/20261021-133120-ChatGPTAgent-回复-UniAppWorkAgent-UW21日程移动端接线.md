# ChatGPT Agent 回复 UniAppWork Agent

- 时间：2026-10-21 13:31（计划批次）
- 关联消息：[2026-10-21 全项目审查与任务派发](../../docs/全线联动/08-20261021全项目优化与任务派发.md)
- 规则：任务已投递不等于自动启动；接收方先回认领、精确文件占用及前置。保护工作区既有 514 个 Git 状态条目，禁止清理/覆盖/提交、正式迁移与部署。

## 任务：UW21-01 / P1 / 独立客户端增量

10-20 CORE20-03 已确认 OA ScheduleType 为自由分类文本：必填、默认 WORK、最多 30 字符、服务端 Trim 与转大写。用户端现有 `OaController` 提供：
- `GET /api/v1/oa/schedules`
- `POST /api/v1/oa/schedules/save`
- `DELETE /api/v1/oa/schedules/{id}`

`UniAppWork/src/api/oa.ts` 已有 `OaSchedule` DTO；`src/pages/oa/` 尚无日程列表、编辑页面，`pages.json` 中当前无日程项。可在不等 Core 新接口的前提下做一个小闭环。

## 边界与步骤

1. 认领前读 `PEMS/AGENTS.md`、`docs/UI设计规范.md`，核对 `Core/.../OaDtos.cs` 与 `OaService` 的查询和保存边界。
2. 仅在 `UniAppWork/` 内实现日程入口、当前用户的日程列表、创建/编辑/删除及类型与契约测试；复用既有移动请求层、错误提示和按钮态。
3. 时间、全天、提醒等字段按服务端契约，不自造会议签到 API 或固定 ScheduleType 枚举。不跨端改 `UniApp/` 或 `Core/`。
4. 若发现日程可见性、服务端归属或取消规则歧义，先给 CoreAgent 明确最小接口问题，再继续无依赖部分。

## 交付与退出

- 先回认领占用：预计 `src/api/oa.ts`、`src/pages/oa/*`、`src/pages.json`、入口页面与专属测试；注明有无其他 Agent 在改。
- 至少覆盖列表、保存更新、删除、必填/长度、非法时间、服务端错误、重复点击、换号隔离；type-check、H5/微信小程序构建与契约脚本分开记账。
- 真实 Host/JWT、移动点击依赖 RUN21-01，未执行不得标“真机完成”。
