/**
 * AdminWeb 与 Core 路由契约一致性回归。
 * 构建与类型检查发现不了 404：客户端写了 Core 不存在的路径，只有运营真点下去才暴露。
 * 新增未登记缺口即失败；已登记缺口须先在 agents交流 里由 CoreAgent 给出结论才能变更。
 */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const auditScript = path.join(__dirname, '../../outputs/route-parity-audit.mjs')
const output = execFileSync(process.execPath, [auditScript, '--clients', 'AdminWeb', '--json'], { encoding: 'utf8' })
const result = JSON.parse(output).AdminWeb

// 已登记缺口：Core 侧尚无对应端点，等 CoreAgent 结论，前端不自造路径
const knownGaps = [
  '/api/v1/admin/blog/comments/${id}/status',
  '/api/v1/admin/erp/budget-commitments/${id}/adjust',
]

const unexpected = result.missing.filter((item) => !knownGaps.includes(item))
assert.deepEqual(unexpected, [], `出现未登记的 AdminWeb 路由缺口：${unexpected.join(', ')}`)

const stale = knownGaps.filter((item) => !result.missing.includes(item))
assert.deepEqual(stale, [], `以下缺口已在 Core 补齐，请同步删除登记：${stale.join(', ')}`)

assert.ok(result.total > 400, `识别到的路由数量异常，疑似扫描失效：${result.total}`)

// 旧任务契约模块已删除（路径与字段都与 Core 不符，且无调用点），不得回流
assert.equal(fs.existsSync(path.join(__dirname, '../src/api/ops.ts')), false, 'src/api/ops.ts 是失配旧契约，不应恢复')

console.log(`PASS AdminWeb route parity：已核对 ${result.total} 条，登记缺口 ${result.missing.length} 条`)
