import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function read(relative) {
  return readFileSync(new URL(`../src/${relative}`, import.meta.url), 'utf8');
}

function section(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.ok(start >= 0, `missing ${startMarker}`);
  const end = source.indexOf(endMarker, start);
  assert.ok(end > start, `missing ${endMarker}`);
  return source.slice(start, end);
}

const detail = read('views/creative-assets/AssetDetailView.vue');
const studio = read('views/creative-assets/AssetStudioView.vue');
const list = read('views/creative-assets/AssetListView.vue');
const projects = read('views/creative-assets/AssetProjectsView.vue');
const api = read('api/modules/creative-assets.ts');

test('CA-A01: 详情页切换素材时，迟到响应不能覆盖当前详情', () => {
  assert.match(detail, /let loadTicket = 0;/);
  const body = section(detail, 'async function load(', 'async function download(');
  assert.match(body, /const ticket = \+\+loadTicket;/);
  assert.equal((body.match(/if \(ticket !== loadTicket\) return;/g) ?? []).length, 2);
  assert.match(body, /if \(ticket === loadTicket\) loading\.value = false;/);
});

test('CA-A02: 工作区列表与详情共用票号，快速切换素材不互相覆盖', () => {
  assert.match(studio, /let loadTicket = 0;/);
  for (const [start, end] of [['async function loadMine(', 'async function loadSelected('],
    ['async function loadSelected(', 'async function switchTo(']]) {
    const body = section(studio, start, end);
    assert.match(body, /const ticket = \+\+loadTicket;/);
    assert.match(body, /if \(ticket !== loadTicket\) return;/);
    assert.match(body, /if \(!silent && ticket === loadTicket\) loading\.value = false;|if \(ticket === loadTicket\) loading\.value = false;/);
  }
});

