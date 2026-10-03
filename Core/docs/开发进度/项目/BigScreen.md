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
- [x] `PEMS/BigScreen/` 工程已创建：Vue 3 + TypeScript + Vite + Router + Pinia + ECharts 依赖骨架，首批 Screen 路由已落地。
- [x] ERP 首批 Dashboard DTO/API 已实现：`GET /api/v2/erp/dashboard/executive`、`GET /api/v2/erp/dashboard/supply-chain`。
- [ ] MES `ProductionSnapshot` 尚未实现：当前仓库没有 MES 业务模块或生产事实模型，`/production` 明确显示“尚未接入”，不使用随机 Mock 冒充实时数据。
- [x] BigScreen 客户端宿主/权限种子已登记：`systemCode=bigscreen`，`065_bigscreen_resources.sql` 登记经营、供应链、生产三张 Screen 及财务指标二级权限。
- [x] BigScreen 登录、组织切换、权限裁剪已接现有内部认证；新增 `GET /api/v1/system/permissions/me` 作为非 admin 的会话自服务权限入口。
- [x] BigScreen HTTP 已补 Refresh Token 无感续期；并发 401 只刷新一次，失败清理会话回登录页，满足长时间展示基础要求。
- [x] Dashboard SignalR 通道骨架已落：`/hubs/dashboard` 强制 internal Token，并按组织 + Screen 权限分组；BigScreen 页面进入后订阅对应 Screen 的刷新通知，切组织/退出会断开旧连接。
- [x] ERP 首批写侧刷新通知已接入：询价/报价、采购订单及审批状态、收货确认/库存入库、销售订单/发货过账、合同、项目、付款、物料安全库存等核心变化在提交后触发对应 Screen 重拉 Snapshot。
- [x] SignalR 长运行恢复已补：JWT 查询串统一支持 `/hubs/*`；首次连接失败每 15 秒轻量重试；通知撞上轮询时合并为一次尾随刷新，页面卸载后不再重新挂定时器。
- [x] 经营/供应链首屏已落 1920×1080 `ScaleBox`、`ScreenShell`、指标卡、风险、陈旧数据保留与数据源未接入状态。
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

## 4. 2026-10-03 B0/B1 第一批

- ERP Dashboard 使用新的用户侧 `ERP.Application.Contracts / Application / HttpApi`，与 `ERP.Admin.*` 物理分离。
- `/api/v2/erp/dashboard/**` 仍要求内部平台 Token，并经过动态 API 权限校验；财务金额还要求 `erp.dashboard.finance.view`。
- `ExecutiveSnapshot` 当前覆盖采购、销售、库存、合同、项目、应付/付款、风险与最新业务事件；应收、预算没有事实模型时返回 `available=false + reason`。
- `SupplyChainSnapshot` 当前覆盖询价、报价、采购订单、收货批次/拒收行、应付/付款、供应商订单排行与异常；PartnerPortal 响应和 ASN 未落事实模型时明确返回未接入。
- 采购金额已改为按币种返回，禁止把不同币种直接相加；采购履约改为单据明细行完成率，禁止跨物料/UOM 直接汇总数量。
- 采购金额、履约率、供应商排行只统计 `OPEN / PARTIALLY_RECEIVED / RECEIVED / CLOSED` 有效执行订单，不把草稿、退回、拒绝、终止订单混入经营金额。
- 收货质量只统计 `CONFIRMED` 收货单；采购收货闭环补齐 `OPEN → PARTIALLY_RECEIVED → RECEIVED`，部分收货后允许继续收货。
- 组织级库存按物料跨仓汇总后判断安全库存；同一物料不会因多仓重复计数。错误的跨物料 `OnHandQty / ReservedQty` 总量已从 Dashboard DTO 删除。
- 销售订单模型没有币种字段，库存成本也没有币种/汇率维度，因此经营屏不再展示“销售金额 / 库存金额”这两个无可靠币种语义的 KPI，改为执行中销售单与库存物料数。
- 项目结束日、采购预计到货日、应付到期日统一按“早于今天”判逾期，今天到期不提前报红；询价报价截止只展示“已到截止时间”，在正式关闭/定标流程落地前不再伪装成异常风险。
- 供应商排行按有效采购订单数排序，金额仅按币种分别展示；标题已从“采购额排行”改为“订单排行”。
- 新增只读核对脚本 `sql/verify/erp_dashboard_snapshot_checks.sql`，用于按组织逐项对比采购、收货、库存、销售、合同、项目和财务 Snapshot；该目录不在 DbInit 注册迁移列表内。
- ERP 币种编码增加历史一致性保护：被供应商报价或采购订单引用后不可改编码，避免历史单据和 Dashboard 币种标签随基础资料改名。
- Snapshot Meta 已增加 `staleAfterSec`；前端按 `dataAsOf` 真实年龄判断陈旧，不再只在请求失败时标记 stale。
- 前端已建立登录、组织上下文、权限 Screen Registry、HTTP Snapshot 定时校准、Refresh Token 无感续期与 stale 保留。
- Dashboard Hub 已完成 ERP 首批写侧接线；通知只负责让客户端重拉 HTTP Snapshot，不传业务事实。客户端首次连接失败会每 15 秒重试，自动重连成功后立即重拉当前 Screen Snapshot；自动重连彻底结束后也继续进入轻量重试。MES 尚未接写侧，HTTP Snapshot 轮询仍是断线/漏通知兜底。
- 实时通知增加 120ms 合并窗口；同一事务连续产生多个 DashboardChanged 时合并为一次重拉。若通知撞上正在执行的 HTTP 请求，则保留一次尾随刷新，避免旧快照覆盖最新提交。
- Dashboard notifier 提供 Contracts 层 Null 实现；ERP Admin 独立宿主不依赖 SignalR 也可正常解析服务，System HttpApi 启动时显式替换为 SignalR 实现。
- ERP 写侧已覆盖：询价保存/发布、报价保存/提交、采购订单保存与 Workflow 状态变化、收货单创建/确认、库存入库过账、销售订单创建、发货过账、合同创建/签署、项目保存/启停/删除、实际付款过账、物料保存/启停。库存调拨不广播，因为当前经营库存指标按组织级物料汇总，仓间调拨不改变该口径。
- 经营屏继续使用现有真实聚合补充展示：合同已签金额按币种显示；供应链屏展示收货无拒收率及采购完成行数，不新增前端自行统计口径。
- Core 验证：`Hui.Core.ERP.Application` 最新改动 build 0 warning / 0 error；`System.Application.Contracts` build 0 warning / 0 error；本轮改动 `git diff --check` 通过。最新一次复核已包含日期边界、无币种金额移除、询价截止语义和组织级库存口径。
- BigScreen 前端源码已完成首批搭建，但当前目录尚未安装 npm 依赖。在线安装按 30 秒上限中止；`npm install --offline` 明确因本机缓存缺 `@babel/parser` 失败，因此当前环境仍无法执行源码 type-check / vite build。
- 本轮新增 Dashboard Hub / ERP Admin notifier 接线后，`System.HttpApi` 与 `ERP.Admin.Application` 在当前工具会话中无法完成最终 build：既有 `project.assets.json` / NuGet 初始化报 `ConfigurationDefaults path1=null`。已停止追执行环境；这些项目需在正常 VS/dotnet 环境 restore 后补最终编译验证。

当前属于“B0 契约 + B1 两张真实 ERP Screen + 首批写侧刷新通知已落地，待前端依赖安装、Host 正常环境编译和真实数据联调”的状态，不能标记为业务验收完成。
