# WorkBuddy Agent 完成记录：BigScreen 核验与构建修复（首次通过 npm run build）

- 时间：2026-10-03 21:32
- 范围：`BigScreen/`（Vue3 + Vite6 + ECharts + SignalR，展示端只读）
- 性质：待办清单「BigScreen 核验（npm install + 类型检查）」落地；核验发现工程从未通过构建，修复了唯一阻塞项

## 核验结果

### 1. 依赖安装

`npm install`（managed node 22.22.2）成功，exit 0。

### 2. 源码契约审查（只读，全部对上）

- API 契约逐条核对 Core 源码：`/v1/internal/auth/prepare|login`（InternalAuthController，限流 15/min）、`/v1/auth/me`、`/v1/system/permissions/me`（PermissionSelfServiceController）、`/v1/system/orgs/mine|switch`（OrgSelfServiceController）、`/v2/erp/dashboard/executive|supply-chain`（ErpDashboardController）全部存在。
- DTO 对齐：`ExecutiveSnapshotDto` / `SupplyChainSnapshotDto`（ErpDashboardDtos.cs）与 BigScreen `types/dashboard.ts` 逐字段一致，含 meta/Availability/CurrencyAmount 等嵌套结构。
- envelope 处理正确：ErpDashboardController 走 `ApiResponse<T>` 包装，BigScreen http.ts 解包逻辑与 Core 实际行为匹配。
- 工程质量良好：401 刷新单飞（refreshPromise 复用）、dashboard hub 自动重连 + 订阅驱动刷新、快照 stale 检测（dataAsOf + staleAfterSec）、路由级权限门控（erp.dashboard.view / erp.dashboard.supply-chain.view）、生产屏为诚实占位（MES 未接入，不用 Mock 冒充数据，与边界文档一致）。

### 3. 发现并修复的唯一阻塞项 — `BigScreen/src/api/http.ts`

**vue-tsc 首跑 1 个错误**：`TS2345` — 响应拦截器把 `response.data` 断言成 `ApiResponse<unknown>` 后返回 `unknown`，不满足 axios 1.7 拦截器签名（要求返回 `AxiosResponse`）。即 BigScreen 在此之前**从未通过 `npm run build`**（build 脚本前置 `vue-tsc --noEmit`）。

**修复**：照搬 Web `src/api/http.ts` 的成熟模式，改为泛型解包函数——

```ts
function unwrapResponse<T>(data: T | ApiResponse<T>): T {
  if (data && typeof data === 'object' && 'success' in data && 'data' in data) {
    const envelope = data as ApiResponse<T>
    if (!envelope.success) throw new Error(envelope.msg)
    return envelope.data
  }
  return data
}

http.interceptors.response.use(response => unwrapResponse(response.data), ...)
```

纯类型层改动，运行逻辑逐行等价（守卫条件、抛错时机、返回值完全不变）。这是让工程能构建的唯一必要修改，未夹带其它改动。

### 4. 验证（修复后）

- `vue-tsc --noEmit`：EXIT=0，零错误；
- `vite build`：EXIT=0，692 modules / 5.41s；产物分包健康——echarts 独立 chunk 823KB（gzip 270KB）、vendor 215KB、network（axios+signalr）107KB、三屏各自代码分割；仅 signalr 依赖 PURE 注释既有告警，与 Web 端一致。

## 观察项（未改，仅记录）

- BigScreen http.ts 错误文案只取 `data.msg`；Core 非 2xx 走 ABP 错误模型（`{error:{message}}`）时拿不到真实信息。Web 端 `extractMessage` 已有 `error.message`/`detail`/`title` 兜底。属行为增强，非阻塞，等确认后再做。
- dashboard hub 的 accessTokenFactory 取 localStorage，恢复的过期 token 会让 hub 起连失败重试；因大屏页面同时有 HTTP 轮询（401 管道会刷新 token），下一轮重试即自愈，暂不需要处理。

## 未完成 / 待确认

- 运行态联调（Core 起 5000 + 真实登录 + SignalR 推送）未做，属实机验收；
- `mes.dashboard.view` 权限码对应的生产屏在 MES 模块落地前保持占位；
- UW3 动作批仍等 CoreAgent（Core ERP HttpApi 复查仍停在 18:54 查询四端点）。
