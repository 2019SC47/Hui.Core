const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../src/views/content/literature/governance.ts'), 'utf8')
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText
const loaded = { exports: {} }
new Function('exports', 'module', code)(loaded.exports, loaded)
const { literatureGovernanceAction, literatureStatusLabel } = loaded.exports

assert.deepEqual(literatureGovernanceAction(1), { toStatus: 2, label: '下架' })
assert.deepEqual(literatureGovernanceAction(2), { toStatus: 1, label: '恢复发布' })
assert.equal(literatureGovernanceAction(0), null)
assert.equal(literatureStatusLabel(0), '草稿')
assert.equal(literatureStatusLabel(9), '—')
console.log('PASS literature governance actions')
