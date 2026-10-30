import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

/**
 * 换号隔离：UniApp 的会话代数与 clearSession 已是既有实现，
 * 这里把它锁成不变式，避免后续加持久化键或改 logout 链路时又把上个账号的数据留在本机。
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uniAppRoot = path.resolve(__dirname, '..');

const STORAGE_KEYS = {
  accessToken: 'aster:access-token',
  refreshToken: 'aster:refresh-token',
  accessTokenExpiresAt: 'aster:access-token-expires-at',
  refreshTokenExpiresAt: 'aster:refresh-token-expires-at',
  account: 'aster:account',
  userId: 'aster:user-id',
};

function compile(source, modules, exported = '') {
  const code = ts.transpileModule(source + '\n' + exported, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)((name) => {
    assert.ok(name in modules, `unexpected import ${name}`);
    return modules[name];
  }, module, module.exports);
  return module.exports;
}

function setupToken() {
  const storage = new Map();
  const removed = [];
  const mockedStorage = {
    readStorage: (key, fallback = '') => (storage.has(key) ? storage.get(key) : fallback),
    writeStorage: (key, value) => { storage.set(key, String(value)); },
    removeStorage: (key) => { removed.push(key); storage.delete(key); },
  };

  const token = compile(
    fs.readFileSync(path.join(uniAppRoot, 'src/utils/token.ts'), 'utf8'),
    {
      '@/config': { STORAGE_KEYS, TOKEN_REFRESH_AHEAD_MS: 60000 },
      '@/utils/storage': mockedStorage,
    },
    'export { saveSession, clearSession, getSessionGeneration, getAccessToken, getUserId };',
  );

  return { storage, removed, token };
}

function tokensFor(userId) {
  return {
    userId,
    accessToken: `access-${userId}`,
    refreshToken: `refresh-${userId}`,
    expiresIn: 3600,
    refreshTokenExpiresAt: '2030-01-01T00:00:00Z',
  };
}

test('ISO21-01: 换账号递增会话代数，同账号续期不递增', () => {
  const { token } = setupToken();
  const initial = token.getSessionGeneration();

  token.saveSession(tokensFor('user-a'));
  assert.equal(token.getSessionGeneration(), initial + 1);

  token.saveSession(tokensFor('user-a'));
  assert.equal(token.getSessionGeneration(), initial + 1, '同一账号续期不能误丢在途响应');

  token.saveSession(tokensFor('user-b'));
  assert.equal(token.getSessionGeneration(), initial + 2);
});

test('ISO21-01: clearSession 清空全部会话键并递增代数', () => {
  const { storage, removed, token } = setupToken();
  token.saveSession(tokensFor('user-a'));
  const generation = token.getSessionGeneration();

  token.clearSession();

  assert.equal(token.getSessionGeneration(), generation + 1);
  assert.deepEqual([...removed].sort(), Object.values(STORAGE_KEYS).sort());
  assert.equal(storage.size, 0);
  assert.equal(token.getAccessToken(), '');
  assert.equal(token.getUserId(), '');
});

test('ISO21-01: 退出登录与失效清理都只走 reset → clearSession 一条链路', () => {
  const source = fs.readFileSync(path.join(uniAppRoot, 'src/stores/auth.ts'), 'utf8');

  const logout = source.match(/async function logout\(\)[\s\S]*?\n {2}\}/);
  assert.ok(logout, 'auth store 必须保留 logout');
  assert.match(logout[0], /finally \{\s*reset\(\);/, 'logout 失败也必须落回 reset');

  const reset = source.match(/function reset\(\): void \{[\s\S]*?\n {2}\}/);
  assert.ok(reset);
  assert.match(reset[0], /clearSession\(\)/);
});
