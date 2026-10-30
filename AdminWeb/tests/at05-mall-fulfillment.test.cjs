const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

console.log('>>> [AdminWeb] 运行 AT05 商城订单履约与售后治理状态机测试...')

// 1. 验证订单履约 API 与状态机端点映射
const mallApiSource = fs.readFileSync(path.join(__dirname, '../src/api/mall.ts'), 'utf8')

assert.match(mallApiSource, /confirmMallOrderPaymentApi/, '必须提供人工确认付款/核款端点')
assert.match(mallApiSource, /\/admin\/mall\/orders\/\$\{id\}\/payments\/confirm/, '付款确认路由必须对齐')
assert.match(mallApiSource, /shipMallOrderApi/, '必须提供发货端点')
assert.match(mallApiSource, /\/admin\/mall\/orders\/\$\{id\}\/ship/, '发货路由必须对齐')
assert.match(mallApiSource, /getMallOrdersApi/, '必须提供订单分页查询')
assert.match(mallApiSource, /getMallOrderDetailApi/, '必须提供订单详情快照')

console.log('[PASS] AT05 订单履约端点与入参契约验证通过')

// 2. 验证订单页面动作门禁 (Order View Guard)
const orderViewSource = fs.readFileSync(path.join(__dirname, '../src/views/mall/order/index.vue'), 'utf8')

// 只有未支付 (paymentStatus === 0) 允许人工核款
assert.match(orderViewSource, /paymentStatus === 0[\s\S]*?人工核款/, '仅未支付状态可触发人工核款')

// 只有待发货 (orderStatus === 20) 允许执行发货
assert.match(orderViewSource, /orderStatus === 20[\s\S]*?发货/, '仅待发货状态允许执行发货操作')

console.log('[PASS] AT05 订单核款与发货动作门禁断言通过')

// 3. 验证售后治理状态机与流转端点 (After-sale Moderation)
assert.match(mallApiSource, /approveMallAfterSaleApi/, '必须提供同意售后端点')
assert.match(mallApiSource, /\/admin\/mall\/after-sales\/\$\{id\}\/approve/, '同意售后路由必须对齐')
assert.match(mallApiSource, /rejectMallAfterSaleApi/, '必须提供驳回售后端点')
assert.match(mallApiSource, /\/admin\/mall\/after-sales\/\$\{id\}\/reject/, '驳回售后路由必须对齐')
assert.match(mallApiSource, /refundMallAfterSaleApi/, '必须提供退款执行端点')
assert.match(mallApiSource, /\/admin\/mall\/after-sales\/\$\{id\}\/refund/, '退款执行路由必须对齐')

const afterSaleViewSource = fs.readFileSync(path.join(__dirname, '../src/views/mall/after-sale/index.vue'), 'utf8')

// 待处理 (0) 状态才允许 同意 和 驳回
assert.match(afterSaleViewSource, /row\.status === 0[\s\S]*?同意/, '待处理 (0) 状态方可同意')
assert.match(afterSaleViewSource, /row\.status === 0[\s\S]*?驳回/, '待处理 (0) 状态方可驳回')

// 已通过 (1) 状态才允许执行 退款
assert.match(afterSaleViewSource, /row\.status === 1[\s\S]*?退款/, '已通过 (1) 状态方可执行退款')

console.log('[PASS] AT05 售后工单审核与退款执行状态机门禁断言通过')

// 4. 验证预售与现货金额模型
assert.match(mallApiSource, /depositAmount/, 'SKU 模型必须支持定金金额')
assert.match(mallApiSource, /finalAmount/, 'SKU 模型必须支持尾款金额')
assert.match(mallApiSource, /finalPayStart/, '预售必须支持尾款支付起止时间')
assert.match(mallApiSource, /finalPayEnd/, '预售必须支持尾款支付截止时间')

console.log('[PASS] AT05 预售定金尾款及现货双模式模型断言通过')
console.log('>>> [AdminWeb] AT05 商城订单与售后专项测试全部 100% 通过！')
