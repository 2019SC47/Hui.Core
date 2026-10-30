import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

/**
 * 换号隔离：H5 的退出、401 失效、注销账号都汇到 auth.reset()，
 * 用户级 store 必须在那一个入口被清空，否则下个账号会沿用上一个账号的资料与结算快照。
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const h5Root = path.resolve(__dirname, '..');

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

function readSource(relativePath) {
  return fs.readFileSync(path.join(h5Root, relativePath), 'utf8');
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

function loadUserCache() {
  return compile(readSource('src/utils/userCache.ts'), {}, 'export { registerUserCacheReset, resetUserCaches };');
}

test('ISO21-01: 登记表按注册顺序执行，重复触发不重复登记', () => {
  const { registerUserCacheReset, resetUserCaches } = loadUserCache();
  const calls = [];

  const reset = () => calls.push('profile');
  registerUserCacheReset(reset);
  registerUserCacheReset(reset);

  resetUserCaches();
  resetUserCaches();

  assert.deepEqual(calls, ['profile', 'profile']);
});

test('ISO21-01: auth.reset() 一个入口同时清掉资料缓存与结算快照', async () => {
  const storage = installLocalStorage();
  storage.set('aster:token', 'old-token');
  storage.set('aster:refresh-token', 'old-refresh');
  storage.set('aster:user-id', 'user-a');

  const userCache = loadUserCache();

  const profileModule = compile(readSource('src/stores/profile.ts'), {
    pinia: piniaStub,
    '@/api/modules/user': { getProfile: async () => ({ id: 'user-a', nickname: 'A 的昵称' }) },
    '@/utils/userCache': userCache,
  }, 'export { useProfileStore };');

  const checkoutModule = compile(readSource('src/stores/checkout.ts'), {
    pinia: piniaStub,
    '@/utils/userCache': userCache,
  }, 'export { useCheckoutStore };');

  const authModule = compile(readSource('src/stores/auth.ts'), {
    pinia: piniaStub,
    '@/api/modules/auth': {
      login: async () => ({}), register: async () => ({}), refresh: async () => ({}), logout: async () => undefined,
    },
    '@/utils/userCache': userCache,
  }, 'export { useAuthStore };');

  const profileStore = profileModule.useProfileStore();
  const checkoutStore = checkoutModule.useCheckoutStore();
  const authStore = authModule.useAuthStore();

  await profileStore.load();
  checkoutStore.start([{ productId: 'p1', skuId: 's1', quantity: 2 }]);
  assert.equal(profileStore.profile.nickname, 'A 的昵称');

  authStore.reset();

  assert.equal(profileStore.profile, null, '换号后会员中心不能继续显示上一个账号的昵称');
  assert.deepEqual(checkoutStore.items, [], '上一个账号的结算行不能带到确认页');
  assert.equal(authStore.sessionGeneration, 1);
  assert.equal(storage.has('aster:token'), false);
});

test('ISO21-01: 登录开新会话同样清理，不只靠页面里的退出按钮', () => {
  const source = readSource('src/stores/auth.ts');
  const applySession = source.match(/applySession\(token: TokenDto[\s\S]*?\n {4}\},/);
  assert.ok(applySession, 'auth store 必须保留 applySession 作为新会话入口');
  assert.match(applySession[0], /resetUserCaches\(\)/, '登录 / 注册落地时要清用户级缓存');

  const reset = source.match(/reset\(\) \{[\s\S]*?\n {4}\},/);
  assert.ok(reset);
  assert.match(reset[0], /resetUserCaches\(\)/);
});
