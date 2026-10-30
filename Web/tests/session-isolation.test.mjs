import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

/**
 * 换号隔离：退出登录 / 401 失效 / 换账号后，
 * 旧账号的在途响应不许写进界面，本地用户级缓存必须清掉。
 */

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

const userCacheSource = readFileSync(new URL('../src/utils/userCache.ts', import.meta.url), 'utf8');

function loadUserCache() {
  return compile(userCacheSource, {}, 'export { SEARCH_HISTORY_KEY, clearUserCache };');
}

function setupHttp(options = {}) {
  const state = {
    messages: [],
    resets: 0,
    redirects: [],
    retries: 0,
    generation: options.generation ?? 0,
    refreshResult: options.refreshResult ?? true,
  };

  let reqInterceptor;
  let resSuccess;
  let resError;

  const mockAxiosInstance = (config) => {
    state.retries++;
    return Promise.resolve({ data: 'replayed', config });
  };
  mockAxiosInstance.interceptors = {
    request: { use: (fn) => { reqInterceptor = fn; } },
    response: { use: (ok, fail) => { resSuccess = ok; resError = fail; } },
  };

  const mockAxios = { create: () => mockAxiosInstance };
  mockAxios.default = mockAxios;

  const mockAuthStore = {
    token: 'token',
    get sessionGeneration() {
      return state.generation;
    },
    refreshTokens: async () => state.refreshResult,
    reset: () => {
      state.resets++;
      state.generation++;
    },
  };

  const mockRouter = {
    currentRoute: { value: { fullPath: '/feed?tab=follow' } },
    push: async (target) => { state.redirects.push(target); },
  };

  let source = readFileSync(new URL('../src/api/http.ts', import.meta.url), 'utf8');
  source = source.replaceAll('import.meta.env.VITE_API_BASE', '"/api"');

  const compiled = compile(source, {
    axios: mockAxios,
    'element-plus': { ElMessage: { error: (msg) => state.messages.push(msg) } },
    '@/stores/auth': { useAuthStore: () => mockAuthStore },
    '@/router': { default: mockRouter },
  }, 'export { http };');

  return {
    state,
    reqInterceptor,
    resSuccess,
    resError,
    http: compiled.http,
  };
}

test('ISO21-01: 换号清理只清用户级键，主题与字号保留', () => {
  const storage = installLocalStorage();
  const { clearUserCache, SEARCH_HISTORY_KEY } = loadUserCache();

  storage.set(SEARCH_HISTORY_KEY, JSON.stringify(['上一个账号搜过的词']));
  storage.set('aster:theme', '{"isDark":true}');
  storage.set('aster:literature-font-size', '20');

  clearUserCache();

  assert.equal(storage.has(SEARCH_HISTORY_KEY), false);
  assert.equal(storage.get('aster:theme'), '{"isDark":true}');
  assert.equal(storage.get('aster:literature-font-size'), '20');
});

test('ISO21-01: 请求带上会话代数，退出登录后回来的成功响应被丢弃', async () => {
  const env = setupHttp({ generation: 3 });
  const config = { headers: {} };
  env.reqInterceptor(config);
  assert.equal(config.sessionGeneration, 3);

  // 退出登录：代数递增，旧请求的响应不再属于当前会话
  env.state.generation = 4;
  await assert.rejects(
    Promise.resolve().then(() => env.resSuccess({ data: { value: '上一个账号的数据' }, config })),
    { message: '会话已切换，响应已丢弃' },
  );
  assert.deepEqual(env.state.messages, []);
});

test('ISO21-01: 旧会话的错误响应静默丢弃，不弹跨账号的错误提示', async () => {
  const env = setupHttp({ generation: 1 });
  const config = { headers: {} };
  env.reqInterceptor(config);
  env.state.generation = 2;

  await assert.rejects(
    env.resError({
      config,
      response: { status: 403, data: { msg: '无权操作' }, headers: { 'x-trace-id': 'trace-old' } },
    }),
    { message: '会话已切换，响应已丢弃' },
  );
  assert.deepEqual(env.state.messages, []);
});

test('ISO21-01: 当前会话的响应照常返回，不被代数校验误伤', async () => {
  const env = setupHttp({ generation: 5 });
  const config = { headers: {} };
  env.reqInterceptor(config);

  assert.deepEqual(await env.resSuccess({ data: { id: 'current' }, config }), { id: 'current' });
  assert.deepEqual(env.state.messages, []);
});

