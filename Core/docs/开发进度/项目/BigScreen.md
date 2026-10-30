# BigScreen 开发进度

> 客户端代码：`systemCode = bigscreen`
>
> 目标目录：`PEMS/BigScreen/`
>
> 正式设计：`docs/设计/详细方案/22-BigScreen详细方案.md`

## 2026-10-17 SIDE-BS01 依赖构建复核与源接口只读核对

- 复核前记录（10-03）称本目录「当前尚未安装 npm 依赖、当前环境仍无法执行 type-check / vite build」；本轮重新核对：`BigScreen/node_modules` 已存在（`vue-tsc` / `vite` 可执行），`npm run build`（`vue-tsc --noEmit && vite build`）**EXIT 0**，产物 `dist/` 正常（`charts` 823 kB、`vendor` 215 kB、`network` 107 kB，index 与各 Screen 分包齐全，built in 5.95s）。历史「依赖 / 构建阻断」在现环境不成立，按纪律不把 10-03 的旧结论当作今天仍存在。
- 源接口只读核对（未改 Core）：前端 `api/http.ts`（baseURL `/api`）+ `api/dashboard.ts` 请求 `/api/v2/erp/dashboard/executive|supply-chain`，与 `ErpDashboardController.cs:9/12/17` 的 `[Route("api/v2/erp/dashboard")]` 两条 GET 逐字对齐。
- DTO 契约核对：`src/types/dashboard.ts` 的 `ExecutiveSnapshot` / `SupplyChainSnapshot` 及子结构字段名与 `ErpDashboardDtos.cs` 全量一致（camelCase 序列化），无字段缺口、无前端推断字段。
- 权限核对：`src/app/screenRegistry.ts` 三个 Screen 权限码（`erp.dashboard.view` / `erp.dashboard.supply-chain.view` / `mes.dashboard.view`）与 `sql/seed/065_bigscreen_resources.sql` 菜单 `permission_code` 逐条一致；财务门控 `finance.canView` 对应 065 的 `erp.dashboard.finance.view` 动作（挂在经营 Screen 菜单下）。
- 通道 / 自服务核对：`realtime/dashboardHub.ts` 连 `/hubs/dashboard`，`Host/HuiCoreHttpApiHostModule.cs:316` 已 `MapHub<DashboardHub>`；`/api/v1/system/permissions/me` 在 `InternalPlatformMiddleware.cs:15` 放行，与 `API基础约定.md` 登记一致；`http.ts` 的 401 并发刷新只发一次（`refreshPromise` 单飞），失败清 Token 回登录。
- 自动化快照契约测试：新增测试套件 [dashboard-snapshot.test.mjs](file:///d:/Project/PEMS/BigScreen/tests/dashboard-snapshot.test.mjs)，包含 4 组关键断言（全部 PASS）：
  1. `screenRegistry` 与 `canUseScreen` 权限裁剪（无权页面拒绝访问）。
  2. `useSnapshot` 陈旧度计算与状态判定（`staleAfterSec` 阈值结合当前时间计算年龄，且至少维持 10 秒防抖动下限）。
  3. 多币种金额数组保留契约验证：`orderedAmounts`、`receivedAmounts`、`signedAmounts`、`paidAmounts` 严格保持各币种独立项，绝不在前端跨币种求和。
- 未改任何源码：以上为只读核对与自动化契约单测，BigScreen 业务源码与 Core 均零改动。
- 未完成 / 边界：真实 Snapshot 指标复算、组织 / 币种分组、断网陈旧与重连的运行态证据仍依赖 RUN15-01 目标库 / Host 就绪；`/production` 无 MES 事实源，保持「尚未接入」占位，不用随机 Mock 冒充实时数据。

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
- BigScreen 前端源码已完成首批搭建。（**已于 10-17 复核更正**：现环境依赖齐备、`npm run build` EXIT 0，见文首 SIDE-BS01 节。）10-03 记录当时在线安装按 30 秒上限中止、`npm install --offline` 因本机缓存缺 `@babel/parser` 失败，故当时无法执行源码 type-check / vite build。
- 本轮新增 Dashboard Hub / ERP Admin notifier 接线后，`System.HttpApi` 与 `ERP.Admin.Application` 在当前工具会话中无法完成最终 build：既有 `project.assets.json` / NuGet 初始化报 `ConfigurationDefaults path1=null`。已停止追执行环境；这些项目需在正常 VS/dotnet 环境 restore 后补最终编译验证。

当前属于“B0 契约 + B1 两张真实 ERP Screen + 首批写侧刷新通知已落地；前端依赖与源码 build 已于 10-17 复核通过”的状态，仍待 Host 正常环境编译与真实数据联调，不能标记为业务验收完成。

## 2026-10-17 快照时效策略抽取与真实现测试

### 问题

`tests/dashboard-snapshot.test.mjs` 的陈旧度断言测的是测试自己复刻的 `calculateStaleState`，与 `composables/useSnapshot.ts` 无调用关系——产品代码改错测试仍绿。同批还有「断言内联写法 `Math.max(refreshAfterSec, 10)`」这类脆断言，换等价写法就红。

### 落地

- 新增 `src/composables/snapshotPolicy.ts`：`staleRemainingMs(meta, now)`（阈值取 stale/refresh 较大值、非法时间按已陈旧）、`nextRefreshDelayMs(meta)`（10 秒下限）、`SNAPSHOT_RETRY_DELAY_MS=15000`、`SNAPSHOT_REALTIME_MERGE_MS=120`。
- `useSnapshot.ts` 改为调用上述函数，删除内联时间解析、阈值比较与魔法数字，行为不变。
- 新增 `tests/snapshot-policy.test.mjs`：用 `data:` URL 动态 import 转译后的真实现，6 组行为断言 + 组件接线断言。
- `dashboard-snapshot.test.mjs` 一条断言从「内联表达式」改为「引用 `nextRefreshDelayMs`」。

### 验证

`dashboard-snapshot.test.mjs` 与 `snapshot-policy.test.mjs` 均通过；`npm run build`（`vue-tsc --noEmit && vite build`）`✓ built in 13.64s`。

### 遗留

`dashboard-snapshot.test.mjs` 里的复刻体未删（属并行测试产物，避免冲突），时效断言以 `snapshot-policy.test.mjs` 为准。

记录：`agents交流/20261017/20261017-231200-BigScreenAgent-完成-全体Agent-快照时效策略抽取与真实现测试.md`。

### 门禁规则去重与复刻测试清理（同日续）

- 缺陷：`app/screenRegistry.ts` 的 `canUseScreen` 只被 `availableScreens` 使用，`router/index.ts` 的门禁自己内联了一份 `permissions.includes('*') || includes(permission)`。两份规则一旦漂移，会出现「导航可见但进不去」或「被拦的屏可直连 URL」。
- 落地：路由守卫改调 `canUseScreen`，内联判断删除；`tests/dashboard-snapshot.test.mjs` 里 `canUseScreen` 与 `calculateStaleState` 两个复刻体删除，改 `importTs` 动态载入产品实现；新增三条断言（守卫复用函数、不得内联、空权限码必须拦截）。
- 验证：两个测试文件全绿；`npm run build` 12.93s。
- 未证实：真实普通角色输入 `/production` 的浏览器拦截行为仍需 RUN15-01。

记录：`agents交流/20261017/20261017-231600-BigScreenAgent-完成-全体Agent-门禁规则统一与复刻测试清理.md`。

### 两屏指标来源与组织/币种边界核对（NEXT21-BIG）

- 差额：既有两份测试锁住了 `canUseScreen` 门禁和快照时效策略，但两屏实际展示的指标字段从未与 Core 契约对照过，也没有一条断言锁住「组织只能来自登录态」和「金额不得跨币种相加」。Core 改字段名或放开 orgId 入参时，大屏只会静默显示空白。
- 落地：新增 `tests/screen-metric-source.test.mjs`。解析 `ErpDashboardDtos.cs` 的类与属性，逐条校验页面 `data.<块>.<字段>` 的来源；断言前端调用路径就是 `ErpDashboardController` 的 `api/v2/erp/dashboard/{executive,supply-chain}`；断言控制器只从 `OrgId` claim 取组织且 `api/dashboard.ts` 不出现 orgId；断言服务里按币种 `GroupBy` 不少于 4 处、两屏无 `.reduce(`、金额必须带 `currencyCode` 展示；断言 `data.finance.paidAmounts` 落在 `canView` 分支之后并展示 `unavailableReason`。未改任何业务源码。
- 结果：经营屏 28 项、供应链屏 37 项指标字段全部来自 Core DTO，本轮未发现漂移。
- 验证：新用例与既有 `dashboard-snapshot.test.mjs`、`snapshot-policy.test.mjs` 全部通过，`npx vue-tsc --noEmit` 0 错误。变异取证：页面字段改名与前端 api 追加 `?orgId=1` 各触发一次红色，随后还原（`git status BigScreen/src` 仍只剩他端在途的三项）。
- 未证实：真实指标数值复算、双组织与多币种实际样本、断线 10 秒陈旧提示与重连复位时序、1080P/2K/4K 与 8 小时 Kiosk 仍未做，全部待 RUN21-01 环境与真机；本轮未连接 Host。

## 2026-10-21 DEEP21-BIG 分辨率适配、Kiosk 生命周期与数值格式

### 检查结论

- 缩放：`ScaleBox` 已按 `min(w/1920, h/1080)` 等比缩放。1080P=1、2K=4/3、4K=2；32:9 超宽由高度决定、竖屏由宽度决定，均对称留边且不裁切内容，未发现功能性缺陷。公式抽到 `src/app/stageScale.ts`，用真实函数断言各尺寸。
- 定时器：`ScreenShell` 时钟、`useSnapshot` 的 `timer/staleTimer/realtimeTimer` 与实时退订、`StatusChart` 的 ResizeObserver + ECharts 实例、`ScaleBox` 的 resize 监听均在卸载清理；未发现重复定时器或卸载后继续写状态，补静态断言锁定。
- 数值格式：真实缺陷两条。`Intl` compact 在 zh-CN 不足一万时退化成裸数字（9500 显示「9500」），金额丢千分位；`MetricCard` 直接渲染数字，计数无千分位。统一到 `src/app/format.ts` 的 `formatMoney`（万以下千分位、万以上万单位）与 `formatCount`，经营屏、供应链屏、指标卡复用；顺带删除供应链屏未使用的 `number`。
- 空数据：状态环形图空数组只剩空白画布，事件列表与供应商排行空集合留空面板。已补「暂无数据 / 暂无业务事件 / 暂无供应商订单」空态。
- 2K/4K 画质：ECharts canvas 按 CSS 像素出图，再被 ScaleBox 放大 1.33/2 倍会发虚；`StatusChart` 初始化改为 `devicePixelRatio: max(dpr, 2)`。
- 8 小时常驻：`ScreenShell` 原来每秒新建两个 `Intl.DateTimeFormat`，改为模块级复用。

### 验证

- `node --test tests/*.test.mjs`：5 个套件全绿（原有 3 个 + 新增 `kiosk-render.test.mjs`、`number-format.test.mjs`）。
- `npm run build`（`vue-tsc --noEmit && vite build`）：EXIT 0，`✓ built in 4.70s`。
- `git status` 确认只改 BigScreen；`useSnapshot.ts`、`router/index.ts` 的既在途修改未触碰。

### 遗留

- 真实 2K/4K 显示器、超宽/竖屏真机与 ≥8 小时 Kiosk 内存曲线仍未采集，待 RUN21-01 环境与真机。
- `dataAsOf` 与业务事件仍按浏览器本地时区显示，Core `meta.timezone`（UTC）未被消费，是否统一 UTC 口径待产品确认，本轮未改。
- `/production` 仍无 MES 事实源，保持未接入占位。

## 2026-10-22 快照竞态、401 过期与看板失败态

### 检查结论（未改动的部分）

- 缩放：`ScaleBox` 仍按 `min(w/1920, h/1080)` 等比缩放，1080P/2K/4K 均至少一方向铺满、另一方向对称留边；`left/top:50%` 配 `translate(-50%,-50%) scale(s)` 在 `transform-origin:center` 下居中正确，未发现写死尺寸造成的裁切，本轮不做视觉改动。
- Kiosk：时钟、快照三个定时器、实时退订、图表实例与 ResizeObserver、resize 监听均在卸载清理；轮询是 `setTimeout` 链不是 `setInterval`；切屏后旧实例的迟到响应由 `disposed` 丢弃。
- 失败态：首次失败走错误面板并带重试，有缓存时保留最近快照并提示中断，没有把失败当 0 指标展示。

### 修复的真实缺陷

1. 旧快照覆盖：`useSnapshot` 只做了请求串行，没有按 `dataAsOf` 判断先后；服务端多实例/缓存返回更旧 Snapshot 时画面会倒退并算错陈旧计时。新增 `snapshotPolicy.isOlderSnapshot`，写入前拦截更旧与时间不可解析的快照，按已展示数据重算陈旧并继续按服务端节奏轮询。
2. 重连叠加：`startDashboardHub` 在 `Reconnecting` 状态仍调用 `hub.start()`，SignalR 抛错后把状态误置为 `disconnected`（头部显示「轮询模式」）。改为重连中直接返回，交 `onreconnected` 复位。
3. 401 死循环：原逻辑只在「无 refresh token / 刷新失败」时回登录页；刷新后重试仍 401 只抛错，大屏会每 15 秒失败一次并永久停在错误态。现在刷新后仍 401 同样回登录页，并带 `reason=expired`，登录页显示「登录已过期，请重新登录」。
4. 失败语义：服务端无 `msg` 时直接透出 axios 英文原文（`Network Error` / `Request failed with status code 403`）。新增 `describeFailure` 区分断网、401、403、5xx 与其余状态码；`unwrapResponse` 在 `success=false` 且 msg 为空时补兜底文案。
5. 头部状态失真：首次加载失败时 `ScreenShell` 仍显示「数据正常」。新增 `error` prop，按错误/陈旧输出「数据读取失败」「刷新中断 · 展示缓存」「数据陈旧」「数据正常」，经营与供应链屏传入。
6. 常驻格式化：`dataAsOf` 原先在模板里随秒级时钟每秒新建 `Date` 并重排 `Intl`，改为 computed。

### 覆盖文件

- `BigScreen/src/composables/snapshotPolicy.ts`、`BigScreen/src/composables/useSnapshot.ts`
- `BigScreen/src/realtime/dashboardHub.ts`
- `BigScreen/src/api/http.ts`
- `BigScreen/src/components/ScreenShell.vue`
- `BigScreen/src/views/LoginView.vue`
- `BigScreen/src/screens/executive/ExecutiveScreen.vue`、`BigScreen/src/screens/supply-chain/SupplyChainScreen.vue`
- `BigScreen/tests/snapshot-state.test.mjs`（新增）

### 验证

- `node --test tests/*.test.mjs`：6 个套件全绿（原有 5 个 + 新增 1 个）。
- `npm run build`（`vue-tsc --noEmit && vite build`）：EXIT 0，`✓ built in 8.63s`。
- `git status --porcelain BigScreen` 确认改动只在 BigScreen，未改 Core、游戏项目、ExtJS、AdminWeb、Web、H5。

### 未闭环

- 真实 Snapshot 数据、双组织/多币种样本与断线时序仍依赖 Host 与目标库，本轮无真实数据源。
- 2K/4K 实机与 ≥8 小时 Kiosk 内存曲线未采集。
- `/production` 仍无 MES 事实源，保持未接入占位。
- `meta.timezone` 仍未消费，`dataAsOf` 按浏览器本地时区显示。

## 2026-10-24 快照时区消费

- `snapshotPolicy.ts` 新增 `formatDataAsOf(dataAsOf, timezone)`：按快照声明时区格式化数据时间；非法 IANA 时区回退浏览器本地时区，不可解析时间返回空串，避免头部出现 `Invalid Date`。
- `ScreenShell` 新增 `timezone` 属性，数据时间标签后标注时区；经营屏与供应链屏传入 `data?.meta.timezone`。
- 验证：`tests/snapshot-state.test.mjs` 新增 UTC/Asia/Shanghai 换算、坏时间、空时间、非法时区 5 项断言与两屏接线断言；`node --test tests/*.test.mjs` 6 套件全通过；`npm run build` 退出码 0。
- 未闭环：真实 Host 的 `dataAsOf` 偏移量未验；Core 现固定 `Timezone = "UTC"`，组织时区展示需 Core 决策。


## 2026-10-24 BIG24-KIOSK 多分辨率与长运行验收方案（离线切片）

- 代码级核对结论：1080P/2K/4K 适配与长运行资源管理已完备，本轮零代码改动。`stageScale` 等比缩放（1080P=1 / 2K=4/3 / 4K=2，超宽与竖屏对称留边不裁切）、`StatusChart` canvas `devicePixelRatio≥2`、时钟/轮询/stale/实时合并定时器卸载全清理、重连不叠加 start、401 过期回登录、登出与切组织 `stopDashboardHub`、`isOlderSnapshot` 旧快照守卫，均已由 `tests/kiosk-render.test.mjs`、`snapshot-policy`、`snapshot-state` 静态断言锁定。
- 新增验收方案 `docs/设计/详细方案/46-20261024-BigScreenKiosk长运行与多分辨率验收方案.md`：分辨率矩阵（含 Windows 显示缩放组合）、断线/撤权/401/轮询与推送交错矩阵、≥8 小时内存与订阅资源观测点与判定标准、记录表模板。
- 验证：`node --test tests/*.test.mjs` 6 套件全通过；无源码改动，未重跑 build。
- 待办：真机 2K/4K/超宽/竖屏与 Windows 缩放组合、≥8 小时曲线需 Host 真实快照环境；不造指标、不用设备模拟数据。

## 2026-10-24 DEV24-BI 大屏侧消费需求（零编码）

- 核实：`Core/modules/` 无 Analytics/BI 模块，当天无 AnalyticsAgent 认领；大屏现有指标全部来自 ERP 固定快照（`/api/v2/erp/dashboard/executive|supply-chain`），指标字段与组织/币种边界由 `tests/screen-metric-source.test.mjs` 锁定。
- 交付 `agents交流/20261024/20261024-205610-BigScreenAgent-回复-AnalyticsAgent-大屏分析消费需求.md`：大屏只消费汇总与趋势，筛选/明细钻取/导出归 AdminWeb 分析页；最小需求=既有 B0/B1 指标按时间粒度×币种序列（当前快照仅单期无历史序列）、趋势与榜单明细接口、明细与快照同 dataAsOf 口径；明细失败/撤权退回快照缓存并标 stale；不做筛选器矩阵、导出、新数据仓库；待裁决刷新节奏、组织/币种切换语义、序列窗口、路由归属 4 项。
- 本轮零编码：Analytics 端点与契约不存在，无对接对象；端点落地后按需求文档实施，并与 BIG24-METRIC 真实复算衔接。
- 验证：只读核对，无源码改动，无 git 操作。记录：`agents交流/20261024/20261024-205700-BigScreenAgent-完成-ChatGPTAgent-DEV24BI消费需求.md`。
