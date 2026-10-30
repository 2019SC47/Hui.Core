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

test('网盘页加载都用票号丢弃迟到响应', () => {
  for (const file of [
    'src/pages/disk/index.vue',
    'src/pages/disk/recycle.vue',
    'src/pages/disk/shares.vue',
    'src/pages/disk/share-extract.vue',
  ]) {
    const source = read(file);

    assert.ok(source.includes('let loadTicket = 0;'), `${file} 缺少票号`);
    assert.match(source, /const ticket = \+\+loadTicket;/, `${file} 发起加载时未取票号`);
    assert.ok(
      (source.match(/if \(ticket !== loadTicket\)/g) || []).length >= 2,
      `${file} 成功与失败分支都必须校验票号`,
    );
  }
});

test('写操作锁按行与动作种类区分，不再用整页锁', () => {
  const index = read('src/pages/disk/index.vue');
  assert.ok(
    index.includes("const acting = ref<{ id: string; kind: 'remove' } | null>(null);"),
    'index.vue 缺少行级删除锁',
  );
  assert.ok(index.includes('if (acting.value) {'), 'index.vue 删除入口未检查在途锁');
  assert.ok(index.includes("const downloadingId = ref('');"), 'index.vue 缺少下载在途锁');
  assert.ok(
    index.includes("downloadingId === actionEntry.id ? '下载中…' : '下载'"),
    'index.vue 下载按钮未按行显示进行态',
  );

  const recycle = read('src/pages/disk/recycle.vue');
  assert.ok(
    recycle.includes("const acting = ref<{ id: string; kind: 'restore' | 'destroy' } | null>(null);"),
    'recycle.vue 缺少按动作区分的行级锁',
  );
  assert.ok(recycle.includes('const clearingRecycle = ref(false);'), 'recycle.vue 缺少整单清空锁');
  assert.ok(
    recycle.includes("acting?.id === entry.id && acting.kind === 'restore' ? '还原中…' : '还原'"),
    'recycle.vue 还原按钮未按 kind 精确匹配',
  );
  assert.ok(
    recycle.includes("acting?.id === entry.id && acting.kind === 'destroy' ? '删除中…' : '彻底删除'"),
    'recycle.vue 彻底删除按钮未按 kind 精确匹配',
  );
  assert.ok(!recycle.includes('const busy = ref(false);'), 'recycle.vue 不应继续使用整页 busy 锁');

  const shares = read('src/pages/disk/shares.vue');
  assert.ok(
    shares.includes("const acting = ref<{ id: string; kind: 'revoke' } | null>(null);"),
    'shares.vue 缺少行级撤权锁',
  );
  assert.ok(
    shares.includes("acting?.id === share.id && acting.kind === 'revoke' ? '取消中…' : '取消'"),
    'shares.vue 取消按钮未按 kind 精确匹配',
  );
  assert.ok(!shares.includes('const busy = ref(false);'), 'shares.vue 不应继续使用整页 busy 锁');

  const share = read('src/pages/disk/share.vue');
  assert.ok(share.includes('if (submitting.value) {'), 'share.vue 生成提取码缺少在途锁');
});

test('确认框取消与请求失败分离，锁在确认前占住', () => {
  const index = read('src/pages/disk/index.vue');
  const remove = section(index, 'async function remove(', '\nfunction navigateBackSafely');
  const removeConfirm = remove.indexOf('await showConfirm(');
  const removeCancel = remove.indexOf('if (!accepted) {', removeConfirm);
  const removeRequest = remove.indexOf('await deleteEntry(', removeCancel);
  assert.ok(removeConfirm >= 0, 'index.vue 删除缺少确认框');
  assert.ok(removeCancel > removeConfirm, 'index.vue 删除取消必须单独返回');
  assert.ok(removeRequest > removeCancel, 'index.vue 删除请求必须在确认通过之后');

  const recycle = read('src/pages/disk/recycle.vue');
  const destroy = section(recycle, 'async function destroy(', '\nasync function empty(');
  const destroyLock = destroy.indexOf("kind: 'destroy'");
  const destroyConfirm = destroy.indexOf('await showConfirm(');
  const destroyCancel = destroy.indexOf('if (!accepted) {', destroyConfirm);
  const destroyRequest = destroy.indexOf('await permanentlyDeleteEntry(', destroyCancel);
  assert.ok(destroyLock >= 0 && destroyLock < destroyConfirm, 'recycle.vue 彻底删除锁必须先于确认框');
  assert.ok(destroyCancel > destroyConfirm, 'recycle.vue 彻底删除取消必须单独返回');
  assert.ok(destroyRequest > destroyCancel, 'recycle.vue 彻底删除请求必须在确认通过之后');

  const empty = section(recycle, 'async function empty(', '\nlet loaded = false;');
  const emptyLock = empty.indexOf('clearingRecycle.value = true');
  const emptyConfirm = empty.indexOf('await showConfirm(');
  const emptyCancel = empty.indexOf('if (!accepted) {', emptyConfirm);
  const emptyRequest = empty.indexOf('await emptyRecycleBin(', emptyCancel);
  assert.ok(emptyLock >= 0 && emptyLock < emptyConfirm, 'recycle.vue 清空锁必须先于确认框');
  assert.ok(emptyCancel > emptyConfirm, 'recycle.vue 清空取消必须单独返回');
  assert.ok(emptyRequest > emptyCancel, 'recycle.vue 清空请求必须在确认通过之后');

  const shares = read('src/pages/disk/shares.vue');
  const revoke = section(shares, 'async function revoke(', '\nlet loaded = false;');
  const revokeLock = revoke.indexOf("kind: 'revoke'");
  const revokeConfirm = revoke.indexOf('await showConfirm(');
  const revokeCancel = revoke.indexOf('if (!accepted) {', revokeConfirm);
  const revokeRequest = revoke.indexOf('await revokeShare(', revokeCancel);
  assert.ok(revokeLock >= 0 && revokeLock < revokeConfirm, 'shares.vue 撤权锁必须先于确认框');
  assert.ok(revokeCancel > revokeConfirm, 'shares.vue 撤权取消必须单独返回');
  assert.ok(revokeRequest > revokeCancel, 'shares.vue 撤权请求必须在确认通过之后');
});

