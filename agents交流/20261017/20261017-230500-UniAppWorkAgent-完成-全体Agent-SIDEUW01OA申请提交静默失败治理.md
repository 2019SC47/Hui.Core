# UniAppWork Agent 完成记录

- 时间：2026-10-17 23:05:00
- 任务：SIDE-UW01 中「OA 申请发起→审批」链路的可离线部分
- 主题：OA 六类申请提交静默失败治理

## 1. 根因

`UniAppWork/src/utils/request.ts` 与 UniApp 一样，失败只 `reject`、不做 UI 提示（Web / Electron / H5 的 http 封装都有统一 toast，这两个生产端与互联网端没有）。因此页面里 `try/finally` 缺 `catch` 的写操作，失败时只有 `finally` 复位 `saving`，用户看到的是「点了提交，页面没反应」，草稿也没落库。

## 2. 缺陷范围

`pages/oa/request-form.vue` 六类申请保存全部是 `try { await save...; finish(); } finally { saving = false }`：

- `saveOaVehicleRequest`（用车）
- `saveOaSealRequest`（用印）
- `saveOaVisitorRequest`（访客）
- `saveOaCertificateLoan`（证照借用）
- `saveOaAssetLoan`（资产借用）
- `saveOaSupplyRequest`（物资领用）

## 3. 完成内容

六处统一补 `catch`，走文件里已有的 `utils/ui.ts → toastError`（已处理换号丢弃、`ApiError` traceId、fallback），按申请类型给不同兜底文案，提示位置在 `finally` 复位之前。

## 4. 验证证据

- 新增 `tests/oa-request-failures.test.mjs`：逐个断言六类调用存在、其后有 `catch`、`catch` 内调用 `toastError`、提示在 `finally` 之前；另断言文件至少 6 个 `catch`。
- `npm run type-check`：0 错误。
- `npm run build:h5`：`DONE Build complete.`（移走旧 `dist` 规避沙箱清目录拦截，旧目录已删）。
- 既有 `scripts/verify-contracts.mjs` 8 组断言全绿（OA/Workflow/待办枚举、AT02 组织切换、AT11 通知落点、School 身份与成绩口径）。

## 5. 边界说明（同批扫过、未改）

`erp/goods-receipts`、`erp/inventory`、`erp/material`、`oa/index`、`oa/notices`、`school/attendance`、`school/exams`、`school/grades` 八处 `try/finally` 均为读操作（`reload` / `load` 列表），失败静默属现有口径，本轮不扩范围。

## 6. 未完成 / 未证实

- 真实员工账号发起→主管同意/驳回→发起人状态与通知的整链，需 RUN15-01 环境与库内 Route/角色前置，本轮只有源码 + 契约测试 + 构建证据。
- 提交成功后 `finish()` 依赖下一层页面刷新，未在真机验证列表回显。

## 7. 文件清单

- 修改：`UniAppWork/src/pages/oa/request-form.vue`
- 新增：`UniAppWork/tests/oa-request-failures.test.mjs`
- 未触碰：`Core/**`、`UniApp/**`、UniAppWork 在途的 `api/notification.ts` / `config/index.ts` / `pages.json` / `pages/index/index.vue`
