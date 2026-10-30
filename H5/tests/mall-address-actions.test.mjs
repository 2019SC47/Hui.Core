import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const addressView = readFileSync(
  new URL('../src/views/MallAddressListView.vue', import.meta.url),
  'utf-8',
);

/**
 * 地址页的「设为默认」与「删除」都是整单写操作。
 * 连点会重复提交，失败也不能留下未处理的 rejection。
 */
test('ADDR21-01 设为默认与删除都有行级在途守卫', () => {
  assert.match(addressView, /const savingId = ref<string \| null>\(null\)/);
  assert.match(addressView, /const removingId = ref<string \| null>\(null\)/);

  const setDefault = addressView.match(/async function setDefault\(address: MallAddressDto\) \{([\s\S]*?)\n\}/);
  assert.ok(setDefault, '缺少 setDefault');
  assert.match(setDefault[1], /savingId\.value = address\.id/);
  assert.match(setDefault[1], /finally \{\s*savingId\.value = null;\s*\}/);
  assert.match(setDefault[1], /if \(address\.isDefault \|\| savingId\.value\)/, '在途时没有提前返回');

  const remove = addressView.match(/async function removeAddress\(address: MallAddressDto\) \{([\s\S]*?)\n\}/);
  assert.ok(remove, '缺少 removeAddress');
  assert.match(remove[1], /removingId\.value = address\.id/);
  assert.match(remove[1], /finally \{\s*removingId\.value = null;\s*\}/);
});

test('ADDR21-02 写请求失败不再抛到控制台，也不影响确认框取消', () => {
  const remove = addressView.match(/async function removeAddress\(address: MallAddressDto\) \{([\s\S]*?)\n\}/);
  assert.ok(remove);

  // 确认框取消：catch 后直接 return，不应进入写请求
  assert.match(remove[1], /await showConfirmDialog\(\{[\s\S]*?\}\);\s*\} catch \{\s*return;\s*\}/);

  const setDefault = addressView.match(/async function setDefault\(address: MallAddressDto\) \{([\s\S]*?)\n\}/);
  assert.ok(setDefault);
  assert.match(setDefault[1], /await mallApi\.saveAddress\(\{[\s\S]*?\}\);\s*showToast/, 'saveAddress 没有被 await 或紧跟成功提示');
});

test('ADDR21-03 按钮在途时禁用并给进行态文案', () => {
  assert.match(addressView, /:disabled="savingId === address\.id"/);
  assert.match(addressView, /:disabled="removingId === address\.id"/);
  assert.match(addressView, /savingId === address\.id \? '设置中…' : '设为默认'/);
  assert.match(addressView, /removingId === address\.id \? '删除中…' : '删除'/);
});
