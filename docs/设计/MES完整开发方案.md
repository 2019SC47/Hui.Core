# MES 完整开发方案

## 1. 定位

MES 是 ERP 制造计划的车间执行层。

业务系统上下文：

```text
businessSystemCode = mes
```

MES 不重建 ERP 的物料、BOM、工艺路线和生产工单主数据。

ERP 负责：

- BOM。
- 工艺路线。
- 工作中心 / 产线 / 工位。
- 生产计划。
- 生产工单。
- 领料 / 退料。

MES 负责：

- 工单执行。
- 工序任务。
- 开工 / 暂停 / 完工。
- 报工。
- 质检。
- 不良。
- 设备运行状态。
- 停机。
- Andon。
- OEE / 良率 / 达成率。

第一版设备数据使用模拟器 / 定时任务，不接 PLC、OPC UA、SCADA。

## 2. Core 模块结构

```text
Core/modules/MES/

Hui.Core.MES.Domain.Shared
Hui.Core.MES.Domain

Hui.Core.MES.Application.Contracts
Hui.Core.MES.Application
Hui.Core.MES.HttpApi

Hui.Core.MES.Admin.Application.Contracts
Hui.Core.MES.Admin.Application
Hui.Core.MES.Admin.HttpApi
```

管理端用于生产管理、台账和配置。

普通 MES API 用于车间工作台 / 工位操作。

## 3. 第一阶段数据表

建议：

```text
mes_work_order_execution
mes_operation_task
mes_operation_log

mes_report

mes_quality_inspection
mes_quality_defect

mes_equipment
mes_equipment_state
mes_downtime

mes_andon_event
```

ERP 的 `erp_production_order` 不复制到 MES。

MES 表直接保存 `production_order_id / operation_id / material_id` 等 ERP 业务 ID。

## 4. 工单进入 MES

ERP 生产工单执行：

```text
POST /api/v1/admin/erp/production-orders/{id}/release
```

释放后创建 MES 执行记录：

```text
mes_work_order_execution
```

字段至少包括：

- `id`
- `production_order_id`
- `order_no` 快照
- `material_id`
- `planned_qty`
- `completed_qty`
- `qualified_qty`
- `defect_qty`
- `status`
- `planned_start_at`
- `planned_end_at`
- `started_at`
- `completed_at`

状态：

```text
Pending
Released
Running
Paused
Completed
Canceled
```

## 5. 工序任务

表：

```text
mes_operation_task
```

ERP 工艺路线展开后，每个生产工单生成实际工序任务。

字段：

- 生产工单。
- 工序编码 / 名称快照。
- 序号。
- 工作中心。
- 产线。
- 工位。
- 计划数量。
- 完成数量。
- 合格数量。
- 不良数量。
- 状态。
- 实际开始 / 完成时间。

状态：

```text
Pending
Ready
Running
Paused
Completed
Skipped
```

第一版工序按顺序执行。

不做复杂并行工艺和工序网络调度。

## 6. 车间工作台 API

### 我的 / 工位任务

```text
GET /api/v1/mes/workbench
GET /api/v1/mes/tasks
GET /api/v1/mes/tasks/{id}
```

查询条件：

- workCenterId。
- lineId。
- stationId。
- status。
- orderNo。

详情返回：

- 生产工单。
- 物料。
- 当前工序。
- 计划数量。
- 已完成数量。
- 当前有效图纸。
- 工艺卡 / 作业指导书。
- 最近报工。
- 最近质量记录。

### 开工

```text
POST /api/v1/mes/tasks/{id}/start
```

校验：

- 当前任务可执行。
- 前置工序已完成。
- 工单未取消。
- 当前图纸 / 工艺版本有效。

### 暂停 / 恢复

```text
POST /api/v1/mes/tasks/{id}/pause
POST /api/v1/mes/tasks/{id}/resume
```

第一版暂停原因使用简单 reason 文本和原因码。

### 完工

```text
POST /api/v1/mes/tasks/{id}/complete
```

完工前检查：

- 当前任务已报工。
- 完成数量满足业务规则。
- 必检工序已完成质量检查。

