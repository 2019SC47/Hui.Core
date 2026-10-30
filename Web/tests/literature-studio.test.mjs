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
    assert.ok(name in modules, `unexpected import ${name}`);
    return modules[name];
  }, module, module.exports);
  return module.exports;
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function studio(overrides = {}) {
  const calls = [];
  const messages = [];
  const source = readFileSync(new URL('../src/views/literature/LiteratureStudioView.vue', import.meta.url), 'utf8')
    .match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1];
  const api = {
    getLiteratureChapter: async () => { throw new Error('reader endpoint must not fill editor'); },
    getLiteratureChapterDraft: async id => ({ title: id, draftContent: 'private draft', sortOrder: 2, revision: 7 }),
    saveLiteratureDraft: async (...args) => { calls.push(args); },
    ...overrides,
  };
  const state = compile(source, {
    vue: { ...vue, watch() {} },
    'vue-router': { useRoute: () => ({ params: { workId: 'work' } }), useRouter: () => ({}),
      onBeforeRouteLeave() {}, onBeforeRouteUpdate() {} },
    'element-plus': { ElMessage: { warning: text => messages.push(text), success: text => messages.push(text) },
      ElMessageBox: { confirm: async () => {} } },
    '@/stores/auth': { useAuthStore: () => ({ userId: 'author' }) },
    '@/api/modules/literature': api,
  }, 'export { work, chapterId, chapterRevision, chapterLoading, draft, dirty, saving, isDraftEditable, canPublish, selectChapter, saveDraft, confirmLeave, loadWork, beginRenameVolume, saveVolumeName, renamingVolumeId, renamingTitle, moveVolume };');
  state.work.value = { id: 'work', status: 1, volumes: [{ id: 'volume', chapters: [
    { id: 'draft', status: 0 }, { id: 'published', status: 1 }, { id: 'hidden', status: 2 },
  ] }] };
  return { ...state, calls, messages };
}

test('author draft API uses its own GET endpoint', async () => {
  const urls = [];
  const source = readFileSync(new URL('../src/api/modules/literature.ts', import.meta.url), 'utf8');
  const api = compile(source, { '@/api/http': { default: { get: async url => { urls.push(url); } } } });
  await api.getLiteratureChapterDraft('chapter');
  await api.getLiteratureChapter('chapter');
  assert.deepEqual(urls, ['/v1/literature/chapters/chapter/draft', '/v1/literature/chapters/chapter']);
});

for (const id of ['draft', 'published', 'hidden']) {
  test(`${id} chapter loads and saves private draft with server revision`, async () => {
    const state = studio();
    await state.selectChapter(id);
    assert.equal(state.draft.content, 'private draft');
    assert.equal(state.chapterRevision.value, 7);
    assert.equal(state.isDraftEditable.value, true);
    assert.equal(state.dirty.value, false);
    state.draft.content = 'revised private draft';
    assert.equal(state.dirty.value, true);
    assert.equal(await state.saveDraft(), true);
    assert.deepEqual(state.calls, [[id, { title: id, content: 'revised private draft', sortOrder: 2, expectedRevision: 7 }]]);
    assert.equal(state.chapterRevision.value, 8);
    assert.equal(state.dirty.value, false);
  });
}

test('failed draft read cannot save stale content from previous chapter', async () => {
  const state = studio({ getLiteratureChapterDraft: async id => {
    if (id === 'hidden') throw new Error('forbidden');
    return { title: id, draftContent: 'private draft', sortOrder: 2, revision: 7 };
  } });
  await state.selectChapter('draft');
  await state.selectChapter('hidden');
  assert.equal(state.isDraftEditable.value, false);
  assert.equal(await state.saveDraft(), false);
  assert.equal(state.calls.length, 0);
});

