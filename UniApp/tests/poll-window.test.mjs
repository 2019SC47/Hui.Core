import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uniAppRoot = path.resolve(__dirname, '..');

function loadTsModule(relativePath) {
  const filePath = path.join(uniAppRoot, relativePath);
  let source = fs.readFileSync(filePath, 'utf8');
  source = source.replace(/import\s+[^;]+from\s+['"][^'"]+['"];?/g, '');
  source = source.replace(/export\s+type\s+[^;]+;/g, '');

  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;

  const loaded = { exports: {} };
  const fn = new Function('exports', 'module', transpiled);
  fn(loaded.exports, loaded);
  return loaded.exports;
}

console.log('>>> [UniApp] 运行投票窗口时间态测试...');

const { resolvePollWindow, pollResultHint } = loadTsModule('src/utils/poll.ts');
const cardSource = fs.readFileSync(path.join(uniAppRoot, 'src/components/poll-card/poll-card.vue'), 'utf8');

const at = (iso) => new Date(iso).getTime();
const win = (status, startsAt, endsAt) => ({ status, startsAt, endsAt });

// 1. 非 published 一律不开放
assert.deepEqual(resolvePollWindow(win('draft', null, null), at('2026-10-17T12:00:00Z')), { opened: false, notStarted: false });
assert.deepEqual(resolvePollWindow(win('closed', null, null), at('2026-10-17T12:00:00Z')), { opened: false, notStarted: false });
assert.deepEqual(resolvePollWindow(win('cancelled', null, null), at('2026-10-17T12:00:00Z')), { opened: false, notStarted: false });

// 2. 未到开始时间与窗口内
assert.deepEqual(
  resolvePollWindow(win('published', '2026-10-17T13:00:00Z', '2026-10-17T14:00:00Z'), at('2026-10-17T12:00:00Z')),
  { opened: false, notStarted: true },
);
assert.deepEqual(
  resolvePollWindow(win('published', '2026-10-17T11:00:00Z', '2026-10-17T14:00:00Z'), at('2026-10-17T12:00:00Z')),
  { opened: true, notStarted: false },
);

// 3. 跨截止时间必须切换——旧实现读 Date.now() 不会重建
assert.equal(
  resolvePollWindow(win('published', '2026-10-17T11:00:00Z', '2026-10-17T14:00:00Z'), at('2026-10-17T13:59:59Z')).opened,
  true,
  '截止前一秒仍可投',
);
assert.equal(
  resolvePollWindow(win('published', '2026-10-17T11:00:00Z', '2026-10-17T14:00:00Z'), at('2026-10-17T14:00:01Z')).opened,
  false,
  '截止后一秒必须关闭',
);

// 4. 无时间限制与非法时间串
assert.deepEqual(resolvePollWindow(win('published', null, null), at('2026-10-17T12:00:00Z')), { opened: true, notStarted: false });
assert.deepEqual(resolvePollWindow(win('published', 'oops', 'oops'), at('2026-10-17T12:00:00Z')), { opened: true, notStarted: false });

// 5. 组件接线
assert.match(cardSource, /resolvePollWindow\(poll\.value, now\.value\)/, '投票卡用 now ref 计算窗口');
assert.doesNotMatch(cardSource, /const now = Date\.now\(\)/, '不在 computed 内直接读 Date.now()');
assert.match(cardSource, /now\.value = Date\.now\(\)/, '定时器推进 now');
assert.match(cardSource, /setInterval\([\s\S]{0,60}30000\)/, '定时器按 30 秒推进');
assert.match(cardSource, /onUnmounted\([\s\S]{0,80}clearInterval/, '卸载时清理定时器');

// 6. 未到开始时间要有可读提示，不能只留一个禁用按钮（与 H5 PollCard 一致）
assert.match(cardSource, /const notStarted = computed/, '组件暴露 notStarted');
assert.match(cardSource, /v-else-if="notStarted"/, '模板渲染「投票尚未开始」分支');
assert.match(cardSource, /投票尚未开始/, '提示文案存在');

// 8. 结果提示按 Core 四个 resultPolicy 精确区分
assert.equal(pollResultHint('after_end', false), '结果将在投票截止后公布');
assert.equal(pollResultHint('after_vote', false), '投票后可查看结果');
assert.equal(pollResultHint('admin_only', false), '结果仅管理员可见');
assert.equal(pollResultHint(undefined, false), '结果暂时未公布');
assert.match(cardSource, /pollResultHint\(poll\.value\?\.resultPolicy, hasVoted\.value\)/, '组件用纯函数生成提示');
assert.doesNotMatch(cardSource, /resultPolicy === 'after_end' \?/, '不再内联二元判断');

// 7. 动作区状态分支必须与 H5 对齐：已投票 → 未开始 → 已截止 → 已取消 → published 兜底
const branchOrder = ["hasVoted", "notStarted", "poll.status === 'closed'", "poll.status === 'cancelled'", "poll.status === 'published'"]
  .map((marker) => cardSource.indexOf(`v-else-if="${marker}"`));
assert.ok(branchOrder.every((index) => index > 0), '五个状态分支都存在');
assert.deepEqual([...branchOrder].sort((a, b) => a - b), branchOrder, '分支顺序与 H5 一致');
assert.match(cardSource, /投票已取消/, '取消状态有文案');
assert.equal(
  (cardSource.match(/投票已截止/g) || []).length,
  2,
  'closed 与 published 兜底都要给出「投票已截止」',
);

console.log('[PASS] UniApp 投票窗口时间态与组件接线通过');
