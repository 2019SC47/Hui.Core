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

test('圈子列表页打开即首载，不再停在加载态等待下拉', () => {
  const list = read('src/pages/circle/list.vue');

  assert.ok(list.includes("from '@dcloudio/uni-app'"), 'circle/list.vue 应从 uni-app 注册生命周期');
  const onLoad = section(list, 'onLoad((query) => {', 'onReachBottom(');
  assert.match(onLoad, /void reload\(\);/, 'onLoad 未发起首载');
  assert.ok(
    list.indexOf('onLoad((query) => {') > list.indexOf('async function reload('),
    'onLoad 必须在 reload 定义之后注册，避免引用未初始化函数',
  );
});

test('入口 scope=joined 只在登录时生效，未登录回落全部圈子', () => {
  const list = read('src/pages/circle/list.vue');
  const onLoad = section(list, 'onLoad((query) => {', 'onReachBottom(');

  assert.match(onLoad, /query\?\.scope === 'joined' && auth\.isLogin/, 'scope 参数未做登录判断');
  assert.match(onLoad, /scope\.value = 'joined';/, '登录时未切到「我的圈子」页签');
  assert.match(
    section(list, 'function selectScope(', 'function applySearch('),
    /requireLogin\(\)/,
    '页签切换的登录闸被移除，joinedOnly 未登录会被 Core 拒',
  );
});

test('「我的」页圈子入口过登录闸，与其它「我的X」入口一致', () => {
  const mine = read('src/pages/mine/mine.vue');
  const goCircles = section(mine, 'function goCircles(', 'function goBlogFavorites(');

  assert.match(goCircles, /if \(requireLogin\(\)\)/, 'goCircles 缺登录闸，游客会带着 scope=joined 落地后被打回');
  assert.match(goCircles, /navigateTo\('\/pages\/circle\/list\?scope=joined'\)/, '圈子入口丢失 scope=joined 参数');
});
