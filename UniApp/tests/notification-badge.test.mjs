import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const calls = [];
globalThis.uni = {
  setTabBarBadge: ({ index, text }) => calls.push(['set', index, text]),
  removeTabBarBadge: ({ index }) => calls.push(['remove', index]),
};

const source = fs.readFileSync(path.join(project, 'src/utils/notification-badge.ts'), 'utf8');
const code = ts.transpileModule(source + '\nexport { unreadCount, syncTabBarBadge, clearNotificationBadge };', {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const module = { exports: {} };
new Function('require', 'module', 'exports', code)((name) => {
  if (name === 'vue') return { ref: (value) => ({ value }) };
  throw new Error(`unexpected import ${name}`);
}, module, module.exports);
const badge = module.exports;

test('未读数超过 99 时角标收敛为 99+', () => {
  calls.length = 0;
  badge.unreadCount.value = 120;
  badge.syncTabBarBadge(120);
  assert.deepEqual(calls, [['set', 4, '99+']]);
});

test('零未读与会话清理都摘掉角标', () => {
  calls.length = 0;
  badge.syncTabBarBadge(0);
  badge.clearNotificationBadge();
  assert.deepEqual(calls, [['remove', 4], ['remove', 4]]);
  assert.equal(badge.unreadCount.value, null);
});

test('会话失效、登出重登和注销都走同一条清理入口', () => {
  const request = fs.readFileSync(path.join(project, 'src/utils/request.ts'), 'utf8');
  assert.match(request, /clearSession\(\);[\s\S]*?clearNotificationBadge\(\);/);

  const security = fs.readFileSync(path.join(project, 'src/pages/mine/security.vue'), 'utf8');
  assert.match(security, /await authStore\.logout\(\);[\s\S]*?clearNotificationBadge\(\);/);
  assert.match(security, /authStore\.reset\(\);[\s\S]*?clearNotificationBadge\(\);/);
});
