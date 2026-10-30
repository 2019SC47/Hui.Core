import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(
  new URL('../src/views/MessageView.vue', import.meta.url),
  'utf-8',
);

function bodyOf(name) {
  const match = page.match(new RegExp(`(?:async )?function ${name}\\([^)]*\\) \\{([\\s\\S]*?)\\n\\}`));
  assert.ok(match, `MessageView 缺少 ${name} 实现`);
  return match[1];
}

/**
 * 通知列表页：两个破坏性操作共用开关，单条操作按 id 去重。
 * 前后端都可能因为连点收到两次相同请求，页面必须先挡住。
 */
test('DEEP21-WEB-NOTIFY-01 全部已读在确认框弹出前占住开关', () => {
  const body = bodyOf('handleMarkAllRead');

  assert.match(body, /if \(actionBusy\.value\) return;/, '全部已读没有在途判断');
  const acquire = body.indexOf('actionBusy.value = true');
  const request = body.indexOf('markAllNotificationsRead');
  assert.ok(acquire > -1 && acquire < request, '必须在发请求前先占住开关');
  assert.match(body, /finally \{[\s\S]*actionBusy\.value = false/, '失败或结束后必须释放开关');
});

test('DEEP21-WEB-NOTIFY-02 清空已读先占开关再弹确认，取消也要释放', () => {
  const body = bodyOf('handleClearRead');

  const acquire = body.indexOf('actionBusy.value = true');
  const dialog = body.indexOf('ElMessageBox.confirm');
  assert.ok(acquire > -1 && acquire < dialog, '占开关必须早于确认框，连点不能叠出两个弹窗');
  assert.match(body, /catch \{[\s\S]*\}/, '取消或失败需要被吞掉');
  assert.match(body, /finally \{[\s\S]*actionBusy\.value = false/, '取消后未释放开关');
});

test('DEEP21-WEB-NOTIFY-03 单条已读与删除按 id 防重复请求', () => {
  const mark = bodyOf('handleMarkRead');
  assert.match(mark, /pendingIds\.has\(item\.id\)/, '标记已读未按 id 去重');
  assert.match(mark, /finally \{[\s\S]*pendingIds\.delete\(item\.id\)/, '标记已读结束后未清理在途记录');
  assert.ok(
    mark.indexOf('item.isRead = true') > mark.indexOf('markNotificationRead'),
    '必须在请求成功后才改本地已读状态，失败时不能假装成功',
  );

  const del = bodyOf('handleDelete');
  assert.match(del, /pendingIds\.has\(id\)/, '删除未按 id 去重');
  assert.match(del, /finally \{[\s\S]*pendingIds\.delete\(id\)/, '删除结束后未清理在途记录');
});

test('DEEP21-WEB-NOTIFY-04 快速切页签时丢弃过期列表与未读汇总响应', () => {
  const load = bodyOf('loadData');
  const token = load.indexOf('const token = ++loadToken');
  assert.ok(token > -1, 'loadData 没有请求序号');
  assert.ok(
    load.indexOf('token !== loadToken') > token,
    '响应回来后没有比对序号，旧页签数据会覆盖新页签',
  );
  assert.match(
    load,
    /finally \{\s*if \(token === loadToken\) \{\s*loading\.value = false;/,
    'loading 只应由最后一次请求关闭，否则旧请求会提前收起骨架',
  );

  const summary = bodyOf('loadUnreadSummary');
  assert.match(summary, /const token = \+\+summaryToken/);
  assert.match(summary, /token === summaryToken/, '未读汇总未丢弃过期响应');
});

test('DEEP21-WEB-NOTIFY-05 页面 catch 不重复弹错，交给拦截器', () => {
  // Web 的 http 响应拦截器已统一 ElMessage.error，页面再弹一次会出现两条错误提示
  assert.ok(!/ElMessage\.error/.test(page), 'MessageView 不应在 catch 里重复弹出错误提示');
});

test('DEEP21-WEB-NOTIFY-06 清空已读后回到第一页，删当前页最后一条回退一页', () => {
  assert.match(bodyOf('handleClearRead'), /pageIndex\.value = 1/, '清空后未回到第一页，可能停在空页');
  const del = bodyOf('handleDelete');
  assert.match(del, /notificationList\.value\.length === 1 && pageIndex\.value > 1/);
  assert.match(del, /pageIndex\.value -= 1/);
});

test('DEEP21-WEB-NOTIFY-07 破坏性按钮在途时禁用', () => {
  assert.match(page, /class="action-btn" :disabled="actionBusy"/);
  assert.match(page, /class="action-btn clear-btn" :disabled="actionBusy"/);
});

test('DEEP21-WEB-NOTIFY-08 休眠与断网恢复后补拉列表和未读数', () => {
  assert.match(page, /document\.addEventListener\('visibilitychange', handleVisibilityChange\)/);
  assert.match(page, /document\.removeEventListener\('visibilitychange', handleVisibilityChange\)/);
  assert.match(page, /window\.addEventListener\('online', handleVisibilityChange\)/);
  assert.match(page, /window\.removeEventListener\('online', handleVisibilityChange\)/);
  assert.match(page, /onBeforeUnmount/);

  const handler = page.match(/function handleVisibilityChange\(\) \{([\s\S]*?)\n\}/);
  assert.ok(handler, '缺少 handleVisibilityChange 实现');
  assert.match(handler[1], /document\.visibilityState !== 'visible'/);
  assert.ok(handler[1].includes('loadData'), '恢复可见后没有补拉通知列表');
  assert.ok(handler[1].includes('loadUnreadSummary'), '恢复可见后没有补拉未读汇总');
});
