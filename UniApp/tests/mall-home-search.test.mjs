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

test('商城首页加载有票号，迟到响应不能覆盖新一轮结果', () => {
  const home = read('src/pages/mall/index.vue');
  const load = section(home, 'async function loadHome(', '</script>');

  assert.ok(home.includes('let loadTicket = 0;'), 'index.vue 缺少加载票号');
  assert.match(load, /const ticket = \+\+loadTicket;/, 'loadHome 发起请求前未取票号');
  assert.ok(
    (load.match(/if \(ticket !== loadTicket\) \{/g) || []).length >= 2,
    'loadHome 成功与失败分支都必须校验票号',
  );
  assert.ok(
    load.indexOf('if (ticket !== loadTicket) {') > load.indexOf('await Promise.all('),
    '成功分支必须在 await 后校验票号',
  );
});

test('商城首页加载失败进入 error 态并保留重试入口，不渲染成空态', () => {
  const home = read('src/pages/mall/index.vue');
  const load = section(home, 'async function loadHome(', '</script>');
  const caught = load.slice(load.indexOf('catch (error) {'));

  assert.match(caught, /if \(ticket !== loadTicket\) \{/, '迟到的失败必须丢弃');
  assert.match(caught, /state\.value = 'error';/, '失败必须进入 error 态');
  assert.doesNotMatch(caught, /state\.value = 'empty';/, '失败不得渲染成空态');
  assert.ok(home.includes('@retry="loadHome"'), '失败态缺少重试入口');
  assert.ok(home.includes('empty-text="商城还没有上架商品"'), '空态文案只应表示真实无商品');
});

test('商城搜索沿用分页 composable 票号，同查询在途不再重复重拉', () => {
  const search = read('src/pages/mall/search.vue');

  assert.ok(search.includes('usePagedList('), 'search.vue 应继续复用分页 composable');
  assert.ok(search.includes('@retry="reload"'), '失败态缺少重试入口');

  const reload = section(search, 'async function reload(', 'const filterChip');
  assert.match(
    reload,
    /state\.value === 'loading' && nextQuery === pendingQuery/,
    '同查询在途时未去重',
  );
  assert.match(reload, /pendingQuery = nextQuery;/, '在途查询串未记录');
  assert.match(reload, /await load\(true\)\.catch\(\(\) => undefined\);/, '重置加载失败不应变成未处理拒绝');
});

test('搜索筛选名按需拉取，IP 与分类不再互踩', () => {
  const search = read('src/pages/mall/search.vue');
  const boot = section(search, 'onLoad((query) => {', 'onPullDownRefresh');

  const ipBranch = boot.indexOf('if (activeIpId.value) {');
  const catBranch = boot.indexOf('} else if (activeCategoryId.value) {');
  assert.ok(ipBranch >= 0, '缺少 IP 名称分支');
  assert.ok(catBranch > ipBranch, '分类名必须挂在 else-if 上，不能与 IP 并行写同一个 ref');

  const chip = section(search, 'const filterChip = computed(', 'function applySearch');
  assert.match(chip, /if \(activeIpId\.value\) \{/, '胶囊应优先显示 IP');
});
