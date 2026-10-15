const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../src/views/content/creative-asset/governance.ts'), 'utf8')
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText
const loaded = { exports: {} }
new Function('exports', 'module', code)(loaded.exports, loaded)
const {
  creativeAssetActionLabel,
  creativeAssetCategoryLabel,
  creativeAssetGovernanceAction,
  creativeAssetLicenseLabel,
  creativeAssetStatusLabel,
  creativeAssetVisibilityLabel
} = loaded.exports

// 治理动作：草稿不参与（创作者自己发布），只有已发布↔下架
assert.deepEqual(creativeAssetGovernanceAction(1), { toStatus: 2, label: '下架' })
assert.deepEqual(creativeAssetGovernanceAction(2), { toStatus: 1, label: '恢复上架' })
assert.equal(creativeAssetGovernanceAction(0), null)

assert.equal(creativeAssetStatusLabel(0), '草稿')
assert.equal(creativeAssetStatusLabel(1), '已发布')
assert.equal(creativeAssetStatusLabel(2), '已下架')
assert.equal(creativeAssetStatusLabel(9), '—')

assert.equal(creativeAssetCategoryLabel('image'), '图片')
assert.equal(creativeAssetCategoryLabel('other'), '其他')
assert.equal(creativeAssetCategoryLabel('unmapped'), 'unmapped')
assert.equal(creativeAssetCategoryLabel(null), '—')

assert.equal(creativeAssetLicenseLabel('cc_by_nc'), 'CC BY-NC')
assert.equal(creativeAssetLicenseLabel('proprietary'), '专有授权')
assert.equal(creativeAssetLicenseLabel(undefined), '—')

assert.equal(creativeAssetVisibilityLabel('private'), '私有')
assert.equal(creativeAssetVisibilityLabel('public'), '公开')

assert.equal(creativeAssetActionLabel('offline'), '下架')
assert.equal(creativeAssetActionLabel('restore'), '恢复上架')
assert.equal(creativeAssetActionLabel('unknown'), 'unknown')

console.log('PASS creative asset governance actions')