test('CA-A03: 写成功后的回读走 silent，不切整页骨架屏', () => {
  const loadSelected = section(studio, 'async function loadSelected(', 'async function switchTo(');
  assert.match(loadSelected, /silent = false/);
  assert.match(loadSelected, /if \(!silent\) \{/);
  assert.match(loadSelected, /if \(ticket !== loadTicket \|\| silent\) return;/);

  const save = section(studio, 'async function save(', 'async function uploadVersion(');
  assert.match(save, /await loadSelected\(asset\.value\.id, true\);/);
  const upload = section(studio, 'async function uploadVersion(', 'async function publish(');
  assert.match(upload, /await loadSelected\(asset\.value\.id, true\);/);
  const publish = section(studio, 'async function publish(', 'watch(');
  assert.match(publish, /await loadSelected\(assetId, true\);/);
});

test('CA-A04: 发布确认前先占锁，取消不被当成请求失败，连点不重复发布', () => {
  const publish = section(studio, 'async function publish(', 'watch(');
  assert.match(publish, /confirming\.value = true;/);
  assert.match(publish, /if \(!asset\.value \|\| busy\.value \|\| confirming\.value/);
  const confirmIndex = publish.indexOf('ElMessageBox.confirm');
  const lockIndex = publish.indexOf('confirming.value = true;');
  assert.ok(lockIndex >= 0 && lockIndex < confirmIndex, '确认框打开前必须已经占锁');
  const cancel = publish.slice(publish.indexOf('} catch {', confirmIndex));
  assert.match(cancel, /^\} catch \{\s+return;\s+\} finally \{\s+confirming\.value = false;\s+\}/);
  assert.ok(publish.indexOf('busy.value = true;', confirmIndex) > confirmIndex, '请求锁在确认通过后获取');
  assert.match(publish, /\} catch \{\n    \/\/ 失败由统一拦截器提示\n  \} finally \{\n    busy\.value = false;/);
  assert.match(studio, /:disabled="!asset\.versions\.length \|\| uploading \|\| confirming"/);
});

test('CA-A05: 保存的在途锁不再和名称校验共用同一个提示', () => {
  const save = section(studio, 'async function save(', 'async function uploadVersion(');
  assert.match(save, /if \(busy\.value\) return;/);
  assert.doesNotMatch(save, /if \(busy\.value \|\| form\.title\.trim\(\)\.length < 2\)/);
  assert.match(save, /if \(form\.title\.trim\(\)\.length < 2\) \{/);
});

test('CA-A06: 项目列表/项目详情切得比请求快时丢弃旧响应', () => {
  assert.match(projects, /let loadTicket = 0;/);
  for (const [start, end] of [['async function loadProjects(', 'async function openProject('],
    ['async function openProject(', 'async function create(']]) {
    const body = section(projects, start, end);
    assert.match(body, /silent = false/);
    assert.match(body, /const ticket = \+\+loadTicket;/);
    assert.match(body, /if \(ticket !== loadTicket\) return;/);
    assert.match(body, /if \(!silent && ticket === loadTicket\) loading\.value = false;/);
  }
});

test('CA-A07: 项目创建后的回读静默，且失败不抛出未捕获拒绝', () => {
  const create = section(projects, 'async function create(', 'async function chooseAsset(');
  assert.match(create, /if \(saving\.value\) return;/);
  assert.doesNotMatch(create, /if \(saving\.value \|\| name\.value\.trim\(\)\.length < 2\)/);
  assert.match(create, /await loadProjects\(true\);/);
  assert.match(create, /await openProject\(result\.id, true\);/);
  assert.match(create, /\} catch \{/);
});

test('CA-A08: 引用移除使用行级在途锁，连点不重复删除', () => {
  assert.match(projects, /const actingId = ref\(''\);/);
  const unlink = section(projects, 'async function unlink(', 'onMounted(loadProjects);');
  assert.match(unlink, /if \(!selectedProject\.value \|\| actingId\.value\) return;/);
  assert.match(unlink, /actingId\.value = itemId;/);
  assert.match(unlink, /finally \{\n    actingId\.value = '';/);
  assert.match(unlink, /\} catch \{/);
  assert.match(projects, /:loading="actingId === item\.id" :disabled="actingId !== ''"/);
});

test('CA-A09: 引用素材选择的迟到响应不覆盖当前素材版本', () => {
  const choose = section(projects, 'async function chooseAsset(', 'async function linkVersion(');
  assert.match(choose, /const requestId = \+\+assetRequestId;/);
  assert.match(choose, /if \(requestId !== assetRequestId\) return;/);
  assert.match(choose, /versionId\.value = result\.versions\[0\]\?\.id \?\? '';/);
  assert.match(choose, /\} catch \{/);
});

test('CA-A10: 引用增删失败不再产生未捕获拒绝', () => {
  for (const [start, end] of [['async function linkVersion(', 'async function unlink('],
    ['async function unlink(', 'onMounted(loadProjects);']]) {
    const body = section(projects, start, end);
    assert.match(body, /\} catch \{/);
    assert.match(body, /\/\/ 失败由统一拦截器提示/);
  }
});

test('CA-A11: 素材库列表的失败态独立于空态，快速切筛选不覆盖新结果', () => {
  assert.match(list, /let queryId = 0;/);
  const body = section(list, 'async function load(', 'function openStudio(');
  assert.equal((body.match(/if \(current !== queryId\) return;/g) ?? []).length, 2);
  assert.match(body, /if \(current === queryId\) loading\.value = false;/);
  const errorIndex = list.indexOf('<StateError v-else-if="failed"');
  const emptyIndex = list.indexOf('<StateEmpty v-else-if="assets.length === 0"');
  assert.ok(errorIndex >= 0 && emptyIndex > errorIndex, '错误态必须先于空态判断');
});

test('CA-A12: 用户端没有下架/删除/撤权端点，前端不臆造管理接口', () => {
  assert.match(api, /`\/v1\/creative-assets\/\$\{id\}\/publish`/);
  assert.doesNotMatch(api, /unpublish|\/v1\/admin\//);
});
