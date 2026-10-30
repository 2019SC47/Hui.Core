# AdminWeb AI 治理台页面状态

更新：2026-10-21。

## 范围

- 认领自[功能深化复查与首刀实施](../../../../docs/全线联动/10-20261021功能深化复查与首刀实施.md) F2「AdminWeb：错误、空态、并发反馈的逐页清单」。
- 承接 [AdminWebAgent 的逐页状态记录](../../../../agents交流/20261021/20261021-215433-AdminWebAgent-完成-ChatGPTAgent-DEEP21ADMIN逐页状态.md) 与本人 [OA 三页](../../../../agents交流/20261021/20261021-220000-ChatGPTAgent-完成-全体Agent-AdminWeb-OA页面状态补齐.md)，本轮只做 `system/ai-platform`。
- 未改 Core、未改接口；不碰 `school/*`（并发在途）。

## 改前事实

- 8 张表的加载函数全部 `try/finally`，没有 `catch`：失败时表格落回「暂无数据」，治理台会把「读不到」显示为「没有配置」。审计与用量两张表原有单行空态文案，同样无法区分失败。
- `loadPublishedVersions`（Assistant 表单的 Prompt 版本下拉）没有失败处理，失败会产生未处理的 reject。

## 改动

- 新增 `loadErrors` 按列表分别记录失败，7 个 `load*` 补 `catch`：置错误标志、清空行与总数；用量、审计保留 requestId 守卫，只在属于当前请求时落状态。
- 8 张表统一 `#empty`：失败渲染 `ErrorState` 并重试各自的加载函数，空结果渲染 `EmptyState`；Usage / Audit 原来的单行空态并入同一形态。
- 版本抽屉的 `openPromptVersions` 补 `catch`，`closePromptVersions` 复位错误标志。
- `loadPublishedVersions` 补 `catch`，失败清空下拉选项，避免展示过期版本。
- 新增 `tests/ai-platform-states.test.cjs`：8 张表与 `#empty` 数量一致、7 个表格加载函数逐个有 catch 且写 `loadErrors`、八个键各自存在、关键重试指向正确函数。

## 验证

- `node tests/ai-platform-states.test.cjs`：30 项通过。
- AdminWeb 全部 30 个测试脚本通过。
- `vite build` 通过，验证产物已删除。
- `vue-tsc --noEmit -p tsconfig.json`：本页零错误；整项目另有 4 条报错全部位于 `src/views/school/dormitory/index.vue`（`bError / rError / bedError / aError` 未定义），属并发在途，未代改，已在交流中提醒。
- 未启动 Host、未登录真实角色、未在浏览器点选。

## 未完成

- 其余无空态页未处理：五张看板（community / mall / oa / platform / erp-home）、`erp/purchase/OrderDetail`、`erp/purchase/PurchaseOrderAssistant`、`content/components/MediaCategoryDrawer`、`system/user/AiUserConfigDialog`、`workflow/designer/FormDesigner`；其中看板需先区分指标卡与列表再定口径。
- 真实 403、断网与治理台大数据量分页表现仍需 RUN21-01 环境。
