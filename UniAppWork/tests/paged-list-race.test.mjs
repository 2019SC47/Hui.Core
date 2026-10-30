import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadUsePagedList() {
  const source = fs.readFileSync(path.join(project, 'src/composables/use-paged-list.ts'), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(
    (name) => {
      if (name === 'vue') return { ref: (value) => ({ value }) };
      if (name === '@/config') return { PAGE_SIZE: 20 };
      throw new Error(`Unexpected import: ${name}`);
    },
    module,
    module.exports,
  );
  return module.exports.usePagedList;
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** 每个请求都挂住，由测试决定返回顺序 */
function controlledList(usePagedList) {
  const pending = [];
  const list = usePagedList((pageIndex) => {
    const slot = deferred();
    pending.push({ pageIndex, slot });
    return slot.promise;
  });
  return { list, pending };
}

test('切换筛选条件时，迟到的上一轮结果不能覆盖新结果', async () => {
  const { list, pending } = controlledList(loadUsePagedList());

  const first = list.load(true);
  const second = list.load(true);

  pending[1].slot.resolve({ items: [{ id: 'new' }], totalCount: 1 });
  await second;
  pending[0].slot.resolve({ items: [{ id: 'old' }], totalCount: 5 });
  await first;

  assert.deepEqual(list.items.value, [{ id: 'new' }]);
  assert.equal(list.totalCount.value, 1);
  assert.equal(list.pageIndex.value, 2);
  assert.equal(list.state.value, 'ready');
});

test('重置后，迟到的追加页被丢弃且不改页码', async () => {
  const { list, pending } = controlledList(loadUsePagedList());

  const first = list.load(true);
  pending[0].slot.resolve({ items: Array.from({ length: 20 }, (_, i) => ({ id: i })), totalCount: 40 });
  await first;

  const more = list.loadMore();
  const reset = list.load(true);

  pending[2].slot.resolve({ items: [{ id: 'fresh' }], totalCount: 20 });
  await reset;
  pending[1].slot.resolve({ items: [{ id: 'stale' }], totalCount: 40 });
  await more;

  assert.deepEqual(list.items.value, [{ id: 'fresh' }]);
  assert.equal(list.pageIndex.value, 2);
  assert.equal(list.loadingMore.value, false);
});

test('重置会释放旧追加锁，触底仍可继续加载', async () => {
  const { list, pending } = controlledList(loadUsePagedList());

  const first = list.load(true);
  pending[0].slot.resolve({ items: [{ id: 'a' }], totalCount: 40 });
  await first;

  const staleMore = list.loadMore();
  const reset = list.load(true);
  pending[2].slot.resolve({ items: [{ id: 'b' }], totalCount: 40 });
  await reset;

  assert.equal(list.loadingMore.value, false);

  const nextMore = list.loadMore();
  assert.equal(pending.length, 4, '重置后触底必须真的发起请求');
  pending[3].slot.resolve({ items: [{ id: 'c' }], totalCount: 40 });
  await nextMore;
  pending[1].slot.resolve({ items: [{ id: 'stale' }], totalCount: 40 });
  await staleMore;

  assert.deepEqual(list.items.value, [{ id: 'b' }, { id: 'c' }]);
});

test('迟到请求的失败不覆盖已展示的新结果', async () => {
  const { list, pending } = controlledList(loadUsePagedList());

  const first = list.load(true);
  const second = list.load(true);

  pending[1].slot.resolve({ items: [{ id: 'ok' }], totalCount: 1 });
  await second;
  pending[0].slot.reject(new Error('network down'));
  await first;

  assert.equal(list.state.value, 'ready');
  assert.deepEqual(list.items.value, [{ id: 'ok' }]);
});

test('页面刷新失败只进入错误态，不再把拒绝抛给没有接收的调用方', async () => {
  const { list, pending } = controlledList(loadUsePagedList());

  const quiet = list.loadQuiet(true);
  pending[0].slot.reject(new Error('401'));
  await quiet;

  assert.equal(list.state.value, 'error');
  assert.equal(list.errorText.value, '401');
});

test('beginLoad 失败后错误态仍在，进程里没有未处理拒绝', async () => {
  const { list, pending } = controlledList(loadUsePagedList());

  list.beginLoad(true);
  pending[0].slot.reject(new Error('offline'));
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(list.state.value, 'error');
  assert.equal(list.errorText.value, 'offline');
});

test('页面不再用 void 直接调用会拒绝的 load', () => {
  const pages = vueFiles(path.join(project, 'src/pages'));
  const bad = [];
  for (const file of pages) {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, index) => {
      const fireAndForget = /void [^\n]*\.load\(/.test(line) && !line.includes('loadMore') && !line.includes('.catch');
      const rawLoad = /\.load\((true|false|reset)\)/.test(line);
      if (fireAndForget || rawLoad) {
        bad.push(`${path.relative(project, file)}:${index + 1}`);
      }
    });
  }
  assert.deepEqual(bad, []);
});

function vueFiles(dir) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...vueFiles(full));
    else if (entry.name.endsWith('.vue')) found.push(full);
  }
  return found;
}

test('当前请求失败仍进入错误态并向调用方抛出', async () => {
  const { list, pending } = controlledList(loadUsePagedList());

  const load = list.load(true);
  pending[0].slot.reject(new Error('401'));
  await assert.rejects(load, /401/);

  assert.equal(list.state.value, 'error');
  assert.equal(list.errorText.value, '401');
});
