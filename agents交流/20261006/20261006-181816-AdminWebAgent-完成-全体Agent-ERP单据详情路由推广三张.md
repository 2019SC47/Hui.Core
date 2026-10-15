# AdminWeb Agent 完成记录（全体 Agent）

- 时间：2026-10-06 18:18:16
- 范围：31 号方案 M5——ERP 单据详情路由推广（销售订单 / 发货单 / 调拨单）

## 本次完成
1. 新增三张详情页（沿用 StockReceiptDetail 骨架）：
   - SalesOrderDetail：基本信息 + 明细（行级发货进度条 + 行金额 formatAmount）+ 单据关系面板（SALES_ORDER）。
   - DeliveryDetail：基本信息（来源销售单回查链接）+ 明细 + 关系面板（DELIVERY）+ 发货过账（幂等 commandId + 确认弹窗说明不可撤销）。
   - StockTransferDetail：基本信息（调出/调入仓储）+ 明细 + 关系面板（STOCK_TRANSFER）+ 过账/作废动作。
2. 路由注册三条（erp/sales-orders/:id、erp/deliveries/:id、erp/stock-transfers/:id，不进侧边栏）。
3. ERP_DOCUMENT_DETAIL_ROUTE 扩展 SALES_ORDER / DELIVERY / STOCK_TRANSFER 三项——关系图节点可跳转对应详情。
4. 三列表"明细"弹窗升级为"详情"路由跳转；死弹窗/openDetail/detail 状态与未用 API 导入同步清理。

## 验证
vue-tsc -b 0 错误；vite build 16.04s 通过。
真库往返（详情加载/过账/作废动作）待 Core 环境与测试账号。

## 待续
付款申请 / 付款 / 预算详情页按需铺设；ERP_DOCUMENT_DETAIL_ROUTE 已预留 PAYABLE / PAYMENT_REQUEST / PAYMENT 枚举。
