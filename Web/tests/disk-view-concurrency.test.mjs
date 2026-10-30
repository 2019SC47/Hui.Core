import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/views/disk/DiskView.vue', import.meta.url), 'utf8');

function section(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.ok(start >= 0, `missing ${startMarker}`);
  const end = source.indexOf(endMarker, start);
  assert.ok(end > start, `missing ${endMarker}`);
  return source.slice(start, end);
}

test('R01: 迟到的目录/模式请求不能覆盖新结果', () => {
  assert.match(source, /let loadTicket = 0;/);
  // files 分支在赋值前比对票号
  const refresh = section('async function refreshFiles(', 'async function load(');
  assert.match(refresh, /if \(ticket !== loadTicket\) return;/);

  // recycle / shares 两个分支各有一处票号比对
  const loadBody = section('async function load(', 'async function refreshAfterWrite(');
  assert.equal((loadBody.match(/if \(ticket !== loadTicket\) return;/g) ?? []).length, 2);

  // 失败与 loading 复位同样只在票号仍有效时执行
  assert.match(loadBody, /if \(ticket === loadTicket && !silent\) failed\.value = true;/);
  assert.match(loadBody, /if \(ticket === loadTicket\) loading\.value = false;/);
});

test('R02: 写操作后的刷新不切换 loading，且失败不倒推为写失败', () => {
  const refreshAfterWrite = section('async function refreshAfterWrite(', 'async function switchMode(');
  assert.match(refreshAfterWrite, /await load\([\s\S]*?\{ silent: true \}\);/);
  assert.match(refreshAfterWrite, /catch \{/);
  assert.doesNotMatch(refreshAfterWrite, /loading\.value = true/);
  assert.doesNotMatch(refreshAfterWrite, /failed\.value = true/);
});

test('R03: 删除/永久删除/新建目录的确认框取消与请求失败分开处理', () => {
  for (const name of ['addFolder', 'remove', 'destroy', 'clearRecycle']) {
    const body = section(`async function ${name}(`, '\n}\n');
    const confirmIndex = body.indexOf('ElMessageBox.');
    assert.ok(confirmIndex >= 0, `${name} 应包含确认/输入框`);
    const confirmCatch = body.indexOf('} catch {', confirmIndex);
    assert.ok(confirmCatch >= 0, `${name} 的确认框需要独立 catch`);
    assert.match(body.slice(confirmCatch, confirmCatch + 40), /return;/, `${name} 取消后应直接返回`);
    // 确认之后必须仍有第二次 try/catch 承接请求失败
    assert.ok(body.indexOf('try {', confirmCatch) > confirmCatch, `${name} 请求段需要独立 try`);
  }
});

test('R04: 行级与整单写操作都有在途锁', () => {
  assert.match(
    source,
    /const acting = ref<\{ id: string; kind: 'share' \| 'remove' \| 'restore' \| 'destroy' \| 'rename' \| 'move' \} \| null>\(null\);/,
  );
  for (const kind of ['share', 'remove', 'restore', 'destroy', 'rename', 'move']) {
    assert.match(source, new RegExp(`acting\\.value = \\{ id: (entry|target)\\.id, kind: '${kind}' \\};`));
  }
  assert.equal((source.match(/if \(acting\.value\) return;/g) ?? []).length, 6);
  assert.match(source, /const clearingRecycle = ref\(false\);/);
  assert.match(source, /if \(clearingRecycle\.value\) return;/);
  assert.match(source, /if \(renewingId\.value\) return;/);
});

test('R05: 模板只在对应动作进行时给该按钮加载态', () => {
  assert.match(source, /:loading="acting\?\.id === entry\.id && acting\.kind === 'share'"/);
  assert.match(source, /:loading="acting\?\.id === entry\.id && acting\.kind === 'remove'"/);
  assert.match(source, /:loading="acting\?\.id === entry\.id && acting\.kind === 'restore'"/);
  assert.match(source, /:loading="acting\?\.id === entry\.id && acting\.kind === 'destroy'"/);
  assert.match(source, /:loading="clearingRecycle"/);
  assert.match(source, /:loading="renewingId === item\.id"/);
});

test('R06: 回收站行被删到空时回退一页', () => {
  for (const name of ['restore', 'destroy']) {
    const body = section(`async function ${name}(`, '\n}\n');
    assert.match(body, /entries\.value = entries\.value\.filter\(\(item\) => item\.id !== entry\.id\);/);
    assert.match(body, /total\.value = Math\.max\(0, total\.value - 1\);/);
    assert.match(body, /await load\(Math\.max\(1, pageIndex\.value - 1\), \{ silent: true \}\);/);
  }
});

test('R07: 下载失败不产生未捕获拒绝，URL 延迟撤销', () => {
  const body = section('async function download(', 'async function remove(');
  assert.match(body, /try \{/);
  assert.match(body, /catch \{/);
  assert.match(body, /setTimeout\(\(\) => URL\.revokeObjectURL\(url\), 0\);/);
  assert.doesNotMatch(body, /\n  URL\.revokeObjectURL\(url\);/);
});