test('failed save retains edited draft and server revision for retry', async () => {
  const state = studio({ saveLiteratureDraft: async () => { throw new Error('revision conflict'); } });
  await state.selectChapter('published');
  state.draft.content = 'unsaved text';
  assert.equal(await state.saveDraft(), false);
  assert.equal(state.draft.content, 'unsaved text');
  assert.equal(state.chapterRevision.value, 7);
  assert.equal(state.dirty.value, true);
  assert.equal(state.saving.value, false);
});

test('saving blocks chapter switching and navigation until completion', async () => {
  const pending = deferred();
  const state = studio({ saveLiteratureDraft: () => pending.promise });
  await state.selectChapter('draft');
  state.draft.content = 'edited';
  const save = state.saveDraft();
  await state.selectChapter('published');
  assert.equal(state.chapterId.value, 'draft');
  assert.equal(await state.confirmLeave(), false);
  pending.resolve();
  await save;
  assert.equal(state.dirty.value, false);
});

test('loading blocks a second selection; leaving invalidates late draft results', async () => {
  const pending = deferred();
  const state = studio({ getLiteratureChapterDraft: () => pending.promise });
  const loading = state.selectChapter('draft');
  await state.selectChapter('published');
  assert.equal(state.chapterId.value, 'draft');
  assert.equal(state.isDraftEditable.value, false);
  assert.equal(await state.confirmLeave(), true);
  pending.resolve({ title: 'old chapter', draftContent: 'late text', sortOrder: 1, revision: 9 });
  await loading;
  assert.notEqual(state.draft.content, 'late text');
});

test('volume rename keeps sort order and trims the title', async () => {
  const updates = [];
  const state = studio({
    updateLiteratureVolume: async (...args) => { updates.push(args); },
    getLiteratureWork: async () => ({
      authorId: 'author', id: 'work', title: '书', summary: '', categoryName: 'default',
      volumes: [{ id: 'volume', title: '卷二', sortOrder: 3, chapters: [] }],
    }),
  });
  const volume = state.work.value.volumes[0];
  volume.title = '卷一';
  volume.sortOrder = 3;
  state.beginRenameVolume(volume);
  state.renamingTitle.value = '  卷二  ';
  await state.saveVolumeName();
  assert.deepEqual(updates, [['volume', '卷二', 3]]);
  assert.equal(state.renamingVolumeId.value, '');
  assert.equal(state.messages.at(-1), '分卷名称已保存');
  assert.equal(state.saving.value, false);
});

test('blank volume name and unsaved chapter block the rename request', async () => {
  const updates = [];
  const state = studio({ updateLiteratureVolume: async (...args) => { updates.push(args); } });
  const volume = state.work.value.volumes[0];
  volume.title = '卷一';
  volume.sortOrder = 3;
  state.beginRenameVolume(volume);
  state.renamingTitle.value = '   ';
  await state.saveVolumeName();
  assert.equal(state.messages.at(-1), '请填写分卷名称');
  await state.selectChapter('draft');
  state.draft.content = 'edited';
  state.beginRenameVolume(volume);
  assert.equal(state.messages.at(-1), '请先保存当前章节草稿');
  assert.equal(state.renamingVolumeId.value, volume.id);
  assert.equal(updates.length, 0);
});

test('volume move renumbers the new order from 1 and skips unchanged rows', async () => {
  const updates = [];
  const state = studio({
    updateLiteratureVolume: async (...args) => { updates.push(args); },
    getLiteratureWork: async () => ({
      authorId: 'author', id: 'work', title: '书', summary: '', categoryName: 'default',
      volumes: [
        { id: 'a', title: '卷一', sortOrder: 1, chapters: [] },
        { id: 'c', title: '卷三', sortOrder: 2, chapters: [] },
        { id: 'b', title: '卷二', sortOrder: 3, chapters: [] },
      ],
    }),
  });
  state.work.value = {
    id: 'work', status: 1,
    volumes: [
      { id: 'a', title: '卷一', sortOrder: 1, chapters: [] },
      { id: 'b', title: '卷二', sortOrder: 5, chapters: [] },
      { id: 'c', title: '卷三', sortOrder: 9, chapters: [] },
    ],
  };
  await state.moveVolume(state.work.value.volumes[2], -1);
  assert.deepEqual(updates, [['c', '卷三', 2], ['b', '卷二', 3]]);
  assert.ok(updates.every((call) => call[2] > 0));
  assert.deepEqual(state.work.value.volumes.map((item) => item.id), ['a', 'c', 'b']);
  assert.equal(state.messages.at(-1), '分卷顺序已保存');
  assert.equal(state.saving.value, false);
});

