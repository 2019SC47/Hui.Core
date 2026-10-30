import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as vue from 'vue';

function compile(source, modules, exported = '') {
  const script = ts.transpileModule(source + '\n' + exported, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', script)(name => {
    assert.ok(name in modules, `unexpected import ${name}`);
    return modules[name];
  }, module, module.exports);
  return module.exports;
}

function assetApi() {
  const calls = [];
  const http = {
    get: async (path, options) => { calls.push(['get', path, options]); return { items: [], totalCount: 0 }; },
    post: async (path, input) => { calls.push(['post', path, input]); return { id: 'created', versionId: 'revision' }; },
    put: async (path, input) => { calls.push(['put', path, input]); },
    delete: async path => { calls.push(['delete', path]); },
  };
  const code = readFileSync(new URL('../src/api/modules/creative-assets.ts', import.meta.url), 'utf8');
  const api = compile(code, { '@/api/http': { default: http } });
  return { api, calls };
}

test('asset browse/mine endpoint and filters use real v1 routes', async () => {
  const { api, calls } = assetApi();
  await api.getPublicAssets({ pageIndex: 2, pageSize: 12, category: 'image' });
  await api.getMyAssets({ pageIndex: 1, pageSize: 20 });
  assert.equal(calls[0][1], '/v1/creative-assets');
  assert.equal(calls[0][2].params.category, 'image');
  assert.equal(calls[1][1], '/v1/creative-assets/mine');
});

test('asset creation, version and publish stay on asset business endpoints', async () => {
  const { api, calls } = assetApi();
  await api.createAsset({ title: '原创素材', category: 'image', visibility: 'private', licenseType: 'proprietary' });
  await api.createAssetVersion('asset', 'private-storage-id', 'second edition');
  await api.publishAsset('asset');
  assert.equal(calls[0][1], '/v1/creative-assets');
  assert.deepEqual(calls[1], ['post', '/v1/creative-assets/asset/versions',
    { storageFileId: 'private-storage-id', changeLog: 'second edition' }]);
  assert.equal(calls[2][1], '/v1/creative-assets/asset/publish');
});

test('binary download routes through asset permission endpoint, not storage content link', async () => {
  const { api, calls } = assetApi();
  await api.downloadAssetVersion('asset', 'version');
  assert.equal(calls[0][1], '/v1/creative-assets/asset/versions/version/download');
  assert.equal(calls[0][2].responseType, 'blob');
});

test('project version pin and removal use version identity', async () => {
  const { api, calls } = assetApi();
  await api.addAssetProjectItem('project', 'asset', 'v1-id', '角色立绘');
  await api.removeAssetProjectItem('project', 'item');
  assert.deepEqual(calls[0], ['post', '/v1/creative-asset-projects/project/items',
    { assetId: 'asset', assetVersionId: 'v1-id', purpose: '角色立绘' }]);
  assert.equal(calls[1][1], '/v1/creative-asset-projects/project/items/item');
});

function studio(overrides = {}) {
  const messages = [];
  const uploads = [];
  const script = readFileSync(new URL('../src/views/creative-assets/AssetStudioView.vue', import.meta.url), 'utf8')
    .match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1];
  const modules = {
    vue: { ...vue, watch() {} },
    'vue-router': { useRoute: () => ({ params: {} }), useRouter: () => ({
      replace: async () => {}, push: async () => {},
    }), onBeforeRouteLeave() {} },
    'element-plus': { ElMessage: { warning: msg => messages.push(msg), success: msg => messages.push(msg) },
      ElMessageBox: { confirm: async () => {} } },
    '@/api/modules/storage': { uploadFile: async (file, isPublic) => {
      uploads.push([file.name, isPublic]);
      return { id: 'stored-id' };
    } },
    '@/api/modules/creative-assets': {
      assetCategories: [], assetLicenses: [], assetStatusName: () => '草稿',
      createAssetVersion: async () => {}, getAsset: async () => ({
        id: 'asset', category: 'image', title: 'test', visibility: 'private',
        licenseType: 'proprietary', versions: [{ id: 'v1' }],
      }),
      publishAsset: async () => {}, ...overrides,
    },
  };
  return {
    ...compile(script, modules, 'export { asset, uploading, changeLog, form, savedForm, uploadVersion, publish, resetForm };'),
    uploads, messages,
  };
}

test('studio uploads version through Storage with isPublic=false, including public-visibility asset', async () => {
  const state = studio();
  state.asset.value = { id: 'asset', status: 0, visibility: 'public', versions: [{ id: 'v1' }] };
  state.resetForm();
  state.form.visibility = 'public';
  state.savedForm.value = JSON.stringify(state.form);
  let successful = false;
  await state.uploadVersion({
    file: { name: 'original.png' },
    onSuccess: () => { successful = true; },
    onError: () => { throw new Error('unexpected failure'); },
  });
  assert.deepEqual(state.uploads, [['original.png', false]]);
  assert.equal(successful, true);
  assert.equal(state.uploading.value, false);
});

test('studio blocks publishing while license/visibility changes are unsaved', async () => {
  let published = false;
  const state = studio({ publishAsset: async () => { published = true; } });
  state.asset.value = { id: 'asset', status: 0, visibility: 'private', versions: [{ id: 'v1' }] };
  state.resetForm();
  state.form.licenseType = 'cc0';
  await state.publish();
  assert.equal(published, false);
  assert.ok(state.messages.some(msg => msg.includes('保存素材信息')));
});

test('project and detail routes take precedence over dynamic asset id', () => {
  const code = readFileSync(new URL('../src/router/index.ts', import.meta.url), 'utf8');
  const projects = code.indexOf("path: 'creative-assets/projects'");
  const studioIndex = code.indexOf("path: 'creative-assets/studio/:id?'");
  const detailIndex = code.indexOf("path: 'creative-assets/:id'");
  assert.ok(projects >= 0 && studioIndex > projects && detailIndex > studioIndex);
});
