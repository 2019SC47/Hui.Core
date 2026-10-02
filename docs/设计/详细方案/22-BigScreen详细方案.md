# BigScreen 详细方案

> 2026-10-03。BigScreen 是 PEMS 的独立只读可视化客户端。2D 数据驾驶舱是基础，3D 只服务确有空间关系价值的制造场景。本文是目标设计，不表示工程、接口或数据已经落地。

## 1. 产品定位

BigScreen 的定位不是“3D 科技大屏”，而是：

> **PEMS 多业务只读实时可视化平台。**

它负责把 ERP、MES、Partner、School、Mall、Community 等业务域已经授权、已经聚合的数据，以适合电视、LED 屏、会议室和持续展示终端的方式呈现。

核心原则：

1. 只读。不得办理审批、报工、库存调整、Andon 处理、财务确认等业务命令。
2. 不拥有业务主数据，不直接连接 PostgreSQL，不读取业务表自行统计。
3. 指标口径归源业务模块；BigScreen 只解释 DTO，不重新计算业务事实。
4. HTTP Snapshot 是事实恢复入口，SignalR 只是实时更新手段。
5. 2D 优先。Three.js 仅在制造空间关系、产线和设备场景使用。
6. 真实数据优先。演示数据必须显式标记 `isDemo=true`，不能冒充业务验收。
7. 不建设低代码大屏设计器、数字孪生平台、BI 平台或独立数据仓库。

BigScreen 的客户端代码固定为：

```text
systemCode = bigscreen
```

BigScreen 是客户端，不新建 `businessSystemCode=bigscreen`。页面访问仍受 ERP、MES、School 等源业务权限约束。

## 2. 产品线边界

BigScreen 与现有客户端的职责如下：

| 客户端 | 职责 |
|---|---|
| AdminWeb | 现代后台配置、运营和生产管理 |
| ExtJS | ERP/OA/School 高密度工作台 |
| UniAppWork | 移动审批、扫码、现场确认、报工和质检 |
| PartnerPortal | 外部供应商、客户、外协企业协作 |
| BigScreen | 授权后的只读指标、状态、趋势、告警和空间可视化 |

例如 Andon：

```text
MES 产生 Andon
    ↓
BigScreen 突出展示
    ↓
UniAppWork / AdminWeb / ExtJS 处理
    ↓
MES 状态变化
    ↓
BigScreen 自动刷新
```

BigScreen 不能增加“确认”“关闭”“派工”等按钮来绕过业务端。

## 3. 技术栈

首版采用：

```text
Vue 3
TypeScript
Vite
Vue Router
Pinia
ECharts
SignalR
Three.js（仅 3D 路由懒加载）
```

选择理由：

- 与 PEMS Web/AdminWeb 等前端生态一致，开发和维护成本低。
- ECharts 适合趋势、排行、分布、仪表和实时数据展示。
- Three.js 足够实现轻量厂区/车间/产线/工位/设备场景，不需要额外引入完整游戏引擎。
- Pinia 只维护客户端会话、当前主题、连接状态、轮播配置等共享状态；业务 Snapshot 以页面级 Store/Service 管理。

不引入：

- Electron 作为首版宿主；
- Cesium/GIS；
- BIM 引擎；
- 低代码 Dashboard Designer；
- 微前端；
- 独立 GraphQL；
- ClickHouse/OLAP，仅为了大屏不提前增加基础设施。

## 4. 第一阶段主题

BigScreen 首版只做三张真正有业务价值的屏。

### 4.1 经营总览 `/executive`

数据主要来自 ERP。

展示：

- 采购金额与趋势；
- 销售金额与趋势；
- 库存数量/金额摘要；
- 应付、应收与账龄摘要；
- 合同执行；
- 预算执行；
- 项目状态；
- 重点风险；
- 最近业务动态。

经营页保持 2D，不为了视觉效果强行加入 3D 地球、地图飞线和粒子背景。

### 4.2 供应链驾驶舱 `/supply-chain`

