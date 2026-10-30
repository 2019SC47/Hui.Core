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
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(name in modules, `Unexpected import: ${name}`);
    return modules[name];
  }, module, module.exports);
  return module.exports;
}

function getApi() {
  const calls = [];
  const http = {
    get: async (path, config) => { calls.push(['get', path, config]); return {}; },
    post: async (path, payload) => { calls.push(['post', path, payload]); return 'new-id'; },
    put: async (path, payload) => { calls.push(['put', path, payload]); },
    delete: async path => { calls.push(['delete', path]); },
  };
  const source = readFileSync(new URL('../src/api/modules/mods.ts', import.meta.url), 'utf8');
  return { ...compile(source, { '@/api/http': { default: http } }), calls };
}

test('public listing and author listing use separate v1 mod endpoints', async () => {
  const api = getApi();
  await api.getMods({ pageIndex: 1, pageSize: 12, gameId: 'game', category: 'data', sortBy: 'downloads' });
  await api.getMyMods({ pageIndex: 2, pageSize: 20 });
  assert.equal(api.calls[0][1], '/v1/mods');
  assert.equal(api.calls[0][2].params.gameId, 'game');
  assert.equal(api.calls[0][2].params.sortBy, 'downloads');
  assert.equal(api.calls[1][1], '/v1/mods/mine');
});

test('creation and version use backend primitive GUID results and exact DTO names', async () => {
  const api = getApi();
  const id = await api.createMod({
    gameId: 'game', modIdentifier: 'eve.test', title: 'test', category: 'data', license: 'CC-BY-4.0',
  });
  const versionId = await api.createModVersion(id, {
    versionStr: '1.0.0', gameVersionRange: '0.1.x', storageFileId: 'private-file', changelog: 'first',
  });
  assert.equal(id, 'new-id');
  assert.equal(versionId, 'new-id');
  assert.equal(api.calls[1][1], '/v1/mods/new-id/versions');
  assert.equal(api.calls[1][2].storageFileId, 'private-file');
  assert.equal(api.calls[1][2].gameVersionRange, '0.1.x');
});

test('binary download calls only the mod permission endpoint, no public Storage URL', async () => {
  const api = getApi();
  await api.downloadModVersion('mod', 'v1');
  assert.equal(api.calls[0][1], '/v1/mods/mod/versions/v1/download');
  assert.equal(api.calls[0][2].responseType, 'blob');
});

test('subscription and cancellation call the mod-specific protected routes', async () => {
  const api = getApi();
  await api.subscribeMod('mod');
  await api.unsubscribeMod('mod');
  assert.equal(api.calls[0][1], '/v1/mods/mod/subscribe');
  assert.equal(api.calls[1][1], '/v1/mods/mod/subscribe');
  assert.equal(api.calls[1][0], 'delete');
});

function studio(overrides = {}) {
  const messages = [];
  const uploads = [];
  const versionCalls = [];
  const source = readFileSync(new URL('../src/views/mods/ModStudioView.vue', import.meta.url), 'utf8')
    .match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1];
  const mod = {
    id: 'mod', gameId: 'game', gameName: 'ProjectEve',
    modIdentifier: 'eve.data', title: 'Test Mod',
    status: 0, versions: [{ id: 'version', versionStr: '1.0.0' }],
    category: 'data', license: 'CC-BY-4.0',
  };
  const modules = {
    vue: { ...vue, watch() {} },
    'vue-router': {
      useRoute: () => ({ params: { id: 'mod' } }),
      useRouter: () => ({ push: async () => {}, replace: async () => {} }),
      onBeforeRouteLeave() {}, onBeforeRouteUpdate() {},
    },
    'element-plus': {
      ElMessage: { warning: text => messages.push(text), success: text => messages.push(text) },
      ElMessageBox: { confirm: async () => {} },
    },
    '@/api/modules/game': { getGames: async () => ({ items: [], totalCount: 0 }) },
    '@/api/modules/storage': { uploadFile: async (file, isPublic) => {
      uploads.push([file.name, isPublic]);
      return { id: 'storage-id' };
    } },
    '@/api/modules/mods': {
      modAllowedExtensions: ['.zip', '.json', '.png', '.jpg', '.jpeg'],
      modCategories: [], modStatusText: () => '草稿',
      createModVersion: async (...args) => { versionCalls.push(args); return 'v2'; },
      getMod: async () => mod,
      ...overrides,
    },
  };
  const state = compile(source, modules, 'export { mod, form, savedForm, dirty, newVersion, uploadVersion, publish, fillForm, isHidden };');
  state.mod.value = structuredClone(mod);
  state.fillForm(mod);
  return { ...state, messages, uploads, versionCalls };
}

test('studio uploads package privately before adding a mod version', async () => {
  const state = studio();
  state.newVersion.versionStr = '2.0.0';
  state.newVersion.gameVersionRange = '0.2.x';
  let succeeded = false;
  await state.uploadVersion({
    file: { name: 'original.zip' },
    onSuccess: () => { succeeded = true; },
    onError: () => { throw new Error('Unexpected upload rejection'); },
  });
  assert.deepEqual(state.uploads, [['original.zip', false]]);
  assert.equal(state.versionCalls[0][0], 'mod');
  assert.equal(state.versionCalls[0][1].storageFileId, 'storage-id');
  assert.equal(state.versionCalls[0][1].versionStr, '2.0.0');
  assert.equal(succeeded, true);
});

test('studio refuses executables before any upload', async () => {
  const state = studio();
  state.newVersion.versionStr = '2.0.0';
  let rejected = false;
  await state.uploadVersion({
    file: { name: 'bad.exe' },
    onSuccess: () => { throw new Error('Unexpected success'); },
    onError: () => { rejected = true; },
  });
  assert.equal(rejected, true);
  assert.equal(state.uploads.length, 0);
  assert.equal(state.versionCalls.length, 0);
});

test('hidden mods cannot add versions or self-publish in studio', async () => {
  const state = studio();
  state.mod.value.status = 2;
  state.newVersion.versionStr = '2.0.0';
  await state.uploadVersion({
    file: { name: 'original.zip' },
    onSuccess() {}, onError() {},
  });
  await state.publish();
  assert.equal(state.uploads.length, 0);
  assert.equal(state.versionCalls.length, 0);
});

test('mod routes order keeps studio before generic id route', () => {
  const source = readFileSync(new URL('../src/router/index.ts', import.meta.url), 'utf8');
  const studioIndex = source.indexOf("path: 'mods/studio/:id?'");
  const detailsIndex = source.indexOf("path: 'mods/:id'");
  assert.ok(studioIndex > 0 && detailsIndex > studioIndex);
  const gameSource = readFileSync(new URL('../src/views/game/GameDetailView.vue', import.meta.url), 'utf8');
  assert.ok(gameSource.includes("query: { gameId: game.id }"));
});
