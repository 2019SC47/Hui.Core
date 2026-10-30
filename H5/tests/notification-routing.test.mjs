import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const h5Root = path.resolve(__dirname, '..');

function loadNotificationModule() {
  const filePath = path.join(h5Root, 'src/utils/notification.ts');
  const source = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  const module = { exports: {} };
  new Function('require', 'module', 'exports', transpiled)(() => ({}), module, module.exports);
  return module.exports;
}

test('AT11 Notification Routing: H5 target resolution across consumer types', () => {
  const { notificationTarget } = loadNotificationModule();

  // Blog
  assert.deepEqual(notificationTarget('blog', 'b-1'), { name: 'blog-detail', params: { id: 'b-1' } });
  assert.deepEqual(notificationTarget('BLOG', 'b-1'), { name: 'blog-detail', params: { id: 'b-1' } });

  // Forum & Topic
  assert.deepEqual(notificationTarget('forum-topic', 't-1'), { name: 'topic-detail', params: { id: 't-1' } });
  assert.deepEqual(notificationTarget('topic', 't-1'), { name: 'topic-detail', params: { id: 't-1' } });
  assert.deepEqual(notificationTarget('forum', 't-1'), { name: 'topic-detail', params: { id: 't-1' } });

  // Space / Feed / Post
  assert.deepEqual(notificationTarget('space-post', 'f-1'), { name: 'feed-detail', params: { id: 'f-1' } });
  assert.deepEqual(notificationTarget('feed', 'f-1'), { name: 'feed-detail', params: { id: 'f-1' } });
  assert.deepEqual(notificationTarget('post', 'f-1'), { name: 'feed-detail', params: { id: 'f-1' } });

  // Video
  assert.deepEqual(notificationTarget('video', 'v-1'), { name: 'video-detail', params: { id: 'v-1' } });

  // User / Space
  assert.deepEqual(notificationTarget('user', 'u-1'), { name: 'user-home', params: { userId: 'u-1' } });
  assert.deepEqual(notificationTarget('space', 'u-1'), { name: 'user-home', params: { userId: 'u-1' } });
});

test('AT11 Notification Routing: Trimming and empty arguments', () => {
  const { notificationTarget } = loadNotificationModule();

  assert.deepEqual(notificationTarget('  blog  ', '  b-100  '), { name: 'blog-detail', params: { id: 'b-100' } });
  assert.equal(notificationTarget(null, 'b-1'), null);
  assert.equal(notificationTarget(undefined, 'b-1'), null);
  assert.equal(notificationTarget('', 'b-1'), null);
  assert.equal(notificationTarget('   ', 'b-1'), null);

  assert.equal(notificationTarget('blog', null), null);
  assert.equal(notificationTarget('blog', undefined), null);
  assert.equal(notificationTarget('blog', ''), null);
  assert.equal(notificationTarget('blog', '   '), null);
});

test('AT11 Notification Routing: Production & unsupported domain degradation to null on H5', () => {
  const { notificationTarget } = loadNotificationModule();

  // OA & Workflow types must not route to non-existent H5 pages
  assert.equal(notificationTarget('oa.leave', 'req-1'), null);
  assert.equal(notificationTarget('oa.trip', 'req-2'), null);
  assert.equal(notificationTarget('oa.expense', 'req-3'), null);
  assert.equal(notificationTarget('workflow.task', 'task-1'), null);
  assert.equal(notificationTarget('erp.po', 'po-1'), null);

  // Friend requests in H5 only mark read, no separate page
  assert.equal(notificationTarget('friend-request', 'req-9'), null);
});

test('AT11 Notification Routing: Unread summary calculation and fallback', () => {
  const { notificationUnread, notificationTypeLabel, notificationIcon } = loadNotificationModule();

  const summary = {
    total: 5,
    byType: {
      like: 2,
      comment: 3,
    },
  };

  assert.equal(notificationUnread(null, ''), 0);
  assert.equal(notificationUnread(summary, ''), 5);
  assert.equal(notificationUnread(summary, 'like'), 2);
  assert.equal(notificationUnread(summary, 'comment'), 3);
  assert.equal(notificationUnread(summary, 'system'), 0);

  // Type labels and icons
  assert.equal(notificationTypeLabel('like'), '点赞');
  assert.equal(notificationTypeLabel('comment'), '评论');
  assert.equal(notificationTypeLabel('unknown'), '通知');
  assert.equal(notificationIcon('unknown'), 'icon-xiaoxi');
});