test('ISO21-01: 并发 401 只结算一次 reset 与一次跳登录', async () => {
  const env = setupHttp({ generation: 7, refreshResult: false });
  const configA = { headers: {} };
  const configB = { headers: {} };
  env.reqInterceptor(configA);
  env.reqInterceptor(configB);

  const errors = await Promise.allSettled([
    env.resError({ config: configA, response: { status: 401, data: {}, headers: {} } }),
    env.resError({ config: configB, response: { status: 401, data: {}, headers: {} } }),
  ]);

  assert.equal(errors.every((item) => item.status === 'rejected'), true);
  assert.equal(env.state.resets, 1);
  assert.equal(env.state.redirects.length, 1);
  assert.deepEqual(env.state.redirects[0], { name: 'login', query: { redirect: '/feed?tab=follow' } });
});

test('ISO21-01: 重放过仍 401 时不再消耗 Refresh Token，直接结算失效', async () => {
  const env = setupHttp({ generation: 2 });
  const config = { headers: {}, authRetried: true };
  env.reqInterceptor(config);
  config.authRetried = true;

  await assert.rejects(
    env.resError({ config, response: { status: 401, data: {}, headers: {} } }),
    { message: '登录已过期，请重新登录' },
  );
  assert.equal(env.state.resets, 1);
  assert.equal(env.state.retries, 0);
});

function setupAuthStore() {
  const storage = installLocalStorage();
  const { clearUserCache } = loadUserCache();
  storage.set('aster:refresh-token', 'refresh-old');

  const tokenCalls = { login: 0, refresh: 0 };
  const token = {
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
    refreshTokenExpiresAt: '2030-01-01T00:00:00Z',
    userId: 'user-b',
  };

  const pinia = {
    defineStore: (id, options) => {
      let instance = null;
      return () => {
        if (instance) {
          return instance;
        }
        const store = { ...options.state() };
        for (const [name, action] of Object.entries(options.actions)) {
          store[name] = (...args) => action.apply(store, args);
        }
        instance = store;
        return store;
      };
    },
  };

  const source = readFileSync(new URL('../src/stores/auth.ts', import.meta.url), 'utf8');
  const compiled = compile(source, {
    pinia,
    '@/api/modules/auth': {
      login: async () => { tokenCalls.login++; return token; },
      register: async () => token,
      refresh: async () => { tokenCalls.refresh++; return token; },
      logout: async () => undefined,
    },
    '@/api/modules/user': { getProfile: async () => ({ id: 'user-b', nickname: 'B' }) },
    '@/api/modules/member': { getMemberProfile: async () => null },
    '@/api/modules/social': { getFollowStats: async () => ({ followingCount: 0, followerCount: 0 }) },
    '@/api/modules/video': { getMineVideos: async () => ({ totalCount: 0 }) },
    '@/constants/avatar': { DEFAULT_AVATAR: '/avatar.png' },
    '@/utils/userCache': { SEARCH_HISTORY_KEY: 'aster:search-history', clearUserCache },
  }, 'export { useAuthStore };');

  return { storage, store: compiled.useAuthStore(), tokenCalls };
}

test('ISO21-01: 登录开新会话时代数递增并清掉上一个账号的本地数据', async () => {
  const { storage, store } = setupAuthStore();
  storage.set('aster:search-history', JSON.stringify(['上一个账号']));
  storage.set('aster:theme', '{"isDark":false}');

  const before = store.sessionGeneration;
  await store.login('user-b', 'secret');

  assert.equal(store.sessionGeneration, before + 1);
  assert.equal(storage.has('aster:search-history'), false);
  assert.equal(storage.get('aster:theme'), '{"isDark":false}', '设备偏好不随换号清空');
});

test('ISO21-01: reset 递增代数，刷新 Token 不算换号', async () => {
  const { store, tokenCalls } = setupAuthStore();

  await store.refreshTokens();
  assert.equal(tokenCalls.refresh, 1);
  assert.equal(store.sessionGeneration, 0, '同一会话续期不递增代数');

  const before = store.sessionGeneration;
  store.reset();
  assert.equal(store.sessionGeneration, before + 1);
  assert.equal(store.token, '');
  assert.equal(store.refreshToken, '');
});
