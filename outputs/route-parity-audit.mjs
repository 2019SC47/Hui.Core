#!/usr/bin/env node
/**
 * 客户端 API 路由与 Core 控制器路由模板比对。
 * 构建与字符串断言都测不出 404：客户端写了 Core 不存在的路径，只有真点下去才暴露。
 * 用法：node outputs/route-parity-audit.mjs [--clients H5,Electron]
 * 结果按客户端分组输出未匹配路径，需逐条回码核对后再处置，不把本脚本输出当结论。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// 每端拼接规则：base 前缀 + 字面量形态，与各自 http/request 封装保持一致
const clients = {
  H5: { dir: 'H5/src', base: '/api/v1' },
  Web: { dir: 'Web/src', base: '/api/v1' },
  Electron: { dir: 'Electron/src', base: '/api/v1' },
  AdminWeb: { dir: 'AdminWeb/src', base: '/api/v1' },
  UniApp: { dir: 'UniApp/src', base: '' },
  UniAppWork: { dir: 'UniAppWork/src', base: '' },
  BigScreen: { dir: 'BigScreen/src', base: '' },
  PartnerPortal: { dir: 'PartnerPortal/src', base: '' },
  // ExtJS 的 URL 相对 window.AppConfig.auth.baseUrl 书写且不带前导斜杠，只从请求入口的 url: 取值
  ExtJS: { dir: 'ExtJS/hui/app', base: '/api/v1', loose: true },
  // WPF 直接在字符串里写 api/v1 且不带前导斜杠，占位符用 {name} 替换
  Wpf: { dir: 'Wpf/Hui.Wpf', base: '/api/v1', loose: true, ext: ['cs'] },
}

const argClients = (() => {
  const i = process.argv.indexOf('--clients')
  return i > -1 ? process.argv[i + 1].split(',') : Object.keys(clients)
})()

/** 统一成小写、参数段用 {} 占位、去查询串、无尾斜杠 */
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
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'obj' || entry.name === 'bin' || entry.name === '.git') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

