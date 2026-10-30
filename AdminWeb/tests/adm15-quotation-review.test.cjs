const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')

function loadTs(relativePath) {
  const source = fs.readFileSync(path.join(__dirname, relativePath), 'utf8')
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const loaded = { exports: {} }
  new Function('exports', 'module', code)(loaded.exports, loaded)
  return loaded.exports
}

const { quotationSourceLabel, isPortalQuotation } = loadTs('../src/views/erp/purchase/quotationSource.ts')
assert.equal(quotationSourceLabel('portal'), '外部协作')
assert.equal(quotationSourceLabel('internal'), '内部录入')
assert.equal(quotationSourceLabel('  '), '—')
assert.equal(quotationSourceLabel(null), '—')
assert.equal(isPortalQuotation('portal'), true)
assert.equal(isPortalQuotation('internal'), false)

const literature = fs.readFileSync(path.join(__dirname, '../src/views/content/literature/index.vue'), 'utf8')
assert.equal((literature.match(/v-permission="'literature\.audit'"/g) || []).length, 2)
assert.match(literature, /下架和恢复单独授权/)

const role = fs.readFileSync(path.join(__dirname, '../src/views/system/role/index.vue'), 'utf8')
assert.match(role, /page\.children/)
assert.match(role, /action\.name/)
assert.match(role, /页面和页面下的动作分开勾选/)

const quotation = fs.readFileSync(path.join(__dirname, '../src/views/erp/purchase/Quotation.vue'), 'utf8')
const inquiry = fs.readFileSync(path.join(__dirname, '../src/views/erp/purchase/InquiryDetail.vue'), 'utf8')
for (const page of [quotation, inquiry]) {
  assert.match(page, /QuotationReviewDrawer/)
  assert.match(page, /回看/)
}
assert.match(quotation, /isPortalQuotation\(detail\.source\)/)
assert.match(quotation, /外部协作报价由供应商维护/)
assert.match(quotation, /外部协作报价由供应商提交/)

console.log('PASS ADM15 quotation review and audit split')
