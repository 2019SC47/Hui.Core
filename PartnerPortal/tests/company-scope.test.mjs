import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)

function loadTs(relPath) {
  const source = fs.readFileSync(path.join(root, relPath), 'utf8')
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const loaded = { exports: {} }
  new Function('exports', 'module', 'require', transpiled)(loaded.exports, loaded, require)
  return loaded.exports
}

const { shouldDiscardCompanyResponse, isStaleCompanyError, createStaleCompanyError } = loadTs('src/api/company-scope.ts')

assert.equal(shouldDiscardCompanyResponse('A', 'B'), true)
assert.equal(shouldDiscardCompanyResponse('A', null), true)
assert.equal(shouldDiscardCompanyResponse('A', 'A'), false)
assert.equal(shouldDiscardCompanyResponse(null, 'B'), false)
assert.equal(shouldDiscardCompanyResponse(undefined, 'B'), false)
assert.equal(shouldDiscardCompanyResponse('', 'B'), false)

const stale = createStaleCompanyError()
assert.equal(isStaleCompanyError(stale), true)
assert.equal(isStaleCompanyError(new Error('加载失败')), false)

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8')
}

const http = read('src/api/http.ts')
const partner = read('src/api/partner.ts')
const auth = read('src/api/auth.ts')
const rfq = read('src/api/rfq.ts')
const workbench = read('src/views/workbench/WorkbenchView.vue')
const list = read('src/views/supplier/RfqListView.vue')
const detail = read('src/views/supplier/RfqDetailView.vue')

assert.match(http, /shouldDiscardCompanyResponse/)
assert.match(http, /skipCompanyScope/)
assert.match(http, /status === 401[\s\S]*账号或密码错误/)
assert.match(partner, /me\/companies[\s\S]*skipCompanyScope: true/)
assert.match(auth, /auth\/login[\s\S]*skipCompanyScope: true/)
assert.match(auth, /accept[\s\S]*skipCompanyScope: true/)
assert.match(workbench, /watch\(\(\) => companyStore\.currentCompanyId/)
assert.match(workbench, /isStaleCompanyError/)
assert.match(list, /isStaleCompanyError/)
assert.match(detail, /companyStore\.currentCompanyId !== companyId/)
assert.doesNotMatch(`${partner}\n${rfq}\n${auth}`, /\/admin\/|purchase-orders|goods-receipts|\/asn/)

const router = read('src/router/index.ts')
assert.match(router, /path: 'supplier\/rfqs'/)
assert.match(router, /path: 'supplier\/rfqs\/:inquiryId'/)
assert.match(router, /requiresAdmin: true/)
assert.match(router, /requiresSupplier: true/)
assert.match(router, /companyStore\.loadMyCompanies\(\)/)
assert.match(detail, /route\.params\.inquiryId/)
assert.doesNotMatch(detail, /route\.params\.id\b/)
assert.doesNotMatch(`${workbench}\n${list}`, /'\/supplier\/rfq'|`\/supplier\/rfq\/\$\{/)
assert.doesNotMatch(`${workbench}\n${detail}`, /'\/supplier\/rfq'/)
assert.match(workbench, /query: statusFilter !== 'All'/)
assert.doesNotMatch(workbench, /goToRfqList\('Quoted'\)/)

console.log('[PASS] PartnerPortal 切企业迟到响应丢弃，且未接入 PO/ASN')