主要来自 ERP，PartnerPortal 建成后可增加外部协作指标。

核心链路：

```text
PR
→ RFQ
→ 报价
→ PO
→ 供应商响应
→ ASN
→ 收货
→ 发票
→ 应付
→ 付款
```

指标建议：

- RFQ 数量与响应率；
- 平均报价响应时间；
- PO 待确认、已确认、变更请求数量；
- ASN 在途和逾期；
- 准时交付率；
- 收货合格率；
- 供应商排名；
- 应付账龄；
- 付款进度；
- 异常单据和风险供应商。

只有真实业务记录具备国家/地区/坐标时才增加地图；禁止为了展示效果构造虚假飞线。

### 4.3 生产驾驶舱 `/production`

数据来自 ERP 工单与 MES 执行。

展示：

- 今日计划数量；
- 今日完成数量；
- 达成率；
- 在制工单；
- 工序进度；
- 合格数量/不良数量；
- 良率；
- 当前停机；
- Andon；
- 产线状态。

生产首版仍以 2D 为主。业务链稳定后再进入独立 `/workshop-3d`。

## 5. 第二阶段专题屏

首批三屏稳定后增加：

```text
/quality
/equipment
/andon
/drawing
/workshop-3d
```

### 5.1 质量 `/quality`

- 首检/巡检/终检完成情况；
- 一次合格率；
- 缺陷 Pareto；
- 不良原因趋势；
- 返工返修；
- 高风险工单。

### 5.2 设备 `/equipment`

- Running / Idle / Down / Offline；
- 开机率；
- 停机时长；
- 故障 Top；
- OEE；
- 当前关联工单。

设备数据没有真实采集来源时必须显示“模拟”或“人工状态”，不能标成实时设备数据。

### 5.3 Andon `/andon`

- 当前未关闭事件；
- 事件等级；
- 类型分布；
- 超时事件；
- 平均响应/处理时间；
- 最近事件时间线。

BigScreen 仅显示，不确认/关闭 Andon。

### 5.4 图纸 `/drawing`

- 今日下发；
- 待签收；
- 已签收；
- 换版；
- 技术变更；
- 现场反馈。

显示的是发布版和下发事实，不读取设计草稿。

## 6. 后续主题

后续按真实需要接：

```text
/school
/community
/mall
```

School 可展示：学生规模、今日课程、教室利用率、考勤、考试等聚合数据。

Community 可展示：活跃用户、内容发布、互动、在线和治理摘要。

Mall 可展示：订单、GMV、支付、售后、会员和商品库存等运营数据。

这些主题不阻塞 ERP/MES 首批大屏，也不能让 BigScreen 反向拥有这些业务域的数据模型。

## 7. 数据所有权

BigScreen 不建立业务数据库和业务统计表。

数据所有权保持：

```text
ERP       → 采购、销售、库存、合同、应收应付、预算、工单
MES       → 现场执行、质量、设备事件、Andon、OEE
Partner   → 外部企业身份和协作身份事实
School    → 教务与学校事实
Mall      → 商城事实
Community → 内容/互动事实
```

指标仍由源模块 Application Service 计算。

BigScreen 不能：

- 拉取几万条库存流水到浏览器求和；
- 读取采购列表自己统计金额；
- 用前端时间判断“逾期”；
- 自己重新定义 OEE、GMV、应付余额或良率口径。

## 8. Dashboard API 边界

首版不建立独立 Dashboard 微服务。

源模块提供紧凑聚合端点，例如：

```text
GET /api/v2/erp/dashboard/executive
GET /api/v2/erp/dashboard/supply-chain
GET /api/v2/erp/dashboard/drawing

GET /api/v2/mes/dashboard/production
GET /api/v2/mes/dashboard/quality
GET /api/v2/mes/dashboard/equipment
GET /api/v2/mes/dashboard/andon
```

后续：

```text
GET /api/v2/school/dashboard/overview
GET /api/v2/community/dashboard/overview
GET /api/v2/mall/dashboard/overview
```

