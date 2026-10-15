const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../src/views/content/feedback/transitions.ts'), 'utf8')
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText
const loaded = { exports: {} }
new Function('exports', 'module', code)(loaded.exports, loaded)
const {
  feedbackStatusOptions,
  feedbackRejectNeedsPublicMessage,
  feedbackStatusLabel,
  feedbackProductLabel
} = loaded.exports

assert.deepEqual(feedbackStatusOptions('pending'), ['pending', 'confirmed', 'in_progress', 'rejected'])
assert.deepEqual(feedbackStatusOptions('confirmed'), ['confirmed', 'in_progress', 'resolved', 'rejected'])
assert.deepEqual(feedbackStatusOptions('in_progress'), ['in_progress', 'resolved', 'closed', 'rejected'])
assert.deepEqual(feedbackStatusOptions('resolved'), ['resolved', 'closed', 'in_progress'])
assert.deepEqual(feedbackStatusOptions('rejected'), ['rejected', 'pending'])
assert.deepEqual(feedbackStatusOptions('closed'), ['closed'])
assert.deepEqual(feedbackStatusOptions('unknown'), [])
assert.equal(feedbackRejectNeedsPublicMessage('rejected'), true)
assert.equal(feedbackRejectNeedsPublicMessage('confirmed'), false)
assert.equal(feedbackStatusLabel('in_progress'), '处理中')
assert.equal(feedbackProductLabel('core_api'), '平台接口')
console.log('PASS feedback transitions')
