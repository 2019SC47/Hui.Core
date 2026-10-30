const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const root = path.resolve(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

const delivery = read('hui/app/view/erp/sales/Delivery.js')
const transfer = read('hui/app/view/erp/stock/Transfer.js')
const shell = read('hui/app/view/main/MainController.js')
const actions = read('../Core/sql/seed/039_erp_sales_transfer_permissions.sql')
const menu = read('../Core/sql/seed/047_extjs_erp_sales_stock_menu.sql')

// Core 侧动作码与 API 绑定的现行口径，页面门控必须跟着这两个码
assert.match(actions, /'erp\.sales\.delivery\.post', '销售出库过账'/)
assert.match(actions, /'erp\.stock\.transfer\.post', '仓间调拨过账'/)
assert.match(actions, /set permission_code = 'erp\.sales\.delivery\.post'[\s\S]{0,120}?url like '\/api\/v1\/admin\/erp\/deliveries%\/post'/)
assert.match(actions, /set permission_code = 'erp\.stock\.transfer\.post'[\s\S]{0,120}?url like '\/api\/v1\/admin\/erp\/stock-transfers%\/post'/)
assert.match(menu, /'erp\.sales\.delivery\.post', '发货过账', 'erp\.sales\.delivery'/)
assert.match(menu, /'erp\.stock\.transfer\.post', '调拨过账', 'erp\.stock\.transfer'/)

// 外壳的权限缓存是门控的唯一来源，页面不得自造第二套判定
assert.match(shell, /window\.AppPermissions = window\.AppPermissions \|\| \{[\s\S]{0,160}?can: function \(code\)/)
assert.match(delivery, /function can\(code\) \{\s*\n\s*return !!\(window\.AppPermissions && window\.AppPermissions\.can\(code\)\);/)
assert.match(transfer, /function can\(code\) \{\s*\n\s*return !!\(window\.AppPermissions && window\.AppPermissions\.can\(code\)\);/)

function guardBlock(source, opener) {
    const start = source.indexOf(opener)
    assert.notEqual(start, -1, `未找到门控起点：${opener}`)
    const end = source.indexOf('}', start + opener.length)
    assert.notEqual(end, -1, `门控块未闭合：${opener}`)

    return source.slice(start, end)
}

const deliveryGuard = guardBlock(delivery, "if (!can('erp.sales.delivery.post')) {")

assert.match(deliveryGuard, /hui-cell-sub/)
assert.doesNotMatch(deliveryGuard, /data-act="post"/)
assert.match(delivery, /can\('erp\.sales\.delivery\.post'\)[\s\S]{0,400}?data-act="post"/)
assert.match(delivery, /url: 'admin\/erp\/deliveries\/' \+ record\.get\('id'\) \+ '\/post'/)

const transferPost = guardBlock(transfer, "var post = can('erp.stock.transfer.post')")

assert.match(transferPost, /\?\s*'<a class="hui-link" data-act="post">过账<\/a>'/)
assert.match(transferPost, /:\s*'<span class="hui-cell-sub">无过账权限<\/span>'/)
assert.match(transfer, /data-act="cancel"/)
assert.match(transfer, /url: 'admin\/erp\/stock-transfers\/' \+ record\.get\('id'\) \+ '\/post'/)

console.log('[PASS] ExtJS ERP 过账动作门控与 Core 动作码一致')
