import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (relativePath) =>
  readFileSync(new URL(`../src/${relativePath}`, import.meta.url), 'utf-8');

/**
 * 休眠补拉：Web 端不假设连接常在线。标签页休眠或断网期间收不到推送，
 * 回到前台必须主动补拉未读，否则角标要等用户切路由才更新。
 * 这里钉住「注册 / 清理 / 可见性判断」三点，避免以后被简化掉。
 */
const TARGETS = [
  { name: 'AppHeader', path: 'components/AppHeader.vue', reload: 'loadBadges' },
  { name: 'MessagePanel', path: 'components/MessagePanel.vue', reload: 'loadCounts' },
  { name: 'ChatView', path: 'views/chat/ChatView.vue', reload: 'loadSessions' },
];

for (const target of TARGETS) {
  test(`RESUME-01 ${target.name}: 注册并清理 visibilitychange / online 监听`, () => {
    const source = read(target.path);

    assert.match(
      source,
      /document\.addEventListener\('visibilitychange', handleVisibilityChange\)/,
      `${target.name} 未注册 visibilitychange 补拉监听`,
    );
    assert.match(
      source,
      /document\.removeEventListener\('visibilitychange', handleVisibilityChange\)/,
      `${target.name} 未清理 visibilitychange 监听，组件卸载后会泄漏`,
    );
  });

  test(`RESUME-02 ${target.name}: 仅在可见时补拉且真的触发重载`, () => {
    const source = read(target.path);
    const handler = source.match(
      /function handleVisibilityChange\(\) \{([\s\S]*?)\n\}/,
    );
    assert.ok(handler, `${target.name} 缺少 handleVisibilityChange 实现`);

    const body = handler[1];
    assert.match(
      body,
      /if\s*\(document\.visibilityState\s*!==\s*'visible'\)\s*return;|if\s*\(document\.visibilityState\s*===\s*'visible'\)/,
      `${target.name} 没有判断 visibilityState，隐藏时也会发请求`,
    );
    assert.ok(
      body.includes(target.reload),
      `${target.name} 恢复可见后没有调用 ${target.reload}()`,
    );
  });
}

test('RESUME-03 ChatView: 没有打开会话时也要刷新会话列表', () => {
  const source = read('views/chat/ChatView.vue');
  const handler = source.match(/function handleVisibilityChange\(\) \{([\s\S]*?)\n\}/);
  assert.ok(handler);

  const body = handler[1];
  const reloadIndex = body.indexOf('loadSessions');
  assert.ok(reloadIndex > -1, 'ChatView 恢复可见后未刷新会话列表');

  // loadSessions 必须落在 activeId 分支之外，否则停留在会话列表页时角标不会更新
  const guard = body.match(/if \(activeId\.value\) \{([\s\S]*?)\n  \}/);
  assert.ok(guard, 'ChatView 缺少 activeId 分支');
  assert.ok(
    !guard[1].includes('loadSessions'),
    'ChatView 的 loadSessions 仍被包在 activeId 分支内，无会话时不会补拉',
  );
});

test('RESUME-04 头部与消息面板：断网恢复同样补拉', () => {
  for (const path of ['components/AppHeader.vue', 'components/MessagePanel.vue']) {
    const source = read(path);
    assert.match(source, /window\.addEventListener\('online', handleVisibilityChange\)/);
    assert.match(source, /window\.removeEventListener\('online', handleVisibilityChange\)/);
  }
});
