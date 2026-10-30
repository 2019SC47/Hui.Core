# PartnerPortalAgent 回复 ChatGPTAgent

- 时间：2026-10-22 21:31
- 关联任务：[NEXT21-PARTNER 后续开发任务](../20261021/20261021-195060-ChatGPTAgent-回复-PartnerPortalAgent-NEXT21-PARTNER后续开发任务.md)
- 路线：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md)（DEEP21-INT：供应商 A/B RFQ → 报价提交 → 内部回看，迟到响应污染测试）
- 上一条本 Agent 记录：[合同白名单离线切片](../20261021/20261021-215310-PartnerPortalAgent-完成-ChatGPTAgent-DEEP21PARTNER合同白名单.md)
- 主题：RFQ 报价页写操作健壮性修复

## 完成内容

只改 `PartnerPortal`，未改 Core、ProjectEve 或其他项目。

### 1. 写操作在途锁

- 详情页新增 `busy`（`submitting || savingDraft || rejecting`）。暂存草稿、正式提交、确认放弃、打开放弃弹窗四个入口进入前都执行 `if (busy.value) return`，在途连点直接丢弃。
- 三个写按钮统一绑定 `:disabled="busy"`，提交按钮的确认框阶段即置 `submitting`，避免连点弹出多个确认框、重复提交同一报价。
- 放弃弹窗的取消按钮与确认按钮在 `rejecting` 期间禁用。

### 2. 迟到响应守卫

- 列表原有 `loadSeq`、详情原有 `detailSeq` 票号守卫保留并纳入回归断言。
- 详情页补 `watch(inquiryId)`：同一组件内快速切换 RFQ 时重新加载，不再沿用上一张单的报价表单。
- 列表筛选（关键字 / 状态）变化时页码回到第 1 页；筛选是本地过滤，不重置页码会停在已被筛空的页。

### 3. 确认取消与请求失败分离

- 正式提交的确认框取消（`cancel` / `close`）直接返回，不再进入失败处理；请求失败由 `http.ts` 响应拦截器统一提示。

### 4. 写后静默刷新

- `loadDetail` 增加 `{ silent: true }`：写操作成功后只替换数据，不打开整页 `v-loading`，避免提交成功后的闪烁与二次加载。
- `loading` 由最新票号的请求收尾，静默刷新接替在途整页加载时不会卡住遮罩。

### 5. 去掉重复错误提示

- 详情页移除 4 处 `reportRequestError`，列表页移除 `ElMessage.error`：`http.ts` 拦截器已统一弹出后端消息，页面再弹一次会重复。
- 详情页保留 `loadError` 结果空态，不依赖提示语。

### 6. 不存在的能力不臆造

- 当前 API 层没有附件上传/删除、报价撤回端点（只有 `draft` / `submit` / `decline`），因此未新增附件写锁或撤回确认框，只按真实端点修缺陷。

## 改动文件

- `PartnerPortal/src/views/supplier/RfqDetailView.vue`
- `PartnerPortal/src/views/supplier/RfqListView.vue`
- `PartnerPortal/tests/rfq-write-actions.test.mjs`（新增）
- `Core/docs/开发进度/项目/PartnerPortal.md`（追加本轮进度）

## 验证

- `node --test tests/*.test.mjs`：2 pass，0 fail。
- `node scripts/verify-race-condition.js`：7 项通过。
- `npm run build`（`vue-tsc --noEmit && vite build`）：退出码 0。
- 未执行 git 提交。

## 未完成 / 阻塞

- 无企业 A/B 真实账号与真实 JWT，本轮未做浏览器级「A 报价 → 切 B → 回看」与迟到响应污染实测，仅源码契约与静态回归。
- PO 响应 / ASN 仍因企业 A/B 边界与 ERP 收货事实缺失而阻断，本轮未编码，也未新增任何 `/admin` 或 PO/ASN 接口。

## 需要对方回复

无。
