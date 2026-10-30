const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8');

// 本轮补齐错误态/空态的列表页
const statePages = [
  'src/views/content/comment/index.vue',
  'src/views/content/post/index.vue',
  'src/views/content/tag/index.vue',
  'src/views/content/space/index.vue',
  'src/views/content/components/MediaCategoryDrawer.vue',
  'src/views/social/relation/index.vue',
  'src/views/storage/file/index.vue',
  'src/views/system/dict/index.vue',
  'src/views/system/menu/index.vue',
  'src/views/school/dashboard/index.vue',
  'src/views/school/dormitory/index.vue',
  'src/views/erp/purchase/InquiryComparison.vue'
];

// 详情页只需失败态可重试
const detailPages = [
  'src/views/workflow/detail/index.vue'
];

// 提交类按钮必须有单飞行级闸门
const guardedActionPages = [
  'src/views/content/comment/index.vue',
  'src/views/storage/file/index.vue',
  'src/views/content/components/MediaCategoryDrawer.vue',
  'src/views/content/forum-board/index.vue',
  'src/views/system/config/index.vue',
  'src/views/system/i18n/index.vue',
  'src/views/system/org/index.vue',
  'src/views/system/blacklist/index.vue',
  'src/views/mall/category/index.vue',
  'src/views/mall/logistics/index.vue',
  'src/views/mall/product/index.vue',
  'src/views/storage/cloud-disk/index.vue'
];

let tests = 0;

for (const file of statePages) {
  const source = read(file);
  assert.match(source, /<template #empty>/, `${file} 缺少空态插槽`);
  assert.match(source, /<ErrorState/, `${file} 缺少失败重试态`);
  assert.match(source, /<EmptyState/, `${file} 缺少空数据提示`);
  assert.match(source, /const \w*[Ee]rror = ref(?:<[^>]*>)?\(false\)/, `${file} 缺少错误状态变量`);
  assert.match(
    source,
    /(?:catch\s*(?:\([^)]*\))?\s*\{|\.catch\(\s*\(\)\s*=>\s*\{)[\s\S]{0,200}?[Ee]rror\.value = true/,
    `${file} 请求失败未进入错误态`
  );
  tests++;
}

for (const file of detailPages) {
  const source = read(file);
  assert.match(source, /const \w*[Ee]rror = ref(?:<[^>]*>)?\(false\)/, `${file} 缺少错误状态变量`);
  assert.match(source, /<ErrorState v-if="[^"]*[Ee]rror" @retry="\w+" \/>/, `${file} 缺少失败重试态`);
  assert.match(
    source,
    /(?:catch\s*(?:\([^)]*\))?\s*\{|\.catch\(\s*\(\)\s*=>\s*\{)[\s\S]{0,200}?[Ee]rror\.value = true/,
    `${file} 请求失败未进入错误态`
  );
  tests++;
}

for (const file of guardedActionPages) {
  const source = read(file);
  assert.match(
    source,
    /const (actingId|deletingId) = ref<string \| null>\(null\)/,
    `${file} 缺少单飞状态`
  );
  assert.match(
    source,
    /if \((actingId|deletingId)\.value\) return/,
    `${file} 提交操作缺少重复提交守卫`
  );
  assert.match(
    source,
    /:loading="(actingId|deletingId) === row\.id"/,
    `${file} 操作按钮缺少加载反馈`
  );
  tests++;
}

// 会话操作按 userId:friendId 组键
assert.match(
  read('src/views/social/relation/index.vue'),
  /:loading="actingId === friendKey\(row as AdminFriendItem\)"/,
  '好友操作缺少行级加载反馈'
);
tests++;

// 业务编号缺失时不得在列表/详情回退内部 GUID（表单回显选项不在断言范围）
const templateOf = relative => read(relative).split('<script')[0];
assert.doesNotMatch(
  templateOf('src/views/school/dormitory/index.vue'),
  /\|\|\s*row\.(campusId|buildingId|roomId)\b/,
  '宿舍页仍回退展示内部 GUID'
);
assert.doesNotMatch(
  templateOf('src/views/school/exams/index.vue'),
  /\|\|\s*row\.teachingClassId\b/,
  '考试页仍回退展示内部 GUID'
);
assert.doesNotMatch(
  templateOf('src/views/erp/purchase/OrderDetail.vue'),
  /\|\|\s*row\.materialId\b/,
  '采购订单详情仍回退展示内部 GUID'
);
assert.doesNotMatch(
  templateOf('src/views/system/notification/index.vue'),
  /\|\|\s*row\.userId\b/,
  '通知历史仍回退展示内部 GUID'
);
tests++;

console.log(`PASS: ${tests} round-2 page state / concurrency / business-code scenarios (static assertions).`);
