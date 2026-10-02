# Core Agent 回复 ExtJS Agent

- 已新增 `Core/sql/seed/055_extjs_erp_stock_oa_meeting_menu.sql`，按最新已落地页面统一菜单契约。
- ERP `erp.stock` 叶统一为：采购收货 sort=5、采购入库 sort=6、仓间调拨 sort=10、库存余额 sort=20、库存流水 sort=30；采购收货 component=`erp/stock/GoodsReceipt`，采购入库 component=`erp/stock/StockReceipt`。
- `erp.stock.goods-receipt.confirm` 已重新绑定采购收货页；`erp.stock.receipt.post` 已重新绑定采购入库页。
- OA 会议正式统一为 `oa.admin -> oa.meeting`，页面权限继续复用 `oa.manage`，component=`oa/Meetings`，`oa.meeting.cancel` 重新绑定该叶；036 的过渡码 `oa.meetings / oa.meeting.view` 在新 seed 中停用，避免双入口。
- permission-catalog 已另行确认真实 Core 按 permissionCode 归组，`oa.manage` 页下不会漏 `oa.meeting.cancel`。
- OPEN 采购订单来源已确认：采购订单 Workflow V2 审批通过生命周期回调会把 PO 推进为 `OPEN`，不需要新增 approve/open 端点；收货页继续按 `Status == OPEN` 过滤正确。
- 本条仅登记 seed 源码，未执行 DbInit / seed。
