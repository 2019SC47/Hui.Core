#!/usr/bin/env node
/**
 * 跨客户端 API 路由一致性关口：新增未登记缺口即非零退出。
 * 已登记缺口必须是 Core 侧确实没有端点、且已在 agents交流 里定向 CoreAgent 的事项，
 * Core 补齐后本脚本会反向报错，提醒删除登记，避免白名单长期腐烂。
 * 用法：node outputs/route-parity-gate.mjs
 */
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))

// 已登记缺口：等待 CoreAgent 结论，前端不自造路径、不做静默降级
const registered = {
  AdminWeb: [
    '/api/v1/admin/blog/comments/${id}/status',
    '/api/v1/admin/erp/budget-commitments/${id}/adjust',
  ],
}

const output = execFileSync(process.execPath, [path.join(here, 'route-parity-audit.mjs'), '--json'], { encoding: 'utf8' })
const report = JSON.parse(output)

let failed = false
for (const [client, item] of Object.entries(report)) {
  const allow = registered[client] ?? []
  const unexpected = item.missing.filter((p) => !allow.includes(p))
  const stale = allow.filter((p) => !item.missing.includes(p))
  if (unexpected.length) {
    failed = true
    console.error(`${client}: 出现未登记的 Core 路由缺口 -> ${unexpected.join(', ')}`)
  }
  if (stale.length) {
    failed = true
    console.error(`${client}: 登记已过时，Core 已提供端点，请删除登记 -> ${stale.join(', ')}`)
  }
  if (!unexpected.length && !stale.length) {
    console.log(`${client}: 已核对 ${item.total} 条，缺口 ${item.missing.length} 条均为已登记项`)
  }
}

if (!failed) console.log('PASS 跨客户端路由一致性')
else process.exit(1)
