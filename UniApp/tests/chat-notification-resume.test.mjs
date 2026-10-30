import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relativePath) => fs.readFileSync(path.join(project, relativePath), 'utf8');

function bodyOf(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.ok(start >= 0, `缺少 ${startMarker}`);
  const end = source.indexOf(endMarker, start);
  return source.slice(start, end === -1 ? source.length : end);
}

const notification = read('src/pages/notification/index.vue');

test('通知写操作先占锁再等确认，确认取消时释放锁', () => {
  const readAll = bodyOf(notification, 'async function readAll', 'let loginChecked');
  assert.ok(readAll.indexOf('clearing.value = true') < readAll.indexOf('await showConfirm'), '全部已读锁必须在确认框之前');
  assert.match(readAll, /if \(!accepted\) \{\s*clearing\.value = false;\s*return;\s*\}/);

  const purge = bodyOf(notification, 'async function purgeRead', 'async function readAll');
  assert.ok(purge.indexOf('purging.value = true') < purge.indexOf('await showConfirm'), '清空已读锁必须在确认框之前');
  assert.match(purge, /if \(!confirmed\) \{\s*purging\.value = false;\s*return;\s*\}/);

  const remove = bodyOf(notification, 'async function removeOne', 'async function purgeRead');
  assert.ok(remove.indexOf('deletingId.value = item.id') < remove.indexOf('await showConfirm'), '单删锁必须在确认框之前');
  assert.match(remove, /if \(!confirmed\) \{\s*deletingId\.value = '';\s*return;\s*\}/);
});

const detail = read('src/pages/chat/detail.vue');

test('聊天详情切回前台按游标补拉，首屏加载在途时不并发', () => {
  assert.match(detail, /let loadedOnce = false;/);

  const loadFirst = bodyOf(detail, 'async function loadFirst', 'async function loadOlder');
  assert.ok(loadFirst.indexOf('loadedOnce = true') < loadFirst.indexOf('catch (error)'), '只在首屏成功后放开补拉');

  const onShow = bodyOf(detail, "onShow(() =>", "onReady(() =>");
  assert.match(onShow, /if \(loadedOnce && state\.value !== 'loading'\) \{\s*void backfill\(\);\s*\}/);
});

test('最新消息是自己发的也推进已读，避免之前的未读留在会话列表', () => {
  const loadFirst = bodyOf(detail, 'async function loadFirst', 'async function loadOlder');
  assert.doesNotMatch(loadFirst, /senderId !== userId/);
  assert.match(loadFirst, /if \(latest && !isFilterActive\(filter\.value\)\) \{\s*void markRead/);

  const applySynced = bodyOf(detail, 'function applySynced', 'async function backfill');
  assert.doesNotMatch(applySynced, /senderId !== userId/);
  assert.match(applySynced, /if \(newest && !known\.has\(newest\.id\) && !isFilterActive\(filter\.value\)\)/);

  const send = bodyOf(detail, 'async function send', 'function toMembers');
  assert.ok(send.indexOf('sending.value = true') < send.indexOf('sendText('), '发送锁必须在请求之前');
  assert.match(send, /await sendText[\s\S]*?draft\.value = ''/, '发送失败时草稿不清空');
});

const chatIndex = read('src/pages/chat/index.vue');

test('聊天室广场加载更多失败有提示，首次加载失败仍落错误态', () => {
  assert.match(chatIndex, /@tap="loadMoreRoomsByTap"/);
  assert.doesNotMatch(chatIndex, /@tap="loadMoreRooms"/);

  const handler = bodyOf(chatIndex, 'function loadMoreRoomsByTap', 'async function loadCurrent');
  assert.match(handler, /loadMoreRooms\(\)\.catch\(toastError\)/);

  const loadFirst = bodyOf(chatIndex, 'async function loadRoomsFirst', 'async function loadMoreRooms');
  assert.match(loadFirst, /await loadMoreRooms\(\)/, '首次加载失败不能被手动加载的 catch 吞掉');
});
