# BigScreen B1：重连补拉与 ERP Workflow 数量口径修正

## 本批完成

- ERP 请购 / 采购订单 Workflow 移除跨物料、跨 UOM 的 `totalQuantity` 汇总。
- `erp.purchase.request` Business Contract 从 v1 升到 v2，旧发布版本继续使用自身 Contract Snapshot。
- Dashboard Hub 客户端自动重连成功后立即刷新当前 Screen；自动重连耗尽后继续 15 秒初连重试。
- SignalR 通知增加 120ms 合并；`useSnapshot` 保留最多一次尾随刷新，避免通知风暴和旧请求覆盖新提交。
- `IDashboardChangeNotifier` 增加 Null 默认实现；ERP Admin 显式依赖 System Application.Contracts，System HttpApi 启动时替换为 SignalR 实现。
- 经营屏补显示合同已签金额（按币种）；供应链补无拒收率与采购完成行数。

## 验证

- `Hui.Core.System.Application.Contracts` build：0 warning / 0 error。
- `Hui.Core.ERP.Application` build：0 warning / 0 error。
- 相关 `git diff --check`：通过，仅有工作区 LF/CRLF 提示。
- BigScreen 当前仍无 `node_modules`，`@babel/parser` / `typescript` 均不存在，本批未重复联网安装。

## 已知环境限制

- `System.HttpApi` / `ERP.Admin.Application` 的 `project.assets.json` 仍受当前工具环境 NuGet `ConfigurationDefaults path1=null` 影响，无法在本会话完成最终项目编译。
- 前端 type-check / Vite build 需依赖正常安装后补验。

## 下一步

- 使用 `Core/sql/verify/erp_dashboard_snapshot_checks.sql` 对真实组织逐项核对 API Snapshot。
- 若当前数据库没有 ERP 测试事实，不造随机 Mock；优先补可复用的业务测试数据或走现有 ERP 页面产生真实数据。
- MES 未落事实模型前不推进生产大屏假数据。
