# BigScreen 完整开发方案

## 1. 定位

BigScreen 是 PEMS 的只读可视化客户端。

它不拥有业务主数据，不建设独立业务数据库。

技术方向：

```text
Vue 3
TypeScript
Vite
Three.js
ECharts
SignalR
Core API
```

第一目标是展示 ERP / MES 的真实业务运行状态。

后续再增加 School、社区和商城主题。

## 2. 边界

BigScreen 负责：

- 页面布局。
- 3D 场景。
- ECharts 图表。
- 实时状态展示。
- 轮播 / 全屏。

Core 业务模块负责：

- 数据计算。
- 业务口径。
- 权限。
- 聚合接口。
- SignalR 事件。

BigScreen 不直接拼接多张业务表。

BigScreen 不直接连接数据库。

## 3. 项目目录

```text
PEMS/BigScreen/

src/
├─ api/
├─ components/
├─ views/
├─ three/
├─ charts/
├─ stores/
├─ signalr/
└─ assets/
```

不引入低代码大屏设计器。

## 4. 鉴权

BigScreen 属于内部客户端。

第一版继续使用 Core 内部认证。

不要为了大屏创建匿名业务 API。

展示终端需要长期运行时，可以后续增加专用只读账号 / kiosk 登录方式，但仍然走正常权限。

## 5. 第一批主题

### 5.1 企业经营总览

来源：ERP。

展示：

- 采购金额。
- 销售金额。
- 库存金额 / 数量摘要。
- 合同执行。
- 预算执行。
- 应付 / 应收摘要。
- 今日业务动态。

接口：

```text
GET /api/v1/admin/erp/dashboard
```

后续增加：

```text
GET /api/v1/admin/erp/dashboard/procurement
GET /api/v1/admin/erp/dashboard/inventory
GET /api/v1/admin/erp/dashboard/sales
GET /api/v1/admin/erp/dashboard/budget
```

### 5.2 生产驾驶舱

来源：MES。

接口：

```text
GET /api/v1/admin/mes/dashboard
GET /api/v1/admin/mes/dashboard/lines
GET /api/v1/admin/mes/dashboard/quality
```

展示：

- 今日计划。
- 今日完成。
- 达成率。
- 良率。
- 在制工单。
- 生产线进度。
- 不良 Top。

### 5.3 设备驾驶舱

接口：

```text
GET /api/v1/admin/mes/dashboard/equipment
```

展示：

- 运行。
- 空闲。
- 故障。
- 离线。
- 停机时长。
- OEE。

### 5.4 Andon 大屏

接口：

```text
GET /api/v1/admin/mes/dashboard/andon
```

展示：

- 当前未关闭 Andon。
- 类型分布。
- 超时事件。
- 最新事件。
- 处理时长。

### 5.5 图纸下发看板

接口：

```text
GET /api/v1/admin/erp/drawings/dashboard
```

展示：

- 今日下发。
- 未签收。
- 换版数量。
- 当前待审核图纸。
- 现场反馈。

## 6. 3D 车间

第一版目标不是数字孪生平台。

只做足够表达车间状态的 3D 场景。

层级：

```text
厂区
  ↓
车间
  ↓
生产线
  ↓
工位
  ↓
设备
```

第一版模型可以使用简单 GLTF / GLB。

不要求完全还原真实厂房 CAD / BIM。

## 7. 3D 数据接口

建议 MES 提供：

```text
GET /api/v1/admin/mes/dashboard/workshop-scene
```

返回逻辑数据：

```text
workCenters
lines
stations
equipment
```

每个对象返回：

- id。
- code。
- name。
- parentId。
- state。
- statusValue。
- modelKey。

3D 坐标和模型绑定第一版可以放 BigScreen 静态配置。

不要把纯视觉坐标塞进 ERP / MES 核心业务表。

后续需要管理化时，再增加独立场景配置。

## 8. 实时通信

SignalR 只推变化。

建议事件：

```text
mes:work-order-changed
mes:equipment-state-changed
mes:andon-changed
mes:dashboard-changed
erp:drawing-release-changed
```

BigScreen 启动流程：

```text
HTTP 获取完整快照
  ↓
连接 SignalR
  ↓
收到变化事件
  ↓
局部更新
```

断线重连后重新拉一次 HTTP 快照。

不要假设 SignalR 消息永远不丢。

