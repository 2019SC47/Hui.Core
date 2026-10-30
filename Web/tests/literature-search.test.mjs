import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as vue from 'vue';

function searchPage() {
  const routes = [];
  const requests = [];
  const source = readFileSync(new URL('../src/views/SearchView.vue', import.meta.url), 'utf8')
    .match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1];
  const code = ts.transpileModule(source + '\nexport { typeTabs, getItemBadge, handleItemClick, activeType, doSearch };', {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const modules = {
    vue: { ...vue, watch() {} },
    'vue-router': { useRoute: () => ({ query: { kw: '测试小说' } }), useRouter: () => ({ push: path => routes.push(path) }) },
    '@element-plus/icons-vue': {},
    '@/api/modules/search': { search: async input => { requests.push(input); return { items: [], totalCount: 0 }; } },
  };
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(name in modules, `unexpected import ${name}`);
    return modules[name];
  }, module, module.exports);
  return { ...module.exports, routes, requests };
}

test('novel result opens its work detail instead of doing nothing', () => {
  const state = searchPage();
  state.handleItemClick({ id: 'novel-id', type: 'literature' });
  assert.deepEqual(state.routes, ['/literature/works/novel-id']);
});

test('novel has a filter and a readable type label', async () => {
  const state = searchPage();
  assert.equal(state.typeTabs.find(tab => tab.id === 'literature')?.name, '小说');
  assert.equal(state.getItemBadge('literature').label, '小说');
  state.activeType.value = 'literature';
  await state.doSearch();
  assert.equal(state.requests[0].contentType, 'literature');
});

test('existing search result routes are preserved', () => {
  const state = searchPage();
  for (const type of ['video', 'blog', 'forum', 'podcast', 'mall', 'game', 'user', 'space'])
    state.handleItemClick({ id: 'existing', type });
  assert.deepEqual(state.routes, ['/video/existing', '/blog/existing', '/forum/topic/existing', '/podcast/existing',
    '/mall/product/existing', '/game/existing', '/space/existing', '/dynamic']);
});