如果未来一张屏必须原子地组合多个业务域，且浏览器多请求已造成明显一致性或性能问题，再在 Core 增加薄的 `DashboardAggregation` Application Service。它只能组合已有业务 DTO，不能复制源业务规则和主数据。

## 9. Dashboard DTO 约定

每个 Dashboard DTO 使用明确结构，不设计万能 JSON 卡片协议。

所有 Snapshot 至少包含：

```text
generatedAt       服务端生成时间
dataAsOf          数据实际统计截止时间
timezone          指标时区
period            统计周期或范围
isDemo            是否演示数据
refreshAfterSec   建议刷新周期
```

示例：

```json
{
  "generatedAt": "2026-10-03T08:00:00Z",
  "dataAsOf": "2026-10-03T07:59:55Z",
  "timezone": "Asia/Shanghai",
  "period": "today",
  "isDemo": false,
  "refreshAfterSec": 30,
  "plannedQty": 1200,
  "completedQty": 860,
  "achievementRate": 0.7167,
  "lines": []
}
```

服务端统一返回项目既有 `success/msg/code + data` 包络。

金额、数量、比例由服务端给出明确单位和精度。前端只负责格式化显示，不重新计算业务余额。

## 10. 权限设计

BigScreen 继续使用 System 认证和权限体系，但使用最小只读权限。

推荐权限：

```text
erp.dashboard.view
erp.dashboard.finance.view
erp.dashboard.supply-chain.view
erp.dashboard.drawing.view

mes.dashboard.view
mes.dashboard.quality.view
mes.dashboard.equipment.view
mes.dashboard.andon.view

school.dashboard.view
mall.dashboard.view
community.dashboard.view
```

权限属于源业务域，不创建：

```text
bigscreen.erp.*
bigscreen.mes.*
```

BigScreen 是客户端，不是第二套业务权限域。

财务指标单独授权。例如普通生产大屏账号具有 `erp.dashboard.view`，不代表可以看到应付/应收金额；财务卡片需要 `erp.dashboard.finance.view`。

## 11. 身份和组织上下文

第一版使用现有内部认证。

启动：

```text
登录
→ systemCode=bigscreen
→ 获取当前组织/权限上下文
→ 根据权限注册可用 Screen
→ 加载默认屏
```

组织切换后必须：

1. 停止旧 SignalR 订阅；
2. 取消在途请求；
3. 清理页面 Snapshot；
4. 加载新组织 Context；
5. 重新建立订阅。

不能让 O1 的数据在切换到 O2 后继续轮播。

### 11.1 无人值守 Kiosk

第一版不新增设备账号模型。

如果以后真实现场要求开机自动进入固定大屏，再设计受控设备配对：

- 设备注册；
- 一次性管理员配对；
- 固定组织；
- 固定只读权限；
- 可撤销设备会话；
- 短期访问 Token 自动轮换。

禁止在浏览器本地保存员工明文密码实现自动登录。

## 12. Screen Registry

客户端维护一份轻量 Screen Registry：

```ts
type ScreenDefinition = {
  code: string
  name: string
  route: string
  permission: string
  rotationEnabled: boolean
  defaultDurationSec: number
  capability?: '2d' | 'webgl'
}
```

第一批：

```text
executive
supply-chain
production
quality
equipment
andon
drawing
workshop-3d
```

Registry 只负责：

- 路由；
- 权限；
- 自动轮播；
- WebGL 能力要求。

它不是低代码大屏配置系统。页面布局、指标关系和 API Contract 仍然由代码管理。

## 13. 实时架构

启动顺序固定为：

```text
HTTP Snapshot
    ↓
渲染
    ↓
连接 SignalR
    ↓
收到变化通知
    ↓
局部更新或失效对应 Snapshot
```

SignalR 事件建议只携带必要定位信息：

```json
{
  "topic": "mes.equipment.changed",
  "entityId": "...",
  "revision": 18,
  "occurredAt": "2026-10-03T08:01:12Z"
}
```

