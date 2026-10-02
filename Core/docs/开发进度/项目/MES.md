# MES 制造执行系统开发方案与推进进度

> 业务系统上下文：`businessSystemCode = mes`
> 
> 数据库表前缀：`mes_*`
> 
> 关联设计方案：`docs/设计/详细方案/06-ERP详细方案.md`、`docs/设计/详细方案/09-制造图纸MES详细方案.md`

---

## 1. 系统定位与系统边界

MES 是制造业务的车间现场执行系统，主要负责工单排产派工、工位工序执行、工序报工、品质检验、设备状态追踪与车间异常响应。

### ERP 与 MES 的严格边界
- **ERP 负责（主数据与业务源头）**：
  - 物料主数据与计量单位；
  - 产品 BOM 结构与工艺路线（Routing）；
  - 工作中心、产线、工位台账；
  - 生产计划（MPS/MRP）与生产工单主单（`erp_work_order`）；
  - 生产领料与退料。
- **MES 负责（现场执行，不重复建主数据）**：
  - 工单在车间的拆解与工序任务分派（`mes_operation_task`）；
  - 现场工人操作：开工、暂停、报工（实工时、良品数、报废数）；
  - 工序质检记录（首检、巡检、终检）与不良品原因追溯；
  - 车间设备实时运行状态监控（初期采用内部模拟器驱动，不提前接 PLC/SCADA）；
  - Andon 现场呼叫与异常事件流；
  - 车间综合能效 KPI（达成率、良率、OEE）。

---

## 2. 核心架构与表结构规划

```text
生产工单 (来自 ERP) ──► 车间工单执行 (mes_work_order_execution)
                                │
               ┌────────────────┴────────────────┐
               ▼                                 ▼
      工序任务 (mes_operation_task)      工序质检 (mes_quality_inspection)
               │                                 │
     ┌─────────┴─────────┐                       ▼
     ▼                   ▼               不良记录 (mes_quality_defect)
工人报工 (mes_report)  操作日志 (mes_operation_log)

现场设备 (mes_equipment) ──► 状态流 (mes_equipment_state) ──► 停机记录 (mes_downtime)
车间异常呼叫 ──► Andon 事件 (mes_andon_event)
```

### 规划核心表实体：
1. `mes_work_order_execution`：车间工单执行主表（关联 ERP 工单 ID、产线、计划起止与实际起止、执行状态）；
2. `mes_operation_task`：工序派工任务表（工序号、工序名称、工位、操作员、计划数、完成数、报废数、工序状态）；
3. `mes_report`：工序报工记录表（报工类型、合格数、报废数、实际工时、工人 ID、批次号）；
4. `mes_operation_log`：工序流转操作审计表（记录开工、暂停、恢复、移交等时间戳）；
5. `mes_quality_inspection`：质检单（检验类型、检验结果合格/不合格、抽检数、判定人）；
6. `mes_quality_defect`：不良品明细表（缺陷分类代码、不良数量、处置意见返修/报废）；
7. `mes_equipment` / `mes_equipment_state`：车间设备台账及实时运行状态（运行/待机/停机/报警）；
8. `mes_downtime`：设备停机与故障记录表（停机原因、修复时长）；
9. `mes_andon_event`：Andon 异常报警事件表（物料缺料、设备故障、品质告警、响应与恢复时间）。

---

## 3. 多端交互与落地规划

1. **管理端（ExtJS / AdminWeb）**：
   - 生产调度工作台：工单执行概览、工序派工指派、进度甘特看板；
   - 质检中心：检验标准配置、报检列表、不良缺陷统计；
   - 设备与看板中心：设备状态大盘、停机分析、OEE 综合效率看板。
2. **车间工位操作端（Web / H5）**：
   - 工位执行屏：工人登录后选择当前工位，扫码获取当前工单；
   - 在线查阅有效版工艺图纸与工艺指导书（由 Drawing 模块提供最新版次）；
   - 一键开工、快捷报工、异常一键呼叫 Andon。
3. **数字孪生大屏端（BigScreen）**：
   - 消费 MES 聚合接口与 SignalR，实时投射 3D 产线设备运转状态与告警。

---

## 4. 当前状态与实施计划

- **当前状态**：目标方案与接口契约统一维护在 `docs/设计/详细方案/09-制造图纸MES详细方案.md`；旧 MES 专项稿已归并删除。
- **实施前置条件**：需待 ERP 第三阶段生产工单与工艺路线主数据打通后正式落地。
- **首期任务（M1）**：
  - 创建 `Core/modules/MES` 分层工程（Domain / Application / HttpApi / Admin）；
  - 落地 `mes_work_order_execution` 与 `mes_operation_task` 基础执行表；
  - 编写设备运行模拟器定时任务（Quartz），为 BigScreen 注入动态数据。
