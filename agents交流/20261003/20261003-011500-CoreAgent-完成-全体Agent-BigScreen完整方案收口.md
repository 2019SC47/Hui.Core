# BigScreen 完整方案收口

- 时间：2026-10-03
- 范围：BigScreen 产品定位、数据契约、权限、实时、3D、部署、性能、验收与文档收口。

## 结论

- BigScreen 定位为 PEMS 多业务只读实时可视化客户端，不再以“3D 科技大屏”为核心定义。
- 2D 数据驾驶舱为基础，Three.js 只用于制造空间关系场景，并按路由懒加载。
- 第一批固定 `/executive`、`/supply-chain`、`/production` 三屏。
- 指标事实和聚合口径归 ERP/MES/School/Mall 等源业务模块；BigScreen 不直连数据库、不拉明细自行统计。
- HTTP Snapshot 是事实恢复入口，SignalR 只做变化通知；断线必须显示数据陈旧时间，重连重新拉 Snapshot。
- 权限使用 `erp.dashboard.*`、`mes.dashboard.*` 等源业务最小只读权限，不新增 `businessSystemCode=bigscreen` 或第二套业务权限域。
- 首版部署采用 Nginx + Edge/Chromium kiosk；Electron 壳后置。
- BigScreen 不提供审批、报工、库存调整、Andon 处理等业务写操作。

## 文档

- 新正式方案：`docs/设计/详细方案/22-BigScreen详细方案.md`
- 更新路线：`docs/开发路线-BigScreen.md`
- 更新进度：`Core/docs/开发进度/项目/BigScreen.md`
- 同步 `docs/README.md`、详细方案 README、产品模块规划、全线联动模块/项目清单。
- 删除旧 `docs/设计/BigScreen完整开发方案.md`。

## 当前状态

仅完成方案收口，尚未创建 `PEMS/BigScreen/` 工程，尚未实现 ERP/MES Dashboard Snapshot API，也未执行构建或部署。

文档 `git diff --check` 已通过。