对于设备状态等高频简单数据，可以推送小型状态增量；但断线重连后仍必须重新请求 HTTP Snapshot。

BigScreen 不假设 SignalR 永不丢消息。

## 14. 轮询和数据陈旧

即使 SignalR 已连接，也保留低频 Snapshot 校准。

典型建议：

| 数据 | 建议 |
|---|---|
| 经营指标 | 30–60 秒 |
| 供应链 | 15–30 秒 |
| 生产摘要 | 10–30 秒 |
| Andon | SignalR + 10–15 秒校准 |
| 设备状态 | SignalR + 15–30 秒校准 |

实际周期由 DTO 的 `refreshAfterSec` 给出。

屏幕必须展示：

```text
实时连接：已连接 / 重连中 / 已断开
数据时间：2026-10-03 16:08:22
```

超过主题允许的陈旧阈值后显示：

```text
数据可能已过期
最后更新时间：16:04:11
```

禁止断网后继续播放动画并让用户误认为数据仍实时。

## 15. 缓存

高频聚合查询允许服务端短缓存，常见范围 5–30 秒。

缓存键必须至少包含：

```text
orgId
permission/data scope
screen/query parameters
period
```

财务权限不同的账号不能共享一份包含财务指标的缓存结果。

业务变化事件可以使对应 Dashboard Cache 失效；不要每个业务写操作都同步计算整张大屏。

## 16. UI 设计语言

BigScreen 使用“现代工业驾驶舱”，而不是传统满屏蓝色科技模板。

视觉原则：

- 深色中性背景；
- 少量品牌强调色；
- 大数字靠字号和留白形成层级；
- 图表弱化装饰线；
- 异常比正常更醒目；
- 远距离可读；
- 信息密度高但不拥挤。

状态色语义：

```text
正常      success
注意      warning
异常      danger
离线      muted
处理中    info
```

避免：

- 每张卡发光；
- 六边形装饰堆叠；
- 无意义粒子；
- 假地图飞线；
- 所有数字使用渐变发光字体；
- 3D 场景压缩核心指标可读空间。

具体颜色使用设计 Token，不在业务组件硬编码大量十六进制值。

## 17. 基准分辨率和缩放

设计基准：

```text
1920 × 1080
```

主要支持：

```text
1920 × 1080
2560 × 1440
3840 × 2160
```

16:9 页面采用等比缩放：

```text
scale = min(viewportWidth / 1920, viewportHeight / 1080)
```

非 16:9 屏幕允许留黑边或背景延伸，不拉伸卡片。

BigScreen 不为手机适配，不用移动端响应式规则破坏大屏布局。

## 18. 页面布局

2D 页面优先使用 CSS Grid，而不是大量绝对定位。

典型结构：

```text
ScreenShell
├── ScreenHeader
│   ├── 标题
│   ├── 当前组织/主题
│   ├── 数据时间
│   └── 连接状态
├── MainGrid
│   ├── MetricZone
│   ├── PrimaryVisualization
│   ├── TrendZone
│   └── RiskZone
└── ScreenFooter
    └── 可选轮播/来源说明
```

不为每个图表单独请求 API。页面 Service 先取得 Snapshot，再把对应数据传给组件。

## 19. 公共组件

第一版只抽真实复用组件：

```text
ScreenShell
ScreenHeader
MetricCard
MetricGroup
TrendChart
RankingChart
ProgressList
StatusGrid
AlarmList
EmptyPanel
StaleDataBanner
ConnectionIndicator
```

不建设：

```text
UniversalDashboard
UniversalChartRenderer
JSONLayoutDesigner
```

ECharts option 可以由每个专题的 chart adapter 生成，不需要万能 DSL。

## 20. Three.js 车间

`/workshop-3d` 是独立专题，不进入首屏 Bundle。

路由进入后才动态加载：

```text
three
GLTFLoader
3D 模型资源
```

逻辑层级：

```text
厂区
→ 车间
→ 生产线
→ 工位
→ 设备
```

