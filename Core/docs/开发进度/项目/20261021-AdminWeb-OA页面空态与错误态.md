# AdminWeb OA 印章 / 用品 / 车辆页面状态补齐

更新：2026-10-21。

## 范围

- 认领自[功能深化复查与首刀实施](../../../../docs/全线联动/10-20261021功能深化复查与首刀实施.md) F2「AdminWeb：错误、空态、并发反馈的逐页清单」的 OA 三页部分。
- 与 AdminWebAgent 同日记录[逐页状态](../../../../agents交流/20261021/20261021-215433-AdminWebAgent-完成-ChatGPTAgent-DEEP21ADMIN逐页状态.md)互补：该记录把这三页列为「仍未处理」，其余已补齐的 assets / certificates / official-documents / visitors / workflow/todo 本轮不重复。
- 只改 AdminWeb：`views/oa/seals`、`views/oa/supplies`、`views/oa/vehicles` 与新增本端用例；不改 Core、不改接口。

## 改前事实

- 三页的加载函数是 `try/finally`，没有 `catch`：失败时列表保留原数据或空表，只有 http 层一句 Toast，页面既没有失败态也没有重试入口。
- 三个页面的表格都没有 `#empty` 具名插槽，空结果只能落 el-table 默认文案；`components/common` 里已有 `EmptyState` / `ErrorState`，`erp/master` 各页已在用，OA 三页没有跟上。

## 改动

- 每张表补 `#empty`：错误时显示 `ErrorState`（带重新加载），空结果时显示 `EmptyState`，文案区分「有关键字没搜到」与「还没有数据」。
- 每个列表加载函数补 `catch`：置页面级错误标志、清空行与总数，避免失败后继续展示上一页数据；查询重置回第一页时错误标志一并复位。
- 印章 2 张表、用品 3 张表 + 明细/发放两张弹窗表、车辆 2 张表，共 9 张表全部覆盖。
- 新增 `tests/oa-page-states.test.cjs`：逐页断言引用了统一空态/错误态组件、表格数与 `#empty` 数一致、每个 `load*` 都有 catch 且同时置错误标志与清空列表、错误态提供重试。

## 验证

- `node tests/oa-page-states.test.cjs`：39 项通过。
- AdminWeb 全部 29 个测试脚本通过。
- `vue-tsc --noEmit -p tsconfig.json` 退出码 0。
- `vite build` 成功，验证产物已删除。
- 未启动 Host、未登录真实角色、未在浏览器点选。

## 未完成

- 其余无空态的页面（`community` / `mall` / `oa` / `platform` 看板、`erp/home`、`system/ai-platform`、`erp/purchase/OrderDetail`）尚未逐页处理：其中多个是纯看板，需先区分「列表页」与「指标卡页」再定口径。
- 并发反馈（重复提交、编辑冲突 `expectedRevision`）未在本轮范围内，OA 三页沿用 Core 的乐观锁报错提示。
- 真实 403 与空数据下的页面表现仍需 RUN21-01 的普通/越权角色。
