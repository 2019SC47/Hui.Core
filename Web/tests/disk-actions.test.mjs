import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const disk = readFileSync(new URL('../src/views/disk/DiskView.vue', import.meta.url), 'utf8');
const publicShare = readFileSync(new URL('../src/views/disk/PublicShareView.vue', import.meta.url), 'utf8');

function section(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.ok(start >= 0, `missing ${startMarker}`);
  const end = source.indexOf(endMarker, start);
  assert.ok(end > start, `missing ${endMarker}`);
  return source.slice(start, end);
}

test('迟到响应：目录、模式、翻页与公开分享钻取都按票号丢弃旧结果', () => {
  const diskLoad = section(disk, 'async function load(', 'async function refreshAfterWrite(');
  assert.match(diskLoad, /const ticket = \+\+loadTicket;/);
  assert.equal((diskLoad.match(/if \(ticket !== loadTicket\) return;/g) ?? []).length, 2);
  assert.match(diskLoad, /if \(ticket === loadTicket && !silent\) failed\.value = true;/);
  assert.match(diskLoad, /if \(ticket === loadTicket\) loading\.value = false;/);

  const shareLoad = section(publicShare, 'async function load(', 'async function openFolder(');
  assert.match(publicShare, /let loadTicket = 0;/);
  assert.match(shareLoad, /const ticket = \+\+loadTicket;/);
  assert.equal((shareLoad.match(/if \(ticket !== loadTicket\) return;/g) ?? []).length, 2);
  assert.match(shareLoad, /if \(ticket === loadTicket\) loading\.value = false;/);

  for (const [start, end] of [
    ['async function openFolder(', 'async function goCrumb('],
    ['async function goCrumb(', 'async function download('],
  ]) {
    const body = section(publicShare, start, end);
    assert.match(body, /const ticket = \+\+loadTicket;/);
    assert.match(body, /if \(ticket !== loadTicket\) return;/);
    assert.match(body, /if \(ticket === loadTicket\) loading\.value = false;/);
  }

  assert.match(
    publicShare,
    /watch\(token, \(val\) => \{[\s\S]*?void load\(\);[\s\S]*?loadTicket \+= 1;/,
    '提取码清空时必须让在途请求失效',
  );
});

test('在途锁：上传、新建目录、复制链接、公开下载都防连点', () => {
  const upload = section(disk, 'async function upload(', 'async function download(');
  assert.match(upload, /if \(actionBusy\.value\) return;/);
  assert.match(upload, /finally \{\s*actionBusy\.value = false;\s*\}/);

  const addFolder = section(disk, 'async function addFolder(', 'async function upload(');
  assert.match(addFolder, /if \(creatingFolder\.value\) return;\s*creatingFolder\.value = true;/);
  assert.match(addFolder, /finally \{\s*creatingFolder\.value = false;\s*\}/);
  assert.match(disk, /:loading="creatingFolder"/);
  assert.match(disk, /:loading="actionBusy"/);

  const copyText = section(disk, 'async function copyTextWithLock(', 'async function share(');
  assert.match(copyText, /if \(copyingKey\.value\) return;/);
  assert.match(copyText, /finally \{\s*copyingKey\.value = null;\s*\}/);
  assert.match(disk, /:loading="copyingKey === item\.id"/);
  assert.match(disk, /:loading="copyingKey === 'dialog-link'"/);
  assert.match(disk, /:loading="copyingKey === 'dialog-token'"/);

  for (const kind of ['share', 'remove', 'restore', 'destroy']) {
    assert.match(disk, new RegExp(`acting\\.value = \\{ id: entry\\.id, kind: '${kind}' \\};`));
  }
  assert.match(disk, /if \(renewingId\.value\) return;/);
  assert.match(disk, /if \(revokingId\.value\) return;/);
  assert.match(disk, /if \(clearingRecycle\.value\) return;/);

  const publicDownload = section(publicShare, 'async function download(', 'function goManualExtract(');
  assert.match(publicDownload, /if \(downloadingId\.value\) return;/);
  assert.match(publicDownload, /finally \{\s*downloadingId\.value = null;\s*\}/);
});

test('确认框取消直接返回，请求失败由独立 try/catch 承接', () => {
  for (const name of ['addFolder', 'remove', 'destroy', 'clearRecycle']) {
    const body = section(disk, `async function ${name}(`, '\n}\n');
    const cancel = body.search(/}\s*catch\s*\{\s*return;\s*\}/);
    assert.ok(cancel > 0, `${name} 的确认/输入框取消必须直接 return`);
    assert.ok(body.indexOf('try {', cancel) > cancel, `${name} 的请求段必须在确认段之后`);
    assert.ok(body.indexOf('catch {', body.indexOf('try {', cancel)) > cancel, `${name} 的请求段需要独立 catch`);
  }
});

test('请求失败不渲染成空态，保留错误态与重试', () => {
  const diskLoad = section(disk, 'async function load(', 'async function refreshAfterWrite(');
  assert.match(disk, /const failed = ref\(false\);/);
  assert.match(disk, /<StateError v-else-if="failed" @retry="load" \/>/);
  assert.match(diskLoad, /if \(ticket === loadTicket && !silent\) failed\.value = true;/);
  assert.doesNotMatch(disk, /catch \{\s*entries\.value = \[\];/);
  assert.doesNotMatch(disk, /catch \{\s*shares\.value = \[\];/);
  assert.match(disk, /entries\.value = list;\s*usage\.value = usageDto;\s*failed\.value = false;/);

  assert.match(publicShare, /const shareError = ref<ShareErrorState \| null>\(null\);/);
  assert.match(publicShare, /v-else-if="shareError"/);
  assert.match(publicShare, /shareError\.value = describeShareError\(error\);/);
});

test('写成功后静默刷新，不重新拉起整页骨架屏', () => {
  const diskLoad = section(disk, 'async function load(', 'async function refreshAfterWrite(');
  assert.match(diskLoad, /if \(!silent\) \{\s*loading\.value = true;\s*failed\.value = false;\s*\}/);

  for (const name of ['restore', 'destroy']) {
    const body = section(disk, `async function ${name}(`, '\n}\n');
    assert.match(body, /await load\(Math\.max\(1, pageIndex\.value - 1\), \{ silent: true \}\);/);
  }

  const clearRecycle = section(disk, 'async function clearRecycle(', 'async function revoke(');
  assert.match(clearRecycle, /await load\(1, \{ silent: true \}\);/);

  const revoke = section(disk, 'async function revoke(', 'onMounted(load);');
  assert.match(revoke, /await load\(Math\.max\(1, pageIndex\.value - 1\), \{ silent: true \}\);/);

  const renewShare = section(disk, 'async function renewShare(', 'function shareExpired(');
  assert.match(renewShare, /await refreshAfterWrite\(\);/);
  assert.doesNotMatch(renewShare, /await load\(pageIndex\.value\);/);
});

test('分享过期时禁止复制/打开/公开下载，撤权状态字段仍缺', () => {
  assert.equal((disk.match(/:disabled="shareExpired\(item\)"/g) ?? []).length, 2);
  assert.match(disk, /if \(shareExpired\(item\)\) \{[\s\S]*?分享已过期，链接已无法访问/);
  assert.match(publicShare, /if \(expired\.value\) \{[\s\S]*?分享已过期，文件不再允许下载/);
  assert.match(publicShare, /v-else-if="expired && share"/);

  const types = readFileSync(new URL('../src/types/disk.ts', import.meta.url), 'utf8');
  const shareDto = section(types, 'export interface DiskShareDto', 'export interface DiskUsageDto');
  assert.doesNotMatch(shareDto, /status|revoked/, '后端 DTO 没有撤权状态字段，列表内无法区分已撤销分享');
});
