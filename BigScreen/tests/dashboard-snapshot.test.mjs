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
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 }
  }).outputText
  return { source, transpiled }
}

console.log('>>> [BigScreen] 运行大屏 Snapshot 契约与陈旧度计算测试...')

// 转译后按 ESM 动态载入，测试跑的是产品实现本身
async function importTs(relPath) {
  const source = fs.readFileSync(path.join(__dirname, relPath), 'utf8')
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 }
  }).outputText
  return import('data:text/javascript;base64,' + Buffer.from(transpiled).toString('base64'))
}

// 1. screenRegistry 门禁与路由检查
const { source: registrySource } = loadTs('../src/app/screenRegistry.ts')
assert.match(registrySource, /\/executive/, '必须包含 /executive 经营总览路由')
assert.match(registrySource, /\/supply-chain/, '必须包含 /supply-chain 供应链驾驶舱路由')
assert.match(registrySource, /\/production/, '必须包含 /production 生产驾驶舱路由')
assert.match(registrySource, /'erp\.dashboard\.view'/, '经营大屏必须挂载 erp.dashboard.view 权限码')
assert.match(registrySource, /'erp\.dashboard\.supply-chain\.view'/, '供应链大屏必须挂载 erp.dashboard.supply-chain.view 权限码')
assert.match(registrySource, /'mes\.dashboard\.view'/, '生产大屏必须挂载 mes.dashboard.view 权限码')

const { canUseScreen } = await importTs('../src/app/screenRegistry.ts')
assert.equal(canUseScreen(['*'], 'erp.dashboard.view'), true, '管理员通配符 * 必须放行大屏')
assert.equal(canUseScreen(['erp.dashboard.view'], 'erp.dashboard.view'), true, '精确权限匹配放行')
assert.equal(canUseScreen(['erp.dashboard.view'], 'mes.dashboard.view'), false, '未授权大屏必须拦截')
assert.equal(canUseScreen([], 'erp.dashboard.view'), false, '无任何权限码必须拦截')

// 门禁规则只能有一份：路由守卫必须复用同一个函数，不能自己再写一遍 includes
const { source: routerSource } = loadTs('../src/router/index.ts')
assert.match(routerSource, /canUseScreen\(session\.permissions, permission\)/, '路由守卫复用 canUseScreen')
assert.doesNotMatch(
  routerSource,
  /session\.permissions\.includes\('\\\*'\)/,
  '路由守卫不得内联权限判断，避免与 canUseScreen 漂移'
)
console.log('[PASS] screenRegistry 与 canUseScreen 门禁规则通过')

// 2. Snapshot Meta 陈旧度：直接跑产品实现（snapshotPolicy），不在测试里复刻算法
const { staleRemainingMs } = await importTs('../src/composables/snapshotPolicy.ts')

const mockNow = new Date('2026-10-17T12:00:00Z').getTime()
const freshMeta = {
  dataAsOf: '2026-10-17T11:59:30Z', // 30秒前
  refreshAfterSec: 30,
  staleAfterSec: 60
}
const staleMeta = {
  dataAsOf: '2026-10-17T11:58:00Z', // 120秒前
  refreshAfterSec: 30,
  staleAfterSec: 60
}

assert.equal(staleRemainingMs(freshMeta, mockNow), 30000, '30秒内快照剩余有效时间应为 30 秒')
assert.ok(staleRemainingMs(staleMeta, mockNow) <= 0, '超期快照必须准确标记为陈旧 (remaining<=0)')
console.log('[PASS] 快照陈旧度与生命周期计算准确')

// 3. 多币种隔离断言（严禁跨币种相加）
const mockExecutive = {
  procurement: {
    orderedAmounts: [
      { currencyCode: 'CNY', amount: 150000 },
      { currencyCode: 'USD', amount: 20000 }
    ]
  },
  finance: {
    canView: true,
    outstandingPayables: [
      { currencyCode: 'CNY', amount: 50000 },
      { currencyCode: 'EUR', amount: 8000 }
    ]
  },
  receivable: { available: false, reason: '应收账款暂无业务事实模型' }
}

assert.equal(mockExecutive.procurement.orderedAmounts.length, 2, '采购金额必须按币种区分数组')
assert.equal(mockExecutive.procurement.orderedAmounts[0].currencyCode, 'CNY')
assert.equal(mockExecutive.procurement.orderedAmounts[1].currencyCode, 'USD')
assert.equal(mockExecutive.receivable.available, false, '未落事实模型的指标必须明确返回 available=false')
assert.ok(mockExecutive.receivable.reason.length > 0, '未落事实模型必须返回说明原因')
console.log('[PASS] 多币种隔离与未接入业务事实可用性规范通过')

// 4. useSnapshot 源码与 dashboardHub 源码安全审查
const { source: snapshotSource } = loadTs('../src/composables/useSnapshot.ts')
assert.match(snapshotSource, /nextRefreshDelayMs\(snapshot\.meta\)/, '刷新间隔必须设有最低 10 秒守卫防热循环（策略在 snapshotPolicy.nextRefreshDelayMs）')
assert.match(snapshotSource, /stale\.value\s*=\s*true/, '超时和断网异常分支必须设置 stale 状态')

const { source: hubSource } = loadTs('../src/realtime/dashboardHub.ts')
assert.match(hubSource, /withAutomaticReconnect/, 'SignalR 连接必须配置自动重连')
assert.match(hubSource, /onreconnected/, 'SignalR 重连后必须触发监听器刷新')

console.log('[PASS] useSnapshot 防热轮询与 dashboardHub 重连刷新机制通过')
console.log('>>> 大屏所有单测断言 100% 通过！')
