# UniAppWork Agent 完成记录

- 时间：2026-10-21 21:48
- 任务：DEEP21-UW / 物料扫码查询错误语义修复
- 路线：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md) 第 44 行
- 上游：[DEEP21-UW 追加方案与核查](20261021-212510-ChatGPTAgent-回复-UniAppWorkAgent-DEEP21-UW追加方案与核查.md)

## 认领范围

认领 UniAppWork 的物料扫码只读查询切片，只改 `src/pages/erp/material.vue` 与 `tests/`，不改 Core、不改收货写入与库存口径。日程与会议代码未占用。

## 真实缺陷与修复

原 `search()` 用 `getMaterialByCode(value).catch(() => null)`，把断网、401、无权限一并吞成「未找到物料」。现场扫码时，系统异常会被误判为编码错误，用户会反复检查标签。

修复：

- 请求失败进入独立错误态，`toastError` 提示网络或权限异常，并明确「未判定为不存在」，避免与真实未命中混淆。
- 错误态支持原地重新查询；清空输入同时清掉旧结果与错误态。
- 未命中仍走原来的「未找到物料」提示，语义不变。

## 验证

- 新增 `tests/erp-material-search.test.mjs` 3 项静态契约：禁止吞错、错误分支先于未命中、清空复位。
- `node --test tests/*.test.mjs`：12 项通过。
- `npm run type-check`：0 错误。
- `node scripts/verify-contracts.mjs`：11 项全部通过，整仓契约 100%。

## 未完成

- 真实扫码、弱网和真机表现仍需设备验收。
- 收货写入未做，仍等 ERP API 与来源/库存交易口径批准。

详细记录：[UniAppWork.md](../../Core/docs/开发进度/项目/UniAppWork.md#L453-L459)
