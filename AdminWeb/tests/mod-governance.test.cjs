const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../src/views/content/mod/governance.ts'), 'utf8')
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText
const loaded = { exports: {} }
new Function('exports', 'module', code)(loaded.exports, loaded)
const {
  modStatusOptions,
  modStatusLabel,
  modGovernanceAction,
  modAuditActionLabel
} = loaded.exports

// 1. 状态标签
assert.equal(modStatusLabel(0), '草稿')
assert.equal(modStatusLabel(1), '正常运营')
assert.equal(modStatusLabel(2), '已下架/隐藏')
assert.equal(modStatusLabel(99), '—')

// 2. 治理动作流转守卫（严禁直接发布草稿，只有已发布↔下架）
assert.deepEqual(modGovernanceAction(1), { toStatus: 2, label: '下架' })
assert.deepEqual(modGovernanceAction(2), { toStatus: 1, label: '恢复上架' })
assert.equal(modGovernanceAction(0), null)

// 3. 审计动作标签
assert.equal(modAuditActionLabel('hide'), '下架/隐藏')
assert.equal(modAuditActionLabel('unhide'), '恢复上架')
assert.equal(modAuditActionLabel('restore'), '恢复上架')

// 4. API 契约与端点检查
const modApiSource = fs.readFileSync(path.join(__dirname, '../src/api/mod.ts'), 'utf8')
assert.ok(modApiSource.includes('/admin/mods'), 'mod API routes to /admin/mods')
assert.ok(modApiSource.includes('/admin/mods/${id}/status'), 'status change routes to /admin/mods/:id/status')
assert.ok(modApiSource.includes('/admin/mods/${id}/versions/${versionId}/download'), 'download routes to version download endpoint')

// 5. 反馈管理端撤销公开端点与 DTO 检查
const feedbackApiSource = fs.readFileSync(path.join(__dirname, '../src/api/feedback.ts'), 'utf8')
assert.ok(feedbackApiSource.includes('/admin/feedback/${id}/unpublish'), 'admin unpublish routes to /admin/feedback/:id/unpublish')
assert.ok(feedbackApiSource.includes('isPublic: boolean'), 'FeedbackListItem includes isPublic')
assert.ok(feedbackApiSource.includes('voteCount: number'), 'FeedbackListItem includes voteCount')

console.log('PASS mod governance and feedback admin unpublish tests')
