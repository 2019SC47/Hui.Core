import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const detail = fs.readFileSync(new URL('../src/views/mall/MallDetailView.vue', import.meta.url), 'utf8');

test('商品详情加购先读购物车再按绝对数量累加', () => {
  assert.match(detail, /async function mergedCartQuantity\(skuId: string, add: number, stock: number\)/);
  assert.match(detail, /const cart = await getCart\(\)/);
  assert.match(detail, /cart\.find\(\(row\) => row\.skuId === skuId\)\?\.quantity \?\? 0/);
  assert.match(detail, /return Math\.min\(current \+ add, Math\.max\(stock, 0\)\)/);
  assert.equal((detail.match(/await saveCart\(selectedSku\.value\.id, next\)/g) || []).length, 2);
  assert.doesNotMatch(detail, /saveCart\(selectedSku\.value\.id, quantity\.value\)/);
});
