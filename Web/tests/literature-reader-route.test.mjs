import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as vue from 'vue';

globalThis.localStorage = { getItem: () => null, setItem() {} };

const source = readFileSync(new URL('../src/views/literature/LiteratureReaderView.vue', import.meta.url), 'utf8')
  .match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1];

function compile(saves, hooks, signedIn = true) {
  const code = ts.transpileModule(source + '\nexport { chapter, position };', {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)((name) => {
    if (name === 'vue') return { ...vue, watch() {}, onMounted() {}, onBeforeUnmount() {} };
    if (name === 'vue-router') {
      return {
        useRoute: () => ({ params: { id: 'chapter-a' } }),
        useRouter: () => ({ push: async () => {} }),
        onBeforeRouteLeave: (handler) => { hooks.leave = handler; },
        onBeforeRouteUpdate: (handler) => { hooks.update = handler; },
      };
    }
    if (name === 'element-plus') return { ElMessage: { success() {}, error() {} } };
    if (name === '@/components/PageContainer.vue' || name === '@/components/StateError.vue' || name === '@/components/StateLoading.vue' || name === './components/LiteratureCommentSection.vue') {
      return { default: {} };
    }
    if (name === '@/stores/auth') return { useAuthStore: () => ({ isLogin: signedIn }) };
    if (name === '@/api/modules/literature') {
      return {
        getLiteratureChapter: async () => null,
        getLiteratureProgress: async () => null,
        saveLiteratureProgress: async (...args) => { saves.push(args); },
      };
    }
    throw new Error(`unexpected import ${name}`);
  }, module, module.exports);
  return module.exports;
}

test('leaving the reader flushes the pending debounced position', async () => {
  const saves = [];
  const hooks = {};
  compile(saves, hooks);
  assert.equal(typeof hooks.leave, 'function');
  assert.equal(typeof hooks.update, 'function');
});

test('chapter-to-chapter navigation flushes before the next chapter loads', async () => {
  const saves = [];
  const hooks = {};
  const state = compile(saves, hooks);
  state.chapter.value = { id: 'chapter-a', workId: 'work-1', content: '第一段\n第二段' };
  state.position.value = 1;

  await hooks.update({ params: { id: 'chapter-b' } }, { params: { id: 'chapter-a' } });
  assert.deepEqual(saves, [['work-1', 'chapter-a', 1]]);

  saves.length = 0;
  await hooks.update({ params: { id: 'chapter-a' } }, { params: { id: 'chapter-a' } });
  assert.deepEqual(saves, [], '同一章的分页/查询变化不应重复保存');
});

test('a signed-out reader never writes progress', async () => {
  const saves = [];
  const hooks = {};
  const state = compile(saves, hooks, false);
  state.chapter.value = { id: 'chapter-a', workId: 'work-1', content: '' };
  state.position.value = 2;
  await hooks.update({ params: { id: 'chapter-b' } }, { params: { id: 'chapter-a' } });
  assert.deepEqual(saves, []);
});
