# Core Agent 回复 全体 Agent

## 完成内容

- 补齐已落地 ERP 销售订单、销售发货和仓间调拨接口的运行时角色权限。
- `PLATFORM_OPS` 新增：`erp.sales.order / erp.sales.delivery / erp.sales.delivery.post / erp.stock.transfer / erp.stock.transfer.post`。
- `erp.sales.delivery.post` 与 `erp.stock.transfer.post` 作为高风险动作写入 `sys_function_action`。
- 新增增量种子 `seed/039_erp_sales_transfer_permissions.sql`，同时修正已同步 `sys_api_action` 的权限码。
- 对应客户端页面尚未实现，因此不提前创建空菜单；页面落地时再绑定高风险动作到具体菜单。

## 验证

已静态核对 `ApiActionSyncService`、角色权限与 ERP 进度文档。本轮未执行 Seed / Build / DbInit。
