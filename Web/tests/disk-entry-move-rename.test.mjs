import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const diskApi = readFileSync(new URL('../src/api/modules/disk.ts', import.meta.url), 'utf8');
const disk = readFileSync(new URL('../src/views/disk/DiskView.vue', import.meta.url), 'utf8');
const coreController = readFileSync(
  new URL('../../Core/modules/CloudDisk/Hui.Core.CloudDisk.HttpApi/Controllers/CloudDiskController.cs', import.meta.url),
  'utf8',
);

function section(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.ok(start >= 0, `missing ${startMarker}`);
  const end = source.indexOf(endMarker, start);
  assert.ok(end > start, `missing ${endMarker}`);
  return source.slice(start, end);
}

test('移动与重命名端点与 Core 保持一致，不自造路由', () => {
  assert.match(coreController, /\[HttpPut\("entries\/\{id:guid\}\/rename"\)\]/, 'Core 缺少重命名端点');
  assert.match(coreController, /\[HttpPut\("entries\/\{id:guid\}\/move"\)\]/, 'Core 缺少移动端点');

  assert.match(
    diskApi,
    /export async function renameEntry\(id: string, name: string\): Promise<void> \{\s*await http\.put<void, void>\(`\/v1\/disk\/entries\/\$\{id\}\/rename`, \{ name \}\);/,
    '重命名接口路径或入参不符',
  );
  assert.match(
    diskApi,
    /export async function moveEntry\(id: string, parentId\?: string \| null\): Promise<void> \{\s*await http\.put<void, void>\(`\/v1\/disk\/entries\/\$\{id\}\/move`, \{ parentId: parentId \?\? null \}\);/,
    '移动接口必须显式提交 parentId，根目录传 null',
  );
});

test('文件列表提供重命名与移动入口，且写操作占行级锁', () => {
  const filesActions = section(disk, '<template v-if="mode === \'files\'">', '</template>');
  assert.match(filesActions, /@click="rename\(entry\)"/, '缺少重命名入口');
  assert.match(filesActions, /@click="openMove\(entry\)"/, '缺少移动入口');
  assert.match(
    filesActions,
    /:loading="acting\?\.id === entry\.id && acting\.kind === 'rename'"/,
    '重命名缺少行级加载态',
  );
  assert.match(disk, /kind: 'share' \| 'remove' \| 'restore' \| 'destroy' \| 'rename' \| 'move'/, '行级锁未覆盖重命名与移动');
});

test('重命名：预填原名、空名与同名不发请求、请求中用锁', () => {
  const renameBody = section(disk, 'async function rename(', 'const moveDialogVisible');
  assert.match(renameBody, /if \(acting\.value\) return;/, '重命名未做在途早退');
  assert.match(renameBody, /inputValue: entry\.name/, '重命名未预填当前名称');
  assert.match(renameBody, /name = value\.trim\(\);/, '重命名未去空白');
  assert.match(renameBody, /if \(!name \|\| name === entry\.name\) return;/, '空名或同名仍会发起请求');
  assert.match(renameBody, /acting\.value = \{ id: entry\.id, kind: 'rename' \};/, '重命名未占行级锁');
  assert.match(renameBody, /finally \{\s*acting\.value = null;\s*\}/, '重命名未释放行级锁');
  assert.match(renameBody, /await refreshAfterWrite\(\);/, '重命名成功后未刷新列表');
  assert.doesNotMatch(renameBody, /ElMessage\.error\(/, '失败提示应由统一拦截器给出');
});

test('移动：目标目录按票号加载，失败可重试', () => {
  const loadBody = section(disk, 'async function loadMoveFolders(', 'function openMove(');
  assert.match(disk, /let moveTicket = 0;/, '移动目录缺少票号');
  assert.match(loadBody, /const ticket = \+\+moveTicket;/, '移动目录未生成票号');
  assert.match(loadBody, /if \(ticket !== moveTicket\) return;/, '移动目录未在回写前校验票号');
  assert.match(loadBody, /if \(ticket === moveTicket\) \{[\s\S]*?moveError\.value = true;/, '移动目录失败未置错误态');
  assert.match(loadBody, /if \(ticket === moveTicket\) moveLoading\.value = false;/, '移动目录 loading 未按票号复位');
  assert.match(loadBody, /item\.entryType === 'folder'/, '移动目标未过滤出目录');
  assert.match(disk, /<StateError v-else-if="moveError" @retry="loadMoveFolders" \/>/, '移动目录失败缺少重试');
});

test('移动：同目录与自身内部禁止提交，确认后关闭并刷新', () => {
  const guard = section(disk, 'const moveTargetInvalid = computed(', 'async function loadMoveFolders(');
  assert.match(guard, /moveFolderId\.value === moveSourceFolderId\.value/, '未拦截移动到原目录');
  assert.match(guard, /moveCrumbs\.value\.some\(\(crumb\) => crumb\.id === target\.id\)/, '未拦截移动到文件夹自身内部');

  const confirmBody = section(disk, 'async function confirmMove(', 'const shareResultDialog');
  assert.match(confirmBody, /if \(!target \|\| moving\.value \|\| moveTargetInvalid\.value\) return;/, '无效目标仍可提交');
  assert.match(confirmBody, /await diskApi\.moveEntry\(target\.id, moveFolderId\.value\);/, '移动未提交目标目录');
  assert.match(confirmBody, /moveDialogVisible\.value = false;/, '移动成功后未关闭弹窗');
  assert.match(confirmBody, /await refreshAfterWrite\(\);/, '移动成功后未刷新列表');

  assert.match(disk, /:disabled="moveTargetInvalid"/, '无效目标时按钮未禁用');
  assert.match(disk, /:loading="moving"/, '移动确认缺少在途态');
});
