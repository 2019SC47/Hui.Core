import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function loadTs(relPath) {
  const source = fs.readFileSync(path.join(__dirname, relPath), 'utf8')
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const loaded = { exports: {} }
  new Function('exports', 'module', transpiled)(loaded.exports, loaded)
  return loaded.exports
}

console.log('>>> [Electron AT04] 聊天断线补拉：游标推进、空洞判定与时间线合并...')

const {
  SYNC_LIMIT,
  SYNC_MAX_ROUNDS,
  maxChangeSequence,
  hasSequenceGap,
  advanceCursor,
  mergeMessages,
  shouldContinueSync
} = loadTs('../src/utils/chatSync.ts')

const apiSource = fs.readFileSync(path.join(__dirname, '../src/api/modules/chat.ts'), 'utf8')
const storeSource = fs.readFileSync(path.join(__dirname, '../src/stores/chat.ts'), 'utf8')

assert.equal(SYNC_LIMIT, 100, 'limit 上限必须为 100')
assert.equal(SYNC_MAX_ROUNDS, 10, '翻页上限必须为 10')

const msg = (id, sequence, changeSequence, messageType = 'text') => ({
  id,
  sessionId: 's1',
  senderId: 'u1',
  senderName: null,
  senderAvatar: null,
  messageType,
  content: messageType === 'recalled' ? null : id,
  fileUrl: null,
  replyMessageId: null,
  createdAt: '2026-01-01T00:00:00Z',
  sequence,
  changeSequence
})

// 1. 游标取最大 changeSequence，而不是末条：撤回会把旧那条改写抬高
const timeline = [msg('a', 1, 5), msg('b', 2, 9), msg('c', 3, 2)]
assert.equal(maxChangeSequence(timeline), 9, '游标必须取最大 changeSequence 而非末条')
assert.equal(maxChangeSequence([]), 0, '空时间线游标为 0')

// 2. 空洞判定：cursor 为 0 不判空洞，防止第一条推送就补拉整段历史
assert.equal(hasSequenceGap(0, msg('x', 10, 10)), false, 'cursor 为 0 时不得判空洞')
assert.equal(hasSequenceGap(9, msg('y', 11, 10)), false, '连续变更不算空洞')
assert.equal(hasSequenceGap(9, msg('z', 12, 11)), true, '跳号必须判为空洞')

// 3. 游标只前进：服务端原样回游标时兜底
assert.equal(
  advanceCursor(9, { items: [], nextSequence: 3, nextChangeSequence: 9, hasMore: false }),
  9,
  '游标不得回退'
)
assert.equal(
  advanceCursor(9, { items: [], nextSequence: 20, nextChangeSequence: 12, hasMore: false }),
  20,
  '游标取 cursor / nextChangeSequence / nextSequence 三者最大'
)

// 4. 合并：同 id 就地覆盖（撤回换新状态），新 id 入列，按 sequence 升序
const existing = [msg('a', 1, 5), msg('b', 2, 9)]
const incoming = [msg('b', 2, 12, 'recalled'), msg('c', 3, 13)]
const merged = mergeMessages(existing, incoming)
assert.equal(merged.length, 3, '新 id 必须入列且不重复')
assert.equal(merged.map((m) => m.id).join(','), 'a,b,c', '时间线必须按 sequence 升序')
assert.equal(merged[1].messageType, 'recalled', '同 id 必须就地覆盖为撤回后的状态')
assert.equal(merged[1].changeSequence, 12, '覆盖后 changeSequence 取补拉版本')
assert.equal(mergeMessages(existing, []), existing, '无补拉结果时原样返回')

// 5. 翻页判定：有剩余且游标确实前进才继续，否则死循环
assert.equal(
  shouldContinueSync(9, 20, { items: [], nextSequence: 20, nextChangeSequence: 20, hasMore: true }),
  true,
  '有剩余且前进必须继续翻页'
)
assert.equal(
  shouldContinueSync(9, 9, { items: [], nextSequence: 9, nextChangeSequence: 9, hasMore: true }),
  false,
  '游标未前进必须停止，避免死循环'
)

// 6. 源码接线：api 定义 syncMessages 且只传 afterChangeSequence
assert.match(apiSource, /export async function syncMessages\(\s*sessionId: string,\s*afterChangeSequence: number,\s*limit: number,\s*\): Promise<ChatMessageSyncResult>/, 'api 必须定义 syncMessages 契约')
assert.match(apiSource, /params: \{ afterChangeSequence, limit \}/, '补拉只能传 afterChangeSequence，不能混用 sequence 游标')
// 7. 源码接线：重连、休眠恢复与实时跳号都要触发补拉
assert.match(storeSource, /void this\.syncActiveMessages\(\);/, '重连/跳号必须触发补拉')
assert.match(storeSource, /const result = await chatApi\.syncMessages\(sessionId, cursor, SYNC_LIMIT\)/, '补拉按页拉齐')
assert.match(storeSource, /this\.syncCursor\[sessionId\] = maxChangeSequence\(this\.messages\[sessionId\] \?\? \[\]\)/, '打开会话必须初始化补拉游标')

console.log('[PASS] Electron 断线补拉游标、空洞判定、合并与源码接线断言全部通过')
console.log('>>> [Electron AT04] 专项断言 100% 全部通过！')
