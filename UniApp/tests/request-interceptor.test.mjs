import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uniAppRoot = path.resolve(__dirname, '..');

function setupTestEnvironment(options = {}) {
  const state = {
    accessToken: options.initialToken ?? 'old-access-token',
    refreshToken: options.initialRefreshToken ?? 'valid-refresh-token',
    generation: 1,
    expiredAt: options.isExpired ? Date.now() - 1000 : Date.now() + 60000,
    cleared: 0,
    logins: 0,
    requests: [],
    refreshCalls: 0,
    refreshSucceeds: options.refreshSucceeds ?? true,
  };

  const mockToken = {
    getAccessToken: () => state.accessToken,
    getRefreshToken: () => state.refreshToken,
    getSessionGeneration: () => state.generation,
    isAccessTokenExpired: () => Date.now() >= state.expiredAt,
    saveSession: (tokens) => {
      state.accessToken = tokens.accessToken;
      state.refreshToken = tokens.refreshToken;
      state.expiredAt = Date.now() + 60000;
    },
    clearSession: () => {
      state.cleared++;
      state.accessToken = '';
      state.refreshToken = '';
    },
  };

  const mockNavigate = {
    gotoLogin: () => {
      state.logins++;
    },
  };

  const mockConfig = {
    API_BASE_URL: 'https://api.pems.aster',
    API_PATHS: {
      refreshToken: '/api/v1/auth/refresh',
    },
    REQUEST_TIMEOUT: 15000,
  };

  let globalUni = {
    request: (opts) => {
      state.requests.push(opts);
      if (opts.url.includes('/api/v1/auth/refresh')) {
        state.refreshCalls++;
        if (state.refreshSucceeds) {
          opts.success({
            statusCode: 200,
            data: {
              success: true,
              code: 0,
              data: {
                accessToken: 'fresh-access-token',
                refreshToken: 'fresh-refresh-token',
                expiresIn: 3600,
              },
            },
            header: { 'x-trace-id': 'trace-refresh-001' },
          });
        } else {
          opts.success({
            statusCode: 401,
            data: { success: false, code: 40100, msg: 'Refresh token expired' },
            header: {},
          });
        }
        return;
      }

      // Normal endpoints
      if (options.networkError) {
        opts.fail({ errMsg: 'request:fail timeout' });
        return;
      }

      if (options.respond401 && !opts.header?.Authorization?.includes('fresh-access-token')) {
        opts.success({
          statusCode: 401,
          data: { success: false, msg: 'Token expired', code: 40101 },
          header: { 'x-trace-id': 'trace-401-abc' },
        });
        return;
      }

      opts.success({
        statusCode: 200,
        data: {
          success: true,
          code: 0,
          data: { id: 'data-1', content: 'hello uniapp' },
        },
        header: { 'X-Trace-Id': 'trace-success-777' },
      });
    },
  };

  const filePath = path.join(uniAppRoot, 'src/utils/request.ts');
  const source = fs.readFileSync(filePath, 'utf8');

  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;

  const modules = {
    '@/config': mockConfig,
    '@/api/types': {
      ApiError: class ApiError extends Error {
        constructor(statusCode, message, code, traceId) {
          super(message);
          this.statusCode = statusCode;
          this.code = code;
          this.traceId = traceId;
        }
        get isUnauthorized() {
          return this.statusCode === 401;
        }
      },
      StaleApiError: class StaleApiError extends Error {
        constructor(generation) {
          super(`请求已作废（会话代数 ${generation}）`);
          this.generation = generation;
          this.isStale = true;
        }
      },
    },
    '@/utils/token': mockToken,
    '@/utils/navigate': mockNavigate,
    '@/utils/notification-badge': { clearNotificationBadge: () => {} },
  };

  const loaded = { exports: {} };
  const requireFn = (name) => {
    assert.ok(name in modules, `Unexpected module require: ${name}`);
    return modules[name];
  };

  const runner = new Function('require', 'exports', 'module', 'uni', transpiled);
  runner(requireFn, loaded.exports, loaded, globalUni);

  return {
    state,
    api: loaded.exports,
    mockToken,
    mockNavigate,
    setUni: (u) => { globalUni = u; },
  };
}

