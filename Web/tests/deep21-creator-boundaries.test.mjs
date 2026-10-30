import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as vue from 'vue';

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

function scriptOf(relativePath) {
  return readFileSync(new URL(relativePath, import.meta.url), 'utf8')
    .match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1];
}

const componentStubs = {
  '@/components/PageContainer.vue': { default: {} },
  '@/components/StateEmpty.vue': { default: {} },
  '@/components/StateError.vue': { default: {} },
  '@/components/StateLoading.vue': { default: {} },
};

function board(overrides = {}) {
  const calls = [];
  const messages = [];
  const pushes = [];
  const state = compile(scriptOf('../src/views/FeedbackBoardView.vue'), {
    vue,
    'vue-router': { useRouter: () => ({ push: async (target) => { pushes.push(target); },
      currentRoute: { value: { fullPath: '/feedback/board' } } }) },
    'element-plus': { ElMessage: { info: (text) => messages.push(['info', text]),
      success: (text) => messages.push(['success', text]), error: (text) => messages.push(['error', text]) } },
    '@element-plus/icons-vue': { CaretTop: {} },
    ...componentStubs,
    '@/api/modules/feedback': {
      feedbackProductOptions: [], getFeedbackBoard: async () => ({ items: [], totalCount: 0 }),
      getProductLabel: (value) => value, getStatusLabel: (value) => value,
      voteFeedback: async (id) => { calls.push(['vote', id]); },
      unvoteFeedback: async (id) => { calls.push(['unvote', id]); },
      ...overrides,
    },
    '@/stores/auth': overrides.authModule ?? { useAuthStore: () => ({ isLogin: false, userId: '' }) },
  }, 'export { handleVote, votingId, items };');
  state.calls = calls;
  state.messages = messages;
  state.pushes = pushes;
  return state;
}

test('anonymous vote stops before the API and routes to login', async () => {
  const state = board();
  const item = { id: 'suggestion', votedByMe: false, voteCount: 3 };
  await state.handleVote(item, { stopPropagation() {} });
  assert.deepEqual(state.calls, []);
  assert.equal(item.votedByMe, false);
  assert.equal(item.voteCount, 3);
  assert.equal(state.messages.at(-1)[0], 'info');
  assert.deepEqual(state.pushes, [{ name: 'login', query: { redirect: '/feedback/board' } }]);
});

test('signed-in vote toggles once and rolls back on failure', async () => {
  const signedIn = { useAuthStore: () => ({ isLogin: true, userId: 'user' }) };
  const ok = board({ authModule: signedIn });
  const item = { id: 'suggestion', votedByMe: false, voteCount: 3 };
  await ok.handleVote(item, { stopPropagation() {} });
  assert.deepEqual(ok.calls, [['vote', 'suggestion']]);
  assert.equal(item.votedByMe, true);
  assert.equal(item.voteCount, 4);
  assert.equal(ok.votingId.value, null);

  const failing = board({ authModule: signedIn, voteFeedback: async () => { throw new Error('offline'); } });
  const failingItem = { id: 'suggestion', votedByMe: false, voteCount: 3 };
  await failing.handleVote(failingItem, { stopPropagation() {} });
  assert.equal(failingItem.votedByMe, false);
  assert.equal(failingItem.voteCount, 3);
  assert.equal(failing.messages.at(-1)[0], 'error');
  assert.equal(failing.votingId.value, null);
});

test('unvote sends DELETE semantics and decrements without going below zero', async () => {
  const state = board({ authModule: { useAuthStore: () => ({ isLogin: true, userId: 'user' }) } });
  const item = { id: 'suggestion', votedByMe: true, voteCount: 0 };
  await state.handleVote(item, { stopPropagation() {} });
  assert.deepEqual(state.calls, [['unvote', 'suggestion']]);
  assert.equal(item.votedByMe, false);
  assert.equal(item.voteCount, 0);
});

