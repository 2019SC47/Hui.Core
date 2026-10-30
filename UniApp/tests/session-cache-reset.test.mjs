import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

/**
 * UniApp 的用户级缓存清理。
 * 退出登录与 401 结算都汇到 clearSession，作者昵称缓存和 requested 集合必须一起作废，
 * 否则下一个账号既不重新查 /users/batch，还继续显示上一个账号的昵称头像。
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uniAppRoot = path.resolve(__dirname, '..');

const STORAGE_KEYS = {
  accessToken: 'aster:access-token',
  refreshToken: 'aster:refresh-token',
  accessTokenExpiresAt: 'aster:access-token-expires-at',
  refreshTokenExpiresAt: 'aster:refresh-token-expires-at',
  account: 'aster:account',
  userId: 'aster:user-id',
};

function compile(source, modules, exported) {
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

const read = (rel) => fs.readFileSync(path.join(uniAppRoot, rel), 'utf8');

function setupTokenModule() {
  const storage = new Map();
  const mockedStorage = {
    readStorage: (key, fallback = '') => (storage.has(key) ? storage.get(key) : fallback),
    writeStorage: (key, value) => { storage.set(key, String(value)); },
    removeStorage: (key) => { storage.delete(key); },
  };

  const token = compile(read('src/utils/token.ts'), {
    '@/config': { STORAGE_KEYS, TOKEN_REFRESH_AHEAD_MS: 60000 },
    '@/utils/storage': mockedStorage,
  }, 'export { saveSession, clearSession, getSessionGeneration, registerSessionCacheReset };');

  return { storage, token };
}

function setupUsersModule(token, batchStub) {
  const piniaStub = {
    defineStore: (id, setup) => {
      let instance = null;
      return () => {
        if (!instance) {
          instance = setup();
        }
        return instance;
      };
    },
  };

  const users = compile(read('src/stores/users.ts'), {
    pinia: piniaStub,
    vue: { ref: (value) => ({ value }) },
    '@/api/user': batchStub.stub,
    '@/utils/format': { toFileUrl: (pathValue) => pathValue },
    '@/utils/token': token,
  }, 'export { useUsersStore };');

  return users.useUsersStore();
}

function batchStubFor(nicknameByUser) {
  const stub = {
    USER_BATCH_SIZE: 100,
    calls: [],
    listUsersByIds: async (ids) => {
      stub.calls.push(ids.slice());
      return ids.map((id) => ({ id, account: id, nickname: nicknameByUser.get(id) ?? id }));
    },
  };

  return { stub };
}

const flush = () => new Promise((resolve) => { setTimeout(resolve, 0); });

test('UNI21-01: clearSession 同时作废作者缓存与 requested 集合', async () => {
  const { token } = setupTokenModule();
  const nicknameByUser = new Map([['u1', '账号 A 的作者']]);
  const batch = batchStubFor(nicknameByUser);
  const users = setupUsersModule(token, batch);

  token.saveSession({
    userId: 'user-a', accessToken: 'a', expiresIn: 3600,
    refreshToken: 'r', refreshTokenExpiresAt: new Date(Date.now() + 86400000).toISOString(),
  }, 'account-a');

  users.ensure(['u1']);
  await flush();
  assert.equal(users.nameOf('u1'), '账号 A 的作者');

  users.ensure(['u1']);
  await flush();
  assert.equal(batch.stub.calls.length, 1, '命中 requested 后不应重复批量查询');

  token.clearSession();

  assert.equal(users.nameOf('u1'), '未知用户', '换号后不能继续显示上一个账号查到的昵称');
  assert.equal(users.profiles.value.u1, undefined);

  nicknameByUser.set('u1', '账号 B 的作者');
  users.ensure(['u1']);
  await flush();
  assert.equal(batch.stub.calls.length, 2, 'requested 已清空，同一 ID 换号后必须重新查询');
  assert.equal(users.nameOf('u1'), '账号 B 的作者');
});

test('UNI21-01: 401 结算走同一个 clearSession，登记项不重复执行', () => {
  const { token } = setupTokenModule();
  const batch = batchStubFor(new Map());
  setupUsersModule(token, batch);

  let calls = 0;
  const reset = () => { calls += 1; };
  token.registerSessionCacheReset(reset);
  token.registerSessionCacheReset(reset);

  const generationBefore = token.getSessionGeneration();
  token.clearSession();
  token.clearSession();

  assert.equal(calls, 2, '两次 clearSession 各执行一次，重复登记不叠加');
  assert.equal(token.getSessionGeneration(), generationBefore + 2, '会话代数仍按原语义递增');
});
