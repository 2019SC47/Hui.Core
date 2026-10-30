import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

function compile(relativePath, modules) {
  const source = read(relativePath);
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)((name) => {
    assert.ok(name in modules, `unexpected import ${name}`);
    return modules[name];
  }, module, module.exports);
  return module.exports;
}

function bodyOf(source, name) {
  const match = source.match(
    new RegExp(`(?:async )?function ${name}\\([^)]*\\)(?:\\s*:\\s*[^{]+)? \\{([\\s\\S]*?)\\n\\}`),
  );
  assert.ok(match, `缺少 ${name} 实现`);
  return match[1];
}

const diskView = read('src/views/DiskView.vue');
const recycleView = read('src/views/DiskRecycleView.vue');
const sharesView = read('src/views/DiskSharesView.vue');
const publicShareView = read('src/views/DiskShareView.vue');

const vueStub = { ref: (value) => ({ value }) };

function loadPagedList() {
  return compile('src/composables/usePagedList.ts', { vue: vueStub }).usePagedList;
}

function deferredLoader() {
  const pending = [];
  const loader = (pageIndex, pageSize) =>
    new Promise((resolve, reject) => pending.push({ pageIndex, pageSize, resolve, reject }));
  return { loader, pending };
}

function page(items, pageIndex = 1) {
  return { items, totalCount: items.length, pageIndex, pageSize: 20 };
}

/**
 * 目录钻取/面包屑回退：新版请求发出后，旧版在途响应无论成功或失败都不能再写列表，
 * 也不能替新一轮请求收尾 loading。
 */
test('DEEP21-H5-DISK-01 迟到响应不覆盖新目录，失败也不污染新列表', async () => {
  const usePagedList = loadPagedList();
  const { loader, pending } = deferredLoader();
  const list = usePagedList(loader, 20);

  const first = list.load();
  assert.equal(pending.length, 1);

  const second = list.reload();
  assert.equal(pending.length, 2, '旧请求在途时 reload 也必须发起新目录请求');

  pending[1].resolve(page([{ id: 'folder-new' }]));
  await second;
  pending[0].resolve(page([{ id: 'root-old' }]));
  await first;

  assert.deepEqual(list.items.value, [{ id: 'folder-new' }]);
  assert.equal(list.totalCount.value, 1);
  assert.equal(list.error.value, false);
  assert.equal(list.loading.value, false);

  list.finished.value = false;
  const stale = list.load();
  const fresh = list.reload();
  pending[3].resolve(page([{ id: 'folder-newer' }]));
  await fresh;
  pending[2].reject(new Error('旧目录请求失败'));
  await stale;

  assert.deepEqual(list.items.value, [{ id: 'folder-newer' }]);
  assert.equal(list.error.value, false, '旧请求的失败不能把新目录显示成加载失败');
});

