import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const detail = fs.readFileSync(new URL('../src/views/MallDetailView.vue', import.meta.url), 'utf8');

test('桌面商品详情加购先读购物车再覆盖为累加后的绝对数量', () => {
  assert.match(detail, /const cart = await mallApi\.getCart\(\)/);
  assert.match(detail, /cart\.find\(\(row\) => row\.skuId === sku\.id\)\?\.quantity \?\? 0/);
  assert.match(detail, /Math\.min\(current \+ quantity\.value, Math\.max\(sku\.availableStock, 0\)\)/);
  assert.match(detail, /await mallApi\.saveCart\(sku\.id, next\)/);
  assert.doesNotMatch(detail, /saveCart\(selectedSku\.value\.id, quantity\.value\)/);
});
