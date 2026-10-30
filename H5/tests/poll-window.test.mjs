import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function loadTs(relPath) {
  const fullPath = path.join(__dirname, relPath)
  const source = fs.readFileSync(fullPath, 'utf8')
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const loaded = { exports: {} }
  new Function('exports', 'module', transpiled)(loaded.exports, loaded)
  return { exports: loaded.exports, source }
}

console.log('>>> [H5] 运行 Poll 投票窗口时间态测试...')

const { exports: pollUtils, source: pollUtilSource } = loadTs('../src/utils/poll.ts')
const { resolvePollWindow, pollResultHint } = pollUtils
const cardSource = fs.readFileSync(path.join(__dirname, '../src/components/PollCard.vue'), 'utf8')

const at = (iso) => new Date(iso).getTime()
const window = (status, startsAt, endsAt) => ({ status, startsAt, endsAt })

// 1. 非 published 一律不开放
assert.deepEqual(resolvePollWindow(window('draft', null, null), at('2026-10-17T12:00:00Z')), { opened: false, notStarted: false })
assert.deepEqual(resolvePollWindow(window('closed', null, null), at('2026-10-17T12:00:00Z')), { opened: false, notStarted: false })
assert.deepEqual(resolvePollWindow(window('cancelled', null, null), at('2026-10-17T12:00:00Z')), { opened: false, notStarted: false })

// 2. 未到开始时间：不可投，且不能误判为已截止
const notYet = resolvePollWindow(window('published', '2026-10-17T13:00:00Z', '2026-10-17T14:00:00Z'), at('2026-10-17T12:00:00Z'))
assert.deepEqual(notYet, { opened: false, notStarted: true })

// 3. 窗口内可投
const inside = resolvePollWindow(window('published', '2026-10-17T11:00:00Z', '2026-10-17T14:00:00Z'), at('2026-10-17T12:00:00Z'))
assert.deepEqual(inside, { opened: true, notStarted: false })

// 4. 跨过截止时间后必须关闭——这正是页面停留时旧实现读 Date.now() 不会重建的状态
const justBefore = resolvePollWindow(window('published', '2026-10-17T11:00:00Z', '2026-10-17T14:00:00Z'), at('2026-10-17T13:59:59Z'))
const justAfter = resolvePollWindow(window('published', '2026-10-17T11:00:00Z', '2026-10-17T14:00:00Z'), at('2026-10-17T14:00:01Z'))
assert.equal(justBefore.opened, true, '截止前一秒仍可投')
assert.equal(justAfter.opened, false, '截止后一秒必须关闭')
assert.equal(justAfter.notStarted, false, '截止后不能误报为未开始')

// 5. 无时间限制的投票常开
assert.deepEqual(resolvePollWindow(window('published', null, null), at('2026-10-17T12:00:00Z')), { opened: true, notStarted: false })

// 6. 非法时间串按无限制处理，不能因为解析失败把投票卡死
assert.deepEqual(resolvePollWindow(window('published', 'not-a-date', 'not-a-date'), at('2026-10-17T12:00:00Z')), { opened: true, notStarted: false })

// 7. 组件接线：窗口判定改走 now ref，并由定时器推进
assert.match(cardSource, /resolvePollWindow\(poll\.value, now\.value\)/, 'PollCard 用 now ref 计算窗口')
assert.doesNotMatch(cardSource, /const now = Date\.now\(\)/, '不在渲染计算里直接读 Date.now()')
assert.match(cardSource, /now\.value = Date\.now\(\)/, '定时器推进 now')
assert.match(cardSource, /setInterval\([\s\S]{0,60}30000\)/, '定时器按 30 秒推进')
assert.match(cardSource, /onBeforeUnmount\([\s\S]{0,80}clearInterval/, '卸载时清理定时器')
assert.match(pollUtilSource, /export function resolvePollWindow/, '窗口判定是可测纯函数')

// 8. 结果提示按 Core 四个 resultPolicy 精确区分，不能一律说「暂时未公布」
assert.equal(pollResultHint('after_end', false), '结果将在投票截止后公布')
assert.equal(pollResultHint('after_vote', false), '投票后可查看结果', 'after_vote 未投票时不能说暂时未公布')
assert.equal(pollResultHint('after_vote', true), '投票结果暂不可见', 'after_vote 已投票仍不可见属异常兜底')
assert.equal(pollResultHint('admin_only', false), '结果仅管理员可见', 'admin_only 永远不给看，不能说暂时')
assert.equal(pollResultHint('always', false), '结果暂时未公布', 'always 正常不会走到提示，兜底文案保留')
assert.equal(pollResultHint(undefined, false), '结果暂时未公布', '缺失策略走兜底')
assert.match(cardSource, /pollResultHint\(poll\.value\?\.resultPolicy, hasVoted\.value\)/, '组件用纯函数生成提示')
assert.doesNotMatch(cardSource, /resultPolicy === 'after_end' \?/, '不再内联二元判断')

console.log('[PASS] Poll 投票窗口时间态与组件接线通过')
