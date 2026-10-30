#!/usr/bin/env node
/**
 * AT13 目标版本切换：把 Core 的 v2 面与每个客户端实际调用的版本对齐登记。
 * 验收要求是「登记所有实际消费者并一起切换，无法证明消费者已切换时不宣告 v2 完成」，
 * 所以这里只回答两个问题：每条 v2 能力谁在调、调的是 v1 还是 v2。
 * 输出是登记表，不是改造指令：同一能力存在 v1/v2 双份实现时，切换时机由 Core 决定。
 * 用法：node outputs/v2-consumer-registry.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const clients = [
  { name: 'H5', dir: 'H5/src', base: '/api/v1' },
  { name: 'Web', dir: 'Web/src', base: '/api/v1' },
  { name: 'Electron', dir: 'Electron/src', base: '/api/v1' },
  { name: 'AdminWeb', dir: 'AdminWeb/src', base: '/api/v1' },
  { name: 'UniApp', dir: 'UniApp/src', base: '' },
  { name: 'UniAppWork', dir: 'UniAppWork/src', base: '' },
  { name: 'BigScreen', dir: 'BigScreen/src', base: '' },
  { name: 'PartnerPortal', dir: 'PartnerPortal/src', base: '' },
  { name: 'ExtJS', dir: 'ExtJS/hui/app', base: '/api/v1' },
  { name: 'Wpf', dir: 'Wpf/Hui.Wpf', base: '/api/v1' },
]

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (['node_modules', 'dist', 'obj', 'bin', '.git', 'build'].includes(entry.name)) continue
    if (entry.isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

function normalize(raw) {
  return raw
    .split('?')[0]
    .replace(/\$\{[^}]*\}/g, '{}')
    .replace(/\/\{[^}:]*(?::[^}]*)?\}/g, '/{}')
    .replace(/:([A-Za-z][A-Za-z0-9]*)\b(?=\/|$)/g, '{}')
    .replace(/(-|_)?\{0\}/g, '/{}')
    .toLowerCase()
    .replace(/\/+/g, '/')
    .replace(/\/$/, '')
}

/** 去掉版本号后的能力键：/api/v1/feed/home 与 /api/v2/feed/home 是同一能力 */
function capability(template) {
  return template.replace(/^\/api\/v\d+/, '')
}

// 1. Core：v2 能力面 + 同名能力的其他版本
const coreByCapability = new Map()
for (const file of walk(path.join(root, 'Core')).filter((f) => f.endsWith('.cs') && /[\\/]Controllers[\\/]/.test(f))) {
  let classRoute = ''
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const routeMatch = line.match(/Route\("([^"]+)"\)/)
    if (routeMatch) {
      classRoute = routeMatch[1]
      continue
    }
    const method = line.match(/\[(HttpGet|HttpPost|HttpPut|HttpPatch|HttpDelete)(?:\("([^"]*)"\))?[^\]]*\]/)
    if (!method || !classRoute) continue
    const full = [classRoute.replace(/^\//, ''), (method[2] || '').replace(/^\//, '')].filter(Boolean).join('/')
    if (!full.startsWith('api/v')) continue
    const template = normalize('/' + full)
    const version = template.split('/')[2]
    const key = capability(template)
    const entry = coreByCapability.get(key) || { versions: new Set(), hasV2: false, templates: [] }
    entry.versions.add(version)
    if (version === 'v2') entry.hasV2 = true
    entry.templates.push(template)
    coreByCapability.set(key, entry)
  }
}

// 2. 客户端调用面
const clientCalls = new Map()
for (const conf of clients) {
  const per = new Map()
  for (const file of walk(path.join(root, conf.dir)).filter((f) => /\.(ts|vue|js|cs)$/.test(f))) {
    const text = fs.readFileSync(file, 'utf8')
    const scoped = conf.dir.startsWith('ExtJS') || conf.dir.startsWith('Wpf')
      ? /[`'"]((?:api\/v\d|\/api\/v\d|admin|auth|erp|oa|school|workflow|system)[^`'"]*)[`'"]/g
      : /[`'"]((?:\/api\/v\d|\/v\d)[^`'"]*)[`'"]/g
    const literals = []
    for (const m of text.matchAll(scoped)) literals.push(m[1])
    // `${BASE}/${id}/close` 这类同文件 base 常量拼装：不展开就会把已有消费者的治理端点登记成零消费者
    for (const m of text.matchAll(/[`]\$\{(\w+)\}(\/[^`]*)[`]/g)) {
      const baseVar = text.match(new RegExp(`(?:const|let|var)\\s+${m[1]}\\s*=\\s*[\`'"]([^'"\`]+)[\`'"]`))
      if (baseVar) literals.push(baseVar[1] + m[2])
    }
    for (const literal of literals) {
      // 版本号位置必须统一：H5/Web/Electron 的 baseURL 含 /api，字面量写成 /v2/feed，要补回 /api 再取版本段
      const bare = literal.replace(/^\/+/, '')
      let raw
      if (/^v\d\//.test(bare)) raw = `/api/${bare}`
      else if (/^api\/v\d\//.test(bare)) raw = `/${bare}`
      else raw = `/api/v1/${bare}`
      const template = normalize(raw)
      const version = template.split('/')[2]
      if (!/^v\d$/.test(version || '')) continue
      const key = capability(template)
      const current = per.get(key) || new Set()
      current.add(version)
      per.set(key, current)
    }
  }
  clientCalls.set(conf.name, per)
}

// 3. 登记：只列 Core 已有 v2 的能力
const rows = []
for (const [key, core] of [...coreByCapability.entries()].sort()) {
  if (!core.hasV2) continue
  const consumers = []
  for (const conf of clients) {
    const versions = clientCalls.get(conf.name).get(key)
    if (versions) consumers.push(`${conf.name}:${[...versions].sort().join('+')}`)
  }
  rows.push({ key, coreVersions: [...core.versions].sort().join('/'), consumers })
}

console.log(`Core v2 能力面 ${rows.length} 条（按去版本后的能力键归并）\n`)
for (const row of rows) {
  const mixed = row.consumers.filter((c) => c.includes('+')).length
  console.log(`${row.key.padEnd(46)} Core[${row.coreVersions}]  消费者 ${row.consumers.length ? row.consumers.join(', ') : '（无）'}${mixed ? '  <含同端双版本>' : ''}`)
}
const orphan = rows.filter((r) => !r.consumers.length)
const double = rows.filter((r) => r.consumers.some((c) => c.includes('+')))
console.log(`\n汇总：零消费者 ${orphan.length} 条；同一客户端对同一能力双版本混调 ${double.length} 条`)
for (const row of double) console.log(`  双版本：${row.key} -> ${row.consumers.join(', ')}`)