ERP/MES 只返回业务逻辑对象和状态：

```text
id
code
name
parentId
state
runningOrderNo
andonLevel
modelKey
```

视觉坐标、旋转、缩放和模型资源第一版保存在 BigScreen 场景配置中，不塞进 ERP/MES 业务表。

只有确实需要运营人员在线调整场景后，再评审场景配置管理表。

## 21. 3D 表现规则

设备状态通过材质、轮廓和简洁标识表达：

```text
Running  → 正常
Idle     → 待机
Down     → 故障
Offline  → 离线
```

不把动画速度、颜色等视觉值当成业务状态。

用户可：

- 平移/缩放/有限旋转；
- 点击产线/工位/设备查看只读摘要；
- 聚焦 Andon 或异常设备；
- 返回全景。

不提供：

- 修改设备；
- 拖动工位保存；
- 编辑工艺；
- 处理 Andon；
- 编辑工单。

## 22. WebGL 降级

进入 3D 前检测 WebGL 能力。

无法使用 WebGL、模型加载失败或 GPU 性能不足时：

```text
/workshop-3d
    ↓
展示明确降级提示
    ↓
切换 /production 的 2D 产线状态视图
```

3D 失败不能让整套 BigScreen 无法使用。

## 23. 性能预算

首版要求：

1. 普通 2D 页面首屏不加载 Three.js 和 GLB。
2. Snapshot 返回紧凑 DTO，禁止一次传输大量原始流水。
3. ECharts 页面离开时必须 dispose。
4. SignalR 订阅页面退出/主题切换时必须解除。
5. Three.js 场景退出时 dispose geometry/material/texture/renderer 和事件监听。
6. 4K 屏幕 Three.js `devicePixelRatio` 需要设上限，默认不超过 2，目标设备可进一步降至 1.5。
7. 3D 模型按层级/区域加载，不一次加载整厂高精模型。

目标验收值以部署机器实测为准，建议基线：

- 2D 页面持续动画无明显掉帧；
- 3D 目标设备稳定不低于 30 FPS；
- 页面连续运行 8 小时无持续内存增长；
- 主题反复切换后订阅、Timer、Chart、Three Resource 数量可恢复。

不为了追求固定 FPS 隐藏真实业务信息。

## 24. 轮播模式

支持可选轮播：

```text
executive 60s
supply-chain 60s
production 45s
quality 45s
```

轮播只在 Screen Registry 中对已授权页面生效。

发生高等级 Andon 时可以暂停普通轮播并切到 `/andon`，但这只是显示策略；事件处理仍在生产管理端完成。

告警解除后是否自动恢复原页由客户端本地状态决定，不写业务表。

## 25. 浏览器部署

第一版采用普通 Web 部署：

```text
Vite build
→ Nginx / 静态站点
→ Edge / Chromium
→ Kiosk 全屏
```

推荐现场：

```text
Mini PC
+ 显示器 / 电视 / LED 控制终端
+ Edge/Chromium kiosk
```

暂不使用 Electron 包装 BigScreen。

只有真实需求出现以下能力时再增加薄桌面壳：

- Windows 开机自启统一管理；
- 自动升级；
- 多屏窗口控制；
- 本地设备或串口；
- 浏览器 kiosk 无法满足的系统策略。

即使增加壳，BigScreen Web 页面仍保持单一业务实现。

## 26. 项目目录

建议：

```text
BigScreen/
├── src/
│   ├── app/
│   │   ├── router/
│   │   ├── bootstrap/
│   │   └── screenRegistry.ts
│   ├── api/
│   ├── components/
│   ├── charts/
│   ├── realtime/
│   ├── stores/
│   ├── screens/
│   │   ├── executive/
│   │   ├── supply-chain/
│   │   ├── production/
│   │   ├── quality/
│   │   ├── equipment/
│   │   ├── andon/
│   │   ├── drawing/
│   │   └── workshop-3d/
│   ├── three/
│   ├── styles/
│   └── assets/
├── public/
└── package.json
```