test('删除成功后本地摘除条目，删空当前页才回退一页', () => {
  const index = read('src/pages/disk/index.vue');
  assert.ok(
    index.includes('entries.value = entries.value.filter((item) => item.id !== id);'),
    'index.vue 删除后未本地摘除条目',
  );
  assert.ok(
    index.includes('totalCount.value = Math.max(0, totalCount.value - 1);'),
    'index.vue 删除后未收敛 totalCount',
  );
  assert.ok(index.includes('Math.max(1, currentPage - 1)'), 'index.vue 删空当前页未回退上一页');

  const remove = section(index, 'async function remove(', '\nfunction navigateBackSafely');
  assert.doesNotMatch(remove, /await loadAll\(\)/, 'index.vue 删除成功后不应整页重置回第一页');

  const recycle = read('src/pages/disk/recycle.vue');
  assert.ok(recycle.includes('list.value = list.value.filter((item) => item.id !== id);'), 'recycle.vue 未本地摘除');
  assert.ok(recycle.includes("state.value = 'empty';"), 'recycle.vue 删空后未切空态');

  const shares = read('src/pages/disk/shares.vue');
  assert.ok(
    shares.includes('list.value = list.value.filter((item) => item.id !== share.id);'),
    'shares.vue 撤权后未本地摘除',
  );
});

test('过期分享不允许复制或下载', () => {
  const shares = read('src/pages/disk/shares.vue');
  const copy = section(shares, 'function copy(', '\nasync function revoke(');
  assert.ok(copy.indexOf('if (isExpired(share))') >= 0, 'shares.vue 复制前未检查过期');
  assert.ok(
    copy.indexOf('if (isExpired(share))') < copy.indexOf('uni.setClipboardData('),
    'shares.vue 必须在写剪贴板前拦截过期分享',
  );

  const share = read('src/pages/disk/share.vue');
  const shareCopy = section(share, 'function copy(', '\n/** 小程序内');
  assert.ok(shareCopy.indexOf('if (isExpired())') >= 0, 'share.vue 复制前未检查过期');
  assert.ok(
    shareCopy.indexOf('if (isExpired())') < shareCopy.indexOf('uni.setClipboardData('),
    'share.vue 必须在写剪贴板前拦截过期提取码',
  );
  assert.ok(
    share.includes('created.value && !isExpired() ? created.value.token : undefined'),
    'share.vue 分享卡片不应携带已过期的提取码',
  );

  const extract = read('src/pages/disk/share-extract.vue');
  assert.ok(extract.includes('function blockIfExpired()'), 'share-extract.vue 缺少过期拦截');
  const download = section(extract, 'async function download(', '\nonLoad(');
  assert.match(download, /if \(downloadingId\.value \|\| blockIfExpired\(\)\)/, 'share-extract.vue 下载前未拦截过期');
  assert.ok(
    extract.includes('root__tag') && extract.includes("expired.value ? '已过期'"),
    'share-extract.vue 过期标签未显示已过期',
  );
});

test('分页追加与移动选择器都有防重入', () => {
  const index = read('src/pages/disk/index.vue');
  assert.ok(index.includes('loadMore,'), 'index.vue 应继续复用分页追加');
  assert.match(index, /if \(!reset && \(moveLoading\.value \|\| moveLoadedRaw\.value >= moveTotalCount\.value\)\)/, '移动选择器追加缺少防重入');
  assert.ok(index.includes('if (ticket === moveTicket) {'), '移动选择器 finally 未按票号复位 loading');

  const recycle = read('src/pages/disk/recycle.vue');
  const shares = read('src/pages/disk/shares.vue');
  assert.ok(recycle.includes('listRecycleBin()'), 'recycle.vue 应继续使用整表回收站端点');
  assert.ok(shares.includes('listShares()'), 'shares.vue 应继续使用整表分享端点');
});

test('下载失败都有用户可见提示', () => {
  const index = read('src/pages/disk/index.vue');
  assert.match(section(index, 'async function download(', '\n/** H5'), /toastError\(error, '下载失败'\)/);

  const extract = read('src/pages/disk/share-extract.vue');
  assert.match(section(extract, 'async function download(', '\nonLoad('), /下载失败/);
});