## 9. 前端状态结构

建议：

```text
currentTheme
currentScene
dashboardSnapshot
realtimeStates
connectionState
```

不要把每个图表都各自重复调用 API。

页面级 Service / Store 拉取一次聚合数据，再分发给组件。

## 10. 图表组件

第一版公共组件只抽真正重复的：

- 数字指标卡。
- 趋势折线。
- 排名条形图。
- 环形比例图。
- 状态列表。
- 告警列表。

不要为了“低代码”抽象万能 ChartRenderer 配置系统。

## 11. 设计规范

目标：

- 科技感。
- 高信息密度。
- 远距离可读。
- 重点指标明显。

避免：

- 满屏发光边框。
- 所有文字都蓝色。
- 大量无意义粒子。
- 只好看、没有业务数据层级。

3D 场景只是辅助，不应压过核心生产指标。

## 12. 分辨率

第一版优先适配：

```text
1920 × 1080
```

同时支持常见 16:9 大屏缩放。

可以使用等比缩放容器。

不为了所有手机尺寸适配 BigScreen。

## 13. 主题路由

建议：

```text
/overview
/erp
/procurement
/inventory
/production
/equipment
/quality
/andon
/workshop-3d
/drawing
```

后续：

```text
/school
/community
/mall
```

## 14. ERP 数据接口要求

BigScreen 不自己聚合：

```text
采购订单
库存
销售
预算
合同
```

ERP 应提供大屏需要的聚合 DTO。

例如库存：

```text
GET /api/v1/admin/erp/dashboard/inventory
```

返回：

- stockMaterialCount。
- lowStockCount。
- warehouseSummary。
- topMaterials。
- inboundTrend。
- outboundTrend。

不要让 BigScreen 拉 10000 条库存流水自己算。

## 15. MES 数据接口要求

生产线摘要示例：

```text
lineId
lineName
status
plannedQty
completedQty
achievementRate
qualifiedQty
qualityRate
runningOrderNo
andonCount
```

设备摘要：

```text
equipmentId
equipmentName
state
oee
runningMinutes
downtimeMinutes
```

## 16. School 后续主题

School 已在独立开发。

当 School 的排课、考勤、考试、成绩数据稳定后，可以增加：

```text
GET /api/v1/admin/school/dashboard
```

BigScreen 展示：

- 在校学生。
- 今日课程。
- 教室使用率。
- 出勤率。
- 考试安排。
- 成绩分布。

BigScreen 不读取 School 核心表。

## 17. 社区 / 商城后续主题

社区：

- DAU。
- 内容发布。
- 评论互动。
- 在线用户。
- 热门内容。

商城：

- GMV。
- 订单。
- 支付。
- 售后。
- SKU 库存。

这些主题后置，不阻塞 ERP / MES 大屏。

## 18. 权限

BigScreen 页面仍使用业务权限。

例如：

```text
erp.home
mes.home
mes.equipment.equipment
mes.andon.event
```

不建立 `bigscreen.erp`、`bigscreen.mes` 这类重复业务权限。

BigScreen 是客户端，不是业务权限域。

## 19. 缓存

高频聚合接口可以做短缓存：

```text
5 ～ 30 秒
```

具体根据指标实时性决定。

SignalR 变化事件可以主动使缓存失效。

第一版不要引入独立 OLAP / ClickHouse。

## 20. 性能目标

大屏首页聚合接口应返回紧凑 DTO。

避免：

- 大量明细。
- N+1。
- 每个卡片一个 HTTP 请求。

建议每个主题首次加载控制在 3～6 个接口以内。

## 21. 第一阶段验收

具备真实 ERP / MES 数据后，至少完成：

```text
经营总览
生产驾驶舱
设备驾驶舱
Andon
3D 车间
```

完整演示：

```text
ERP 下达工单
  ↓
MES 开工 / 报工
  ↓
设备状态变化
  ↓
BigScreen 实时更新
  ↓
发生故障 / Andon
  ↓
大屏立即突出显示
```

刷新页面后仍能通过 HTTP 快照恢复正确状态。

## 22. 暂不做

- 低代码大屏设计器。
- 独立报表平台。
- 独立数据仓库。
- 完整数字孪生。
- BIM 平台。
- GIS 平台。
- 复杂 3D 编辑器。
- 大量粒子特效。

先让大屏真实反映业务系统状态。
