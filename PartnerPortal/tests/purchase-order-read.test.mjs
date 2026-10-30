import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8')
}

const api = read('src/api/purchaseOrder.ts')
const list = read('src/views/supplier/PurchaseOrderListView.vue')
const detail = read('src/views/supplier/PurchaseOrderDetailView.vue')
const router = read('src/router/index.ts')
const layout = read('src/layouts/AppLayout.vue')
const store = read('src/stores/company.ts')
const workbench = read('src/views/workbench/WorkbenchView.vue')

// 1. 契约锁定：调用路径与 Core PartnerController 实际路由一致，仅两个只读 GET
assert.match(api, /http\.get\('\/api\/v1\/partner\/supplier\/purchase-orders', \{ params: input \}\)/)
assert.match(api, /http\.get\(`\/api\/v1\/partner\/supplier\/purchase-orders\/\$\{id\}`\)/)
assert.doesNotMatch(api, /http\.(post|put|delete)/)
assert.doesNotMatch(`${api}\n${list}\n${detail}`, /\/admin\//)

// 2. 状态口径：白名单只有三种真实履约状态，过时字面值与 CLOSED 不得进入过滤和文案
assert.match(api, /PURCHASE_ORDER_VISIBLE_STATUSES = \['OPEN', 'PARTIALLY_RECEIVED', 'RECEIVED'\]/)
assert.doesNotMatch(`${api}\n${list}\n${detail}`, /APPROVED|CLOSED/)

// 3. 分页在服务端：total 用后端 totalCount，翻页/改页大小都重新请求
assert.match(list, /:total="totalCount"/)
assert.match(list, /v-model:current-page="page"/)
assert.match(list, /v-model:page-size="pageSize"/)
assert.match(list, /@current-change="loadData"/)
assert.match(list, /pageIndex: page\.value/)
assert.match(list, /pageSize: pageSize\.value/)
assert.match(list, /keyword: query\.value\.keyword\.trim\(\) \|\| undefined/)

// 4. 状态筛选只由白名单驱动，白名单外的值不下发
assert.match(list, /PURCHASE_ORDER_VISIBLE_STATUSES as readonly string\[\]\)\.includes\(query\.value\.status\)/)
assert.match(list, /value: 'OPEN'/)
assert.match(list, /value: 'PARTIALLY_RECEIVED'/)
assert.match(list, /value: 'RECEIVED'/)

// 5. 迟到响应与企业上下文：列表/详情都有票号守卫，切企业重载，错误提示只在请求层弹一次
assert.match(list, /let loadSeq = 0/)
assert.match(list, /seq !== loadSeq/)
assert.match(list, /companyStore\.currentCompanyId !== companyId/)
assert.match(list, /isStaleCompanyError/)
assert.match(list, /watch\(\(\) => companyStore\.currentCompanyId/)
assert.doesNotMatch(list, /ElMessage\.error/)
assert.match(detail, /let detailSeq = 0/)
assert.match(detail, /seq !== detailSeq/)
assert.match(detail, /watch\(orderId/)
assert.doesNotMatch(detail, /reportRequestError/)

// 6. 失败/无权态：详情页有页面级失败态与重试入口
assert.match(detail, /route\.params\.id/)
assert.match(detail, /loadError/)
assert.match(detail, /重新加载/)
assert.match(detail, /返回订单列表/)
assert.match(list, /没有找到符合条件的采购订单/)
assert.match(list, /暂无可见采购订单/)

// 7. 行交付数量对比是详情页价值点：receivedQty 与 orderedQty 必须成对展示
assert.match(detail, /el-progress/)
assert.match(detail, /item\.receivedQty \/ item\.orderedQty/)
assert.match(detail, /已收 \{\{ formatQty\(row\.receivedQty\) \}\} \/ 订购 \{\{ formatQty\(row\.orderedQty\)/)

// 8. 只读边界：无确认/拒绝/ASN 任何按钮或入口
assert.doesNotMatch(`${api}\n${list}\n${detail}`, /确认订单|拒绝订单|提交送货|送货通知|ASN/i)
assert.doesNotMatch(detail, /el-button[^>]*type="primary"[^>]*@click="handle(Confirm|Reject|Submit)/)

// 9. 菜单与路由接线：路由注册 + requiresPurchaseOrder 守卫 + 菜单按 purchase_order 模块授权
assert.match(router, /path: 'supplier\/purchase-orders'/)
assert.match(router, /path: 'supplier\/purchase-orders\/:id'/)
assert.equal((router.match(/requiresPurchaseOrder: true/g) ?? []).length, 2)
assert.match(router, /to\.meta\.requiresPurchaseOrder && !companyStore\.hasPurchaseOrderAccess/)
assert.match(store, /hasPurchaseOrderAccess = computed\(\(\) => allowedModules\.value\.includes\('purchase_order'\)\)/)
assert.match(layout, /index="\/supplier\/purchase-orders" v-if="companyStore\.hasPurchaseOrderAccess"/)
assert.match(workbench, /hasPurchaseOrderAccess/)
assert.match(workbench, /router\.push\('\/supplier\/purchase-orders'\)/)

// 10. 列表跳详情与路由参数一致，不出现单数旧路径
assert.match(list, /router\.push\(`\/supplier\/purchase-orders\/\$\{orderId\}`\)/)
assert.doesNotMatch(`${list}\n${detail}\n${workbench}`, /\/supplier\/purchase-order['"`]/)

console.log('[PASS] PartnerPortal 采购订单只读契约、状态白名单、服务端分页与只读边界')
