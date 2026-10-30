import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

function load(relativePath) {
  const transpiled = ts.transpileModule(read(relativePath), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('module', 'exports', transpiled)(module, module.exports);
  return module.exports;
}

function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const { createWriteLock } = load('src/utils/write-lock.ts');

test('同一动作在途时第二次触发被忽略，锁覆盖整个请求周期', async () => {
  const lock = createWriteLock();
  const gate = deferred();
  let calls = 0;

  const first = lock.run('like', async () => {
    calls += 1;
    await gate.promise;
  });
  const second = await lock.run('like', async () => {
    calls += 1;
  });

  assert.equal(second, false, '请求未返回前的连点必须被拒绝');
  assert.equal(calls, 1, '只允许发出一次请求');

  gate.resolve();
  assert.equal(await first, true);
});

test('点赞与收藏是不同 key，一个在途不阻塞另一个', async () => {
  const lock = createWriteLock();
  const likeGate = deferred();
  const favoriteGate = deferred();
  const finished = [];

  const like = lock.run('like', async () => {
    await likeGate.promise;
    finished.push('like');
  });
  const favorite = lock.run('favorite', async () => {
    await favoriteGate.promise;
    finished.push('favorite');
  });

  favoriteGate.resolve();
  likeGate.resolve();
  assert.deepEqual(await Promise.all([like, favorite]), [true, true]);
  assert.deepEqual(finished.sort(), ['favorite', 'like']);
});

test('请求失败也释放锁，弱网后可以重试', async () => {
  const lock = createWriteLock();

  await assert.rejects(
    lock.run('like', async () => {
      throw new Error('network');
    }),
    /network/,
  );

  assert.equal(await lock.run('like', async () => undefined), true, '失败后同一 key 必须可再次进入');
});

test('社区详情页的点赞/收藏全部接入在途锁', () => {
  const blog = read('src/pages/blog/detail.vue');
  const forum = read('src/pages/forum/detail.vue');
  const space = read('src/pages/space/detail.vue');

  for (const [name, source, lockName] of [
    ['blog/detail.vue', blog, 'articleActions'],
    ['forum/detail.vue', forum, 'topicActions'],
  ]) {
    assert.match(source, /import \{ createWriteLock \} from '@\/utils\/write-lock'/, `${name} 未引入在途锁`);
    assert.ok(source.includes(`const ${lockName} = createWriteLock();`), `${name} 未创建在途锁`);
    assert.match(source, new RegExp(`${lockName}\\.run\\(kind, async`), `${name} 的 toggle 未覆盖在途锁`);
  }

  assert.match(space, /import \{ createWriteLock \} from '@\/utils\/write-lock'/, 'space/detail.vue 未引入在途锁');
  assert.ok(space.includes('const postActions = createWriteLock();'), 'space/detail.vue 未创建在途锁');
  assert.match(space, /postActions\.run\('like', async/, 'space/detail.vue 点赞未覆盖在途锁');
  assert.match(space, /postActions\.run\('favorite', async/, 'space/detail.vue 收藏未覆盖在途锁');
});

test('点赞/收藏没有乐观写入，状态只在服务端返回后更新', () => {
  for (const file of ['src/pages/blog/detail.vue', 'src/pages/forum/detail.vue', 'src/pages/space/detail.vue']) {
    const source = read(file);
    assert.doesNotMatch(source, /\.(liked|favorited) = !/, `${file} 不应先翻转再请求`);
    assert.doesNotMatch(source, /\.likeCount [+-]= 1/, `${file} 不应本地自增点赞数`);
  }
});

test('评论/回复发送失败不清草稿：清空发生在写请求成功之后', () => {
  const cases = [
    ['src/pages/blog/detail.vue', 'async function submitComment', 'await addComment('],
    ['src/pages/forum/detail.vue', 'async function submitReply', 'await addReply('],
    ['src/pages/space/detail.vue', 'async function submitComment', 'await addComment('],
  ];

  for (const [file, handlerMarker, requestMarker] of cases) {
    const source = read(file);
    const handlerStart = source.indexOf(handlerMarker);
    const requestIndex = source.indexOf(requestMarker, handlerStart);
    const clearIndex = source.indexOf("draft.value = '';", requestIndex);

    assert.ok(handlerStart >= 0, `${file} 缺少发送入口`);
    assert.ok(requestIndex > handlerStart, `${file} 找不到发送请求`);
    assert.ok(clearIndex > requestIndex, `${file} 草稿必须在请求成功后清空`);
  }
});

test('翻页失败不把 finished 置真', () => {
  for (const file of ['src/composables/use-paged-list.ts', 'src/composables/use-cursor-list.ts']) {
    const source = read(file);
    assert.doesNotMatch(
      source,
      /catch \(error\) \{[\s\S]{0,160}finished\.value/,
      `${file} 失败分支不应修改 finished`,
    );
  }
});