test('equal volume sort orders become a unique sequence when moved', async () => {
  const updates = [];
  const state = studio({
    updateLiteratureVolume: async (...args) => { updates.push(args); },
    getLiteratureWork: async () => ({
      authorId: 'author', id: 'work', title: '书', summary: '', categoryName: 'default',
      volumes: [
        { id: 'b', title: '卷二', sortOrder: 1, chapters: [] },
        { id: 'a', title: '卷一', sortOrder: 2, chapters: [] },
      ],
    }),
  });
  state.work.value = {
    id: 'work', status: 1,
    volumes: [
      { id: 'a', title: '卷一', sortOrder: 4, chapters: [] },
      { id: 'b', title: '卷二', sortOrder: 4, chapters: [] },
    ],
  };
  await state.moveVolume(state.work.value.volumes[1], -1);
  assert.deepEqual(updates, [['b', '卷二', 1], ['a', '卷一', 2]]);
  assert.equal(state.messages.at(-1), '分卷顺序已保存');
});

test('edge move, blank rename, and unsaved chapter do not reorder volumes', async () => {
  const updates = [];
  const state = studio({ updateLiteratureVolume: async (...args) => { updates.push(args); } });
  const volume = state.work.value.volumes[0];
  volume.title = '卷一';
  volume.sortOrder = 1;
  await state.moveVolume(volume, -1);
  await state.moveVolume(volume, 1);
  state.beginRenameVolume(volume);
  await state.moveVolume(volume, 1);
  assert.equal(state.messages.at(-1), '请先保存或取消分卷改名');
  await state.selectChapter('draft');
  state.draft.content = 'edited';
  await state.moveVolume(volume, 1);
  assert.equal(state.messages.at(-1), '请先保存当前章节草稿');
  assert.equal(updates.length, 0);
  const view = readFileSync(new URL('../src/views/literature/LiteratureStudioView.vue', import.meta.url), 'utf8');
  assert.match(view, />上移</);
  assert.match(view, />下移</);
  assert.doesNotMatch(view, /\{\{\s*volume\.id\s*\}\}/);
});

test('volume update uses the author volume route', async () => {
  const calls = [];
  const source = readFileSync(new URL('../src/api/modules/literature.ts', import.meta.url), 'utf8');
  const api = compile(source, { '@/api/http': { default: { put: async (url, body) => { calls.push([url, body]); } } } });
  await api.updateLiteratureVolume('volume', '卷二', 3);
  assert.deepEqual(calls, [['/v1/literature/volumes/volume', { title: '卷二', sortOrder: 3 }]]);
  const view = readFileSync(new URL('../src/views/literature/LiteratureStudioView.vue', import.meta.url), 'utf8');
  assert.match(view, /保存名称/);
  assert.doesNotMatch(view, /\{\{\s*volume\.id\s*\}\}/);
});

test('hidden chapter or work can save drafts but cannot publish', async () => {
  const state = studio();
  await state.selectChapter('hidden');
  assert.equal(state.isDraftEditable.value, true);
  assert.equal(state.canPublish.value, false);
  await state.selectChapter('published');
  assert.equal(state.canPublish.value, true);
  state.work.value.status = 2;
  assert.equal(state.isDraftEditable.value, true);
  assert.equal(state.canPublish.value, false);
});
