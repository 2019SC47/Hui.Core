import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadTs(relPath) {
  const source = fs.readFileSync(path.join(root, relPath), 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const loaded = { exports: {} };
  new Function('exports', 'module', transpiled)(loaded.exports, loaded);
  return loaded.exports;
}

const { notificationRoute, DESKTOP_NOTIFICATION_FALLBACK } = loadTs('src/utils/notificationRoute.ts');
const view = fs.readFileSync(path.join(root, 'src/views/NotificationView.vue'), 'utf8');
const contacts = fs.readFileSync(path.join(root, 'src/views/ContactsView.vue'), 'utf8');

assert.deepEqual(notificationRoute('forum-topic', 'topic-1'), {
  name: 'forum-topic',
  params: { id: 'topic-1' },
});
assert.deepEqual(notificationRoute(' forum ', ' topic-2 '), {
  name: 'forum-topic',
  params: { id: 'topic-2' },
});
assert.deepEqual(notificationRoute('topic', 'topic-3'), {
  name: 'forum-topic',
  params: { id: 'topic-3' },
});
assert.equal(notificationRoute('forum-topic', '  '), null);
assert.deepEqual(notificationRoute('blog', 'post-1'), {
  name: 'blog-detail',
  params: { id: 'post-1' },
});
assert.deepEqual(notificationRoute('video', 'video-1'), {
  name: 'video-detail',
  params: { id: 'video-1' },
});
assert.deepEqual(notificationRoute('space-post', 'post-9'), { name: 'dynamic' });
assert.equal(notificationRoute('space-post', ''), null);
assert.equal(notificationRoute('space', 'user-1'), null);
assert.equal(notificationRoute('user', 'user-1'), null);
assert.equal(notificationRoute('oa.leave', 'leave-1'), null);
assert.equal(notificationRoute('literature', 'work-1'), null);
assert.deepEqual(notificationRoute('friend-request', 'req-1'), {
  name: 'contacts',
  query: { tab: 'requests' },
});
assert.deepEqual(notificationRoute('chat', ''), { name: 'messages' });
assert.equal(notificationRoute('  ', 'x'), null);
assert.match(DESKTOP_NOTIFICATION_FALLBACK, /桌面端详情/);

assert.match(view, /notificationRoute\(item\.bizType, item\.bizId\)/);
assert.match(view, /DESKTOP_NOTIFICATION_FALLBACK/);
assert.doesNotMatch(view, /bizType === 'forum'/);
assert.match(view, /标记已读失败/);
assert.match(contacts, /route\.query\.tab/);
assert.match(contacts, /tab === 'requests'/);

console.log('PASS Electron notification routes follow Core biz types and unsupported types stay on the list');
