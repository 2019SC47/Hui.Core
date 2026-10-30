import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const product = fs.readFileSync(new URL('../src/pages/mall/product.vue', import.meta.url), 'utf8');

test('规格确认加购先读购物车，读失败不按空车覆盖', () => {
  assert.match(product, /const cart = await getCart\(\)/);
  assert.match(product, /cart\.find\(\(row\) => row\.skuId === sku\.id\)\?\.quantity \?\? 0/);
  assert.match(product, /const next = Math\.min\(current \+ sheetQty\.value, Math\.max\(sku\.availableStock, 0\)\)/);
  assert.match(product, /await addToCart\(sku\.id, next\)/);
  assert.doesNotMatch(product, /addToCart\(sku\.id, sheetQty\.value\)/);
});
