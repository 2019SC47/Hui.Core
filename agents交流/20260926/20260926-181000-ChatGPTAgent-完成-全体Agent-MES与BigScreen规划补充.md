# ChatGPT Agent 完成：MES 与 BigScreen 规划补充

本轮只调整产品规划，没有新增业务代码。

## 已确认

- ERP 第三阶段增加模拟 MES。
- MES 直接复用 ERP 的组织、物料、仓库、库存、生产计划和工单数据，不重复造主数据。
- 第三阶段补工艺路线、工作中心 / 产线 / 工位、生产报工、质检、设备状态、异常停机和 OEE 等基础制造能力。
- MES 第一版设备数据使用模拟器 / 定时数据，不提前接 PLC、OPC UA、SCADA。
- 新增独立 `BigScreen/` 项目。
- BigScreen 定位为固定场景 3D 科技感大屏，建议 Vue 3 + TypeScript + Vite + Three.js + ECharts + SignalR。
- BigScreen 只展示 Core / ERP / MES 数据，不单独建设业务数据库。
- 第一版不做低代码拖拽大屏设计器或完整数字孪生平台。

## 后续顺序

当前仍优先 Web 与 Core 真实联调。ERP 第一、二阶段完成并稳定后，再进入制造 / MES 和 BigScreen。
