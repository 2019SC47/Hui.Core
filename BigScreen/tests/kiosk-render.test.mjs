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

console.log('>>> [BigScreen] 运行 1080P/2K/4K/超宽/竖屏缩放与 Kiosk 生命周期测试...')

const { stageScale, STAGE_WIDTH, STAGE_HEIGHT } = await importTs('../src/app/stageScale.ts')

// 1. 等比缩放：至少一个方向铺满，另一个方向留边，任何尺寸都不裁切内容
function assertFitsViewport(label, width, height) {
  const scale = stageScale(width, height)

  assert.ok(Number.isFinite(scale) && scale > 0, `${label} 缩放比例必须为正数`)
  assert.ok(STAGE_WIDTH * scale <= width + 1e-6, `${label} 放大后不得超出视口宽度`)
  assert.ok(STAGE_HEIGHT * scale <= height + 1e-6, `${label} 放大后不得超出视口高度`)

  const fillsWidth = Math.abs(STAGE_WIDTH * scale - width) < 1e-6
  const fillsHeight = Math.abs(STAGE_HEIGHT * scale - height) < 1e-6

  assert.ok(fillsWidth || fillsHeight, `${label} 必须有一个方向铺满视口，另一方向对称留边`)
}

assert.equal(stageScale(1920, 1080), 1, '1080P 原尺寸不缩放')
assert.ok(Math.abs(stageScale(2560, 1440) - 4 / 3) < 1e-9, '2K 按短边放大到 4/3')
assert.equal(stageScale(3840, 2160), 2, '4K 放大 2 倍')
assert.ok(Math.abs(stageScale(5120, 1440) - 4 / 3) < 1e-9, '32:9 超宽由高度决定比例，不横向拉变形')
assert.equal(stageScale(1080, 1920), 0.5625, '竖屏按宽度缩小，不裁切上下内容')

for (const [label, width, height] of [
  ['1080P', 1920, 1080],
  ['2K', 2560, 1440],
  ['4K', 3840, 2160],
  ['32:9 超宽', 5120, 1440],
  ['竖屏 1080×1920', 1080, 1920]
]) {
  assertFitsViewport(label, width, height)
}

// 2. ScaleBox 必须复用缩放函数并释放 resize 监听
const scaleBox = read('../src/components/ScaleBox.vue')

assert.match(scaleBox, /stageScale\(width\.value, height\.value\)/, 'ScaleBox 必须使用统一缩放函数')
assert.match(scaleBox, /removeEventListener\('resize', resize\)/, '卸载时必须移除 resize 监听')

// 3. ECharts 画布在 2K/4K 下需要更高像素密度，且卸载时释放实例与观察器
const statusChart = read('../src/components/StatusChart.vue')

assert.match(statusChart, /devicePixelRatio: Math\.max\(window\.devicePixelRatio \|\| 1, 2\)/, 'canvas 必须预留至少 2 倍像素密度')
assert.match(statusChart, /observer\?\.disconnect\(\)/, '卸载时必须断开 ResizeObserver')
assert.match(statusChart, /chart\?\.dispose\(\)/, '卸载时必须释放 ECharts 实例')
assert.match(statusChart, /v-if="!data\.length"/, '空状态数据不得只留空白画布')

// 4. 常驻定时器与订阅必须在卸载时清理，禁止 Kiosk 跑 8 小时后叠加定时器
const screenShell = read('../src/components/ScreenShell.vue')
const useSnapshot = read('../src/composables/useSnapshot.ts')
const dashboardHub = read('../src/realtime/dashboardHub.ts')

assert.match(screenShell, /clearInterval\(clockTimer\)/, '屏幕外壳时钟必须在卸载时清理')
assert.equal((screenShell.match(/new Intl\.DateTimeFormat/g) ?? []).length, 2, '时钟格式化器只建一次，不得每秒新建')

for (const timer of ['timer', 'staleTimer', 'realtimeTimer']) {
  assert.match(useSnapshot, new RegExp(`window\\.clearTimeout\\(${timer}\\)`), `快照轮询必须清理 ${timer}`)
}
assert.match(useSnapshot, /unsubscribeRealtime\?\.\(\)/, '卸载时必须退订实时通知')
assert.match(useSnapshot, /if \(disposed\) return/, '卸载后返回的请求不得再写入状态')
assert.match(dashboardHub, /listeners\.size === 0/, '没有订阅者时不得继续安排重连')
assert.match(dashboardHub, /window\.clearTimeout\(retryTimer\)/, '停止通道时必须清理重连定时器')

// 5. 空集合必须有明确文案，不能留空面板
const executive = read('../src/screens/executive/ExecutiveScreen.vue')
const supplyChain = read('../src/screens/supply-chain/SupplyChainScreen.vue')

assert.match(executive, /v-if="data\.recentEvents\.length"/, '经营事件空集合必须走空态')
assert.match(executive, /暂无业务事件/, '经营事件空态必须有文案')
assert.match(supplyChain, /v-if="data\.supplierRanking\.length"/, '供应商排行空集合必须走空态')
assert.match(supplyChain, /暂无供应商订单/, '供应商排行空态必须有文案')
assert.match(read('../src/styles/global.css'), /\.panel-empty/, '空态样式必须存在')

console.log('[PASS] 缩放比例、canvas 像素密度、定时器清理与空态提示通过')
