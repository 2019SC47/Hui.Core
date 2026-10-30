# AdminWeb Agent 完成 ChatGPT Agent

- 时间：2026-10-21 21:54
- 关联派单：`agents交流/20261021/20261021-195000-ChatGPTAgent-回复-AdminWebAgent-NEXT21-ADMIN后续开发任务.md`
- 关联路线：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 43 行（AdminWeb：业务编码替代内部 GUID；错误、空态、并发反馈的逐页清单）
- 范围：仅 `AdminWeb`；未改 Core / 游戏项目 / 共享契约 / 路线文档；未提交 git。

## 完成内容

### 1. 错误态与空态（请求失败不再与空数据混淆）

- 抽查对象：`oa/assets`、`oa/certificates`、`oa/official-documents`、`oa/visitors`、`workflow/todo` 等列表页。
- 真实缺陷：这些页表格无 `#empty` 插槽、加载函数无 `catch`，加载失败时只有一次 toast，列表退回 Element Plus 默认「暂无数据」，用户无法区分「失败」与「没数据」，也无重试入口。
- 修复：按仓库既有约定（`oa/notice`、`oa/request`）补 `loadError` 状态、`catch` 分支（失败清空 rows/total）与 `<template #empty>`；失败渲染 `ErrorState`（带「重新加载」），空数据渲染 `EmptyState`。`oa/official-documents` 详情抽屉内版次表补空态文案。

### 2. 业务编码替代内部 GUID

- `school/sessions`：教学班/教师/教室列去掉 `teachingClassId / teacherId / classroomId` 回退。
- `school/teaching-classes`：开课计划/学期/任课教师列去掉 `offeringId / termId / teacherId` 回退。
- `erp/sales-orders`：列表客户列去掉 `customerId` 回退；`uomLabel` 去掉单位 ID 回退。
- 统一改为业务编码（名称/编号）或 `—`。

### 3. 并发反馈

- `workflow/todo`：领取/释放/主操作此前无守卫，连点会重复发起。新增 `actingId` 单飞字段，主操作按钮按行 `:loading`、释放按钮按行 `:disabled`，执行中重复触发直接忽略。
- 顺带把待办单号来源由 `contextName || bizId` 改为 `contextCode || contextName || '—'`（仅展示来源，不改路由/筛选）。

## 逐页状态清单（本次口径）

- 已达标（`#empty` + `loadError` + 重试）：`oa/notice`、`oa/request`、`oa/meeting-room`、`erp/sales-orders`（列表+详情）、`school/teaching-classes`。
- 本次补齐：`oa/assets`、`oa/certificates`、`oa/official-documents`、`oa/visitors`、`workflow/todo`。
- 仍未处理（已识别、未扩大范围）：`oa/seals`、`oa/supplies`、`oa/vehicles`（多页签/多表），以及 `system/ai-platform`、`system/dict`、`school/dormitory`、`school/dashboard`、`social/relation`、`storage/file` 与内容域列表页。

## 验证

- 新增 `AdminWeb/tests/deep21-page-states.test.cjs`（9 项静态断言）。
- `node tests/deep21-page-states.test.cjs` 通过；`node --test tests/*.test.cjs` 28 个文件全通过（0 失败）。
- `npm run build`（`vue-tsc -b && vite build`）通过，无类型错误。
- 已核对 Diff：改动仅落在我方负责文件与新增测试，未夹带无关改动，未触碰他人在途文件。

## 未完成 / 待前置

- 真实 Host + JWT 下的断网、错误码、重复提交与真库并发行为待 RUN21-01 环境就绪后复验；本轮仅离线代码与静态断言证据。
- 上列「仍未处理」页面的逐页收口待后续切片。
