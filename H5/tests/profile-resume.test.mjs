import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const profile = readFileSync(
  new URL('../src/views/ProfileView.vue', import.meta.url),
  'utf-8',
);

/**
 * 移动端页面在后台被系统挂起时收不到通知推送。
 * 回到前台只补未读数，不重放整页 11 个请求；失败要保留旧数字而不是误清成 0。
 */
test('RESUME-H5-01 我的页注册并清理 visibilitychange 补拉', () => {
  assert.match(
    profile,
    /document\.addEventListener\('visibilitychange', onVisibilityChange\)/,
  );
  assert.match(
    profile,
    /document\.removeEventListener\('visibilitychange', onVisibilityChange\)/,
  );
  assert.match(profile, /onBeforeUnmount/);
});

test('RESUME-H5-02 仅在可见时补拉，且只刷未读数', () => {
  const handler = profile.match(/function onVisibilityChange\(\) \{([\s\S]*?)\n\}/);
  assert.ok(handler, '缺少 onVisibilityChange 实现');

  const body = handler[1];
  assert.match(body, /document\.visibilityState === 'visible'/);
  assert.ok(body.includes('refreshUnreadCount'), '恢复可见后没有刷新未读数');

  const refresh = profile.match(/async function refreshUnreadCount\(\) \{([\s\S]*?)\n\}/);
  assert.ok(refresh, '缺少 refreshUnreadCount 实现');
  assert.ok(refresh[1].includes('getUnreadCount'), '没有调用未读数接口');
  // 补拉只做未读数，不要顺手重放整页 load()
  assert.ok(!/\bload\(\)/.test(refresh[1]), 'refreshUnreadCount 不应重放整页 load()');

  // 失败保留上一次值：catch 里不能写 unreadCount.value = 0
  assert.ok(
    !/unreadCount\.value\s*=\s*0/.test(refresh[1]),
    '请求失败时把角标清成 0，会把「失败」误报成「没有未读」',
  );
});

test('RESUME-H5-03 未登录时不发未读数请求', () => {
  const refresh = profile.match(/async function refreshUnreadCount\(\) \{([\s\S]*?)\n\}/);
  assert.ok(refresh);
  assert.ok(
    /if \(!auth\.isLogin\) return;/.test(refresh[1]),
    '未登录仍会请求未读数',
  );
});

test('RESUME-H5-04 首页铃铛同样在可见时补拉，且不重放推荐流', () => {
  const home = readFileSync(new URL('../src/views/HomeView.vue', import.meta.url), 'utf-8');

  assert.match(home, /document\.addEventListener\('visibilitychange', onVisibilityChange\)/);
  assert.match(home, /document\.removeEventListener\('visibilitychange', onVisibilityChange\)/);

  const handler = home.match(/function onVisibilityChange\(\) \{([\s\S]*?)\n\}/);
  assert.ok(handler, '首页缺少 onVisibilityChange 实现');
  assert.match(handler[1], /document\.visibilityState === 'visible'/);
  assert.ok(handler[1].includes('loadUnread'), '首页恢复可见后没有刷新铃铛未读');
  assert.ok(!handler[1].includes('recommend.reload'), '首页补拉不应重放推荐流');
  assert.ok(!handler[1].includes('loadVideos'), '首页补拉不应重放视频列表');
});