// 1. Core 侧：按行扫描，Route 可能是 [Authorize, ApiController, Route("...")] 组合里的一项
const coreRoutes = new Set()
for (const file of walk(path.join(root, 'Core'), []).filter((f) => f.endsWith('.cs') && /[\\/]Controllers[\\/]/.test(f))) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
  let classRoute = ''
  for (const line of lines) {
    const routeMatch = line.match(/Route\("([^"]+)"\)/)
    if (routeMatch && /\bclass\s+\w+/.test(line)) {
      classRoute = routeMatch[1]
      continue
    }
    if (routeMatch) {
      // 单独一行的 [Route("...")]，下一行的 class 继承它
      classRoute = routeMatch[1]
      continue
    }
    const method = line.match(/\[(HttpGet|HttpPost|HttpPut|HttpPatch|HttpDelete)(?:\("([^"]*)"\))?[^\]]*\]/)
    if (!method || !classRoute) continue
    const methodRoute = (method[2] || '').replace(/^\//, '')
    const full = [classRoute.replace(/^\//, ''), methodRoute].filter(Boolean).join('/')
    if (!full.startsWith('api/')) continue
    coreRoutes.add(normalize('/' + full))
  }
}

/** 精确段匹配，{} 段匹配任意单段 */
function matches(template, actual) {
  const t = template.split('/').filter(Boolean)
  const a = actual.split('/').filter(Boolean)
  if (t.length !== a.length) return false
  return t.every((segment, index) => segment === '{}' || segment === a[index])
}

function existsInCore(p) {
  const target = normalize(p)
  if (!target) return true
  const hit = [...coreRoutes].some((template) => matches(template, target))
  if (hit) return true

  const segments = target.split('/').filter(Boolean)
  const prefixOf = (template) => {
    const t = template.split('/').filter(Boolean)
    return t.length > segments.length && t.slice(0, segments.length).every((segment, index) => segment === '{}' || segment === segments[index])
  }
  // 拼接前缀常量：本身不是端点，但要能覆盖至少两条真实路由
  if ([...coreRoutes].filter(prefixOf).length >= 2) return true
  // 末段是变量动词（如 requests/{id}/${action}），父路径存在即视为动态拼接
  if (segments.at(-1) === '{}') {
    const parent = '/' + segments.slice(0, -1).join('/')
    if ([...coreRoutes].some((template) => template === parent || template.startsWith(parent + '/'))) return true
  }
  return false
}

// 2. 客户端侧：抓取 API 字面量与模板串
const literalPattern = /[`'"]((?:\/api\/v\d+|\/v\d|\/admin|\/auth|\/erp|\/oa|\/school|\/workflow|\/system)[^`'"]*)[`'"]/g

/** API 定义文件里连版本号都可能省略；其他文件只认明确带 /api/vN 或 /vN 的字面量，避免把前端路由当接口 */
function isApiFile(file) {
  return /[\\/]api[\\/]/.test(file) || /[\\/](config[\\/]index\.ts|http\.ts|request\.ts|bridge\.ts|runtime\.ts)$/.test(file)
}

/** 同文件内的 base 常量，用于展开 `${base}/xxx` 拼接 */
function collectBases(text) {
  const bases = new Map()
  for (const m of text.matchAll(/(?:const|let|var)\s+(\w+)\s*=\s*[`'"](\/api\/v\d[^`'"]*)[`'"]/g)) {
    bases.set(m[1], m[2].replace(/\/$/, ''))
  }
  return bases
}

function collectLiterals(text, bases) {
  const out = []
  for (const m of text.matchAll(/[`'"]((?:\/api\/v\d|\/v\d|\/admin|\/auth|\/erp|\/oa|\/school|\/workflow|\/system)[^`'"]*)[`'"]/g)) {
    out.push(m[1])
  }
  // `${base}/models` 这类拼装：静态展开，否则整条链都扫不到
  for (const m of text.matchAll(/[`]\$\{(\w+)\}(\/[^`]*)[`]/g)) {
    const prefix = bases.get(m[1])
    if (prefix) out.push(prefix + m[2])
  }
  return out
}

const report = {}
/**
 * ExtJS 全部请求都从 Hui.util.Api / Ext.Ajax 的 url 配置进去，只认这个入口就够：
 * 至少两段是刻意设的门槛，'grid'、'index.html' 这类单段字符串不是接口。
 * Ext.String.format 的 {0} 占位与拼接尾巴（'.../' + record.get('id')）都归一成集合路径，
 * 宁可少报也不能把存在的端点报成缺失。
 */
function collectRelativeApiUrls(text) {
  const literals = []
  for (const match of text.matchAll(/\burl\s*:\s*'([^']+)'/g)) literals.push(match[1])
  for (const match of text.matchAll(/["'](api\/v\d+\/[^"']+)["']/g)) literals.push(match[1])
  const out = []
  for (const literal of literals) {
    let raw = literal.trim().split('?')[0].replace(/\{[0-9a-zA-Z_]+\}/g, '{}')
    if (!raw || /^https?:/i.test(raw)) continue
    // 以斜杠收尾的字面量都是「前缀 + 变量段」，直接砍尾会把 classes/{id} 误报成缺失
    if (/\/$/.test(raw)) raw += '{}'
    raw = raw.replace(/^\/+/, '').replace(/\/+$/, '')
    if (!/^[a-z][a-z0-9._-]*\/[a-z0-9._{}/-]+$/.test(raw)) continue
    out.push(raw.startsWith('api/v') ? `/${raw.toLowerCase()}` : `/api/v1/${raw.toLowerCase()}`)
  }
  return out
}

for (const name of argClients) {
  const conf = clients[name]
  if (!conf) continue
  const found = new Set()
  const extensions = conf.ext || ['ts', 'vue', 'js']
  for (const file of walk(path.join(root, conf.dir), []).filter((f) => extensions.includes(f.split('.').pop()))) {
    const apiFile = isApiFile(file)
    const text = fs.readFileSync(file, 'utf8')
    if (conf.loose) {
      for (const full of collectRelativeApiUrls(text)) found.add(full)
      continue
    }
    const bases = collectBases(text)
    for (const raw0 of collectLiterals(text, bases)) {
      let raw = raw0
      // API 定义文件可省略版本号；其他文件只认明确带版本的，避免把前端路由当接口
      if (!apiFile && !raw.startsWith('/api/v') && !/^\/v\d/.test(raw)) continue
      // 模板串里带三元表达式的会被截断，跳过这类无法静态判定的写法
      if (raw.includes('${') && !raw.includes('}')) continue
      if (raw.startsWith('/api/v')) {
        // 已是完整版本路径，去掉宿主前缀差异
        raw = raw.replace(/^\/api(\/v\d+)/, '/api$1')
      } else if (/^\/v\d/.test(raw)) {
        // H5/Web/Electron 的 baseURL 是 /api，字面量自带版本号
        raw = `/api${raw}`
      } else if (conf.base) {
        // AdminWeb 的 baseURL 已含版本号，字面量从 /admin、/auth 等开始
        raw = `${conf.base}${raw}`
      } else {
        continue
      }
      if (!/^\/api\/v\d/.test(raw)) continue
      // 仅 base 前缀常量本身不是端点
      if (/^\/api\/v\d+$/.test(raw)) continue
      found.add(raw)
    }
  }

  const missing = [...found].filter((p) => !existsInCore(p)).sort()
  report[name] = { total: found.size, missing }
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report))
} else {
  for (const [name, item] of Object.entries(report)) {
    console.log(`\n### ${name}  已识别路由 ${item.total} 条，未匹配 ${item.missing.length} 条`)
    for (const p of item.missing) console.log(`  - ${p}`)
  }
  console.log(`\nCore 控制器路由模板 ${coreRoutes.size} 条`)
}