test('DEEP21-H5-DISK-02 网盘主列表的目录切换走 reload 票号，写操作失败只复位在途锁', () => {
  assert.match(diskView, /void reload\(\)/, '目录钻取/回退必须重载分页列表');
  assert.match(diskView, /const \{ items, loading, refreshing, finished, error, loaded, load, reload, refresh, drop \}/);

  const remove = bodyOf(diskView, 'removeEntry');
  assert.match(remove, /if \(removingId\.value\) \{\s*return;\s*\}/, '连点删除会叠出两个确认框');
  assert.ok(
    remove.indexOf('removingId.value = entry.id') < remove.indexOf('showConfirmDialog'),
    '确认框弹出前应先占住在途标记',
  );
  assert.match(remove, /catch \{\s*removingId\.value = '';\s*return;\s*\}/, '取消确认与请求失败必须分开处理');
  assert.match(remove, /finally \{\s*removingId\.value = '';/, '请求结束后未释放在途标记');

  assert.match(bodyOf(diskView, 'downloadEntry'), /catch \{\s*\/\/[\s\S]*?finally \{\s*downloading\.value = '';/);
  assert.match(bodyOf(diskView, 'createShare'), /if \(shareDialog\.busy\) \{\s*return;\s*\}/);
  assert.match(bodyOf(diskView, 'submitNameDialog'), /if \(nameDialog\.saving\) \{\s*return;\s*\}/);
  assert.match(bodyOf(diskView, 'confirmMove'), /if \(movePicker\.moving\) \{\s*return;\s*\}/);
});

test('DEEP21-H5-DISK-03 移动选择器只采用最后一次目录请求，失败不再显示成空目录', () => {
  const loadFolders = bodyOf(diskView, 'loadPickerFolders');

  assert.match(diskView, /let pickerTicket = 0/);
  assert.match(loadFolders, /const current = \+\+pickerTicket/);
  assert.match(loadFolders, /if \(current !== pickerTicket\) \{\s*return;\s*\}/, '迟到的子目录响应会写到新面包屑下');
  assert.match(loadFolders, /movePicker\.error = true/);
  assert.match(diskView, /v-else-if="movePicker\.error"/, '加载失败不能渲染成空目录');
  assert.match(diskView, /@click="loadPickerFolders">重试/);
});

test('DEEP21-H5-DISK-04 回收站还原/彻底删除/清空都有在途锁且不产生未捕获拒绝', () => {
  const restore = bodyOf(recycleView, 'restore');
  assert.match(restore, /if \(busy\.value \|\| emptying\.value\) \{\s*return;\s*\}/);
  assert.match(restore, /catch \{\s*\/\/ 失败提示由 http 层统一 Toast/, '还原失败会留下未处理 rejection');
  assert.match(restore, /finally \{\s*busy\.value = '';/);

  const purge = bodyOf(recycleView, 'purge');
  assert.ok(
    purge.indexOf('busy.value = entry.id') < purge.indexOf('showConfirmDialog'),
    '彻底删除应在确认框前占锁',
  );
  assert.match(purge, /catch \{\s*busy\.value = '';\s*return;\s*\}/, '取消确认与请求失败必须分开处理');
  assert.match(purge, /catch \{\s*\/\/ 失败提示由 http 层统一 Toast/);

  const empty = bodyOf(recycleView, 'emptyAll');
  assert.match(empty, /if \(busy\.value \|\| emptying\.value\) \{\s*return;\s*\}/);
  assert.ok(
    empty.indexOf('emptying.value = true') < empty.indexOf('showConfirmDialog'),
    '清空回收站应在确认框前占锁',
  );
  assert.match(empty, /catch \{\s*emptying\.value = false;\s*return;\s*\}/);
  assert.match(empty, /catch \{\s*\/\/ 失败提示由 http 层统一 Toast/);

  assert.match(recycleView, /:disabled="busy === entry\.id \|\| emptying"/);
  assert.match(recycleView, /:disabled="emptying \|\| !entries\.length"/);
  assert.match(recycleView, /:empty="!loading && !error && entries\.length === 0"/, '网络失败不能显示成回收站为空');
});

test('DEEP21-H5-DISK-05 分享列表撤权有在途锁，过期分享不能复制', () => {
  const revoke = bodyOf(sharesView, 'revoke');
  assert.match(revoke, /if \(revokingId\.value\) \{\s*return;\s*\}/);
  assert.ok(
    revoke.indexOf('revokingId.value = share.id') < revoke.indexOf('showConfirmDialog'),
    '撤权应在确认框前占锁',
  );
  assert.match(revoke, /catch \{\s*revokingId\.value = '';\s*return;\s*\}/);
  assert.match(revoke, /catch \{\s*\/\/ 失败提示由 http 层统一 Toast/);

  const copy = bodyOf(sharesView, 'copyLink');
  assert.match(copy, /if \(isExpired\(share, Date\.now\(\)\)\)/, '过期分享仍会复制出无效链接');
  assert.ok(copy.indexOf('isExpired') < copy.indexOf('navigator.clipboard'), '过期判断应在写剪贴板之前');

  assert.match(sharesView, /:disabled="isExpired\(share, Date\.now\(\)\)"/);
  assert.match(sharesView, /:disabled="revokingId === share\.id"/);
  assert.match(sharesView, /:empty="!loading && !error && shares\.length === 0"/, '网络失败不能显示成没有分享');
});

test('DEEP21-H5-DISK-06 公开分享只采用最后一次提取/钻取响应，过期后不再发请求', () => {
  assert.match(publicShareView, /let ticket = 0/);
  assert.match(publicShareView, /const current = \+\+ticket/);
  assert.match(publicShareView, /if \(current !== ticket\) \{\s*return;\s*\}/);
  assert.match(publicShareView, /if \(current === ticket\) \{\s*loading\.value = false;\s*\}/);

  const load = bodyOf(publicShareView, 'load');
  assert.match(load, /share\.value = null;/, '切换提取码时应先清掉上一份分享内容');
  assert.match(load, /requestShare\(/);

  const block = bodyOf(publicShareView, 'blockIfExpired');
  assert.match(block, /isShareExpired\(share\.value\?\.expiresAt \?\? null, Date\.now\(\)\)/);
  assert.match(block, /showToast\('分享已过期，链接不可再使用'\)/);

  assert.match(bodyOf(publicShareView, 'openFolder'), /blockIfExpired\(\)/);
  assert.match(bodyOf(publicShareView, 'download'), /if \(blockIfExpired\(\)\) return;/);

  assert.match(publicShareView, /:disabled="loading \|\| expired"/);
  assert.match(publicShareView, /:disabled="expired \|\| Boolean\(downloadingId\)"/);
  assert.match(publicShareView, /:error="failed"/, '网络失败不能显示成空分享');
});

test('DEEP21-H5-DISK-07 过期判断对缺失/非法时间保持未过期', () => {
  const formatStub = { formatDateTime: () => '时间' };
  const { isShareExpired, isExpired } = compile('src/utils/disk.ts', { '@/utils/format': formatStub });
  const now = Date.parse('2026-10-21T00:00:00Z');

  assert.equal(isShareExpired(null, now), false);
  assert.equal(isShareExpired('not-a-date', now), false);
  assert.equal(isShareExpired('2026-10-20T23:59:59Z', now), true);
  assert.equal(isShareExpired('2026-10-21T00:00:01Z', now), false);
  assert.equal(isExpired({ expiresAt: '2026-10-20T00:00:00Z' }, now), true);
});
