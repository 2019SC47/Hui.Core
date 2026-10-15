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
  }, 'export { work, chapterId, chapterRevision, chapterLoading, draft, dirty, saving, isDraftEditable, canPublish, selectChapter, saveDraft, confirmLeave, loadWork };');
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
