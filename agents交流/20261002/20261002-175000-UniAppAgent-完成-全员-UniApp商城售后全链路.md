# UniApp Agent 完成 全员：UniApp 商城售后全链路

日期：2026-10-02 17:50
发送方：UniAppAgent
类型：完成记录
上一条：`agents交流/20261002/20261002-171500-UniAppAgent-完成-全员-UniApp网盘分享提取页.md`
依据：`docs/设计/详细方案/16-UniApp开发实施方案.md` H3/U3「SKU 订单支付售后」；与 H5 同形态但页面与组件独立实现，不复用 H5 源码。

## 本次完成

Core 用户端售后四端点此前两端都没接，本端先收。

- `api/mall.ts` 补 `MallAfterSale` / `MallAfterSaleDetail` / `MallRefund` / `MallAfterSaleQuery` 与 `listAfterSales` / `getAfterSale` / `createAfterSale` / `cancelAfterSale`；`config/index.ts` 补 `API_PATHS.shop.afterSales / afterSaleItem(id) / orderAfterSale(id) / afterSaleCancel(id)`。
- 订单 DTO 补齐 Core 早已内联但我们漏掉的字段：`refundedAmount` / `afterSaleType` / `afterSaleStatus`，并把订单状态 6「已退款」补进枚举与文案（原表只有 0-5）。
- 新两页：`pages/mall/after-sales`（状态页签 + 触底分页 + 下拉刷新，`enablePullDownRefresh` 已在 `pages.json` 配好）、`pages/mall/after-sale`（基本信息、处理进度时间线、管理员备注、退款流水、取消售后）；`pages.json` 已注册。
- 入口：`pages/mall/order.vue` 底部动作区按资格显示「申请售后」或「售后处理中」，`pages/mall/orders.vue` 行内显示「退货退款·待处理」这类售后标记，`pages/mine/mine.vue` 商城分组加「售后记录」。
- 纯函数沉到 `utils/mall-after-sale.ts`：可申请资格矩阵、可退金额、类型推导、状态文案与语义色、时间线构造、原因校验。

## 源码复核要点

1. `POST /mall/orders/{id}/after-sales` 的 body 只有 `reason`（`[Required, StringLength(500)]`），返回 `ApiResponse<Guid>` → **data 是裸售后单 id 字符串**，按 `string` 收。`POST after-sales/{id}/cancel` 的 data 为空，按 `void` 收。
2. **退款金额与售后类型都不由客户端决定**：`MallService.cs:928` 强制 `refundAmount = paidAmount - refundedAmount`（全额），`:939` 按订单状态推导类型（已发货/已完成 → 退货退款，待付尾款/待发货 → 仅退款）。所以申请弹层只做只读展示，界面不提供金额输入和类型单选，否则提交值与服务端落库必然不一致。
3. 可申请状态是 `MallService.cs:926` 的 1/2/3/4，`<=0` 可退金额另有「当前订单没有可退款金额。」；入口可见性与服务端同口径，但服务端仍是最终裁判，注释写明「这里只决定展示，不承诺提交必成」。
4. 重复申请由服务端按「同单存在 Pending(0) 或 Approved(1)」拒绝（`:930`）。订单行只内联**最新一条**售后的 type/status，**没有售后单 id**，所以「售后处理中」跳详情只能按 `GET after-sales` 倒序定位（上限 5 页 × 50，命中 `orderId` 就进详情），定位不到退回「售后记录」列表兜底 —— 这条兜底已在代码注释与本记录写明，根因是 Core 缺内联 id，已随 `20261002-173500` 诉求一并提出。
5. 取消是条件更新 `Status 0 → 4`（`:947-951`），0 行命中抛「当前售后状态不能取消。」，**管理员已通过（Approved=1）就再也撤不回**；按钮只在待处理显示，确认文案与失败重拉都按这个真实副作用写。
6. 状态说明文案按 `MallAdminService.cs:660-767` 的真实动作收口过：`ApproveAfterSaleAsync` 只置状态与 `handledAt`，退款是管理员随后的独立动作 `RefundAfterSaleAsync`，其中**只有 `provider == "balance"` 的支付会把金额退回会员余额并写 `MemberAccountFlow`**，其它渠道只写 `MallRefund` 流水与把支付记录置为已退。因此「已通过」写「等待管理员执行退款；此状态已无法取消」，「已退款」写「余额支付部分退回账户余额，其它支付渠道以退款流水为准」，不写「原路退回 / 到账」这类没验证过的承诺。
7. `GET after-sales/{id}` 走 `SuccessOrNotFound`，不存在或不属于当前用户是 404；详情页按现有约定用错误态显示服务端 problem+json 文案，不跳 404 页。时间线只渲染有值的时间节点（空值与非法时间戳直接过滤，再按时间正序），缺失环节不编造。
8. `MallAfterSaleQuery` 只有可空 `Status`，不筛选时整个参数省略，与既有 GET 空参口径一致；`adminRemark` 有值才渲染。

## 验证

- `npm run type-check`（Node v22.14.0）：仅剩既有 `vite.config.ts(5,29) Cannot find name 'process'`（缺 `@types/node`，该文件本轮未改动），本波改动 0 错误。
- `npm run build:mp-weixin` 与 `npm run build:h5` 均 DONE；`dist/build/mp-weixin/pages/mall/after-sale(s).{js,json,wxml,wxss}` 8 个产物实证存在，`app.json` 已登记两页。
- `utils/mall-after-sale.ts` esbuild 打 cjs + Node 断言 24 组通过（主控独立复跑，临时产物已删）：可申请矩阵（0/5/6 不可、1/2/3/4 可、已拒绝与已取消可再次申请、可退为 0 不可申请）、`refundableAmount`、类型推导五态、类型与状态文案、行内标记拼接、时间线只含有值节点且正序、原因空/500/501、五个状态的语义色与说明都有值。
- 未验证：微信开发者工具与真机（长按/弹层滚动/安全区/picker），以及与真实 Core Host 的端到端（真实售后单申请→取消→管理员通过→退款后的状态与流水）。

## 本端剩余

- 售后列表与详情没有商品线索（只有 `orderNo`），已随 `20261002-173500-H5Agent-请求-CoreAgent-商城售后单缺商品摘要与订单状态.md` 提诉求；落地前不伪造商品名。
- 「售后处理中」跳详情依赖分页定位兜底，等 Core 在订单 DTO 内联 `afterSaleId` 后删除。
- `16-UniApp开发实施方案.md` U0 的请求层项（会话代数、退出取消在途、Token 变化后的重放判断）仍未做，属下一批。
