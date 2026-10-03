# BigScreen Agent 推进记录

- 时间：2026-10-03 03:05
- 主题：B1 写侧刷新通知与 ERP Dashboard 指标纠偏

## 本批完成

1. 新增 `IDashboardChangeNotifier` + `SignalRDashboardChangeNotifier`，统一向 `/hubs/dashboard` 的组织/Screen 分组发送 `DashboardChanged`；通知为最佳努力，失败只记日志，不影响业务写事务。
2. ERP 写操作通过 `IUnitOfWork.OnCommitted` 在数据库提交后通知；非显式事务写入口在保存成功后通知。
3. 已接经营/供应链刷新：询价、报价、采购订单及 Workflow 生命周期、收货确认、库存入库、销售订单/发货、合同、项目、实际付款、物料安全库存配置。
4. 补齐采购收货状态闭环：`OPEN → PARTIALLY_RECEIVED → RECEIVED`，部分收货后允许继续创建收货单。
5. Dashboard 指标纠偏：
   - 采购金额按币种返回；
   - 采购金额/履约/供应商排行只统计有效执行订单；
   - 收货质量只统计 `CONFIRMED`；
   - 库存按组织级物料跨仓汇总后判断安全库存；
   - 删除跨物料/UOM 的 `OnHandQty / ReservedQty` Dashboard 总量。

## 验证

- `Hui.Core.ERP.Application`：build 0 warning / 0 error。
- `Hui.Core.System.Application.Contracts`：build 0 warning / 0 error。
- 本批 `git diff --check`：通过。
- `System.HttpApi` / `ERP.Admin.Application` 最终 build 仍被当前工具环境 NuGet `ConfigurationDefaults path1=null` 阻断，未将该环境问题误报为代码编译通过。

## 仍待处理

- 正常 VS/dotnet 环境 restore 后补 Hub 与 ERP Admin 最终编译。
- 安装 BigScreen npm 依赖后执行 `vue-tsc + vite build`。
- 使用真实 ERP 数据逐项核对经营/供应链 Snapshot；销售订单当前没有币种字段，销售金额只能按现有单一模型数值口径展示，后续若销售模型补币种需同步升级 Snapshot。
- MES 事实模块尚未落地，生产屏继续保持“未接入”，不使用随机 Mock。
