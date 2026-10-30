const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8');

const statePages = [
  ['src/views/oa/assets/index.vue', '暂无资产'],
  ['src/views/oa/certificates/index.vue', '暂无证照'],
  ['src/views/oa/official-documents/index.vue', '暂无公文'],
  ['src/views/oa/visitors/index.vue', '暂无访客申请'],
  ['src/views/workflow/todo/index.vue', '暂无待办事项']
];

const noGuidFallbackPages = [
  'src/views/school/sessions/index.vue',
  'src/views/school/teaching-classes/index.vue',
  'src/views/erp/sales-orders/index.vue'
];

let tests = 0;

for (const [file, description] of statePages) {
  const source = read(file);
  assert.match(source, /<template #empty>/, `${file} 缺少空态插槽`);
  assert.match(source, /<ErrorState v-if="loadError" @retry="loadData" \/>/, `${file} 缺少失败重试态`);
  assert.ok(source.includes(`<EmptyState v-else description="${description}" />`), `${file} 缺少空数据文案`);
  assert.match(source, /const loadError = ref\(false\)/, `${file} 缺少 loadError 状态`);
  assert.match(source, /catch\s*(?:\([^)]*\))?\s*\{\r?\n\s+loadError\.value = true/, `${file} 请求失败未进入错误态`);
  tests++;
}

for (const file of noGuidFallbackPages) {
  const source = read(file);
  assert.doesNotMatch(source, /\|\|\s*row\.[A-Za-z]+Id\b/, `${file} 仍回退展示内部 GUID`);
  assert.doesNotMatch(source, /\|\|\s*id\b(?!\s*\))/, `${file} 仍回退展示内部 GUID`);
  tests++;
}

assert.match(read('src/views/workflow/todo/index.vue'), /:loading="actingId === row\.id"/, '待办主操作缺少并发禁用反馈');
assert.match(read('src/views/workflow/todo/index.vue'), /if \(actingId\.value\) return/, '待办操作缺少重复提交守卫');
assert.doesNotMatch(read('src/views/workflow/todo/index.vue'), /item\.contextName \|\| item\.bizId/, '待办单号仍可能展示内部 bizId');
tests++;

console.log(`PASS: ${tests} page state / business-code scenarios (static assertions).`);
