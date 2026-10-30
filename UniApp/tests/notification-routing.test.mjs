import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uniAppRoot = path.resolve(__dirname, '..');

function loadNotificationModule() {
  const filePath = path.join(uniAppRoot, 'src/utils/notification.ts');
  const source = fs.readFileSync(filePath, 'utf8');

  // Transpile replacing imports with mocked NOTIFICATION_BIZ_TYPE
  const mockApi = {
    NOTIFICATION_BIZ_TYPE: {
      blog: 'blog',
      forumTopic: 'forum-topic',
      spacePost: 'space-post',
      video: 'video',
      user: 'user',
      friendRequest: 'friend-request',
    },
  };

  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  const module = { exports: {} };
  new Function('require', 'module', 'exports', transpiled)((name) => {
    if (name === '@/api/notification') return mockApi;
    return {};
  }, module, module.exports);

  return module.exports;
}

test('AT11 Notification Routing: UniApp consumer object route mapping', () => {
  const { notificationRouteOf } = loadNotificationModule();

  // Blog
  assert.equal(notificationRouteOf({ bizType: 'blog', bizId: '101' }), '/pages/blog/detail?id=101');
  assert.equal(notificationRouteOf({ bizType: 'BLOG', bizId: '101' }), '/pages/blog/detail?id=101');

  // Forum & Topic
  assert.equal(notificationRouteOf({ bizType: 'forum-topic', bizId: '202' }), '/pages/forum/detail?id=202');
  assert.equal(notificationRouteOf({ bizType: 'topic', bizId: '202' }), '/pages/forum/detail?id=202');
  assert.equal(notificationRouteOf({ bizType: 'forum', bizId: '202' }), '/pages/forum/detail?id=202');

  // Space / Feed / Post
  assert.equal(notificationRouteOf({ bizType: 'space-post', bizId: '303' }), '/pages/space/detail?id=303');
  assert.equal(notificationRouteOf({ bizType: 'feed', bizId: '303' }), '/pages/space/detail?id=303');
  assert.equal(notificationRouteOf({ bizType: 'post', bizId: '303' }), '/pages/space/detail?id=303');

  // Video
  assert.equal(notificationRouteOf({ bizType: 'video', bizId: '404' }), '/pages/video/detail?id=404');

  // User / Space
  assert.equal(notificationRouteOf({ bizType: 'user', bizId: '505' }), '/pages/space/user?userId=505');
  assert.equal(notificationRouteOf({ bizType: 'space', bizId: '505' }), '/pages/space/user?userId=505');

  // Friend Request
  assert.equal(notificationRouteOf({ bizType: 'friend-request', bizId: '606' }), '/pages/social/requests');
});

test('AT11 Notification Routing: Trimming and empty arguments return empty string', () => {
  const { notificationRouteOf } = loadNotificationModule();

  assert.equal(notificationRouteOf({ bizType: '  blog  ', bizId: '  101  ' }), '/pages/blog/detail?id=101');
  assert.equal(notificationRouteOf({ bizType: '', bizId: '101' }), '');
  assert.equal(notificationRouteOf({ bizType: '   ', bizId: '101' }), '');
  assert.equal(notificationRouteOf({ bizType: 'blog', bizId: '' }), '');
  assert.equal(notificationRouteOf({ bizType: 'blog', bizId: '   ' }), '');
  assert.equal(notificationRouteOf({}), '');
});

test('AT11 Notification Routing: Production & unsupported domain degradation to empty on UniApp', () => {
  const { notificationRouteOf } = loadNotificationModule();

  // OA & Workflow types must not route to UniApp consumer pages
  assert.equal(notificationRouteOf({ bizType: 'oa.leave', bizId: 'req-01' }), '');
  assert.equal(notificationRouteOf({ bizType: 'oa.trip', bizId: 'req-02' }), '');
  assert.equal(notificationRouteOf({ bizType: 'oa.expense', bizId: 'req-03' }), '');
  assert.equal(notificationRouteOf({ bizType: 'workflow.task', bizId: 'task-01' }), '');
  assert.equal(notificationRouteOf({ bizType: 'erp.po', bizId: 'po-01' }), '');
});

test('AT11 Notification Routing: Unread counting and safe clamp', () => {
  const { typeUnread, decreaseUnread } = loadNotificationModule();

  const summary = {
    total: 3,
    byType: {
      like: 2,
      comment: 1,
    },
  };

  assert.equal(typeUnread(summary, ''), 3);
  assert.equal(typeUnread(summary, 'like'), 2);
  assert.equal(typeUnread(summary, 'unknown'), 0);
  assert.equal(typeUnread(null, 'like'), 0);

  // Decrementing
  const next = decreaseUnread(summary, 'like');
  assert.equal(next.total, 2);
  assert.equal(next.byType.like, 1);

  // Clamping to 0
  const zero = decreaseUnread({ total: 0, byType: { like: 0 } }, 'like');
  assert.equal(zero.total, 0);
  assert.equal(zero.byType.like, 0);
});
