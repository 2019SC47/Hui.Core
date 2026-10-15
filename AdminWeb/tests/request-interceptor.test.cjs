const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const { stripTypeScriptTypes } = require('node:module');
const source = fs.readFileSync(path.join(__dirname, '../src/utils/request.ts'), 'utf8')
  .replace(/^import[^\r\n]*\r?\n/gm, '')
  .replaceAll('import.meta.env.VITE_API_BASE_URL', 'undefined')
  .replace('export default request', '')
  .replace(/^export /gm, '');
const code = stripTypeScriptTypes(source, { mode: 'strip' });
function setup(options = {}) {
  const state = { posts: 0, retries: 0, removed: 0, messages: [], refreshToken: 'refresh', token: 'old' };
  let onError;
  const request = config => {
    state.retries++;
    return options.retry401 ? onError({ config, response: { status: 401 } }) : Promise.resolve('ok');
  };
  request.interceptors = {
    request: { use() {} },
    response: { use(success, error) { onError = error; state.onSuccess = success; } }
  };
  const context = {
    axios: {
      isCancel: () => false,
      create(config) { state.config = config; return request; },
      post(url, data, config) {
        state.posts++; state.refreshConfig = config;
        return new Promise((resolve, reject) => { state.resolve = resolve; state.reject = reject; });
      }
    },
    ElMessage: { error(message) { state.messages.push(message); } },
    getToken: () => state.token,
    setToken: token => state.token = token,
    getRefreshToken: () => state.refreshToken,
    setRefreshToken: token => state.refreshToken = token,
    removeToken: () => { state.removed++; state.token = null; state.refreshToken = null; },
    window: { location: { pathname: '/work-items', search: '?page=2', href: '' } },
    console
  };
  vm.runInNewContext(code, context);
  state.error = (status, url = '/work-items') => onError({ config: { url, headers: {} }, response: { status } });
  state.location = context.window.location;
  return state;
}
(async () => {
  let tests = 0;
  const success = { data: { success: true, data: { accessToken: 'new', refreshToken: 'next' } } };
  {
    const s = setup(); const first = s.error(401); const second = s.error(401);
    assert.equal(s.posts, 1); assert.equal(s.refreshConfig.timeout, 15000);
    s.resolve(success); assert.deepEqual(await Promise.all([first, second]), ['ok', 'ok']);
    assert.equal(s.retries, 2); assert.equal(s.token, 'new'); assert.equal(s.refreshToken, 'next'); tests++;
  }
  {
    const s = setup(); const pending = Promise.allSettled([s.error(401), s.error(401)]);
    s.reject(new Error('timeout')); const result = await pending;
    assert.ok(result.every(x => x.status === 'rejected')); assert.equal(s.removed, 1);
    assert.match(s.location.href, /^\/login\?redirect=/); assert.equal(s.retries, 0); tests++;
  }
  {
    const s = setup({ retry401: true }); const pending = s.error(401);
    s.resolve(success); await assert.rejects(pending);
    assert.equal(s.posts, 1); assert.equal(s.retries, 1); assert.equal(s.removed, 1);
    assert.match(s.location.href, /^\/login\?redirect=/); tests++;
  }
  {
    const s = setup(); await assert.rejects(s.error(403));
    assert.equal(s.posts, 0); assert.equal(s.removed, 0); assert.equal(s.location.href, ''); tests++;
  }
  {
    const s = setup(); await assert.rejects(s.error(401, '/auth/login'));
    assert.equal(s.posts, 0); assert.equal(s.removed, 0); tests++;
  }
  {
    const s = setup(); s.refreshToken = null; await assert.rejects(s.error(401));
    assert.equal(s.posts, 0); assert.equal(s.removed, 1); tests++;
  }
  {
    const s = setup(); const pending = s.error(401); s.resolve({ data: { success: false } });
    await assert.rejects(pending); assert.equal(s.removed, 1); assert.equal(s.retries, 0); tests++;
  }
  console.log(`PASS: ${tests} request interceptor scenarios (real request.ts; mocked transport/browser).`);
})().catch(error => { console.error(error); process.exitCode = 1; });
