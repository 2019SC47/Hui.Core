import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const cartView = readFileSync(new URL('../src/views/MallCartView.vue', import.meta.url), 'utf-8');
const cartItem = readFileSync(new URL('../src/components/MallCartItem.vue', import.meta.url), 'utf-8');

/**
 * 购物车的数量步进与左滑删除都是高频连点入口。
 * 并发时旧响应会把数量改回去，重复删除会二次请求。
 */
test('CART21-01 数量按 SKU 记票号，失败回退并静默回读', () => {
  assert.match(cartView, /const quantityTicket = new Map<string, number>\(\)/);
  assert.match(cartView, /const ticket = \(quantityTicket\.get\(item\.skuId\) \?\? 0\) \+ 1;/);
  assert.match(cartView, /item\.quantity = quantity;/, '先写回本地，避免步进器与服务端数量脱节');
  assert.match(
    cartView,
    /if \(quantityTicket\.get\(item\.skuId\) === ticket\) \{[\s\S]*?item\.quantity = previous;[\s\S]*?await load\(true\);/,
  );
  assert.match(cartView, /savingQuantity\.value\.delete\(item\.skuId\)/);
});

test('CART21-02 删除有在途锁，失败保留该行', () => {
  const remove = cartView.match(/async function removeRow\(item: MallCartItemDto\) \{([\s\S]*?)\n\}/);
  assert.ok(remove, '缺少 removeRow');
  assert.match(remove[1], /if \(removingId\.value\) \{\s*return;\s*\}/);
  assert.match(remove[1], /finally \{\s*removingId\.value = '';\s*\}/);
  assert.match(remove[1], /catch \{[\s\S]*?finally/, '失败不能提前 return 跳过解锁');
});

test('CART21-03 缺货行不能被勾选或全选进结算', () => {
  assert.match(cartView, /if \(!row \|\| row\.availableStock <= 0\) \{[\s\S]*?showToast\('该规格暂时缺货'\)[\s\S]*?return;/);
  assert.match(cartView, /rows\.value\.filter\(\(row\) => row\.availableStock > 0\)\.map\(\(row\) => row\.skuId\)/);
  assert.match(cartItem, /:disabled="item\.availableStock <= 0"/);
});

test('CART21-04 在途时禁用步进器与删除按钮', () => {
  assert.match(cartView, /:busy="savingQuantity\.has\(row\.skuId\)"/);
  assert.match(cartView, /:removing="removingId === row\.skuId"/);
  assert.match(cartItem, /:disabled="busy \|\| item\.availableStock <= 0"/);
  assert.match(cartItem, /:disabled="removing"/);
});

test('CART21-05 列表加载用票号丢弃迟到响应，静默刷新不切骨架屏', () => {
  assert.match(cartView, /let loadTicket = 0;/);
  assert.match(cartView, /const ticket = \+\+loadTicket;/);
  assert.match(cartView, /if \(ticket !== loadTicket\) return;/);
  assert.match(cartView, /async function load\(silent = false\)/);
  assert.match(cartView, /if \(ticket === loadTicket && !silent\) loading\.value = false;/);
});
