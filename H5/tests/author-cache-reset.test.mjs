import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

/**
 * 作者摘要缓存的换号清理。
 * comments / replies / chat 只回 userId，昵称头像靠 users/batch 批量补齐并常驻 store，
 * 这一份缓存原来没进 resetUserCaches 登记表，换号后下一个账号会直接沿用上一个账号查到的资料。
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const h5Root = path.resolve(__dirname, '..');

function readSource(relativePath) {
  return fs.readFileSync(path.join(h5Root, relativePath), 'utf8');
}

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

function installLocalStorage() {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
  return store;
}

const piniaStub = {
  defineStore: (id, options) => {
    let instance = null;
    return () => {
      if (instance) {
        return instance;
      }
      const store = { ...options.state() };
      for (const [name, action] of Object.entries(options.actions ?? {})) {
        store[name] = (...args) => action.apply(store, args);
      }
      instance = store;
      return store;
    };
  },
};

const loadUserCache = () =>
  compile(readSource('src/utils/userCache.ts'), {}, 'export { registerUserCacheReset, resetUserCaches };');

const loadAuthModule = (userCache) =>
  compile(readSource('src/stores/auth.ts'), {
    pinia: piniaStub,
    '@/api/modules/auth': {
      login: async () => ({}), register: async () => ({}), refresh: async () => ({}), logout: async () => undefined,
    },
    '@/utils/userCache': userCache,
  }, 'export { useAuthStore };');

test('H5 作者缓存登记进换号清理表，批量补全不逐条请求', async () => {
  installLocalStorage();
  const userCache = loadUserCache();
  let batchCalls = 0;

  const authorsModule = compile(readSource('src/stores/authors.ts'), {
    pinia: piniaStub,
    '@/api/modules/user': {
      getUsersBatch: async (ids) => {
        batchCalls += 1;
        return ids.map((id) => ({ id, nickname: `${id} 的昵称` }));
      },
    },
    '@/utils/userCache': userCache,
  }, 'export { useAuthorStore };');

  const authors = authorsModule.useAuthorStore();
  await authors.ensure(['user-a', 'user-a', 'user-b']);

  assert.equal(batchCalls, 1, '同一批 ID 只发一次 users/batch');
  assert.equal(authors.pick('user-a').nickname, 'user-a 的昵称');

  loadAuthModule(userCache).useAuthStore().reset();

  assert.equal(authors.pick('user-a'), undefined, '换号后不能沿用上一个账号查到的作者资料');
  assert.equal(authors.pick('user-b'), undefined);

  await authors.ensure(['user-a']);
  assert.equal(batchCalls, 2, '缓存已清空，同一个 ID 换号后必须重新拉取');
});

test('H5 登录开新会话同样清掉作者缓存', async () => {
  installLocalStorage();
  const userCache = loadUserCache();

  const authorsModule = compile(readSource('src/stores/authors.ts'), {
    pinia: piniaStub,
    '@/api/modules/user': { getUsersBatch: async (ids) => ids.map((id) => ({ id, nickname: id })) },
    '@/utils/userCache': userCache,
  }, 'export { useAuthorStore };');

  const authors = authorsModule.useAuthorStore();
  await authors.ensure(['user-a']);
  assert.equal(authors.pick('user-a').nickname, 'user-a');

  const auth = loadAuthModule(userCache).useAuthStore();
  auth.applySession({ accessToken: 'new', refreshToken: 'r', refreshTokenExpiresAt: '2026-12-31T00:00:00Z' }, 'account-b');

  assert.equal(authors.pick('user-a'), undefined, '登录新账号后上一个账号的作者摘要必须失效');
});