test('a second click on the same row is ignored while the request is in flight', async () => {
  let release;
  const pending = new Promise((resolve) => { release = resolve; });
  const state = board({
    authModule: { useAuthStore: () => ({ isLogin: true, userId: 'user' }) },
    voteFeedback: async (id) => { state.calls.push(['vote', id]); await pending; },
  });
  const item = { id: 'suggestion', votedByMe: false, voteCount: 1 };
  const first = state.handleVote(item, { stopPropagation() {} });
  await state.handleVote(item, { stopPropagation() {} });
  assert.deepEqual(state.calls, [['vote', 'suggestion']]);
  assert.equal(state.votingId.value, 'suggestion');
  release();
  await first;
  assert.equal(item.votedByMe, true);
  assert.equal(item.voteCount, 2);
  assert.equal(state.votingId.value, null);
});

function detail(assetValue, overrides = {}) {
  const downloads = [];
  return {
    ...compile(scriptOf('../src/views/creative-assets/AssetDetailView.vue'), {
      vue: { ...vue, watch() {} },
      'vue-router': { useRoute: () => ({ params: { id: 'asset' } }), useRouter: () => ({ push: async () => {} }) },
      'element-plus': { ElMessage: { error: () => {} } },
      ...componentStubs,
      '@/api/modules/creative-assets': {
        assetCategories: [], assetLicenses: [], assetStatusName: () => '草稿',
        formatAssetSize: (value) => String(value),
        getAsset: async () => assetValue,
        downloadAssetVersion: async (assetId, versionId) => { downloads.push([assetId, versionId]); return new Blob([]); },
        ...overrides,
      },
      '@/stores/auth': overrides.authModule ?? { useAuthStore: () => ({ isLogin: false, userId: '' }) },
    }, 'export { asset, canDownload, isOwner, download };'),
    downloads,
  };
}

test('private asset is not downloadable by a visitor or another account', async () => {
  const visitor = detail({ id: 'asset', ownerUserId: 'author', status: 0, visibility: 'private', versions: [] });
  visitor.asset.value = { id: 'asset', ownerUserId: 'author', status: 0, visibility: 'private', versions: [] };
  assert.equal(visitor.isOwner.value, false);
  assert.equal(visitor.canDownload.value, false);
  await visitor.download({ id: 'v1', fileName: 'a.png' });
  assert.deepEqual(visitor.downloads, []);

  const other = detail({ id: 'asset', ownerUserId: 'author', status: 0, visibility: 'private', versions: [] },
    { authModule: { useAuthStore: () => ({ isLogin: true, userId: 'reader' }) } });
  other.asset.value = { id: 'asset', ownerUserId: 'author', status: 0, visibility: 'private', versions: [] };
  assert.equal(other.canDownload.value, false);
  await other.download({ id: 'v1', fileName: 'a.png' });
  assert.deepEqual(other.downloads, []);
});

test('owner keeps access to a private draft while the public copy needs published status', async () => {
  const owner = detail({ id: 'asset', ownerUserId: 'author', status: 0, visibility: 'private', versions: [] },
    { authModule: { useAuthStore: () => ({ isLogin: true, userId: 'author' }) } });
  owner.asset.value = { id: 'asset', ownerUserId: 'author', status: 0, visibility: 'private', versions: [] };
  assert.equal(owner.isOwner.value, true);
  assert.equal(owner.canDownload.value, true);
  await owner.download({ id: 'v1', fileName: 'a.png' });
  assert.deepEqual(owner.downloads, [['asset', 'v1']]);

  const withdrawn = detail({ id: 'asset', ownerUserId: 'author', status: 2, visibility: 'public', versions: [] });
  withdrawn.asset.value = { id: 'asset', ownerUserId: 'author', status: 2, visibility: 'public', versions: [] };
  assert.equal(withdrawn.canDownload.value, false);
  await withdrawn.download({ id: 'v1', fileName: 'a.png' });
  assert.deepEqual(withdrawn.downloads, []);
});
