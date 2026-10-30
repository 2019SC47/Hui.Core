import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function loadNotificationUtil() {
  const source = readFileSync(new URL('../src/utils/notification.ts', import.meta.url), 'utf-8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(() => ({}), module, module.exports);
  return module.exports;
}

test('AT11 Notification Routing: Web internet object deep link resolution', () => {
  const { resolveNotificationRoute } = loadNotificationUtil();

  // 1. Blog
  assert.equal(resolveNotificationRoute('blog', 'post-101'), '/blog/post-101');
  assert.equal(resolveNotificationRoute('BLOG', 'post-101'), '/blog/post-101');

  // 2. Forum & Topic
  assert.equal(resolveNotificationRoute('forum-topic', 'topic-202'), '/forum/topic/topic-202');
  assert.equal(resolveNotificationRoute('topic', 'topic-202'), '/forum/topic/topic-202');
  assert.equal(resolveNotificationRoute('forum', 'topic-202'), '/forum/topic/topic-202');

  // 3. Video
  assert.equal(resolveNotificationRoute('video', 'vid-303'), '/video/vid-303');

  // 4. Space / Dynamic / User
  assert.equal(resolveNotificationRoute('space-post', 'dynamic-404'), '/dynamic');
  assert.equal(resolveNotificationRoute('feed', 'dynamic-404'), '/dynamic');
  assert.equal(resolveNotificationRoute('post', 'dynamic-404'), '/dynamic');
  assert.equal(resolveNotificationRoute('space', 'user-505'), '/space/user-505');
  assert.equal(resolveNotificationRoute('user', 'user-505'), '/space/user-505');

  // 5. Literature
  assert.equal(resolveNotificationRoute('literature', 'book-606'), '/literature/works/book-606');
  assert.equal(resolveNotificationRoute('novel', 'book-606'), '/literature/works/book-606');
  assert.equal(resolveNotificationRoute('book', 'book-606'), '/literature/works/book-606');

  // 6. Creative Assets & Mods
  assert.equal(resolveNotificationRoute('creative-asset', 'asset-707'), '/creative-assets/asset-707');
  assert.equal(resolveNotificationRoute('asset', 'asset-707'), '/creative-assets/asset-707');
  assert.equal(resolveNotificationRoute('game-mod', 'mod-808'), '/mods/mod-808');
  assert.equal(resolveNotificationRoute('mod', 'mod-808'), '/mods/mod-808');

  // 7. Feedback & Suggestion Board
  assert.equal(resolveNotificationRoute('feedback', 'fb-909'), '/feedback/fb-909');
  assert.equal(resolveNotificationRoute('feedback-feature', 'fb-909'), '/feedback/fb-909');
  assert.equal(resolveNotificationRoute('feedback-board', 'fbb-1001'), '/feedback/board/fbb-1001');
});

test('AT11 Notification Routing: Trimming and parameter URI encoding', () => {
  const { resolveNotificationRoute } = loadNotificationUtil();

  assert.equal(resolveNotificationRoute('  blog  ', '  post 123  '), '/blog/post%20123');
  assert.equal(resolveNotificationRoute('MOD', 'mod/v1.0'), '/mods/mod%2Fv1.0');
});

test('AT11 Notification Routing: Missing or blank identifiers safely return null', () => {
  const { resolveNotificationRoute } = loadNotificationUtil();

  assert.equal(resolveNotificationRoute(null, '123'), null);
  assert.equal(resolveNotificationRoute(undefined, '123'), null);
  assert.equal(resolveNotificationRoute('', '123'), null);
  assert.equal(resolveNotificationRoute('   ', '123'), null);

  assert.equal(resolveNotificationRoute('blog', null), null);
  assert.equal(resolveNotificationRoute('blog', undefined), null);
  assert.equal(resolveNotificationRoute('blog', ''), null);
  assert.equal(resolveNotificationRoute('blog', '   '), null);
});

test('AT11 Notification Routing: Production & External domain degradation to null on Web', () => {
  const { resolveNotificationRoute } = loadNotificationUtil();

  // OA & Workflow types must not route to Web pages
  assert.equal(resolveNotificationRoute('oa.leave', 'req-001'), null);
  assert.equal(resolveNotificationRoute('oa.trip', 'req-002'), null);
  assert.equal(resolveNotificationRoute('oa.expense', 'req-003'), null);
  assert.equal(resolveNotificationRoute('oa.asset-loan', 'req-004'), null);
  assert.equal(resolveNotificationRoute('workflow.task', 'task-005'), null);
  assert.equal(resolveNotificationRoute('workflow.instance', 'inst-006'), null);

  // ERP & Partner types must not route to Web pages
  assert.equal(resolveNotificationRoute('erp.po', 'po-001'), null);
  assert.equal(resolveNotificationRoute('partner.rfq', 'rfq-001'), null);
  assert.equal(resolveNotificationRoute('partner.quote', 'quote-001'), null);

  // Unknown types
  assert.equal(resolveNotificationRoute('completely.unknown', '123'), null);
});

/** Core 的通知业务类型常量文件：Web 落点必须覆盖全部互联网类型 */
const CORE_BIZ_TYPES = new URL(
  '../../Core/modules/System/Hui.Core.System.Domain.Shared/Notifications/NotificationTypes.cs',
  import.meta.url,
);

/** 生产管理业务不落到互联网互动端，见 docs/全线联动/00-产品边界与项目职责.md */
const NON_INTERNET_BIZ_TYPES = [
  'oa.notice', 'oa.meeting', 'oa.circulation', 'oa.leave', 'oa.trip', 'oa.expense',
  'oa.overtime', 'oa.seal', 'oa.supply', 'oa.certificate-loan', 'oa.asset-loan',
  'oa.vehicle', 'oa.visitor',
];

function coreBizTypes() {
  const source = readFileSync(CORE_BIZ_TYPES, 'utf8');
  const block = source.match(/class NotificationBizTypes\s*\{([\s\S]*?)\n\}/);
  assert.ok(block, 'Core 必须保留 NotificationBizTypes');
  return [...block[1].matchAll(/public const string \w+ = "([^"]+)"/g)].map((match) => match[1]);
}

function webRoutes() {
  const source = readFileSync(new URL('../src/router/index.ts', import.meta.url), 'utf8');
  return [...source.matchAll(/path: '([^']*)'/g)].map((match) => match[1]);
}

function routeExists(target) {
  const path = target.split('?')[0].replace(/^\/+/, '');
  const targetSegments = path.split('/');
  return webRoutes().some((route) => {
    const segments = route.replace(/^\/+/, '').split('/');
    if (segments.length !== targetSegments.length) return false;
    return segments.every((segment, index) => segment.startsWith(':') || segment === targetSegments[index]);
  });
}

test('AT11 Notification Routing: 好友申请落到好友页待处理页签', () => {
  const { resolveNotificationRoute } = loadNotificationUtil();

  assert.equal(resolveNotificationRoute('friend-request', 'req-001'), '/friends?tab=received');
  // 好友页默认停在「好友」页签，不认 tab 就还是看不到请求
  assert.match(
    readFileSync(new URL('../src/views/social/FriendsView.vue', import.meta.url), 'utf8'),
    /route\.query\.tab/,
  );
});

test('AT11 Notification Routing: Core 每个互联网业务类型都有真实 Web 路由，生产类型保持不落', () => {
  const { resolveNotificationRoute } = loadNotificationUtil();
  const types = coreBizTypes();

  const unmapped = types
    .filter((type) => !NON_INTERNET_BIZ_TYPES.includes(type))
    .filter((type) => resolveNotificationRoute(type, 'id-1') === null);
  assert.deepEqual(unmapped, [], 'Core 新增互联网业务类型时 Web 必须接住，不能静默落空');

  for (const type of types) {
    const target = resolveNotificationRoute(type, 'abc-123');
    if (!target) {
      assert.ok(NON_INTERNET_BIZ_TYPES.includes(type), `${type} 未登记为非互联网类型却落空`);
      continue;
    }
    assert.ok(routeExists(target), `${type} 解析出的 ${target} 在 Web 路由表里不存在`);
  }

  for (const type of NON_INTERNET_BIZ_TYPES) {
    assert.ok(types.includes(type), `Core 已移除 ${type}，清单要同步`);
    assert.equal(resolveNotificationRoute(type, 'id-1'), null, `${type} 不应落到 Web`);
  }
});
