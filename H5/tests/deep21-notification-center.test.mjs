import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(
  new URL('../src/views/NotificationListView.vue', import.meta.url),
  'utf-8',
);

function bodyOf(name) {
  const match = page.match(new RegExp(`(?:async )?function ${name}\\([^)]*\\) \\{([\\s\\S]*?)\\n\\}`));
  assert.ok(match, `NotificationListView 缺少 ${name} 实现`);
  return match[1];
}

/**
 * 通知中心：破坏性操作在确认框弹出前就要占住 busy，单条操作按 id 去重。
 * H5 的 http 层已经统一 Toast，页面 catch 只回滚状态，不再重复提示。
 */
test('DEEP21-H5-NOTIFY-01 全部已读在确认框弹出前占住 busy', () => {
  const body = bodyOf('readAll');

  assert.match(body, /if \(busy\.value\) \{\s*return;\s*\}/, '全部已读没有在途判断');
  const acquire = body.indexOf('busy.value = true');
  const dialog = body.indexOf('showConfirmDialog');
  assert.ok(acquire > -1 && acquire < dialog, '连点时应在弹确认框前就占住开关');
  // 取消确认也必须释放，否则按钮永久不可用
  assert.match(body, /catch \{\s*busy\.value = false;\s*return;\s*\}/);
  assert.match(body, /finally \{\s*busy\.value = false;/, '请求结束后未释放开关');
});

test('DEEP21-H5-NOTIFY-02 清空已读同样先占开关并处理取消', () => {
  const body = bodyOf('clearRead');

  const acquire = body.indexOf('busy.value = true');
  const dialog = body.indexOf('showConfirmDialog');
  assert.ok(acquire > -1 && acquire < dialog, '连点会叠出两个清空确认框');
  assert.match(body, /catch \{\s*busy\.value = false;\s*return;\s*\}/);
  assert.match(body, /finally \{\s*busy\.value = false;/, '请求结束后未释放开关');
  assert.match(body, /catch \{\s*\/\/ 失败提示由 http 层统一 Toast/, '失败时未吞掉异常，会出现未处理的 rejection');
});

test('DEEP21-H5-NOTIFY-03 单条已读按 id 去重且失败回滚', () => {
  const body = bodyOf('markAsRead');

  assert.match(body, /if \(item\.isRead \|\| pendingIds\.has\(item\.id\)\)/, '连点同一行会重复发已读请求');
  assert.match(body, /finally \{\s*pendingIds\.delete\(item\.id\);/, '结束后未清理在途记录');
  assert.match(body, /item\.isRead = false;/, '请求失败后没有回滚未读状态');
  assert.match(body, /pendingIds\.has\(item\.id\)/, '删除与标记已读应共用同一份在途 id');
});

test('DEEP21-H5-NOTIFY-04 删除通知在途防重并吞掉失败异常', () => {
  const body = bodyOf('remove');

  assert.match(body, /if \(pendingIds\.has\(item\.id\)\) \{\s*return;\s*\}/, '删除前没有防重复');
  assert.match(body, /pendingIds\.add\(item\.id\);/);
  assert.match(body, /finally \{\s*pendingIds\.delete\(item\.id\);/);
  assert.match(body, /catch \{\s*\/\/ 失败提示由 http 层统一 Toast/, '删除失败会冒出未处理的 rejection');
  assert.match(body, /drop\(\(row\) => row\.id === item\.id\)/, '删除成功后没有从本地列表移除');
});

test('DEEP21-H5-NOTIFY-05 下拉刷新分页在途时不重置列表', () => {
  const body = bodyOf('refreshAll');

  assert.match(body, /if \(loading\.value\) \{\s*refreshing\.value = false;\s*return;\s*\}/);
  assert.ok(
    body.indexOf('if (loading.value)') < body.indexOf('await refresh()'),
    '刷新前必须让正在翻页的请求先结束，否则旧页数据会混进新列表',
  );
  assert.ok(body.includes('loadSummary'), '下拉刷新没有同时刷新未读汇总');
});

test('DEEP21-H5-NOTIFY-06 未读汇总并发时只采用最后一次响应', () => {
  const body = bodyOf('loadSummary');

  assert.match(body, /const token = \+\+summaryToken/, '未读汇总没有请求序号');
  assert.match(body, /token === summaryToken/, '旧汇总响应会覆盖新结果');
  assert.match(body, /summary\.value = result/, '没有落到 summary');
});

test('DEEP21-H5-NOTIFY-07 休眠与断网恢复后补拉，且不重复注册监听', () => {
  assert.match(page, /document\.addEventListener\('visibilitychange', onVisibilityChange\)/);
  assert.match(page, /document\.removeEventListener\('visibilitychange', onVisibilityChange\)/);
  assert.match(page, /window\.addEventListener\('online', onVisibilityChange\)/);
  assert.match(page, /window\.removeEventListener\('online', onVisibilityChange\)/);
  assert.match(page, /onBeforeUnmount/);

  const handler = bodyOf('onVisibilityChange');
  assert.match(handler, /document\.visibilityState !== 'visible'/);
  assert.ok(handler.includes('refreshAll'), '恢复可见后没有补拉列表与未读');
});

test('DEEP21-H5-NOTIFY-08 页面不重复 Toast 网络错误', () => {
  const mark = bodyOf('markAsRead');
  const del = bodyOf('remove');
  assert.ok(!/showToast\(/.test(mark), '标记已读失败由 http 层提示，页面不应再弹一次');
  assert.ok(!/showToast\(/.test(del), '删除失败由 http 层提示，页面不应再弹一次');
});
