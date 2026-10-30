import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function compile(source, modules, exported = '') {
  const code = ts.transpileModule(source + '\n' + exported, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(name in modules, `unexpected import ${name}`);
    return modules[name];
  }, module, module.exports);
  return module.exports;
}

function setupInterceptorTest(options = {}) {
  const state = {
    messages: [],
    refreshes: 0,
    resets: 0,
    retries: 0,
    redirects: [],
    token: 'valid-initial-token',
    refreshResult: true,
  };

  let reqInterceptor;
  let resInterceptorSuccess;
  let resInterceptorError;

  const mockAxiosInstance = (config) => {
    state.retries++;
    if (options.retryFails) {
      return resInterceptorError({
        config,
        response: { status: 401, data: { msg: 'Token still invalid' }, headers: {} },
      });
    }
    return Promise.resolve({ data: 'replayed-success' });
  };

  mockAxiosInstance.interceptors = {
    request: {
      use: (fn) => { reqInterceptor = fn; },
    },
    response: {
      use: (successFn, errorFn) => {
        resInterceptorSuccess = successFn;
        resInterceptorError = errorFn;
      },
    },
  };

  const mockAxios = {
    create: () => mockAxiosInstance,
  };
  mockAxios.default = mockAxios;

  const mockElMessage = {
    error: (msg) => state.messages.push(msg),
    warning: (msg) => state.messages.push(msg),
    success: (msg) => state.messages.push(msg),
  };

  const mockAuthStore = {
    token: state.token,
    refreshTokens: async () => {
      state.refreshes++;
      if (options.refreshDelay) {
        await new Promise((r) => setTimeout(r, options.refreshDelay));
      }
      return state.refreshResult;
    },
    reset: () => {
      state.resets++;
      state.token = '';
    },
  };

  const mockRouter = {
    currentRoute: { value: { fullPath: '/favorites?page=2' } },
    push: async (target) => {
      state.redirects.push(target);
    },
  };

  // Read http.ts source
  let rawSource = readFileSync(new URL('../src/api/http.ts', import.meta.url), 'utf8');
  // Strip import.meta.env
  rawSource = rawSource.replaceAll('import.meta.env.VITE_API_BASE', '"/api"');

  const compiled = compile(rawSource, {
    axios: mockAxios,
    'element-plus': { ElMessage: mockElMessage },
    '@/stores/auth': { useAuthStore: () => mockAuthStore },
    '@/router': { default: mockRouter },
  }, 'export { unwrapResponse, extractMessage, http };');

  return {
    state,
    mockAuthStore,
    reqInterceptor,
    resInterceptorSuccess,
    resInterceptorError,
    unwrapResponse: compiled.unwrapResponse,
    extractMessage: compiled.extractMessage,
  };
}

test('AT01: Request interceptor automatically attaches Bearer token when present', () => {
  const { reqInterceptor, mockAuthStore } = setupInterceptorTest();
  const config = { headers: {} };
  reqInterceptor(config);
  assert.equal(config.headers.Authorization, 'Bearer valid-initial-token');

  mockAuthStore.token = '';
  const configNoAuth = { headers: {} };
  reqInterceptor(configNoAuth);
  assert.equal(configNoAuth.headers.Authorization, undefined);
});

test('AT01: Response interceptor unwraps standard ApiResponse envelope to inner data', () => {
  const { unwrapResponse } = setupInterceptorTest();
  const directData = { id: 'item-1', name: 'direct' };
  assert.deepEqual(unwrapResponse(directData), directData);

  const wrapped = { success: true, code: 0, msg: 'ok', data: { id: 'item-2', role: 'admin' } };
  assert.deepEqual(unwrapResponse(wrapped), { id: 'item-2', role: 'admin' });
});

test('AT01 & OPT13: 401 token refresh single-flight deduplication across concurrent requests', async () => {
  const env = setupInterceptorTest({ refreshDelay: 20 });
  const configA = { headers: { Authorization: 'Bearer old-1' } };
  const configB = { headers: { Authorization: 'Bearer old-2' } };

  const errA = { response: { status: 401, data: {}, headers: {} }, config: configA };
  const errB = { response: { status: 401, data: {}, headers: {} }, config: configB };

  // Trigger two 401s concurrently
  const [resA, resB] = await Promise.all([
    env.resInterceptorError(errA),
    env.resInterceptorError(errB),
  ]);

  // Exactly one refresh call occurred for both concurrent requests
  assert.equal(env.state.refreshes, 1);
  assert.equal(env.state.retries, 2);
  assert.equal(resA.data, 'replayed-success');
  assert.equal(resB.data, 'replayed-success');
  assert.equal(configA.headers.Authorization, undefined);
  assert.equal(configB.headers.Authorization, undefined);
});

test('AT01: 401 with skipAuthRefresh does not trigger token refresh or retry', async () => {
  const env = setupInterceptorTest();
  const err = {
    response: { status: 401, data: { msg: '密码错误' }, headers: {} },
    config: { headers: {}, skipAuthRefresh: true },
  };

  await assert.rejects(env.resInterceptorError(err));
  assert.equal(env.state.refreshes, 0);
  assert.equal(env.state.retries, 0);
});

test('AT01: Token refresh failure clears auth state and redirects to login with return path', async () => {
  const env = setupInterceptorTest();
  env.state.refreshResult = false;

  const err = {
    response: { status: 401, data: {}, headers: {} },
    config: { headers: { Authorization: 'Bearer expired' } },
  };

  await assert.rejects(env.resInterceptorError(err), { message: '登录已过期，请重新登录' });
  assert.equal(env.state.refreshes, 1);
  assert.equal(env.state.resets, 1);
  assert.equal(env.state.redirects.length, 1);
  assert.deepEqual(env.state.redirects[0], {
    name: 'login',
    query: { redirect: '/favorites?page=2' },
  });
});

test('AT01 & OPT13: HTTP error formatting parses TraceId and message variations correctly', async () => {
  const env = setupInterceptorTest();

  // 403 Forbidden with trace id
  const err403 = {
    response: {
      status: 403,
      data: { error: { message: '无权操作此资源' } },
      headers: { 'x-trace-id': 'trace-987' },
    },
    config: { headers: {} },
  };
  await assert.rejects(env.resInterceptorError(err403));
  assert.ok(env.state.messages.some((m) => m.includes('无权操作此资源') && m.includes('TraceId: trace-987')));

  // 404 Not Found
  const err404 = {
    response: {
      status: 404,
      data: { detail: '章节已被下架' },
      headers: {},
    },
    config: { headers: {} },
  };
  await assert.rejects(env.resInterceptorError(err404));
  assert.ok(env.state.messages.some((m) => m.includes('章节已被下架')));

  // 429 Too Many Requests
  const err429 = {
    response: {
      status: 429,
      data: {},
      headers: {},
    },
    config: { headers: {} },
  };
  await assert.rejects(env.resInterceptorError(err429));
  assert.ok(env.state.messages.some((m) => m.includes('请求过于频繁')));

  // Network disconnection (no response object)
  const errNetwork = {
    config: { headers: {} },
  };
  await assert.rejects(env.resInterceptorError(errNetwork));
  assert.ok(env.state.messages.some((m) => m.includes('网络连接中断')));
});