test('AT01: Request automatically injects Bearer token and Content-Type header', async () => {
  const env = setupTestEnvironment();
  const res = await env.api.get('/api/v1/user/profile');

  assert.deepEqual(res, { id: 'data-1', content: 'hello uniapp' });
  assert.equal(env.state.requests.length, 1);
  const req = env.state.requests[0];
  assert.equal(req.url, 'https://api.pems.aster/api/v1/user/profile');
  assert.equal(req.header.Authorization, 'Bearer old-access-token');
  assert.equal(req.header['Content-Type'], 'application/json');
});

test('AT01 & OPT13: 401 triggers single-flight refreshSession and auto-retries with fresh token', async () => {
  const env = setupTestEnvironment({ respond401: true });

  // Two concurrent calls
  const [res1, res2] = await Promise.all([
    env.api.get('/api/v1/chat/sessions'),
    env.api.get('/api/v1/chat/contacts'),
  ]);

  assert.deepEqual(res1, { id: 'data-1', content: 'hello uniapp' });
  assert.deepEqual(res2, { id: 'data-1', content: 'hello uniapp' });

  // Only one refresh request was dispatched
  assert.equal(env.state.refreshCalls, 1);
  assert.equal(env.state.accessToken, 'fresh-access-token');

  // Verify retried requests used fresh token
  const retriedReqs = env.state.requests.filter((r) => r.header?.Authorization === 'Bearer fresh-access-token');
  assert.equal(retriedReqs.length, 2);
});

test('AT01: Refresh token failure clears session and navigates to login with idempotency', async () => {
  const env = setupTestEnvironment({ respond401: true, refreshSucceeds: false });

  await assert.rejects(env.api.get('/api/v1/mall/orders'), (err) => {
    return err.statusCode === 401;
  });

  assert.equal(env.state.refreshCalls, 1);
  assert.equal(env.state.cleared, 1);
  assert.equal(env.state.logins, 1);
  assert.equal(env.state.accessToken, '');
});

test('AT01: In-flight request is rejected with StaleApiError if account switches before response returns', async () => {
  const env = setupTestEnvironment();

  // Create a pending request where generation changes before response callback
  const filePath = path.join(uniAppRoot, 'src/utils/request.ts');
  const source = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  let savedSuccessCallback;
  const customUni = {
    request: (opts) => {
      savedSuccessCallback = () => {
        opts.success({
          statusCode: 200,
          data: { success: true, data: { privateData: 'user-A-secret' } },
          header: {},
        });
      };
    },
  };

  const loaded = { exports: {} };
  const runner = new Function('require', 'exports', 'module', 'uni', transpiled);
  runner(
    (name) => {
      if (name === '@/config') return { API_BASE_URL: 'https://api.pems.aster', API_PATHS: {}, REQUEST_TIMEOUT: 5000 };
      if (name === '@/api/types') {
        return {
          ApiError: class ApiError extends Error {},
          StaleApiError: class StaleApiError extends Error {
            constructor(gen) {
              super(`stale-${gen}`);
              this.isStale = true;
            }
          },
        };
      }
      if (name === '@/utils/token') return env.mockToken;
      if (name === '@/utils/navigate') return env.mockNavigate;
      if (name === '@/utils/notification-badge') return { clearNotificationBadge: () => {} };
      throw new Error(`Unexpected ${name}`);
    },
    loaded.exports,
    loaded,
    customUni
  );

  const pendingPromise = loaded.exports.get('/api/v1/secret');

  // User B logs in, incrementing generation
  env.state.generation = 2;

  // Now the response for User A arrives
  savedSuccessCallback();

  await assert.rejects(pendingPromise, (err) => {
    return err.isStale === true;
  });
});

test('OPT13: toQuery strips undefined, null, and empty string parameters from queries', async () => {
  const env = setupTestEnvironment();
  await env.api.get('/api/v1/forum/topics', {
    pageIndex: 1,
    pageSize: 20,
    keyword: '',
    boardId: undefined,
    tag: null,
    status: 1,
  });

  const lastReq = env.state.requests[env.state.requests.length - 1];
  assert.deepEqual(lastReq.data, {
    pageIndex: 1,
    pageSize: 20,
    status: 1,
  });
});
