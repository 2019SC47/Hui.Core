import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const productView = readFileSync(
  new URL('../src/views/MallProductDetailView.vue', import.meta.url),
  'utf-8',
);
const addressEditor = readFileSync(
  new URL('../src/components/AddressEditorPopup.vue', import.meta.url),
  'utf-8',
);

/**
 * 商品详情是加购 / 收藏 / 立即购买的入口，POST cart 的 quantity 是绝对值 upsert。
 * 读车失败继续按 0 累加会把购物车已有数量覆盖掉；写失败也不能留下未处理的 rejection。
 */
test('MALL24-01 读车失败中止加购，不把失败当成空车覆盖已有数量', () => {
  const addToCart = productView.match(/async function addToCart\(\): Promise<boolean> \{([\s\S]*?)\n\}/);
  assert.ok(addToCart, '缺少 addToCart');

  assert.doesNotMatch(addToCart[1], /getCart\(\)\.catch\(\(\) => \[\]\)/, '读车失败不能被吞成空车继续写');
  assert.match(addToCart[1], /await mallApi\.getCart\(\);/, '现有数量必须真实读到，读不到就中止');
  assert.match(
    addToCart[1],
    /POST cart 是 \(user,sku\) upsert、quantity 为绝对值：必须先读到现有数量才能累加/,
  );
});

test('MALL24-02 加购与收藏失败吞掉 rejection，在途标记 finally 复位', () => {
  const addToCart = productView.match(/async function addToCart\(\): Promise<boolean> \{([\s\S]*?)\n\}/);
  assert.ok(addToCart);
  assert.match(addToCart[1], /catch \{[\s\S]*?return false;[\s\S]*?\} finally \{\s*adding\.value = false;\s*\}/);

  const favorite = productView.match(/async function toggleFavorite\(\) \{([\s\S]*?)\n\}/);
  assert.ok(favorite, '缺少 toggleFavorite');
  assert.match(favorite[1], /catch \{[\s\S]*?\} finally \{\s*favoriting\.value = false;\s*\}/);
});

test('MALL24-03 规格弹层加购成功后才收起，失败留在弹层重试', () => {
  assert.doesNotMatch(productView, /@click="addToCart\(\); skuOpen = false"/, '请求未完成不得先关弹层');
  assert.match(productView, /async function addToCartFromSheet\(\) \{\s*if \(await addToCart\(\)\) \{\s*skuOpen\.value = false;\s*\}\s*\}/);
  assert.match(productView, /@click="addToCartFromSheet"/);
});

test('MALL24-04 收藏在途禁用、加购有进行态文案', () => {
  assert.match(productView, /:disabled="favoriting"/);
  assert.match(productView, /:disabled="adding"/);
  assert.match(productView, /adding \? '加入中…' : '加入购物车'/);
  assert.match(productView, /\.pd-bar-icon:disabled/, '禁用态要有可感知的灰化');
});

test('MALL24-05 地址编辑保存失败吞掉 rejection，弹层保留输入', () => {
  const submit = addressEditor.match(/async function submit\(\) \{([\s\S]*?)\n\}/);
  assert.ok(submit, '缺少 submit');
  assert.match(
    submit[1],
    /catch \{[\s\S]*?\} finally \{\s*saving\.value = false;\s*\}/,
    '保存失败不能再冒未处理 rejection',
  );
  assert.match(submit[1], /emit\('update:show', false\);\s*\} catch/, '失败时弹层不收起，输入留在原地');
});