## 7. 报工

表：

```text
mes_report
```

字段：

- operation_task_id。
- user_id。
- report_qty。
- qualified_qty。
- defect_qty。
- start_at。
- end_at。
- remark。
- created_at。

接口：

```text
GET  /api/v1/mes/tasks/{id}/reports
POST /api/v1/mes/tasks/{id}/reports
```

规则：

- `qualified + defect = report_qty`。
- 数量不能超过剩余可报数量，除非明确允许超产。
- 写报工记录和任务累计数量必须同一事务。

第一版不允许删除已确认报工。

需要纠错时增加冲销记录，不直接覆盖历史。

## 8. 质量

### 8.1 质检记录

表：

```text
mes_quality_inspection
```

类型：

```text
FIRST      首检
PROCESS    巡检 / 工序检
FINAL      完工检
```

结果：

```text
PASS
FAIL
CONDITIONAL
```

接口：

```text
GET  /api/v1/mes/tasks/{id}/inspections
POST /api/v1/mes/tasks/{id}/inspections
```

### 8.2 不良

表：

```text
mes_quality_defect
```

字段：

- inspection_id。
- defect_code。
- defect_name。
- quantity。
- description。
- disposition。

处置第一版：

```text
REWORK
SCRAP
ACCEPT
```

接口：

```text
GET  /api/v1/mes/defects
POST /api/v1/mes/defects/save
POST /api/v1/mes/defects/{id}/close
```

第一版不建设完整 QMS。

## 9. 设备

### 9.1 设备台账

MES 第一版设备表：

```text
mes_equipment
```

只维护 MES 运行需要的信息：

- 设备编码。
- 名称。
- 类型。
- 所属工作中心 / 产线 / 工位。
- 状态。
- 模拟数据参数。

接口：

```text
GET    /api/v1/admin/mes/equipment
GET    /api/v1/admin/mes/equipment/{id}
POST   /api/v1/admin/mes/equipment/save
POST   /api/v1/admin/mes/equipment/{id}/enable
POST   /api/v1/admin/mes/equipment/{id}/disable
DELETE /api/v1/admin/mes/equipment/{id}
```

### 9.2 设备状态

表：

```text
mes_equipment_state
```

状态：

```text
OFFLINE
IDLE
RUNNING
FAULT
MAINTENANCE
```

当前状态可以在设备表保存快照，状态变化必须追加历史记录。

模拟接口 / 调度：

```text
POST /api/v1/admin/mes/equipment/{id}/simulate
```

正式运行时主要由 Quartz 模拟任务更新，不依赖人工调用。

## 10. 停机

表：

```text
mes_downtime
```

类型：

- 计划停机。
- 故障停机。
- 缺料。
- 等待质量。
- 换型。
- 其他。

接口：

```text
GET  /api/v1/admin/mes/downtimes
POST /api/v1/mes/equipment/{id}/downtime/start
POST /api/v1/mes/downtimes/{id}/end
```

停机时长按开始 / 结束时间计算。

## 11. Andon

表：

```text
mes_andon_event
```

类别：

```text
QUALITY
EQUIPMENT
MATERIAL
PROCESS
SAFETY
OTHER
```

状态：

```text
OPEN
ACKNOWLEDGED
RESOLVED
CLOSED
```

接口：

```text
GET  /api/v1/mes/andon
POST /api/v1/mes/andon
POST /api/v1/mes/andon/{id}/acknowledge
POST /api/v1/mes/andon/{id}/resolve
POST /api/v1/mes/andon/{id}/close
```

发生严重 Andon 时使用 Notification / SignalR 推送。

## 12. MES 管理端 API

### 工单执行台账

```text
GET /api/v1/admin/mes/work-orders
GET /api/v1/admin/mes/work-orders/{id}
GET /api/v1/admin/mes/work-orders/{id}/operations
```

### 报工台账

```text
GET /api/v1/admin/mes/reports
```

### 质量台账

```text
GET /api/v1/admin/mes/inspections
GET /api/v1/admin/mes/defects
```

