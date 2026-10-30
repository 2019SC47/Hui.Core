import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as vue from 'vue';

globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { querySelector: () => null };
globalThis.window = { addEventListener() {}, removeEventListener() {} };

function read(relativePath) {
  return readFileSync(new URL(relativePath, import.meta.url), 'utf8');
}

function scriptOf(relativePath) {
  return read(relativePath).match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1];
}

function section(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert.ok(start >= 0, `missing ${startMarker}`);
  return source.slice(start, end >= 0 ? end : undefined);
}

function compile(source, modules, exported) {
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

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

const studioExports = 'export { work, works, loading, failed, saving, chapterId, chapterRevision, chapterLoading, '
  + 'activeVolumeId, volumeTitle, newChapterTitle, draft, dirty, selectChapter, saveDraft, saveWork, addVolume, '
  + 'addChapter, saveVolumeName, moveVolume, publishChapter, loadWork, loadWorks };';

function studio(overrides = {}, params = vue.reactive({ workId: 'work' })) {
  const calls = [];
  const messages = [];
  const api = {
    getLiteratureChapter: async () => { throw new Error('reader endpoint must not fill editor'); },
    getLiteratureChapterDraft: async (id) => ({ title: id, draftContent: 'private draft', sortOrder: 2, revision: 7 }),
    saveLiteratureDraft: async (...args) => { calls.push(args); },
    ...overrides,
  };
  const state = compile(scriptOf('../src/views/literature/LiteratureStudioView.vue'), {
    vue: { ...vue, watch() {} },
    'vue-router': {
      useRoute: () => ({ params }), useRouter: () => ({}),
      onBeforeRouteLeave() {}, onBeforeRouteUpdate() {},
    },
    'element-plus': {
      ElMessage: { warning: (text) => messages.push(text), success: (text) => messages.push(text) },
      ElMessageBox: { confirm: async () => {} },
    },
    '@/stores/auth': { useAuthStore: () => ({ userId: 'author' }) },
    '@/api/modules/literature': api,
  }, studioExports);
  state.work.value = {
    id: 'work', status: 1,
    volumes: [{ id: 'volume', chapters: [
      { id: 'draft', status: 0 }, { id: 'published', status: 1 }, { id: 'hidden', status: 2 },
    ] }],
  };
  return { ...state, calls, messages };
}

const readerExports = 'export { chapter, position, loading, syncFailed, load, persistProgress };';

function compileReader(options = {}) {
  const saves = [];
  const hooks = {};
  const state = compile(scriptOf('../src/views/literature/LiteratureReaderView.vue'), {
    vue: { ...vue, watch() {}, onMounted() {}, onBeforeUnmount(handler) { hooks.unmount = handler; } },
    'vue-router': {
      useRoute: () => ({ params: { id: 'chapter-a' } }),
      useRouter: () => ({ push: async () => {} }),
      onBeforeRouteLeave: (handler) => { hooks.leave = handler; },
      onBeforeRouteUpdate: (handler) => { hooks.update = handler; },
    },
    'element-plus': { ElMessage: { success() {}, error() {} } },
    '@/stores/auth': { useAuthStore: () => ({ isLogin: options.signedIn ?? true }) },
    '@/api/modules/literature': {
      getLiteratureChapter: options.getChapter ?? (async () => null),
      getLiteratureProgress: options.getProgress ?? (async () => null),
      saveLiteratureProgress: options.save ?? (async (...args) => { saves.push(args); }),
    },
  }, readerExports);
  return { ...state, saves, hooks };
}

test('切换作品时先发后到的作品详情不会覆盖新作品', async () => {
  const older = deferred();
  const newer = deferred();
  const params = vue.reactive({ workId: 'work-a' });
  const state = studio({
    getLiteratureWork: (id) => (id === 'work-a' ? older.promise : newer.promise),
  }, params);

  const first = state.loadWork();
  params.workId = 'work-b';
  const second = state.loadWork();

  newer.resolve({ id: 'work-b', authorId: 'author', title: 'B', summary: '', categoryName: 'default', volumes: [] });
  await second;
  assert.equal(state.work.value.id, 'work-b');
  assert.equal(state.loading.value, false);

  older.resolve({ id: 'work-a', authorId: 'author', title: 'A', summary: '', categoryName: 'default', volumes: [] });
  await first;
  assert.equal(state.work.value.id, 'work-b', 'late response must not overwrite the newer work');
  assert.equal(state.loading.value, false, 'late response must not change loading state');
});

test('写后静默刷新保留当前章节与分卷，且不切回整页骨架屏', async () => {
  const state = studio({
    getLiteratureWork: async () => ({
      id: 'work', authorId: 'author', title: '书', summary: '', categoryName: 'default',
      volumes: [{ id: 'volume', title: '卷一', sortOrder: 1, chapters: [
        { id: 'draft', status: 0, sortOrder: 1 }, { id: 'published', status: 1, sortOrder: 2 },
      ] }],
    }),
  });
  await state.selectChapter('draft');
  state.loading.value = false;
  state.activeVolumeId.value = 'volume';

  await state.loadWork(true);
  assert.equal(state.loading.value, false);
  assert.equal(state.chapterId.value, 'draft');
  assert.equal(state.chapterRevision.value, 7);
  assert.equal(state.activeVolumeId.value, 'volume', 'silent refresh must keep the selected volume');
});

test('发布章节后本地修订号同步加一，下一次保存不会被判修订冲突', async () => {
  const published = [];
  const state = studio({
    publishLiteratureChapter: async (...args) => { published.push(args); },
    getLiteratureWork: async () => ({
      id: 'work', authorId: 'author', title: '书', summary: '', categoryName: 'default',
      volumes: [{ id: 'volume', title: '卷一', sortOrder: 1, chapters: [
        { id: 'published', status: 1, sortOrder: 1 },
      ] }],
    }),
  });
  await state.selectChapter('published');
  state.loading.value = false;

  await state.publishChapter();
  assert.deepEqual(published, [['published', 7]]);
  assert.equal(state.chapterRevision.value, 8);
  assert.equal(state.chapterId.value, 'published');
  assert.equal(state.loading.value, false, 'publish refresh must stay silent');
});

test('新建章节按最大序号追加，并在释放写锁后打开新章节', async () => {
  const created = [];
  const state = studio({
    createLiteratureChapter: async (...args) => { created.push(args); return { id: 'new-chapter' }; },
    getLiteratureWork: async () => ({
      id: 'work', authorId: 'author', title: '书', summary: '', categoryName: 'default',
      volumes: [{ id: 'volume', title: '卷一', sortOrder: 1, chapters: [
        { id: 'draft', status: 0, sortOrder: 1 }, { id: 'published', status: 1, sortOrder: 4 },
        { id: 'new-chapter', status: 0, sortOrder: 5 },
      ] }],
    }),
  });
  state.work.value.volumes[0].chapters = [
    { id: 'draft', status: 0, sortOrder: 1 }, { id: 'published', status: 1, sortOrder: 4 },
  ];
  state.activeVolumeId.value = 'volume';
  state.newChapterTitle.value = '新章';

  await state.addChapter();
  assert.deepEqual(created[0], ['work', 'volume', '新章', 5]);
  assert.equal(state.saving.value, false);
  assert.equal(state.chapterId.value, 'new-chapter', 'new chapter must be selected after the write lock is released');
  assert.equal(state.messages.at(-1), '草稿章节已创建');
});

test('新增分卷按最大序号追加，避免与已有分卷序号重复', async () => {
  const created = [];
  const state = studio({
    createLiteratureVolume: async (...args) => { created.push(args); },
    getLiteratureWork: async () => ({
      id: 'work', authorId: 'author', title: '书', summary: '', categoryName: 'default',
      volumes: [{ id: 'a', title: '卷一', sortOrder: 1, chapters: [] }, { id: 'b', title: '卷五', sortOrder: 5, chapters: [] }],
    }),
  });
  state.work.value = {
    id: 'work', status: 1,
    volumes: [{ id: 'a', title: '卷一', sortOrder: 1, chapters: [] }, { id: 'b', title: '卷五', sortOrder: 5, chapters: [] }],
  };
  state.volumeTitle.value = '卷六';

  await state.addVolume();
  assert.deepEqual(created[0], ['work', '卷六', 6]);
});

test('保存作品在途时连点直接返回，不再误报「请填写作品名称」', async () => {
  const pending = deferred();
  let updates = 0;
  const detail = {
    id: 'work', authorId: 'author', title: '书', summary: '', categoryName: 'default',
    coverFileId: null, volumes: [],
  };
  const state = studio({
    updateLiteratureWork: async () => { updates += 1; return pending.promise; },
    getLiteratureWork: async () => detail,
  });
  await state.loadWork(true);

  const first = state.saveWork();
  state.messages.length = 0;
  await state.saveWork();
  assert.deepEqual(state.messages, [], 'second click while saving must not warn');
  assert.equal(updates, 1);

  pending.resolve();
  await first;
  assert.equal(state.messages.at(-1), '作品信息已保存');
  assert.equal(state.saving.value, false);
});

test('新增、改名、重排、发布都走静默刷新而不是整页骨架屏', () => {
  const view = read('../src/views/literature/LiteratureStudioView.vue');
  assert.match(view, /let loadTicket = 0;/);

  for (const [start, end] of [
    ['async function saveWork', 'async function addVolume'],
    ['async function addVolume', 'function beginRenameVolume'],
    ['async function saveVolumeName', 'async function moveVolume'],
    ['async function moveVolume', 'async function addChapter'],
    ['async function addChapter', 'async function selectChapter'],
    ['async function publishChapter', 'watch(workId'],
  ]) {
    assert.match(section(view, start, end), /await loadWork\(true\)/, `${start} must refresh silently`);
  }
  assert.doesNotMatch(view, /await loadWork\(\);/, 'write refreshes must all be silent');
});

test('滚动进度上报在途时只保留最后一次位置，避免并发乱序回写', async () => {
  const gate = deferred();
  const saves = [];
  const state = compileReader({ save: (...args) => { saves.push(args); return gate.promise; } });
  state.chapter.value = { id: 'chapter-a', workId: 'work-1', content: '' };
  state.position.value = 1;

  const first = state.persistProgress();
  state.position.value = 3;
  const second = state.persistProgress();
  assert.equal(saves.length, 1, 'in-flight save must not allow a second concurrent request');

  gate.resolve();
  await first;
  await second;
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(saves, [['work-1', 'chapter-a', 1], ['work-1', 'chapter-a', 3]]);
});

test('排队中的进度使用调用时的章节与位置，不会把旧位置写到其它章节', async () => {
  const gate = deferred();
  const saves = [];
  const state = compileReader({ save: (...args) => { saves.push(args); return gate.promise; } });
  state.chapter.value = { id: 'chapter-a', workId: 'work-1', content: '' };
  state.position.value = 1;

  const first = state.persistProgress();
  state.chapter.value = { id: 'chapter-b', workId: 'work-1', content: '' };
  state.position.value = 5;
  const second = state.persistProgress();
  assert.equal(saves.length, 1);

  gate.resolve();
  await first;
  await second;
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(saves, [['work-1', 'chapter-a', 1], ['work-1', 'chapter-b', 5]]);
});

test('阅读位置读取失败时不把第 0 段写回，避免覆盖服务端进度', async () => {
  const state = compileReader({
    getChapter: async () => ({ id: 'chapter-a', workId: 'work-1', content: '第一段\n第二段' }),
    getProgress: async () => { throw new Error('network'); },
  });
  await state.load();
  assert.deepEqual(state.saves, []);
  assert.equal(state.syncFailed.value, true);
  assert.equal(state.chapter.value.id, 'chapter-a');
});

test('阅读位置读取成功且无历史进度时仍记录第 0 段作为起点', async () => {
  const state = compileReader({
    getChapter: async () => ({ id: 'chapter-a', workId: 'work-1', content: '第一段\n第二段' }),
    getProgress: async () => null,
  });
  await state.load();
  assert.deepEqual(state.saves, [['work-1', 'chapter-a', 0]]);
});

test('离开阅读页只在卸载前补报一次相同位置', async () => {
  const state = compileReader();
  state.chapter.value = { id: 'chapter-a', workId: 'work-1', content: '' };
  state.position.value = 2;

  await state.hooks.leave();
  assert.deepEqual(state.saves, [['work-1', 'chapter-a', 2]]);

  state.hooks.unmount();
  await Promise.resolve();
  assert.deepEqual(state.saves, [['work-1', 'chapter-a', 2]], 'unmount must not duplicate the same position');
});
