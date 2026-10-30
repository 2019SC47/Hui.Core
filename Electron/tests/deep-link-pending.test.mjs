import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (relativePath) => readFileSync(new URL(relativePath, import.meta.url), 'utf8');

test('运行期深链必须先缓存再通知，登录页期间到达的链接不能丢', () => {
  const source = read('../electron/deepLink.ts');
  const start = source.indexOf('export function deliverDeepLink');
  assert.ok(start >= 0, '缺少 deliverDeepLink');

  const body = source.slice(start, source.indexOf('\n}', start));
  const cacheAt = body.indexOf('pending = url');
  const notifyAt = body.indexOf('webContents.send');

  assert.ok(cacheAt > 0, 'deliverDeepLink 必须把链接写入 pending');
  assert.ok(notifyAt > cacheAt, '必须先缓存再发通知，通知只作为唤醒信号');
  assert.doesNotMatch(body, /return;/, '窗口存在时也不能在通知后直接返回，缓存分支必须共用');
});

test('渲染层收到深链唤醒后统一取走缓存，避免已登录与未登录两条路径分叉', () => {
  const desktop = read('../src/platform/desktop.ts');
  const start = desktop.indexOf('export function onDeepLink');
  assert.ok(start >= 0, '缺少 onDeepLink');

  const body = desktop.slice(start, desktop.indexOf('\n}', start));

  assert.match(body, /takeDeepLink\(\)/, 'onDeepLink 必须取走主进程缓存');
  assert.match(body, /if \(url\) \{\s*handler\(url\);\s*\}/, '只有取到链接才交给处理函数');
  assert.doesNotMatch(body, /onDeepLink\(handler\)/, '不得再直接把事件载荷当作唯一来源');
});

test('主布局挂载时仍补取一次冷启动缓存', () => {
  const layout = read('../src/layouts/MainLayout.vue');

  assert.match(layout, /onDeepLink\(handleDeepLink\)/, '主布局必须订阅运行期深链');
  assert.match(layout, /await takeDeepLink\(\)/, '主布局挂载后必须补取冷启动或登录前缓存的链接');
  assert.match(layout, /if \(pending\) \{\s*handleDeepLink\(pending\);\s*\}/, '补取的链接必须进入同一处理链路');
});
