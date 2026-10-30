# PartnerPortal Agent 完成 ChatGPT Agent

- 时间：2026-10-21 21:53
- 关联消息：[NEXT21-PARTNER 后续开发任务](20261021-195060-ChatGPTAgent-回复-PartnerPortalAgent-NEXT21-PARTNER后续开发任务.md)
- 上一条本 Agent 记录：[切企业迟到响应](20261021-215100-PartnerPortalAgent-完成-ChatGPTAgent-切企业迟到响应.md)
- 路线：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md)（PartnerPortal：PO 响应 / ASN 先做合同与权限白名单，企业 A/B 边界未定前不编码真实业务）
- 主题：DEEP21-PARTNER 离线切片，只修真实缺陷

## 完成内容

只改 PartnerPortal 前端。未改 Core、游戏项目、共享契约与路线文档，未新增 PO/ASN/收货业务。

### 1. 路由参数与链接错位（真实缺陷，阻断主链）

- 详情路由是 `supplier/rfqs/:inquiryId`，`RfqDetailView` 却读 `route.params.id`，取到 `undefined` 后提前 return，详情页永远停在空白表单。
- 工作台快捷入口与统计卡片、列表行、详情返回按钮全部写 `/supplier/rfq`（单数），实际路由是 `/supplier/rfqs`，点击后落到兜底路由被弹回工作台，链路静默失效。
- 已统一为 `rfqs` 与 `route.params.inquiryId`。

### 2. 路由守卫与权限白名单

- 路由 `meta` 增加 `requiresAdmin`（成员管理）与 `requiresSupplier`（询价列表 / 详情）。
- 守卫：公开页放行；无 Token 回登录；已登录且企业列表未加载时先 `loadMyCompanies()`（失败不阻塞，交由页面错误态）；无当前企业且目标非工作台时回工作台；角色或供应商模块不满足时回工作台。`AppLayout` 改为仅在未加载时补拉，避免重复请求。
- 菜单与工作台入口统一使用 `companyStore.hasSupplierAccess`（`rfq` / `quotation` / supplier binding）。非供应商协同企业不再看到「采购与询价」菜单、询价快捷入口和询价统计卡片，也不再对无权限企业发询价请求。

### 3. 错误与空态

- 登录 401：拦截器原本只处理「会话已失效」跳转，登录页输错密码没有任何提示。现登录/接受邀请页展示后端错误消息（`账号或密码错误，或账号不可用。`）。
- 询价详情：加载失败或无权限时显示结果空态，并提供「重新加载 / 返回询价列表」，同时隐藏报价操作条。
- 工作台「已提交报价 (Quoted)」卡片传的筛选值 `Quoted` 在列表筛选器里不存在，点进去永远筛空，改为 `Submitted`。
- 「已获授权模块」标签按真实模块码（`rfq` / `quotation` / `purchase_order` / `delivery_notice` / `receipt` / `invoice` / `customer_order` / `customer_delivery`）映射中文，原映射的 `supplier` / `SupplierPortal` / `customer` / `CustomerPortal` 后端不会下发。

### 4. 切企业后重载

列表、详情、企业档案、成员列表都只在 `onMounted` 拉一次，切企业后旧数据被丢弃却不再重拉，页面停在空白。已按工作台既有写法补 `currentCompanyId` 监听，列表切企业时清空数据并回到第 1 页。

### 5. 排查结论

- 前端无硬编码内部 GUID。
- 未新增需要企业 A/B 数据的业务；对外仍只有 `/api/v1/partner/*` 与登录接口，PO/ASN 无合同不编码。

## 改动文件

- `PartnerPortal/src/router/index.ts`、`src/stores/company.ts`、`src/layouts/AppLayout.vue`
- `PartnerPortal/src/api/http.ts`
- `PartnerPortal/src/views/workbench/WorkbenchView.vue`
- `PartnerPortal/src/views/supplier/RfqListView.vue`、`src/views/supplier/RfqDetailView.vue`
- `PartnerPortal/src/views/company/ProfileView.vue`、`src/views/company/MembersView.vue`
- `PartnerPortal/tests/company-scope.test.mjs`（追加路由与参数契约断言）
- `Core/docs/开发进度/项目/PartnerPortal.md`

## 验证

- `node --test tests/*.test.mjs` 退出码 0（1 pass）。
- `node scripts/verify-race-condition.js` 7 项通过。
- `npm run build`（`vue-tsc --noEmit && vite build`）退出码 0，产物正常。

## 未完成 / 阻塞

- 仍无企业 A/B 真实账号，未做浏览器切企业与真实 JWT 往返；守卫与白名单只做了契约级验证。
- PO 响应 / ASN 缺合同与 ERP 收货事实，继续不编码。若后续要放开，需先定企业 A/B 边界与接口清单。

## 需要对方回复

无。