`three/` 不被普通 Screen 公共入口静态引用，保证 2D Bundle 可独立拆包。

## 27. 错误与空状态

大屏同样需要完整状态：

```text
Loading
Empty
Error
Stale
Offline
PermissionDenied
Demo
```

要求：

- 无数据不能自动生成随机图表；
- 无权限直接隐藏该 Screen 或展示授权提示；
- 部分模块失败时其他区域仍可工作；
- 数据陈旧明确展示最后成功时间；
- Demo 数据带持续可见的“演示数据”标识。

## 28. 时间和统计口径

所有涉及“今日、昨日、本周、班次、趋势”的指标由服务端明确：

- 时区；
- 业务日边界；
- 班次边界；
- 时间范围；
- 聚合截止时间。

前端不使用浏览器本地日期重新切分业务数据。

OEE、良率、达成率、GMV、应付余额等公式在业务模块固定并形成文档说明，BigScreen 不自行推导另一套公式。

## 29. 可追溯性

大屏指标需要能解释“为什么是这个数字”。

DTO 可按场景返回：

- `metricCode`；
- `sourceModule`；
- `period`；
- `dataAsOf`；
- 可选的 read-only drilldown key。

BigScreen 的 Drilldown 仍只调用只读摘要接口，不直接加载后台全量管理表。

对于财务、库存和生产关键指标，验收时必须能用源业务查询核对结果。

## 30. 安全

BigScreen 终端经常处于公共可见区域，因此需要额外注意：

- 默认不显示手机号、身份证、详细地址、银行信息等敏感字段；
- 人员展示优先姓名/工号的最小摘要；
- 页面不返回隐含在 Tooltip 中的敏感数据；
- 浏览器 DevTools 能访问到的数据也必须是授权后允许展示的数据；
- Kiosk Token 使用只读最小权限；
- 日志不记录 Access Token 和敏感业务内容。

## 31. 第一批 Core 契约

首批只要求三个 Snapshot：

```text
GET /api/v2/erp/dashboard/executive
GET /api/v2/erp/dashboard/supply-chain
GET /api/v2/mes/dashboard/production
```

如果 MES 尚未形成稳定事实，`production` 可以先由 ERP 工单 + 明确标记的 MES 模拟执行数据构成，但返回必须 `isDemo=true`，不能作为 MES 正式验收证据。

首批不为图表拆十几个小 API。

## 32. 第一批页面契约

### ExecutiveSnapshot

至少包含：

```text
meta
procurement
sales
inventory
payable
receivable
contracts
budget
projects
risks
recentEvents
```

### SupplyChainSnapshot

至少包含：

```text
meta
rfq
quotations
purchaseOrders
supplierResponses
asn
receipts
quality
payables
payments
supplierRanking
risks
```

### ProductionSnapshot

至少包含：

```text
meta
plan
output
wip
quality
lines
activeOrders
andonSummary
risks
```

具体字段在 Core DTO 落地时固定，不使用 `Dictionary<string,object>` 作为长期契约。

## 33. 开发批次

### B0：指标与契约

- 明确首批三个 Screen；
- 固定指标定义、单位、时区、统计周期；
- 固定权限；
- Core 建三个 Snapshot DTO/接口；
- 建测试数据和人工核对样本。

完成门槛：同一指标能从业务事实复算，不先建 BigScreen 工程制造假数据。

### B1：工程和 2D 框架

- 创建 `BigScreen`；
- Vue/TS/Vite/Router/Pinia；
- Aster/BigScreen Token；
- `ScreenShell`；
- 1920×1080 ScaleBox；
- Context/权限；
- Loading/Empty/Error/Stale；
- 构建与 Nginx 深路由。

### B2：经营总览

- Executive Snapshot；
- KPI；
- 趋势；
- 风险；
- 最近动态；
- 4K/1080P 验收。

### B3：供应链驾驶舱

