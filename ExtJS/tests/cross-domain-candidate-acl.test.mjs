import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const viewRoot = path.join(root, 'hui/app/view')
const seedRoot = path.join(root, '../Core/sql/seed')

console.log('>>> [ExtJS] 运行跨域候选调用与 Core 授权登记核对...')

// 登记表：页面 -> 它调用的 admin/system 端点段 -> 失败时的表现级别。
// visible = 把 Core 原文写进控件；silent = 只静默降级，根因待 Core 授权口径统一，不在前端堆兼容。
const registry = new Map([
  ['erp/master/Project.js', ['employees', 'silent']],
  ['erp/master/Warehouse.js', ['employees', 'silent']],
  ['erp/purchase/Request.js', ['departments', 'visible']],
  ['oa/Assets.js', ['employees', 'silent']],
  ['oa/Certificates.js', ['employees', 'silent']],
  ['oa/OfficialDocuments.js', ['employees', 'silent']],
  ['oa/Seals.js', ['employees', 'silent']],
  ['oa/VehicleRequests.js', ['employees', 'silent']],
  ['workflow/Routes.js', ['orgs', 'visible']]
])

function scanViews(dir) {
  const found = []
  for (const entry of fs.readdirSync(path.join(viewRoot, dir), { recursive: true })) {
    const file = String(entry).replace(/\\/g, '/')
    if (!file.endsWith('.js')) {
      continue
    }
    const source = fs.readFileSync(path.join(viewRoot, dir, file), 'utf8')
    const segments = [...new Set([...source.matchAll(/'admin\/system\/([a-z-]+)/g)].map((m) => m[1]))]

    for (const segment of segments) {
      found.push({ key: `${dir}/${file}`, segment, source })
    }
  }

  return found
}

const found = ['erp', 'oa', 'workflow'].flatMap(scanViews)
const foundKeys = found.map((item) => `${item.key}#${item.segment}`).sort()
const registryKeys = [...registry].map(([file, [segment]]) => `${file}#${segment}`).sort()

assert.deepEqual(foundKeys, registryKeys, '跨域 admin/system 调用清单漂移，新增调用必须先登记并说明授权归属')

for (const { key, segment, source } of found) {
  const [, level] = registry.get(key)

  // 没有失败分支就是未处理的 Promise 拒绝：候选静默为空，页面上看不出请求失败过
  assert.match(
    source,
    /\},\s*(function\s*\(|failed\()/,
    `${key} 调 ${segment} 缺少失败分支，403 会变成未处理拒绝`
  )

  if (level === 'visible') {
    assert.match(source, /candidateEmptyText\(|\.setEmptyText\(/, `${key} 登记为 visible，但失败原因没有写进控件`)
  }
}

const seedText = fs.readdirSync(seedRoot).filter((f) => f.endsWith('.sql')).map((f) => fs.readFileSync(path.join(seedRoot, f), 'utf8')).join('\n')
const hasGrant = (role, code) => seedText.includes(`('${role}', '${code}')`)

// 业务角色能进这些页
for (const code of ['oa.asset', 'oa.certificate', 'oa.seal', 'oa.vehicle', 'oa.official-document', 'erp.purchase.request', 'workflow.application.view']) {
  assert.ok(hasGrant('PLATFORM_OPS', code), `业务菜单授权变动需同步本用例：${code}`)
}

// 而候选端点要求的读权限仍只给平台管理员，所以上面这些页对 PLATFORM_OPS 必然 403。
// Core 若给业务角色补齐只读（或改提供本域候选端点），这三条变红，提示登记表可以收口。
for (const code of ['system.employee', 'system.department', 'system.org']) {
  assert.ok(!hasGrant('PLATFORM_OPS', code), `PLATFORM_OPS 已获 ${code}，跨域候选不再 403，请回收前端的静默降级并更新登记表`)
}

console.log(`[PASS] 跨域候选调用 ${found.length} 处已登记，失败分支齐全，授权差额按 Core 现状锁定`)
