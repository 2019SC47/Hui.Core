import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('>>> [UniApp] 运行写操作失败提示回归测试...');

/**
 * UniApp 的 utils/request.ts 只 reject、不弹任何提示。
 * 页面若只有 try/finally 没有 catch，用户点了按钮会完全没反应。
 * 这里锁住已修的三个文件，防止后续改成静默失败。
 */
const guarded = [
  {
    file: 'src/components/poll-card/poll-card.vue',
    labels: ['投票失败'],
  },
  {
    file: 'src/pages/circle/editor.vue',
    labels: ['图片上传失败', '保存失败'],
  },
  {
    file: 'src/pages/circle/detail.vue',
    labels: ['加入圈子失败', '退出圈子失败', '角色调整失败', '移出成员失败', '通过申请失败', '驳回申请失败'],
  },
];

for (const { file, labels } of guarded) {
  const source = read(file);
  assert.match(
    source,
    /import\s*\{[^}]*toastError[^}]*\}\s*from\s*'@\/utils\/ui'/,
    `${file} 必须引入 toastError`,
  );
  for (const label of labels) {
    assert.ok(source.includes(label), `${file} 缺少「${label}」兜底文案`);
  }
}

// 每个兜底都必须真的挂在 catch 分支上，而不是只留一句文案
const detailSource = read('src/pages/circle/detail.vue');
const catchBlocks = detailSource.match(/\} catch \(error\) \{/g) || [];
assert.ok(catchBlocks.length >= 5, `circle/detail.vue 至少有 5 个 catch（实际 ${catchBlocks.length}）`);

const pollSource = read('src/components/poll-card/poll-card.vue');
assert.match(pollSource, /\} catch \(error\) \{[\s\S]{0,200}toastError\(error, '投票失败/, '投票失败必须走 catch + toastError');

// 小程序里 hideLoading 与 toast 共用提示层：有 showLoading 的地方，提示要等 loading 关掉之后再弹
const editorSource = read('src/pages/circle/editor.vue');
const loadingCount = (editorSource.match(/uni\.showLoading\(/g) || []).length;
const afterFinallyToasts = (editorSource.match(/\}\s*\n\s*if \(failure\) \{/g) || []).length;
assert.ok(loadingCount >= 2, '圈子编辑页有两处 showLoading');
assert.equal(afterFinallyToasts, loadingCount, '两处失败提示都必须排在 finally 的 hideLoading 之后');

console.log('[PASS] UniApp 写操作失败提示回归通过');
