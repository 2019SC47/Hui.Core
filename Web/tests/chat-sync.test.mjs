import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function loadChatSync() {
  const source = readFileSync(new URL('../src/utils/chatSync.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(name === '@/types/chat', `unexpected import ${name}`);
    return {};
  }, module, module.exports);
  return module.exports;
}

const chatSync = loadChatSync();
const viewSource = readFileSync(new URL('../src/views/chat/ChatView.vue', import.meta.url), 'utf8');

const message = (id, sequence, changeSequence) => ({ id, sequence, changeSequence, messageType: 'text' });

test('补拉游标取最大 changeSequence，不是末条消息', () => {
  // 撤回会把旧那条的 changeSequence 改写成最新值，末条的 changeSequence 不一定最大
  const rows = [message('a', 1, 30), message('b', 2, 10), message('c', 3, 20)];
  assert.equal(chatSync.maxChangeSequence(rows), 30);
  assert.equal(chatSync.maxChangeSequence([]), 0);
  assert.equal(chatSync.maxChangeSequence([message('x', 1, undefined)]), 0);
});

test('实时推送跳号才补拉，游标为 0 时不判空洞', () => {
  assert.equal(chatSync.hasSequenceGap(0, message('a', 5, 99)), false);
  assert.equal(chatSync.hasSequenceGap(10, message('a', 5, 11)), false);
  assert.equal(chatSync.hasSequenceGap(10, message('a', 5, 12)), true);
  assert.equal(chatSync.hasSequenceGap(10, message('a', 5, undefined)), false);
});

test('游标只前进，服务端回退时不倒退', () => {
  const forward = { items: [], nextSequence: 40, nextChangeSequence: 40, hasMore: false };
  assert.equal(chatSync.advanceCursor(20, forward), 40);
  const backward = { items: [], nextSequence: 12, nextChangeSequence: 12, hasMore: false };
  assert.equal(chatSync.advanceCursor(20, backward), 20);
});

test('合并不追加：同 id 覆盖并按 sequence 排序', () => {
  const rows = [message('a', 1, 1), message('b', 2, 2)];
  const incoming = [message('c', 3, 9), { ...message('a', 1, 8), messageType: 'recall' }];
  const merged = chatSync.mergeMessages(rows, incoming);
  assert.deepEqual(merged.map(item => item.id), ['a', 'b', 'c']);
  assert.equal(merged[0].messageType, 'recall');
  assert.equal(merged[0].changeSequence, 8);
  assert.equal(chatSync.mergeMessages(rows, []), rows);
});

test('翻页条件：服务端说还有更多且游标确实前进', () => {
  const more = { items: [], nextSequence: 40, nextChangeSequence: 40, hasMore: true };
  assert.equal(chatSync.shouldContinueSync(20, 40, more), true);
  assert.equal(chatSync.shouldContinueSync(20, 20, more), false);
  assert.equal(chatSync.shouldContinueSync(20, 40, { ...more, hasMore: false }), false);
});

test('ChatView 按 changeSequence 补拉并合并时间线', () => {
  assert.match(viewSource, /afterChangeSequence: cursor/, '补拉按 changeSequence 传游标');
  assert.doesNotMatch(viewSource, /afterSequence: maxSeq/, '不再用 sequence 作游标');
  assert.match(viewSource, /mergeMessages\(messages\.value, res\.items\)/, '补拉结果并入时间线');
  assert.match(viewSource, /syncCursor\.value = Math\.max\(syncCursor\.value, maxChangeSequence\(messages\.value\)\)/);
  assert.match(viewSource, /hasSequenceGap\(syncCursor\.value, message\)/, '实时跳号触发补拉');
  assert.match(viewSource, /SYNC_MAX_ROUNDS/, '补拉有翻页上限');
});

test('翻页上限打满仍有剩余时提示继续补齐，且不当成已补齐', () => {
  assert.equal(typeof chatSync.SYNC_TRUNCATED_TEXT, 'string');
  assert.ok(chatSync.SYNC_TRUNCATED_TEXT.length > 0);
  assert.match(viewSource, /truncated = res\.hasMore/, '打满上限时记录仍有剩余');
  assert.match(viewSource, /if \(truncated\) ElMessage\.info\(SYNC_TRUNCATED_TEXT\)/, '提示继续补齐');
  assert.match(viewSource, /SYNC_TRUNCATED_TEXT,/, '常量已引入页面');
});