### 设备 / 停机 / Andon

```text
GET /api/v1/admin/mes/equipment
GET /api/v1/admin/mes/equipment-states
GET /api/v1/admin/mes/downtimes
GET /api/v1/admin/mes/andon
```

## 13. Dashboard API

```text
GET /api/v1/admin/mes/dashboard
```

返回：

- 今日计划数量。
- 今日完成数量。
- 达成率。
- 合格数量。
- 不良数量。
- 良率。
- 运行设备数。
- 故障设备数。
- 当前停机数。
- 当前 Andon 数。
- 运行中工单。
- 生产线状态摘要。

细分接口：

```text
GET /api/v1/admin/mes/dashboard/lines
GET /api/v1/admin/mes/dashboard/equipment
GET /api/v1/admin/mes/dashboard/quality
GET /api/v1/admin/mes/dashboard/andon
```

供 AdminWeb、ExtJS 和 BigScreen 共用。

## 14. OEE

第一版按简单模型计算：

```text
OEE = Availability × Performance × Quality
```

### Availability

```text
实际运行时间 / 计划生产时间
```

### Performance

```text
实际产出 / 理论产出
```

### Quality

```text
合格数量 / 总报工数量
```

第一版指标可以实时计算 + 短期缓存。

数据量明确变大以后再增加日汇总表。

不要第一版提前建设复杂时序数据库。

## 15. 实时通信

SignalR 主题建议：

```text
mes:work-order-changed
mes:task-changed
mes:equipment-state-changed
mes:andon-changed
mes:dashboard-changed
```

只推变化事件。

页面初始数据仍通过 HTTP 获取。

不要用 SignalR 代替正常查询 API。

## 16. 图纸接入

工序任务详情返回当前工单应该使用的正式图纸：

```text
GET /api/v1/mes/tasks/{id}/documents
```

返回：

- 图号。
- 名称。
- 当前执行版次。
- 文件地址。
- 是否已签收。
- 换版状态。

签收：

```text
POST /api/v1/mes/documents/releases/{releaseTargetId}/acknowledge
```

MES 不允许修改图纸版本。

## 17. 权限

逻辑权限建议：

```text
mes.home

mes.execution.work-order
mes.execution.task
mes.execution.report

mes.quality.inspection
mes.quality.defect

mes.equipment.equipment
mes.equipment.downtime

mes.andon.event
```

车间工作台的数据范围按 ERP 工作中心 / 产线 / 工位和当前用户业务关系处理。

不把数据范围规则塞进通用 Permission 表。

## 18. 页面结构

```text
MES 首页

生产执行
├─ 工单执行
├─ 工序任务
└─ 报工台账

质量
├─ 质检记录
└─ 不良记录

设备
├─ 设备台账
├─ 设备状态
└─ 停机记录

Andon
└─ 异常事件
```

车间操作页可以使用更大的按钮和更少字段，不要求和后台管理列表同 UI 密度。

## 19. 与 ERP 的边界

ERP → MES：

- 生产工单 release。
- 工艺路线 / 工序快照。
- 计划数量。
- 当前 BOM / 物料。
- 图纸版次。

MES → ERP：

- 工单完成数量。
- 合格 / 不良数量。
- 完工状态。
- 实际工时。

不要通过定时扫表模拟模块同步。

同一 Core 内由 Application Service 明确调用或领域接口完成同步。

## 20. 第一阶段验收

至少跑通：

```text
ERP 下达生产工单
  ↓
MES 生成工序任务
  ↓
工位查看当前任务 + 图纸
  ↓
开工
  ↓
报工
  ↓
质检
  ↓
完工
  ↓
ERP 工单同步完成数量
```

同时能演示：

- 模拟设备 RUNNING / FAULT。
- 停机记录。
- Andon。
- OEE。
- BigScreen 实时刷新。

## 21. 暂不做

- PLC。
- OPC UA。
- SCADA。
- 高级设备维保 EAM。
- 完整 QMS。
- APS。
- 时序数据库集群。
- 机器学习预测维护。
- 自动视觉质检。

先把生产执行闭环做正确。
