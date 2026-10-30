import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const cart = readFileSync(new URL('../src/views/mall/MallCartView.vue', import.meta.url), 'utf8');
const feedbackDetail = readFileSync(new URL('../src/views/FeedbackDetailView.vue', import.meta.url), 'utf8');
const feedbackBoard = readFileSync(new URL('../src/views/FeedbackBoardDetailView.vue', import.meta.url), 'utf8');
const orderList = readFileSync(new URL('../src/views/mall/MallOrderListView.vue', import.meta.url), 'utf8');

test('购物车数量：同一 SKU 只认最后一次提交，失败回退到原数量', () => {
  assert.match(cart, /const quantityTicket = new Map<string, number>\(\)/);
  assert.match(cart, /const ticket = \(quantityTicket\.get\(item\.skuId\) \?\? 0\) \+ 1;/);
  assert.match(cart, /item\.quantity = qty;/, '数量必须先写回本地，避免输入框停在未落库的值');
  assert.match(cart, /if \(quantityTicket\.get\(item\.skuId\) === ticket\) \{[\s\S]*?item\.quantity = previous;/);
  assert.match(cart, /savingQuantity\.value\.add\(item\.skuId\)/);
  assert.match(cart, /:disabled="item\.availableStock <= 0 \|\| savingQuantity\.has\(item\.skuId\)"/);
});

test('购物车全选不勾选缺货行', () => {
  assert.match(cart, /selectedSkuIds\.value = new Set\(\s*cartItems\.value\.filter\(\(i\) => i\.availableStock > 0\)\.map\(\(i\) => i\.skuId\),\s*\);/);
});

test('删除购物车商品：确认取消与请求失败分离', () => {
  const removeFn = cart.slice(cart.indexOf('async function handleRemoveItem'), cart.indexOf('async function handleOpenCheckout'));
  const confirmEnd = removeFn.search(/\}\s*catch\s*\{\s*return;\s*\}/);
  const requestStart = removeFn.indexOf('await removeCart');
  assert.ok(confirmEnd > 0, '确认框取消必须直接 return');
  assert.ok(requestStart > confirmEnd, '删除请求必须放在确认段之外');
  assert.match(removeFn, /if \(removingId\.value\) return;/);
  assert.match(removeFn, /ElMessage\.error\(\(err as Error\)\?\.message \|\| '删除商品失败'\)/);
});

test('收货地址写操作各有在途锁，删除地址失败不再静默', () => {
  assert.match(cart, /if \(savingAddress\.value\) return;/);
  assert.match(cart, /if \(deletingAddressId\.value\) return;/);
  assert.match(cart, /if \(settingDefaultId\.value\) return;/);
  assert.match(cart, /ElMessage\.error\(\(err as Error\)\?\.message \|\| '删除地址失败'\)/);
  assert.match(cart, /:loading="savingAddress"/);
  assert.match(cart, /:disabled="deletingAddressId === addr\.id"/);
  assert.match(cart, /:disabled="settingDefaultId === addr\.id"/);
});

test('订单提交在途直接 return，预览数据每次重置', () => {
  assert.match(cart, /async function handleConfirmSubmitOrder\(\) \{\s*if \(submittingOrder\.value\) return;/);
  assert.match(cart, /previewLoading\.value = true;\s*previewData\.value = null;\s*previewVisible\.value = true;/);
});

test('反馈详情：切 id 用票号守卫，补充提交成功静默刷新', () => {
  assert.match(feedbackDetail, /let loadTicket = 0;/);
  assert.match(feedbackDetail, /const ticket = \+\+loadTicket;/);
  assert.match(feedbackDetail, /if \(ticket !== loadTicket\) return;/);
  assert.match(feedbackDetail, /async function submit\(\) \{\s*if \(submitting\.value\) return;\s*if \(message\.value\.trim\(\)\.length < 2\)/);
  assert.match(feedbackDetail, /await load\(\{ silent: true \}\);/);
});

test('建议榜详情：切 id 的迟到响应不覆盖当前详情', () => {
  assert.match(feedbackBoard, /let loadTicket = 0;/);
  assert.match(feedbackBoard, /if \(ticket !== loadTicket\) return;/);
  assert.match(feedbackBoard, /watch\(\(\) => route\.params\.id, \(\) => load\(\)\);/);
});

test('订单列表：切状态页签用票号守卫，支付失败回读服务端状态', () => {
  assert.match(orderList, /let loadTicket = 0;/);
  assert.match(orderList, /if \(ticket !== loadTicket\) return;/);
  assert.match(orderList, /if \(ticket === loadTicket\) loading\.value = false;/);
  const payBalance = orderList.slice(
    orderList.indexOf('async function handlePayWithBalance'),
    orderList.indexOf('async function handlePaySimulated'),
  );
  assert.match(payBalance, /catch \(error\) \{[\s\S]*?await loadData\(\);/);
});

test('订单列表售后抽屉：加载失败不渲染成空态，提交在途不再发', () => {
  assert.match(orderList, /const afterSaleFailed = ref\(false\);/);
  assert.match(orderList, /afterSaleFailed\.value = true;/);
  assert.doesNotMatch(orderList, /catch \{\s*afterSales\.value = \[\];/, '失败不能被写成空列表');
  assert.match(orderList, /<StateError[\s\S]*?@retry="loadAfterSales"/);
  assert.match(orderList, /if \(!selectedOrderForAfterSale\.value \|\| afterSaleSubmitting\.value\) return;/);
});
