import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const view = readFileSync(new URL('../src/views/SearchView.vue', import.meta.url), 'utf-8');

/** 切分类、连续输入时旧响应不能覆盖新结果。 */
test('SR21-01 搜索结果与联想词各用票号丢弃迟到响应', () => {
  assert.match(view, /let searchTicket = 0;/);
  assert.match(view, /let suggestTicket = 0;/);

  const search = view.match(/async function runSearch\(value = keyword\.value\): Promise<void> \{([\s\S]*?)\n\}/);
  assert.ok(search, '缺少 runSearch');
  assert.match(search[1], /const ticket = \+\+searchTicket;/);
  assert.match(search[1], /if \(ticket !== searchTicket\) return;/);
  assert.match(search[1], /if \(ticket === searchTicket\) loading\.value = false;/);

  const input = view.match(/async function onInput\(value: string\): Promise<void> \{([\s\S]*?)\n\}/);
  assert.ok(input, '缺少 onInput');
  assert.match(input[1], /const ticket = \+\+suggestTicket;/);
  assert.match(input[1], /if \(ticket === suggestTicket\) suggestions\.value = next;/);
});

test('SR21-02 清空历史失败不抛出未处理拒绝', () => {
  const clear = view.match(/async function clearHistory\(\): Promise<void> \{([\s\S]*?)\n\}/);
  assert.ok(clear);
  assert.match(clear[1], /try \{[\s\S]*?\} catch \{/);
});
