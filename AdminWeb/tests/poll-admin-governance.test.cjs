const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')

const root = path.join(__dirname, '..')
const governanceSource = fs.readFileSync(path.join(root, 'src/views/community/poll/governance.ts'), 'utf8')
const apiSource = fs.readFileSync(path.join(root, 'src/api/poll-admin.ts'), 'utf8')
const pageSource = fs.readFileSync(path.join(root, 'src/views/community/poll/index.vue'), 'utf8')
const pollConstants = fs.readFileSync(
  path.join(root, '../Core/modules/Poll/Hui.Core.Poll.Domain.Shared/PollConstants.cs'),
  'utf8'
)

function loadTs(source) {
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const loaded = { exports: {} }
  new Function('exports', 'module', code)(loaded.exports, loaded)
  return loaded.exports
}

/** 从 Core 常量类里取某个 class 块的 all const string 值 */
function coreConstants(className, nextClassName) {
  const start = pollConstants.indexOf(`class ${className}`)
  assert.ok(start > 0, `Core 缺少 ${className}`)
  const rest = pollConstants.slice(start)
  const end = nextClassName ? rest.indexOf(`class ${nextClassName}`) : -1
  const block = end > 0 ? rest.slice(0, end) : rest
  return [...block.matchAll(/public const string \w+ = "([^"]+)";/g)].map(m => m[1])
}

const governance = loadTs(governanceSource)
const {
  POLL_STATUS,
  POLL_CHOICE_MODE,
  POLL_RESULT_POLICY,
  POLL_AUDIT_ACTION,
  POLL_BINDING_TARGET,
  pollStatusText,
  pollStatusTag,
  canClosePoll,
  canRecountPoll,
  isValidGovernanceReason,
  normalizeGovernanceReason
} = governance

// 1. 状态字典必须完整镜像 Core PollStatuses
const coreStatuses = coreConstants('PollStatuses', 'PollChoiceModes')
assert.ok(coreStatuses.length >= 4, `Core 状态数量 ${coreStatuses.length}`)
for (const status of coreStatuses) {
  assert.ok(POLL_STATUS[status], `状态 ${status} 必须有管理端文案`)
  assert.notEqual(pollStatusText(status), status, `状态 ${status} 必须渲染中文`)
}
assert.equal(pollStatusText('unknown'), 'unknown', '未知状态原样透出')
assert.equal(pollStatusText(null), '—')
assert.equal(pollStatusTag('published'), 'success')
assert.equal(pollStatusTag('unknown'), 'info')

// 2. 选择方式 / 结果策略 / 治理动作 / 绑定类型逐项覆盖
for (const mode of coreConstants('PollChoiceModes', 'PollAnonymousModes')) {
  assert.ok(POLL_CHOICE_MODE[mode], `选择方式 ${mode} 必须有文案`)
}
for (const policy of coreConstants('PollResultPolicies', 'PollVoterPolicies')) {
  assert.ok(POLL_RESULT_POLICY[policy], `结果策略 ${policy} 必须有文案`)
}
const coreActions = coreConstants('PollGovernanceActions', 'PollBindingTargetTypes')
for (const action of coreActions) {
  assert.ok(POLL_AUDIT_ACTION[action], `治理动作 ${action} 必须有文案`)
}
assert.ok(coreActions.includes('recount'), 'Core 已提供 recount 动作')
for (const targetType of coreConstants('PollBindingTargetTypes', 'PollLimits')) {
  assert.ok(POLL_BINDING_TARGET[targetType], `绑定类型 ${targetType} 必须有文案`)
}

// 3. 关闭守卫：只有 published 可关闭（对齐 PollAdminService.CloseAsync）
assert.equal(canClosePoll('published'), true)
assert.equal(canClosePoll('draft'), false)
assert.equal(canClosePoll('closed'), false)
assert.equal(canClosePoll('cancelled'), false)

// 4. 重新计数守卫：草稿没有选票，不提供入口
assert.equal(canRecountPoll('published'), true)
assert.equal(canRecountPoll('closed'), true)
assert.equal(canRecountPoll('cancelled'), true)
assert.equal(canRecountPoll('draft'), false)

// 5. 原因校验：Core 是 [Required, StringLength(500)]
assert.equal(isValidGovernanceReason(''), false)
assert.equal(isValidGovernanceReason('   '), false)
assert.equal(isValidGovernanceReason(null), false)
assert.equal(isValidGovernanceReason('计数对账'), true)
assert.equal(isValidGovernanceReason('x'.repeat(500)), true)
assert.equal(isValidGovernanceReason('x'.repeat(501)), false)
assert.equal(normalizeGovernanceReason('  对账  '), '对账')

// 6. API 走 v2 绝对路径（AdminWeb 默认 baseURL 是 /api/v1）
assert.ok(apiSource.includes("const BASE = '/api/v2/admin/polls'"), '使用 v2 投票治理前缀')
assert.ok(apiSource.includes('baseURL: \'\''), 'v2 请求必须清空 baseURL')
assert.ok(apiSource.includes('/close`'), '关闭端点存在')
assert.ok(apiSource.includes('/recount`'), '重新计数端点存在')
assert.ok(!apiSource.includes('invalidate-ballot'), '选票作废端点未接入（Core 缺选票列表）')

// 7. 页面接线
assert.ok(pageSource.includes('canClosePoll(row.status)'), '关闭按钮受守卫约束')
assert.ok(pageSource.includes('canRecountPoll(row.status)'), '重新计数按钮受守卫约束')
assert.ok(pageSource.includes('expectedRevision: target.value.revision'), '关闭必须带版本号防并发')
assert.ok(pageSource.includes('isValidGovernanceReason'), '提交前校验原因')

console.log('PASS poll admin governance contract tests')
