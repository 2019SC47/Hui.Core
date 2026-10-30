const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8')

let tests = 0

// 列表页：查询/翻页竞态用票号丢弃旧页
const orderView = read('src/views/mall/order/index.vue')

assert.match(orderView, /let loadTicket = 0/, '订单列表缺少加载票号')
assert.match(
  orderView,
  /const ticket = \+\+loadTicket[\s\S]{0,400}?if \(ticket !== loadTicket\) return/,
  '订单列表未在回写前校验票号'
)
assert.match(
  orderView,
  /catch \{[\s\S]{0,120}?if \(ticket === loadTicket && !background\) loadError\.value = true/,
  '订单列表失败态未按票号判定'
)
assert.match(
  orderView,
  /fetchData\(\{ background: true \}\)/,
  '核款或发货成功后仍整表进入 loading'
)
assert.equal(
  (orderView.match(/fetchData\(\{ background: true \}\)/g) || []).length,
  2,
  '静默刷新应只用于核款成功和发货成功'
)
assert.match(
  orderView,
  /finally \{[\s\S]{0,80}?if \(ticket === loadTicket\) loading\.value = false/,
  '订单列表 loading 未按票号复位'
)
tests++

// 详情抽屉：连点不同订单时只认最后一次详情
assert.match(orderView, /let detailTicket = 0/, '订单详情缺少票号')
assert.match(
  orderView,
  /const ticket = \+\+detailTicket[\s\S]{0,500}?if \(ticket !== detailTicket\) return/,
  '订单详情未在回写前校验票号'
)
assert.match(
  orderView,
  /currentDetail\.value = null[\s\S]{0,240}?detailDrawerVisible\.value = true/,
  '打开详情前应清掉上一单，并在失败时仍打开抽屉'
)
assert.match(
  orderView,
  /description="暂时无法打开这张订单的详情"[\s\S]{0,80}?@retry="retryOrderDetail"/,
  '详情失败缺少页内重试'
)
assert.doesNotMatch(
  orderView,
  /ElMessage\.error\('获取订单详情失败'\)/,
  '详情失败提示应交给请求层，避免重复弹错'
)
tests++

// 人工核款：在途锁 + 失败保留弹窗供核对
assert.match(
  orderView,
  /async function submitConfirmPay\(\) \{[\s\S]{0,80}?if \(!targetOrder\.value \|\| paySubmitting\.value\) return/,
  '人工核款缺少在途守卫'
)
assert.match(
  orderView,
  /paySubmitting\.value = true[\s\S]{0,600}?confirmPayDialogVisible\.value = false[\s\S]{0,200}?catch \{[\s\S]{0,200}?\} finally \{[\s\S]{0,80}?paySubmitting\.value = false/,
  '人工核款失败不得关闭弹窗，且需复位提交态'
)
tests++

// 发货：在途锁 + 前置校验 + 失败保留弹窗
assert.match(
  orderView,
  /async function submitShip\(\) \{[\s\S]{0,80}?if \(!targetOrder\.value \|\| shipSubmitting\.value\) return/,
  '发货缺少在途守卫'
)
assert.match(
  orderView,
  /if \(!shipForm\.deliveryCompanyId\)[\s\S]{0,160}?if \(!shipForm\.trackingNo\.trim\(\)\)/,
  '发货缺少承运商与运单号前置校验'
)
assert.match(
  orderView,
  /shipSubmitting\.value = true[\s\S]{0,600}?shipDialogVisible\.value = false[\s\S]{0,200}?catch \{[\s\S]{0,200}?\} finally \{[\s\S]{0,80}?shipSubmitting\.value = false/,
  '发货失败不得关闭弹窗，且需复位提交态'
)
tests++

// 承运商主数据加载失败要可见并可重试
assert.match(orderView, /const deliveryCompaniesError = ref\(false\)/, '缺少承运商加载失败状态')
assert.match(orderView, /v-if="deliveryCompaniesError"[\s\S]{0,240}?@click="fetchDeliveryCompanies"/, '承运商加载失败缺少重试')
tests++

console.log(`PASS: ${tests} mall order action / race scenarios (static assertions).`)
