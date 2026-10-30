#!/usr/bin/env node
/**
 * Core 路由模板反向查消费方：找「Core 已交付、任何客户端都没接」的整块能力。
 * 与 route-parity-audit.mjs 方向相反，那条查前端调了不存在的接口，这条查接口做出来没人用。
 * 用法：node outputs/core-endpoint-consumers.mjs [--min-unmatched 3] [--json]
 * 输出是候选清单，不是结论：内部端点、健康检查、只有 Host 用的都要逐个回码判断。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const clientDirs = [
  { dir: 'H5/src', base: '/api/v1' },
  { dir: 'Web/src', base: '/api/v1' },
  { dir: 'Electron/src', base: '/api/v1' },
  { dir: 'AdminWeb/src', base: '/api/v1' },
  { dir: 'UniApp/src', base: '' },
  { dir: 'UniAppWork/src', base: '' },
  { dir: 'BigScreen/src', base: '' },
  { dir: 'PartnerPortal/src', base: '' },
  // ExtJS 与 WPF 的 URL 相对 /api/v1/ 书写且不带前导斜杠，按 API 文件口径宽松采集
  { dir: 'ExtJS/hui/app', base: '/api/v1', loose: true },
  { dir: 'Wpf/Hui.Wpf', base: '/api/v1', loose: true },
]

function normalize(raw) {
  return raw
    .split('?')[0]
    .replace(/\$\{[^}]*\}/g, '{}')
    .replace(/\/\{[^}:]*(?::[^}]*)?\}/g, '/{}')
    .replace(/:([A-Za-z][A-Za-z0-9]*)\b(?=\/|$)/g, '{}')
    .toLowerCase()
    .replace(/\/+/g, '/')
    .replace(/\/$/, '')
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', 'obj', 'bin', '.git', 'build'].includes(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

// 1. Core 侧：模板 + 所属控制器文件
const coreRoutes = []
for (const file of walk(path.join(root, 'Core')).filter((f) => f.endsWith('.cs') && /[\\/]Controllers[\\/]/.test(f))) {
  const controller = path.basename(file, '.cs')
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
    if (!full.startsWith('api/')) continue
    coreRoutes.push({ template: normalize('/' + full), controller, file: path.relative(root, file) })
  }
}

// 2. 客户端候选路径：同一条字面量把带版本号、裸 /vN、省略版本三种形态都登记，
// 反向找缺口时宁可漏报也不能误报（多算候选只会少报缺口）。
function candidates(literal, base) {
  const out = [`/${literal.replace(/^\/+/, '')}`]
  if (!/^\/api\/v\d/i.test(out[0])) {
    if (/^\/v\d/i.test(out[0])) out.push('/api' + out[0])
    else if (base) out.push(base.replace(/\/$/, '') + out[0])
    else out.push('/api/v1' + out[0])
  }
  return out.map(normalize)
}

const clientPaths = new Set()
function isApiFile(file) {
  return /[\\/]api[\\/]/.test(file) || /[\\/](config[\\/]index\.ts|http\.ts|request\.ts|bridge\.ts|runtime\.ts)$/.test(file)
}
for (const conf of clientDirs) {
  for (const file of walk(path.join(root, conf.dir)).filter((f) => /\.(ts|vue|js|cs)$/.test(f))) {
    const text = fs.readFileSync(file, 'utf8')
    const literals = []
    // API 定义文件里连版本号都可能省略；其他文件只认明确带版本或已知域前缀的，避免把前端路由当接口
    const scoped = conf.loose || isApiFile(file)
      ? /[`'"]((?:\/api\/v\d|\/v\d|\/?[a-z][a-z0-9-]*(?:\/[a-z0-9-]+)+)[^`'"]*)[`'"]/g
      : /[`'"]((?:\/api\/v\d|\/v\d|\/admin|\/auth|\/erp|\/oa|\/school|\/workflow|\/system)[^`'"]*)[`'"]/g
    for (const m of text.matchAll(scoped)) literals.push(m[1])
    for (const m of text.matchAll(/[`]\$\{(\w+)\}(\/[^`]*)[`]/g)) {
      const baseVar = text.match(new RegExp(`(?:const|let|var)\\s+${m[1]}\\s*=\\s*[\`'"]([^'"\`]+)[\`'"]`))
      if (baseVar) literals.push(baseVar[1] + m[2])
    }
    for (const literal of literals) for (const candidate of candidates(literal, conf.base)) clientPaths.add(candidate)
  }
}

function isConsumed(template) {
  const t = template.split('/').filter(Boolean)
  for (const candidate of clientPaths) {
    const c = candidate.split('/').filter(Boolean)
    if (c.length === t.length && t.every((segment, i) => segment === '{}' || c[i] === '{}' || segment === c[i])) return true
    // 客户端只写到父路径再拼动词（如 requests/${id}/${action}）时，前缀命中也算消费
    if (c.length < t.length && t.slice(0, c.length).every((segment, i) => segment === '{}' || c[i] === '{}' || segment === c[i])) {
      if (c.length >= 3 && c.every((segment) => segment !== '{}')) return true
    }
  }
  return false
}

const byController = new Map()
for (const route of coreRoutes) {
  const entry = byController.get(route.controller) || { file: route.file, total: 0, unmatched: [] }
  entry.total += 1
  if (!isConsumed(route.template)) entry.unmatched.push(route.template)
  byController.set(route.controller, entry)
}

const minUnmatched = Number(process.argv.includes('--min-unmatched') ? process.argv[process.argv.indexOf('--min-unmatched') + 1] : 3)
const gaps = [...byController.entries()]
  .filter(([, entry]) => entry.unmatched.length >= minUnmatched)
  .sort((a, b) => b[1].unmatched.length - a[1].unmatched.length)

if (process.argv.includes('--json')) {
  process.stdout.write(JSON.stringify(gaps.map(([controller, entry]) => ({ controller, file: entry.file, total: entry.total, unmatched: entry.unmatched })), null, 2))
} else {
  console.log(`Core 模板 ${coreRoutes.length} 条，客户端候选路径 ${clientPaths.size} 条`)
  for (const [controller, entry] of gaps) {
    const ratio = `${entry.total - entry.unmatched.length}/${entry.total}`
    console.log(`\n[${controller}] 已消费 ${ratio}  ${entry.file}`)
    for (const template of entry.unmatched) console.log(`  - ${template}`)
  }
  console.log(`\n候选控制器 ${gaps.length} 个（未消费 >= ${minUnmatched} 条）。逐条回码判断后再处置。`)
}
