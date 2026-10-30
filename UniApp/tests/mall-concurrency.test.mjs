import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

function section(source, from, to) {
  const start = source.indexOf(from);
  assert.ok(start >= 0, `缺少片段：${from}`);
  const end = to ? source.indexOf(to, start) : source.length;
  assert.ok(end > start, `缺少结束标记：${to}`);
  return source.slice(start, end);
}

test('订单与售后列表分页按票号丢弃迟到的页签响应', () => {
  const paged = read('src/composables/use-paged-list.ts');

  assert.ok(paged.includes('let loadTicket = 0;'), 'use-paged-list 缺少加载票号');
  assert.match(paged, /const ticket = \+\+loadTicket;/, '发起分页前未取票号');
  assert.ok(
    (paged.match(/if \(ticket !== loadTicket\) \{/g) || []).length >= 2,
    '成功与失败分支都必须丢过期响应',
  );
  assert.match(
    paged,
    /finally \{[\s\S]{0,120}if \(ticket === loadTicket\) \{[\s\S]{0,60}loadingMore\.value = false;/,
    'finally 必须按票号复位 loadingMore',
  );

  for (const file of ['src/pages/mall/orders.vue', 'src/pages/mall/after-sales.vue']) {
    const source = read(file);
    assert.ok(source.includes('usePagedList('), `${file} 应继续复用分页 composable`);
    assert.ok(source.includes('await load(true)'), `${file} 切页签应整页重拉`);
    assert.ok(source.includes('@retry="reload"'), `${file} 失败态缺少重试入口`);
  }
});

test('购物车加载有票号，写操作按 skuId 占锁', () => {
  const cart = read('src/pages/mall/cart.vue');

  assert.ok(cart.includes('let loadTicket = 0;'), 'cart.vue 缺少加载票号');
  assert.match(cart, /const ticket = \+\+loadTicket;/, 'cart.vue 加载未取票号');
  assert.ok(
    (cart.match(/if \(ticket !== loadTicket\) \{/g) || []).length >= 2,
    'cart.vue 成功与失败分支都必须校验票号',
  );

  assert.ok(cart.includes('const quantityActing = ref<string[]>([]);'), 'cart.vue 缺少按 SKU 的数量锁');
  assert.ok(cart.includes('const removingSku = ref(\'\');'), 'cart.vue 缺少按 SKU 的删除锁');
  assert.ok(
    cart.includes('if (quantityActing.value.includes(item.skuId)) {'),
    'cart.vue 数量入口未检查在途锁',
  );
  assert.ok(cart.includes('if (removingSku.value) {'), 'cart.vue 删除入口未检查在途锁');
  assert.ok(
    cart.includes("'is-off': item.quantity <= 1 || quantityActing.includes(item.skuId)"),
    'cart.vue 减号按钮未按行显示禁用态',
  );
  assert.match(cart, /finally \{[\s\S]{0,120}quantityActing\.value = quantityActing\.value\.filter/, '数量锁必须在 finally 释放');
});

test('购物车删除确认与请求分开，失败与写后刷新都不整页 loading', () => {
  const cart = read('src/pages/mall/cart.vue');
  const remove = section(cart, 'async function removeItem(', '\nfunction checkout(');

  const lock = remove.indexOf('removingSku.value = item.skuId');
  const confirm = remove.indexOf('await showConfirm(');
  const cancel = remove.indexOf('if (!confirmed) {', confirm);
  const request = remove.indexOf('await removeCartItem(', cancel);
  assert.ok(lock >= 0 && lock < confirm, '删除锁必须先于确认框');
  assert.ok(cancel > confirm, '取消必须单独返回');
  assert.ok(request > cancel, '删除请求必须在确认通过之后');
  assert.doesNotMatch(remove, /await loadCart\(\)/, '删除后不应整页 loading');

  const change = section(cart, 'async function changeQuantity(', '\nasync function removeItem(');
  assert.match(change, /void loadCart\(true\)/, '数量写失败应静默刷新');
  assert.doesNotMatch(change, /await loadCart\(\)/, '数量写失败不应整页 loading');
});

test('结算页清单与地址各有票号，数量写按 SKU 防连点', () => {
  const confirm = read('src/pages/mall/confirm.vue');

  assert.ok(confirm.includes('let linesTicket = 0;'), 'confirm.vue 缺少清单票号');
  assert.ok(confirm.includes('let addressTicket = 0;'), 'confirm.vue 缺少地址票号');
  assert.ok(
    (confirm.match(/if \(ticket !== linesTicket\) \{/g) || []).length >= 2,
    'confirm.vue 清单成功与失败都必须校验票号',
  );
  assert.ok(
    (confirm.match(/if \(ticket !== addressTicket\) \{/g) || []).length >= 1,
    'confirm.vue 地址回填必须校验票号',
  );

  const address = section(confirm, 'async function loadAddress(', '\nfunction pickAddress(');
  const picked = address.indexOf('address.value ||');
  assert.ok(picked > address.indexOf('await listAddresses('), '默认地址不能覆盖用户已选的地址');

  const change = section(confirm, 'async function changeQuantity(', '\nfunction handleRetry(');
  assert.ok(confirm.includes('const changingSku = ref<string[]>([]);'), 'confirm.vue 缺少按 SKU 数量锁');
  assert.ok(change.includes('changingSku.value.includes(line.skuId)'), 'confirm.vue 数量入口未检查在途锁');
  assert.match(change, /finally \{[\s\S]{0,120}changingSku\.value = changingSku\.value\.filter/, '数量锁必须在 finally 释放');
  assert.ok(confirm.includes('!changingSku.value.length'), '数量写未完成时不应允许下单');
});

test('地址列表有票号，删除按 id 占锁且保存/删除后静默刷新', () => {
  const address = read('src/pages/mall/address.vue');

  assert.ok(address.includes('let listTicket = 0;'), 'address.vue 缺少列表票号');
  assert.ok(
    (address.match(/if \(ticket !== listTicket\) \{/g) || []).length >= 2,
    'address.vue 成功与失败分支都必须校验票号',
  );

  const remove = section(address, 'async function remove(', '\nonLoad(');
  assert.ok(address.includes("const removingId = ref('');"), 'address.vue 缺少按 id 的删除锁');
  const lock = remove.indexOf('removingId.value = addr.id');
  const confirm = remove.indexOf('await showConfirm(');
  const cancel = remove.indexOf('if (!confirmed) {', confirm);
  const request = remove.indexOf('await deleteAddress(', cancel);
  assert.ok(lock >= 0 && lock < confirm, '删除锁必须先于确认框');
  assert.ok(cancel > confirm, '取消必须单独返回');
  assert.ok(request > cancel, '删除请求必须在确认通过之后');
  assert.ok(remove.includes('void loadList(true)'), '删除后应静默刷新');
  assert.doesNotMatch(remove, /await loadList\(\)/, '删除后不应整页 loading');

  const save = section(address, 'async function save(', '\nasync function remove(');
  assert.ok(save.includes('void loadList(true)'), '保存后应静默刷新');
  assert.doesNotMatch(save, /await loadList\(\)/, '保存后不应整页 loading');
});

test('售后详情有票号，取消确认独立且成功后静默刷新', () => {
  const afterSale = read('src/pages/mall/after-sale.vue');

  assert.ok(afterSale.includes('let loadTicket = 0;'), 'after-sale.vue 缺少加载票号');
  assert.ok(
    (afterSale.match(/if \(ticket !== loadTicket\) \{/g) || []).length >= 2,
    'after-sale.vue 成功与失败分支都必须校验票号',
  );

  const cancel = section(afterSale, 'async function cancel(', '\nfunction openOrder(');
  const lock = cancel.indexOf('busy.value = true');
  const confirm = cancel.indexOf('await showConfirm(');
  const cancelPath = cancel.indexOf('if (!confirmed) {', confirm);
  const request = cancel.indexOf('await cancelAfterSale(', cancelPath);
  assert.ok(lock >= 0 && lock < confirm, '取消锁必须先于确认框');
  assert.ok(cancelPath > confirm, '取消确认框的取消路径必须单独返回');
  assert.ok(request > cancelPath, '取消请求必须在确认通过之后');
  assert.ok(cancel.includes('await loadAfterSale(true)'), '取消后应静默刷新');
  assert.doesNotMatch(cancel, /await loadAfterSale\(\)/, '取消后不应整页 loading');
});

test('列表/详情加载失败进入 error 态而不是空态', () => {
  for (const file of [
    'src/pages/mall/cart.vue',
    'src/pages/mall/address.vue',
    'src/pages/mall/after-sale.vue',
  ]) {
    const source = read(file);
    assert.match(source, /catch \(error\) \{[\s\S]{0,260}state\.value = 'error';/, `${file} 失败未进入 error 态`);
  }

  const paged = read('src/composables/use-paged-list.ts');
  assert.match(paged, /catch \(error\) \{[\s\S]{0,220}state\.value = 'error';/, '分页失败未进入 error 态');
});
