import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const read = (rel) => fs.readFileSync(path.join(__dirname, rel), 'utf8')

async function importTs(rel) {
  const transpiled = ts.transpileModule(read(rel), {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 }
  }).outputText
  return import('data:text/javascript;base64,' + Buffer.from(transpiled).toString('base64'))
}

console.log('>>> [BigScreen] 运行快照竞态、401 过期与看板失败态测试...')

// 1. 时间戳守卫：迟到的旧快照不得覆盖已展示的新数据（真实实现）
const { isOlderSnapshot, formatDataAsOf } = await importTs('../src/composables/snapshotPolicy.ts')
const meta = (dataAsOf) => ({ dataAsOf, refreshAfterSec: 30, staleAfterSec: 60 })

assert.equal(isOlderSnapshot(meta('2026-10-22T13:00:00Z'), meta('2026-10-22T13:00:30Z')), true, '更旧的 dataAsOf 必须拒绝')
assert.equal(isOlderSnapshot(meta('2026-10-22T13:00:30Z'), meta('2026-10-22T13:00:30Z')), false, '同一时刻允许写入：业务无变化时 dataAsOf 不会推进')
assert.equal(isOlderSnapshot(meta('2026-10-22T13:01:00Z'), meta('2026-10-22T13:00:30Z')), false, '更新的快照必须写入')
assert.equal(isOlderSnapshot(meta('2026-10-22T13:00:00Z'), null), false, '首屏无当前数据时不得拦截')
assert.equal(isOlderSnapshot(meta('not-a-date'), meta('2026-10-22T13:00:30Z')), true, '时间不可解析的新快照不得顶掉有效数据')
assert.equal(isOlderSnapshot(meta('2026-10-22T13:00:00Z'), meta('bad-date')), false, '当前时间不可解析时放行，避免画面永久停格')

// 1.1 数据时间必须按快照声明的时区展示，非法时区回退本地且不抛错
assert.ok(formatDataAsOf('2026-10-22T13:00:00Z', 'UTC').includes('13:00:00'), 'UTC 时区不得被浏览器本地时区改写')
assert.ok(formatDataAsOf('2026-10-22T13:00:00Z', 'Asia/Shanghai').includes('21:00:00'), '必须按声明的 IANA 时区换算')
assert.equal(formatDataAsOf('not-a-date', 'UTC'), '', '不可解析的时间不得显示 Invalid Date')
assert.equal(formatDataAsOf(null, 'UTC'), '', '无数据时间时不渲染')
assert.doesNotThrow(() => formatDataAsOf('2026-10-22T13:00:00Z', 'Not/AZone'), '非法时区必须回退本地时区')

// 2. useSnapshot 接线：先判定后写入；拒绝分支按已展示数据算陈旧并继续轮询
const snapshot = read('../src/composables/useSnapshot.ts')
const guardAt = snapshot.indexOf('isOlderSnapshot(snapshot.meta, current.meta)')
const writeAt = snapshot.indexOf('data.value = snapshot')

assert.ok(guardAt > 0, 'useSnapshot 必须调用时间戳守卫')
assert.ok(writeAt > guardAt, '守卫必须位于 data.value 写入之前')
assert.match(snapshot, /updateStaleState\(current\)/, '拒绝旧快照时按已展示数据重算陈旧，不能用旧 meta')
assert.ok(
  (snapshot.match(/nextRefreshDelayMs\(snapshot\.meta\)/g) ?? []).length >= 2,
  '被拒绝的旧快照仍要按服务端节奏安排下一次轮询'
)
assert.doesNotMatch(snapshot, /setInterval/, '快照轮询不得改用 setInterval，卸载后不能残留句柄')
assert.match(snapshot, /unsubscribeRealtime\?\.\(\)/, '页面卸载必须退订实时通知')

// 3. dashboardHub：自动重连进行中不得再次 start，避免 start 尝试叠加与状态误置
const hub = read('../src/realtime/dashboardHub.ts')

assert.match(hub, /HubConnectionState\.Reconnecting/, '重连中必须提前返回')
assert.match(hub, /listeners\.size === 0/, '没有订阅者时不得继续安排重连')
assert.match(hub, /window\.clearTimeout\(retryTimer\)/, '停止通道时必须清理重连定时器')

// 4. 401：刷新后仍 401 也必须回登录页，并让登录页有明确提示
const http = read('../src/api/http.ts')

assert.match(http, /async function refreshAccessToken/, '无感续期集中到单一函数')
assert.ok((http.match(/redirectToLogin\(\)/g) ?? []).length >= 2, '刷新失败与刷新后仍 401 都必须回登录页')
assert.match(http, /登录已过期，请重新登录/, '401 必须有明确提示')
assert.match(http, /reason=expired/, '登录页需要收到过期原因')

const login = read('../src/views/LoginView.vue')
assert.match(login, /route\.query\.reason === 'expired'/, '登录页必须消费过期原因')
assert.match(login, /登录已过期/, '登录页必须展示过期提示')

// 5. 失败语义：断网 / 无权限 / 服务端错误不能被当成「暂无数据」
assert.match(http, /网络连接中断/, '断网必须有独立提示并声明自动重试')
assert.match(http, /无权限查看该数据/, '403 必须显示无权限，而不是空数据')
assert.match(http, /服务暂时不可用/, '5xx 必须提示将自动重试')
assert.match(http, /envelope\.msg \|\| '数据读取失败'/, '业务失败但无 msg 时必须有可读兜底，不能是空提示')

// 6. 看板头部：失败时不得仍显示「数据正常」
const shell = read('../src/components/ScreenShell.vue')
assert.match(shell, /error\?: string/, 'ScreenShell 必须接收错误状态')
assert.match(shell, /数据读取失败/, '失败态必须与「数据正常」区分')
assert.match(shell, /dataAsOfText/, 'dataAsOf 格式化必须收敛到 computed，不随秒级时钟重排 Intl')

const executive = read('../src/screens/executive/ExecutiveScreen.vue')
const supplyChain = read('../src/screens/supply-chain/SupplyChainScreen.vue')

for (const [label, source] of [['经营屏', executive], ['供应链屏', supplyChain]]) {
  assert.match(source, /:error="error"/, `${label} 必须把错误态传给外壳`)
  assert.match(
    source,
    /v-else-if="error && !data"[\s\S]{0,200}kind="error"[\s\S]{0,80}@retry="refresh"/,
    `${label} 首次失败必须显示错误态并提供重试`
  )
  assert.match(source, /v-if="stale" class="stale-banner"/, `${label} 有缓存时失败必须提示数据陈旧`)
  assert.match(source, /:timezone="data\?\.meta\.timezone"/, `${label} 必须把快照声明的时区交给外壳`)
}
assert.match(shell, /formatDataAsOf\(props\.dataAsOf, props\.timezone\)/, '数据时间必须消费 meta.timezone')
assert.match(shell, /数据截至 \{\{ dataAsOfText \}\}/, '数据时间标签必须保留')
assert.match(shell, /v-if="timezone"/, '时区非空时必须标注，避免与本地时钟混淆')

// 7. 失败重试由 useSnapshot 负责，间隔固定 15 秒，不需要页面自己再挂定时器
const policy = read('../src/composables/snapshotPolicy.ts')
assert.match(policy, /SNAPSHOT_RETRY_DELAY_MS = 15000/, '失败重试间隔固定 15 秒')
assert.match(snapshot, /SNAPSHOT_RETRY_DELAY_MS/, '失败分支必须使用统一重试间隔')

console.log('[PASS] 快照竞态守卫、401 过期回登录、失败语义与看板失败态通过')
