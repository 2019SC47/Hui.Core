import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function loadTsModule(relativePath) {
  const source = fs.readFileSync(path.join(__dirname, relativePath), 'utf8')
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const url = 'data:text/javascript;base64,' + Buffer.from(transpiled).toString('base64')
  return { url, source }
}

console.log('>>> [BigScreen] 运行快照时效策略（真实实现）测试...')

const policy = loadTsModule('../src/composables/snapshotPolicy.ts')
const { staleRemainingMs, nextRefreshDelayMs, SNAPSHOT_RETRY_DELAY_MS, SNAPSHOT_MIN_REFRESH_SEC, SNAPSHOT_REALTIME_MERGE_MS } =
  await import(policy.url)
const composable = fs.readFileSync(path.join(__dirname, '../src/composables/useSnapshot.ts'), 'utf8')

const now = new Date('2026-10-17T12:00:00Z').getTime()
const meta = (dataAsOf, refreshAfterSec, staleAfterSec) => ({ dataAsOf, refreshAfterSec, staleAfterSec })

// 1. 新鲜快照：剩余时间按 stale 与 refresh 的较大值算
assert.equal(staleRemainingMs(meta('2026-10-17T11:59:30Z', 30, 60), now), 30000, '30 秒前、阈值 60 秒 → 还剩 30 秒')

// 2. 陈旧阈值取较大值：staleAfterSec 比 refreshAfterSec 小时不能被更小的值提前判陈旧
assert.equal(
  staleRemainingMs(meta('2026-10-17T11:59:50Z', 60, 10), now),
  50000,
  'refresh 60 秒 / stale 10 秒时按 60 秒算，避免下一次轮询前就报陈旧'
)

// 3. 超期快照必须为负数（调用方据此标记 stale）
assert.ok(staleRemainingMs(meta('2026-10-17T11:58:00Z', 30, 60), now) < 0, '120 秒前、阈值 60 秒 → 已陈旧')

// 4. 时间无法解析：按已陈旧处理，不能当新鲜数据展示
assert.equal(staleRemainingMs(meta('not-a-date', 30, 60), now), 0, '非法 dataAsOf → 0（已陈旧）')

// 5. 轮询间隔带下限保护
assert.equal(nextRefreshDelayMs(meta('2026-10-17T11:59:30Z', 0, 60)), SNAPSHOT_MIN_REFRESH_SEC * 1000, '0 秒被抬到下限')
assert.equal(nextRefreshDelayMs(meta('2026-10-17T11:59:30Z', 30, 60)), 30000, '正常配置原样返回')
assert.equal(SNAPSHOT_RETRY_DELAY_MS, 15000, '失败重试 15 秒')
assert.equal(SNAPSHOT_REALTIME_MERGE_MS, 120, '实时通知合并窗口 120ms')

// 6. 产品代码必须真的用这套策略，而不是测试里另写一份
assert.match(composable, /staleRemainingMs\(snapshot\.meta, Date\.now\(\)\)/, 'useSnapshot 用 staleRemainingMs 判定陈旧')
assert.match(composable, /nextRefreshDelayMs\(snapshot\.meta\)/, 'useSnapshot 用 nextRefreshDelayMs 排轮询')
assert.doesNotMatch(composable, /Math\.max\(snapshot\.meta\.refreshAfterSec, 10\)/, '不再在页面里内联轮询下限')
assert.doesNotMatch(composable, /new Date\(snapshot\.meta\.dataAsOf\)\.getTime\(\)/, '不再在页面里内联时间解析')
assert.match(composable, /SNAPSHOT_REALTIME_MERGE_MS/, '合并窗口用常量')

console.log('[PASS] 快照时效策略（真实实现）与组件接线通过')
