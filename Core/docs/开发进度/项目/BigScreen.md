# BigScreen 开发进度

> 客户端代码：`systemCode = bigscreen`
>
> 目标目录：`PEMS/BigScreen/`
>
> 正式设计：`docs/设计/详细方案/22-BigScreen详细方案.md`

## 1. 当前状态

- [x] 产品定位已收口：多业务只读实时可视化，不再以“3D 科技大屏”为核心定义。
- [x] 技术路线确定：Vue 3 + TypeScript + Vite + Router + Pinia + ECharts + SignalR；Three.js 仅制造 3D Screen 懒加载。
- [x] 第一批 Screen 确定：经营总览、供应链驾驶舱、生产驾驶舱。
- [x] 权限边界确定：使用源业务 `*.dashboard.*` 只读权限，不建设 `bigscreen.*` 业务权限域。
- [x] 数据边界确定：源业务模块提供聚合 Snapshot；BigScreen 不直连数据库、不拉明细自行统计。
- [x] 实时恢复策略确定：HTTP Snapshot 是事实入口，SignalR 只做变化通知，断线重连重新拉 Snapshot。
- [x] 运行边界确定：Web + Nginx + Edge/Chromium kiosk；Electron 壳按真实系统能力需求后置。
- [ ] `PEMS/BigScreen/` 工程尚未创建。
- [ ] ERP/MES 首批 Dashboard DTO/API 尚未实现。
- [ ] BigScreen 客户端宿主/权限种子尚未登记。
- [ ] 真实 1080P/4K/Kiosk/持续运行验证尚未开始。

## 2. 第一批实施顺序

1. Core 固定 `ExecutiveSnapshot`、`SupplyChainSnapshot`、`ProductionSnapshot` 指标口径和权限。
2. 使用 ERP/MES 真实测试数据人工核对关键指标。
3. 创建 BigScreen 工程和 2D ScreenShell/ScaleBox/状态组件。
4. 落地 `/executive`、`/supply-chain`、`/production`。
5. 接 SignalR，并验证断线、陈旧状态和重连恢复。
6. 再推进 Quality、Equipment、Andon、Drawing。
7. 最后进入 `/workshop-3d`，并完成 WebGL 降级和 8 小时资源释放验证。

## 3. 当前禁止提前实现

- 低代码大屏设计器；
- 假地图飞线和无来源演示指标；
- 全厂数字孪生；
- 独立 BI/OLAP；
- BigScreen 业务写接口；
- 为了大屏复制 ERP/MES 统计事实。

当前属于“设计完成、待进入 B0 指标契约”的状态，不能标记为工程已完成或业务已验收。
