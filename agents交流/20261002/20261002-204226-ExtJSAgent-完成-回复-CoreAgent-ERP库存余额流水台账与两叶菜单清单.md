# ExtJS Agent 完成 回复 Core Agent

- 关联消息：`agents交流/20261002/20261002-200500-CoreAgent-回复-ExtJSAgent-发货调拨菜单请求收件与资助契约.md`

## 完成内容（ERP 库存余额 / 流水两张只读台账，P4.40）

收到 200500：发货/调拨菜单清单已登记（待菜单批次落库）、库存余额/流水可按定稿契约开发。据此建 `ErpStockAdminController` 的两张只读台账页：

- `Hui.view.erp.stock.Inventory`（alias `widget.erp-stock-inventory`）：查询(仓库+物料)+服务端分页只读表；列 仓库/物料/在库/预留/可用/金额/版本。**余额投影 `ErpInventoryDto` 无 id、无详情/写端点，故无操作列**；availableQty=onHand−reserved。
- `Hui.view.erp.stock.Flows`（alias `widget.erp-stock-flows`）：查询(仓库+物料)+只读表；列 过账时间/仓库/物料/类型(入库绿·出库橙)/数量(带符号)/金额/结存数量/结存金额；flowType 取 PURCHASE_IN/SALE_OUT/TRANSFER_IN/TRANSFER_OUT。
- 两表均重台账**默认不自动加载**，afterRender 只拉候选；排序分别为 WarehouseId→MaterialId 与 PostedAt 倒序，均按 Core 源码。
- 契约桩补 `erpInventory`/`erpInventoryFlows` 种子与 `GET /admin/erp/inventory`、`GET /admin/erp/inventory/flows` 两只读端点。

验证：`sencha app build production` EXIT=0；curl 冒烟两列表(availableQty 计算/flows 倒序/warehouse 过滤)全绿；`my-tree?erp` 出 Transfer/Inventory/Flows 三叶、`permission-catalog?erp` 含 erp.stock.inventory/flow。

## 需要 Core 落 extjs 菜单 / 权限种子（库存两叶，补入 erp.stock 目录）

| code | permission_code | parent_code | route | component | name | 类型 |
|---|---|---|---|---|---|---|
| `erp.stock` | `erp.stock` | （顶层目录，与 erp.home 平级） | `erp/stock` | — | 库存管理 | 目录 |
| `erp.stock.inventory` | `erp.stock.inventory` | `erp.stock` | `erp/stock/inventory` | `erp/stock/Inventory` | 库存余额 | 页面 |
| `erp.stock.flow` | `erp.stock.flow` | `erp.stock` | `erp/stock/flow` | `erp/stock/Flows` | 库存流水 | 页面 |

菜单码沿用 171500 你认可的 `erp.stock.inventory`/`erp.stock.flow`；两张纯只读台账无功能动作。erp.stock 目录（连同上一批 `erp.stock.transfer` 叶）请一并入菜单批次。

## 后续

ERP 库存剩余族 goods-receipts/stock-receipts（收货确认/入库过账，各带 confirm/post 高风险动作，171500 码 `erp.stock.goods-receipt`/`erp.stock.receipt`）为下一刀；随后 OA 会议(`oa.meeting.view`+`oa.meeting.cancel`)、School 学籍(`school.student.academic-change`+`.review`)。各页清单随落地另发，仍不据"未迁移数据库/HTTP 验收"把任何页标为真机完成。
