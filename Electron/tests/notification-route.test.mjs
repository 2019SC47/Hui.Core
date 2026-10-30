import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const read = (relativePath) => readFileSync(new URL(relativePath, import.meta.url), 'utf8');

function load(relativePath) {
  const code = ts.transpileModule(read(relativePath), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('module', 'exports', code)(module, module.exports);
  return module.exports;
}

const { notificationRoute } = load('../src/utils/notificationRoute.ts');
const { parseDeepLink } = load('../src/utils/deepLink.ts');

/** Core 通知业务类型是跨端契约的唯一来源，直接读常量而不是抄一份 */
function coreBizTypes() {
  const source = read('../../Core/modules/System/Hui.Core.System.Domain.Shared/Notifications/NotificationTypes.cs');
  const block = source.match(/class NotificationBizTypes\s*\{([\s\S]*?)\n\}/)[1];
  return [...block.matchAll(/public const string \w+ = "([^"]+)";/g)].map(([, value]) => value);
}

/** 桌面端可达路由：主导航与派生页都从这里取，避免与 router 漂移 */
function electronRouteNames() {
  const names = new Set();
  for (const file of ['../src/router/index.ts', '../src/config/nav.ts']) {
    for (const [, name] of read(file).matchAll(/name:\s*'([^']+)'/g)) {
      names.add(name);
    }
  }
  names.delete('login');
  names.delete('not-found');
  return names;
}

/**
 * 桌面端是互联网互动端，不承载 OA / ERP 办理，也不存在他人主页。
 * 这里显式登记为「有意不落路由」，新增 Core 业务类型没接就会让用例变红。
 */
const INTENTIONALLY_NULL = new Map([
  ['user', '桌面端没有他人主页路由，点击后按 DESKTOP_NOTIFICATION_FALLBACK 提示'],
  ...['oa.notice', 'oa.meeting', 'oa.circulation', 'oa.leave', 'oa.trip', 'oa.expense',
    'oa.overtime', 'oa.seal', 'oa.supply', 'oa.certificate-loan', 'oa.asset-loan',
    'oa.vehicle', 'oa.visitor'].map((type) => [type, '互联网互动端不承载 OA 办理']),
]);

test('every Core notification biz type is either routed or explicitly registered as unrouted', () => {
  const names = electronRouteNames();
  const types = coreBizTypes();
  assert.ok(types.length >= 15, `Core NotificationBizTypes 解析异常，仅取到 ${types.length} 项`);

  for (const type of types) {
    const target = notificationRoute(type, 'biz-id');
    if (INTENTIONALLY_NULL.has(type)) {
      assert.equal(target, null, `${type} 已登记为不落路由，不应再返回目标`);
      continue;
    }
    assert.ok(target, `${type} 没有落点，也未登记为有意不落路由`);
    assert.ok(names.has(target.name), `${type} 落到不存在的路由 ${target.name}`);
  }
});

test('registered unrouted types stay inside the desktop business boundary', () => {
  for (const [type, reason] of INTENTIONALLY_NULL) {
    assert.ok(reason.length > 0, `${type} 缺少不落路由的理由`);
    assert.ok(coreBizTypes().includes(type), `${type} 已不在 Core NotificationBizTypes，应同步移除登记`);
  }
});

test('aster deep links resolve to routes that exist in the desktop router', () => {
  const names = electronRouteNames();
  const expected = {
    'aster://video/abc': { name: 'video-detail' },
    'aster://video': { name: 'videos' },
    'aster://blog/abc': { name: 'blog-detail' },
    'aster://blog': { name: 'blog' },
    'aster://forum/abc': { name: 'forum-topic' },
    'aster://forum': { name: 'forum' },
    'aster://disk': { name: 'disk' },
    'aster://notifications': { name: 'notifications' },
  };
  for (const [url, route] of Object.entries(expected)) {
    const target = parseDeepLink(url);
    assert.ok(target?.route, `${url} 未解析出路由`);
    assert.equal(target.route.name, route.name);
    assert.ok(names.has(target.route.name), `${url} 落到不存在的路由 ${target.route.name}`);
  }
  assert.deepEqual(parseDeepLink('aster://search/%E5%A5%97%E4%BB%B6'), { route: { name: 'search', query: { q: '套件' } } });
  assert.deepEqual(parseDeepLink('aster://chat/session-1'), { sessionId: 'session-1' });
  assert.equal(parseDeepLink('aster://app/index.html'), null, '渲染进程自身地址不应被当成深链');
  assert.equal(parseDeepLink('aster://unknown/1'), null);
  assert.equal(parseDeepLink('https://example.com/blog/1'), null, '非 aster 协议不解析');
});

test('sidebar entries do not collide with derived detail routes', () => {
  // navRoutes 与 detailRoutes 会合并进同一层 children，重名会让 Vue Router 覆盖其中一条
  const nav = [...read('../src/config/nav.ts').matchAll(/name:\s*'([^']+)'/g)].map(([, name]) => name);
  const detailBlock = read('../src/router/index.ts').match(/const detailRoutes = \[([\s\S]*?)\n\];/)[1];
  const detail = [...detailBlock.matchAll(/name:\s*'([^']+)'/g)].map(([, name]) => name);
  const overlaps = nav.filter((name) => detail.includes(name));
  assert.deepEqual(overlaps, [], `侧边栏与派生页路由名冲突：${overlaps.join(', ')}`);
  assert.ok(nav.includes('notifications'), '通知入口缺失，系统深链将无落点');
});
