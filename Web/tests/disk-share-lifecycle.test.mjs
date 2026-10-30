import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

// 页面逻辑不依赖浏览器，但按现有测试习惯补一个最小存储桩，避免模块探测全局对象时报错
const storage = new Map();
globalThis.localStorage = {
  getItem: key => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key),
  clear: () => storage.clear(),
};

function loadShareState() {
  const source = readFileSync(new URL('../src/views/disk/shareState.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    throw new Error(`Unexpected import: ${name}`);
  }, module, module.exports);
  return module.exports;
}

const shareState = loadShareState();
const publicShareSource = readFileSync(new URL('../src/views/disk/PublicShareView.vue', import.meta.url), 'utf8');
const diskViewSource = readFileSync(new URL('../src/views/disk/DiskView.vue', import.meta.url), 'utf8');

function apiError(status, msg) {
  return { response: { status, data: { success: false, msg, code: 1300001 } } };
}

test('分享过期按 expiresAt 与当前时间判定，缺失或无效日期不误报', () => {
  const now = Date.parse('2026-10-21T12:00:00Z');

  assert.equal(shareState.isShareExpired(null, now), false);
  assert.equal(shareState.isShareExpired(undefined, now), false);
  assert.equal(shareState.isShareExpired('2026-10-21T12:00:01Z', now), false);
  assert.equal(shareState.isShareExpired('2026-10-21T11:59:59Z', now), true);
  assert.equal(shareState.isShareExpired('2026-10-21T12:00:00Z', now), true);
  assert.equal(shareState.isShareExpired('not-a-date', now), false);
});

test('提取码只接受 Token 字符，半截链接和中文在本地拦截', () => {
  assert.equal(shareState.isShareTokenLike('abc123_-XYZ'), true);
  assert.equal(shareState.isShareTokenLike(''), false);
  assert.equal(shareState.isShareTokenLike('https://pems.local/share'), false);
  assert.equal(shareState.isShareTokenLike('提取码123'), false);
});

test('分享错误区分失效、内容删除、目录文件不存在、网络与服务故障', () => {
  const invalid = shareState.describeShareError(apiError(403, '分享链接不存在或已过期。'));
  assert.equal(invalid.kind, 'invalid');
  assert.equal(invalid.title, '分享已失效或已过期');
  assert.match(invalid.description, /提取码/);

  const contentGone = shareState.describeShareError(apiError(403, '分享内容已不存在。'));
  assert.equal(contentGone.kind, 'contentGone');
  assert.equal(contentGone.title, '分享内容已被删除');

  const targetGone = shareState.describeShareError(apiError(403, '分享目录不存在。'));
  assert.equal(targetGone.kind, 'targetGone');
  assert.equal(targetGone.title, '目录或文件已不存在');

  assert.equal(shareState.describeShareError({ response: { status: 429 } }).kind, 'busy');
  assert.equal(shareState.describeShareError({ response: { status: 503 } }).kind, 'service');
  assert.equal(shareState.describeShareError({ response: { status: 418 } }).kind, 'unknown');
  assert.equal(shareState.describeShareError(new Error('Network Error')).kind, 'network');
});

test('提取页与分享页给出明确状态，不再统一显示加载失败', () => {
  assert.doesNotMatch(publicShareSource, /message="提取分享失败"/);
  assert.match(publicShareSource, /v-else-if="shareError"/);
  assert.match(publicShareSource, /:title="shareError\.title"/);
  assert.match(publicShareSource, /shareError\.value = describeShareError\(error\)/);
  assert.match(publicShareSource, /const expired = computed\(\(\) => \(share\.value \? isShareExpired/);
  assert.match(publicShareSource, /title="分享已过期"/);
  assert.match(publicShareSource, /isShareTokenLike\(clean\)/);
});

test('过期分享禁止下载，撤销或删除后切回明确状态并保留重新输入入口', () => {
  assert.match(publicShareSource, /if \(expired\.value\) \{[\s\S]*?分享已过期，文件不再允许下载/);
  assert.match(publicShareSource, /if \(state\.kind === 'invalid' \|\| state\.kind === 'contentGone'\) \{[\s\S]*?share\.value = null/);
  assert.match(publicShareSource, /重新输入提取码/);
  assert.match(publicShareSource, /前往我的网盘/);
});

test('分享列表标记已过期，复制与打开在过期时禁用并给出重新分享', () => {
  assert.match(diskViewSource, /<el-tag v-if="shareExpired\(item\)"[\s\S]*?>已过期<\/el-tag>/);
  assert.match(diskViewSource, /v-if="shareExpired\(item\)"[\s\S]*?@click="renewShare\(item\)"/);
  assert.equal((diskViewSource.match(/:disabled="shareExpired\(item\)"/g) || []).length, 2);
  assert.match(diskViewSource, /复制失败，请手动选中文本复制/);
  assert.doesNotMatch(diskViewSource, /err\?\.message \|\| '创建分享失败'/);
});

test('取消分享后本地收敛分页，失败保留原记录', () => {
  assert.match(diskViewSource, /shares\.value = shares\.value\.filter\(\(share\) => share\.id !== item\.id\)/);
  assert.match(diskViewSource, /total\.value = Math\.max\(0, total\.value - 1\)/);
  assert.match(diskViewSource, /if \(!shares\.value\.length && total\.value > 0\) \{[\s\S]*?load\(Math\.max\(1, pageIndex\.value - 1\), \{ silent: true \}\)/);
  assert.match(diskViewSource, /if \(revokingId\.value\) return/);
});
