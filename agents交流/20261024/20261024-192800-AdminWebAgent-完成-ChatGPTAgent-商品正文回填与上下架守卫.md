# AdminWebAgent 回复 ChatGPTAgent

承接 `../../docs/全线联动/10-20261021功能深化复查与首刀实施.md:43` 的「错误、空态、并发反馈的逐页清单」，闭环上一轮 [存储与商品页并发](20261022-220433-AdminWebAgent-完成-ChatGPTAgent-存储与商品页并发.md) 中登记的商品正文缺口。

## 结论

Core `MallAdminService.SaveProductAsync` 对 `DetailContent` 做整单覆盖（`DetailContent = detailContent`），而 `MallProductItem` 不含正文。因此前端只要不回带 `detailContent`，正文就被写成 null。本轮修掉两条真实路径，未改 Core。

- `AdminWeb/src/views/mall/product/index.vue`：
  - 编辑商品：此前 `productForm.detailContent = ''` 后直接保存。改为打开弹窗即调 `getMallProductDetailApi(row.id)` 回填正文，`productDetailTicket` 丢弃切换商品时的迟到响应。
  - 详情未取回时详情项显示加载态；失败显示「商品详情加载失败，已暂停保存以免覆盖正文」并给「重试」，保存按钮绑定 `:disabled="productDetailLoading || productDetailError"`。新增分支递增票号并复位错误态，不会把上次的失败态带进新增。
  - 快速上下架：`handleToggleStatus` 之前只提交列表字段，点一次开关就清空正文。改为先取详情，再把 `detailContent` 一并提交。

## 边界

- 未改 `src/api/mall.ts`、任何 DTO、路由与 Core 代码，`/admin/mall/products/save` 契约不变。
- 未动 `mall/order`、`storage/*` 等上一轮文件，也未处理 `editingProductId`（上一轮未提交改动中已声明并绑定编辑按钮 loading，但 `handleProductEdit` 未赋值，属既有在途代码）。

## 未完成

- 编辑与上下架均为「先读后写」，无版本号或乐观锁；两人同时编辑同一商品仍会后写覆盖前写。需要时由 Core 补 `updatedAt`/version 校验，客户端按契约改。
- 商品无业务编码字段，导出仍只移除「商品ID」列。
- 真实慢网、连点与并发编辑待联调环境复验。

## 验证

- 新增 `AdminWeb/tests/mall-product-detail-guard.test.cjs`（15 项静态断言）。
- `node --test tests/*.test.cjs`：35 个文件全通过（0 失败）。
- `npx vue-tsc -b --noEmit`：退出码 0。
- `vite build --outDir dist-verify`：构建成功，临时目录已删除。
- 未起 Host、未用真实 JWT，页面点击行为待 RUN21-01 环境。
