import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

console.log('>>> [ExtJS] 运行请购页候选隔离与跨域权限核对...')

const request = read('hui/app/view/erp/purchase/Request.js')
const project = read('hui/app/view/erp/master/Project.js')
const warehouse = read('hui/app/view/erp/master/Warehouse.js')

// 1. 三份候选必须各自收失败，任何一个 403 都不能连带打死其余候选
for (const key of ['project', 'dept', 'material']) {
  assert.match(request, new RegExp(`\\}, failed\\('${key}'\\)\\)`, ''), `候选 ${key} 缺少独立失败分支`)
}
assert.doesNotMatch(request, /\/\/ 候选拉不到只影响明细行的选择与项目名回显/, '整批兜底不得再吞掉失败原因')

// 2. 失败必须可见：三个下拉都取 candidateEmptyText，并把 Core 原文带出来
assert.match(request, /function candidateEmptyText\(key, readyText\)[\s\S]*error\.title/, '空态必须保留 Core 原文')
assert.equal(
  [...request.matchAll(/emptyText: candidateEmptyText\('(project|dept|material)',/g)].length,
  3,
  '三个下拉都要接入候选失败空态'
)

// 3. 请购页调的部门端点属 admin/system 域，项目与物料属 admin/erp 域
const requested = [...request.matchAll(/Hui\.util\.Api\.request\(\{url: '(admin\/[^'?]+)/g)].map((m) => m[1])

assert.ok(requested.includes('admin/system/departments'), '请购页应仍在拉部门候选')
assert.ok(requested.some((url) => url.startsWith('admin/erp/')), '请购页本域候选不得丢失')

// 4. Core 授权现状：PLATFORM_OPS 有 erp.purchase.request 但没有 system.department，
//    所以普通运营角色进请购页时部门候选必然 403。Core 若补齐授权，本条变红，提示前端可回收失败文案。
const opsGrants = read('../Core/sql/seed/062_adminweb_erp_stock_finance_menu.sql')
const systemGrants = read('../Core/sql/seed/026_extjs_resources.sql')

assert.ok(opsGrants.includes("('PLATFORM_OPS', 'erp.purchase.request')"), 'PLATFORM_OPS 应仍持有请购菜单授权')
assert.ok(!systemGrants.includes("('PLATFORM_OPS', 'system.department')"), 'PLATFORM_OPS 已获部门只读，前端失败文案可以收口')
assert.ok(systemGrants.includes("('SYSTEM_ADMIN', 'system.department')"), 'system.department 仍应只授 SYSTEM_ADMIN')

// 5. 基础资料两页不受影响：erp.master.* 与 system.employee 同授 SYSTEM_ADMIN，不存在跨域 403
const masterSeed = read('../Core/sql/seed/026_adminweb_resources.sql')

assert.ok(masterSeed.includes("('SYSTEM_ADMIN', 'erp.master.project')"), '项目菜单授权变动需同步本用例')
assert.ok(masterSeed.includes("('SYSTEM_ADMIN', 'erp.master.warehouse')"), '仓库菜单授权变动需同步本用例')
assert.ok(systemGrants.includes("('SYSTEM_ADMIN', 'system.employee')"), 'system.employee 仍应只授 SYSTEM_ADMIN')
for (const [label, source] of [['Project', project], ['Warehouse', warehouse]]) {
  assert.match(source, /admin\/system\/employees/, `${label} 仍按在职员工组装负责人候选`)
  assert.doesNotMatch(source, /Promise\.all/, `${label} 的负责人候选应保持独立请求`)
}

console.log('[PASS] 请购候选按域隔离、失败可见，跨域授权差额已按 Core 现状锁定')
