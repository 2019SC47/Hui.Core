import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import * as vue from 'vue';

const require = createRequire(import.meta.url);
function compile(source, modules, exports) {
  const compiled = ts.transpileModule(source + '\n' + exports, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(name => modules[name] ?? require(name), module, module.exports);
  return module.exports;
}
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function streamApi(auth = { token: 'test', userId: 'user-1', refreshTokens: async () => false }) {
  const source = readFileSync(new URL('../src/api/modules/ai-workbench.ts', import.meta.url), 'utf8').replace("import.meta.env.VITE_API_BASE", "'/api'");
  return compile(source, { '@/api/http': { default: {} }, '@/stores/auth': { useAuthStore: () => auth } }, '');
}
const page = items => ({ items, totalCount: items.length });
function workbench(overrides = {}) {
  let mounted, unmounted;
  const auth = vue.reactive({ userId: 'user-1', token: 'token-1', isLogin: true });
  const api = {
    listAssistants: async () => [{ id: 'assistant-1', name: 'Assistant' }],
    listConversations: async () => page([]),
    getConversation: async id => ({ id, assistantId: 'assistant-1', title: id }),
    listMessages: async () => page([]), createConversation: async () => 'new',
    archiveConversation: async () => {}, streamMessage: async () => {}, ...overrides,
  };
  const source = readFileSync(new URL('../src/views/AiWorkbenchView.vue', import.meta.url), 'utf8').match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1];
  const state = compile(source, {
    vue: { ...vue, onMounted: fn => { mounted = fn; }, onBeforeUnmount: fn => { unmounted = fn; } },
    'element-plus': { ElMessage: { warning() {}, error() {}, success() {} }, ElMessageBox: { confirm: async () => {} } },
    '@/api/modules/ai-workbench': api, '@/stores/auth': { useAuthStore: () => auth },
  }, 'export { assistants, conversations, active, messages, content, error, busy, loading, canUseConversation, openConversation, send, refreshList, newConversation };');
  return { ...state, auth, mount: () => mounted(), unmount: () => unmounted() };
}

