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

console.log('>>> [BigScreen] 运行金额/计数显示格式测试...')

const { formatMoney, formatCount } = await importTs('../src/app/format.ts')

// 1. 万元以下必须保留千分位：compact 在 zh-CN 不足一万时会退化成裸数字
assert.equal(formatMoney(9500), '9,500', '9500 必须显示为 9,500，不能是 9500')
assert.equal(formatMoney(1500), '1,500', '小额金额保留千分位')
assert.equal(formatMoney(0), '0', '零值不能变成空字符串或占位符')

// 2. 万元以上使用万单位，避免超宽数字撑破指标卡
assert.equal(formatMoney(10000), '1万', '恰好一万显示 1万')
assert.equal(formatMoney(150000), '15万', '十五万显示 15万')
assert.equal(formatMoney(1234567), '123.5万', '百万级保留一位小数')

// 3. 指标卡计数使用整数千分位
assert.equal(formatCount(0), '0')
assert.equal(formatCount(12800), '12,800', '计数必须带千分位，便于远距离读屏')
assert.equal(formatCount(999), '999', '三位以内不加分隔符')

// 4. 页面必须复用同一份规则，不得各自内联 NumberFormat
const executive = read('../src/screens/executive/ExecutiveScreen.vue')
const supplyChain = read('../src/screens/supply-chain/SupplyChainScreen.vue')
const metricCard = read('../src/components/MetricCard.vue')

for (const [label, source] of [['经营屏', executive], ['供应链屏', supplyChain]]) {
  assert.match(source, /from '@\/app\/format'/, `${label} 必须引用统一金额格式化`)
  assert.match(source, /formatMoney\(/, `${label} 金额必须走 formatMoney`)
  assert.doesNotMatch(source, /new Intl\.NumberFormat/, `${label} 不得内联 NumberFormat，避免与统一规则漂移`)
  assert.match(source, /currencyCode/, `${label} 金额仍必须带币种`)
}
assert.match(metricCard, /formatCount\(props\.value\)/, '指标卡计数必须走 formatCount')
assert.doesNotMatch(metricCard, /\{\{ value \}\}/, '指标卡不得直接渲染未格式化的数字')

console.log('[PASS] 金额万单位/千分位、计数千分位与页面复用规则通过')