- RFQ→报价→PO→ASN→收货→应付付款；
- PartnerPortal 接入后增加供应商外部响应；
- 供应商排行和异常；
- 财务权限裁剪。

### B4：生产驾驶舱

- 工单；
- 产线；
- 计划/实际；
- 质量；
- Andon；
- SignalR + Snapshot 校准。

### B5：专题屏

- Quality；
- Equipment；
- Andon；
- Drawing。

### B6：3D 车间

- GLB 场景；
- 产线/设备绑定；
- 只读详情；
- Andon 聚焦；
- WebGL 降级；
- GPU/内存压测。

### B7：Kiosk 和持续运行

- Nginx；
- Chromium/Edge kiosk；
- 自动轮播；
- 断网/重连；
- 8 小时持续运行；
- 故障恢复；
- 发布和回退说明。

## 34. 验收场景

### BS01 经营指标一致性

ERP 创建/修改真实采购、销售、库存和资金事实后刷新经营大屏；关键数字与 ERP 管理查询一致。没有权限的财务数据不得出现在响应中。

### BS02 供应链往返

内部发布 RFQ，PartnerPortal 供应商提交报价并响应 PO/ASN；BigScreen 供应链状态更新。供应商 B 不能影响供应商 A 的统计范围。

### BS03 生产实时

ERP 发布工单，MES 开工/报工；BigScreen 先通过 HTTP 得到正确快照，再接收实时变化。断开 SignalR 后继续显示最后更新时间；重连重新拉快照后恢复一致。

### BS04 Andon

MES 产生高等级 Andon，大屏突出显示并可自动进入 Andon Screen；在 UniAppWork 处理后大屏更新。大屏本身没有关闭事件接口。

### BS05 组织隔离

O1 大屏切到 O2 后取消 O1 请求/订阅，清空 O1 Snapshot。任何迟到响应都不能重新填入 O2 页面。

### BS06 长时间运行

自动轮播至少 8 小时，多次进入/退出 3D；内存不持续上涨，Chart/SignalR/Timer/WebGL 资源能释放，断网恢复后页面不需要人工刷新。

### BS07 分辨率

1920×1080、2560×1440、3840×2160 检查文字可读、布局不重叠、图表不变形；非 16:9 允许留边但不拉伸。

### BS08 3D 降级

禁用 WebGL 或制造模型加载失败，`/workshop-3d` 明确提示并可回退 `/production`；经营/供应链等 2D 屏完全不受影响。

## 35. 不做范围

首版明确不做：

- 低代码大屏编辑器；
- 用户自由拖拽布局并持久化；
- 独立 BI/报表平台；
- ClickHouse/数据仓库；
- 全厂数字孪生；
- BIM；
- GIS；
- CAD 编辑；
- 3D 场景在线编辑器；
- 工业设备协议接入；
- 业务审批/报工/处理按钮；
- 为每个客户定制一套动态 DSL。

## 36. 后续扩展判断

只有满足真实需求再扩：

| 能力 | 启动条件 |
|---|---|
| 设备 Kiosk 身份 | 有无人值守固定终端且普通账号登录不可接受 |
| DashboardAggregation | 一张屏需要多个业务域且多请求造成实际一致性/性能问题 |
| Electron 壳 | 浏览器 kiosk 无法满足开机、自更新、多屏或系统控制 |
| 场景配置后台 | 3D 工位位置频繁变化，代码配置维护成本已明显过高 |
| 数据仓库/OLAP | PostgreSQL 聚合经过索引/缓存优化后仍有实测瓶颈 |
| 复杂数字孪生 | 真实生产场景要求空间仿真、控制和历史回放，而不只是状态展示 |

## 37. 最终边界

BigScreen 的长期结构保持：

```text
业务系统负责事实
        ↓
业务模块聚合 DTO
        ↓
BigScreen Snapshot
        ↓
ECharts / 2D
        ↓
必要制造场景 Three.js
```

BigScreen 的价值是“让真实业务状态一眼看懂”，不是通过 3D、特效或低代码证明技术复杂度。