test('revoked assistant keeps history but cannot send', async () => {
  let calls = 0;
  const state = workbench({ streamMessage: async () => { calls++; } });
  await state.mount(); await state.openConversation('old');
  state.assistants.value = []; state.content.value = 'question';
  await state.send();
  assert.equal(state.active.value.id, 'old'); assert.equal(state.canUseConversation.value, false); assert.equal(calls, 0);
});
test('older conversation load cannot replace newer selection', async () => {
  const old = deferred();
  const state = workbench({ getConversation: id => id === 'old' ? old.promise : Promise.resolve({ id, assistantId: 'assistant-1' }) });
  await state.mount(); const opening = state.openConversation('old');
  await state.openConversation('new'); old.resolve({ id: 'old' }); await opening;
  assert.equal(state.active.value.id, 'new');
});
test('unmount prevents initial list and assistant responses from returning', async () => {
  const assistants = deferred(), list = deferred();
  const state = workbench({ listAssistants: () => assistants.promise, listConversations: () => list.promise });
  const mounting = state.mount(); state.unmount();
  assistants.resolve([{ id: 'late' }]); list.resolve(page([{ id: 'late' }])); await mounting;
  assert.equal(state.assistants.value.length, 0); assert.equal(state.conversations.value.length, 0);
});
test('logout clears conversation and blocks old responses', async () => {
  const old = deferred();
  const state = workbench({ getConversation: () => old.promise });
  await state.mount(); const opening = state.openConversation('old');
  state.auth.userId = ''; state.auth.token = ''; state.auth.isLogin = false; await vue.nextTick();
  old.resolve({ id: 'old', assistantId: 'assistant-1' }); await opening;
  assert.equal(state.active.value, null); assert.equal(state.assistants.value.length, 0);
});
test('refreshing after revocation disables an open conversation', async () => {
  let options = [{ id: 'assistant-1' }];
  const state = workbench({ listAssistants: async () => options });
  await state.mount(); await state.openConversation('old'); options = [];
  await state.refreshList();
  assert.equal(state.canUseConversation.value, false);
});
test('stream reader is cancelled after completed event without waiting for server EOF', async () => {
  let cancelled = false;
  const body = new ReadableStream({ start(controller) {
    controller.enqueue(new TextEncoder().encode('event: message.completed\ndata: {"messageId":"answer","modelCode":"local"}\n\n'));
  }, cancel() { cancelled = true; } });
  const previous = globalThis.fetch;
  globalThis.fetch = async () => new Response(body);
  try {
    const api = streamApi();
    const result = await Promise.race([api.streamMessage('one', { allowExternalProcessing: false }, () => {}, new AbortController().signal).then(() => 'completed'), new Promise(resolve => setTimeout(() => resolve('timeout'), 100))]);
    assert.equal(result, 'completed'); assert.equal(cancelled, true);
  } finally { globalThis.fetch = previous; }
});
test('initial failure is retained and refresh recovers', async () => {
  let fails = true;
  const state = workbench({ listAssistants: async () => { if(fails)throw new Error('offline'); return [{ id: 'assistant-1' }]; } });
  await state.mount(); assert.match(state.error.value, /刷新重试/); assert.equal(state.loading.value, false);
  fails = false; await state.mount(); assert.equal(state.error.value, ''); assert.equal(state.assistants.value.length, 1);
});
test('new conversation response is ignored after logout', async () => {
  const creation = deferred();
  const state = workbench({ createConversation: () => creation.promise });
  await state.mount(); const creating = state.newConversation(); state.auth.isLogin = false;
  creation.resolve('late'); await creating;
  assert.equal(state.active.value, null); assert.equal(state.conversations.value.length, 0);
});
test('stream events and reconciliation cannot repopulate messages after exit', async () => {
  const completion = deferred(); let callback, signal;
  const state = workbench({ streamMessage: (id, input, onEvent, abort) => { callback = onEvent; signal = abort; return completion.promise; } });
  await state.mount(); await state.openConversation('old'); state.content.value = 'question'; const sending = state.send();
  state.unmount(); assert.equal(signal.aborted, true);
  callback({ event: 'content.delta', data: { content: 'late answer' } }); completion.resolve(); await sending;
  assert.equal(state.messages.value.length, 0); assert.equal(state.busy.value, false);
});
test('send stays busy until authoritative message reconciliation completes', async () => {
  const history = deferred(); let read = 0;
  const state = workbench({ listMessages: () => ++read === 1 ? Promise.resolve(page([])) : history.promise });
  await state.mount(); await state.openConversation('old'); state.content.value = 'question'; const sending = state.send();
  await new Promise(resolve => setImmediate(resolve)); assert.equal(state.busy.value, true);
  history.resolve(page([{ id: 'answer', role: 'assistant', status: 'completed' }])); await sending;
  assert.equal(state.busy.value, false); assert.equal(state.messages.value[0].id, 'answer');
});
test('SSE split chunks and CRLF deliver started delta and completed', async () => {
  const previous = globalThis.fetch; const events = [];
  globalThis.fetch = async () => new Response(new ReadableStream({ start(controller) {
    for(const chunk of ['event: message.started\r\ndata: {"messageId":"a","userMessageId":"u","requestId":"r"}\r\n\r', '\nevent: content.delta\ndata: {"content":"hello"}\n\nevent: message.completed\ndata: {"messageId":"a","modelCode":"local"}\n\n'])controller.enqueue(new TextEncoder().encode(chunk));
    controller.close();
  } }));
  try { await streamApi().streamMessage('one', { allowExternalProcessing: false }, event => events.push(event.event), new AbortController().signal);
    assert.deepEqual(events, ['message.started', 'content.delta', 'message.completed']);
  } finally { globalThis.fetch = previous; }
});
test('EOF without completed reports interruption', async () => {
  const previous = globalThis.fetch; globalThis.fetch = async () => new Response('event: content.delta\ndata: {"content":"partial"}\n\n');
  try { await assert.rejects(streamApi().streamMessage('one', { allowExternalProcessing: false }, () => {}, new AbortController().signal), /输出已中断/); }
  finally { globalThis.fetch = previous; }
});
test('failed event reports failure and cancels stream', async () => {
  const previous = globalThis.fetch; let cancelled = false;
  globalThis.fetch = async () => new Response(new ReadableStream({ start(controller) {controller.enqueue(new TextEncoder().encode('event: message.failed\ndata: {"message":"模型暂不可用"}\n\n'));}, cancel() {cancelled = true;} }));
  try { await assert.rejects(streamApi().streamMessage('one', { allowExternalProcessing: false }, () => {}, new AbortController().signal), /模型暂不可用/); assert.equal(cancelled, true); }
  finally { globalThis.fetch = previous; }
});
test('retry uses retry path and no new client message identity', async () => {
  const previous = globalThis.fetch; let request;
  globalThis.fetch = async (url, options) => {request = {url, options}; return new Response('event: message.completed\ndata: {"messageId":"a","modelCode":"local"}\n\n');};
  try { await streamApi().streamMessage('one', { retryMessageId: 'user-message', content: 'ignored', allowExternalProcessing: false }, () => {}, new AbortController().signal);
    assert.equal(request.url, '/api/v2/ai/conversations/one/messages/user-message:retry'); assert.deepEqual(JSON.parse(request.options.body), { allowExternalProcessing: false });
  } finally { globalThis.fetch = previous; }
});
test('401 refresh retries once with new token', async () => {
  const previous = globalThis.fetch; const tokens = [];
  const auth = { token: 'old', userId: 'user-1', refreshTokens: async () => {auth.token = 'new'; return true;} };
  globalThis.fetch = async (url, options) => { tokens.push(options.headers.Authorization); return tokens.length === 1 ? new Response('', {status: 401}) : new Response('event: message.completed\ndata: {"messageId":"a","modelCode":"local"}\n\n'); };
  try { await streamApi(auth).streamMessage('one', { allowExternalProcessing: false }, () => {}, new AbortController().signal); assert.deepEqual(tokens, ['Bearer old', 'Bearer new']); }
  finally { globalThis.fetch = previous; }
});
test('account change during refresh prevents posting to old conversation', async () => {
  const previous = globalThis.fetch; let calls = 0;
  const auth = { token: 'old', userId: 'user-1', refreshTokens: async () => {auth.userId = 'user-2'; return true;} };
  globalThis.fetch = async () => {calls++; return new Response('', {status: 401});};
  try { await assert.rejects(streamApi(auth).streamMessage('one', { allowExternalProcessing: false }, () => {}, new AbortController().signal), /登录状态已变化/); assert.equal(calls, 1); }
  finally { globalThis.fetch = previous; }
});
