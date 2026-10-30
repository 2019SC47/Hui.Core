import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function loadTs(relPath) {
  const fullPath = path.join(__dirname, relPath)
  const source = fs.readFileSync(fullPath, 'utf8')
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const loaded = { exports: {} }
  new Function('exports', 'module', transpiled)(loaded.exports, loaded)
  return loaded.exports
}

console.log('>>> [H5] 运行 Poll 草稿校验与 Chat AI 契约测试...')

const {
  POLL_MAX_OPTIONS,
  POLL_MIN_OPTIONS,
  POLL_TITLE_MAX_LENGTH,
  POLL_OPTION_MAX_LENGTH,
  createEmptyPollDraft,
  validatePollDraft,
  toCreatePollInput
} = loadTs('../src/utils/poll.ts')

// 1. 常量校验
assert.equal(POLL_MIN_OPTIONS, 2, '投票最少选项必须为 2')
assert.equal(POLL_MAX_OPTIONS, 10, '移动端投票最多选项收敛为 10')
assert.equal(POLL_TITLE_MAX_LENGTH, 300, '标题上限 300 字')
assert.equal(POLL_OPTION_MAX_LENGTH, 500, '单选项上限 500 字')

// 2. 空草稿初始化
const empty = createEmptyPollDraft()
assert.equal(empty.title, '')
assert.equal(empty.choiceMode, 'single')
assert.equal(empty.minChoices, 1)
assert.equal(empty.maxChoices, 1)
assert.equal(empty.allowChange, false)
assert.equal(empty.options.length, 2)
assert.equal(validatePollDraft(empty), '请填写投票标题')
console.log('[PASS] 空投票草稿与初始状态正常')

// 3. 标题边界
const longTitleDraft = { ...empty, title: 'a'.repeat(301), options: ['A', 'B'] }
assert.equal(validatePollDraft(longTitleDraft), '投票标题最多 300 个字符')

// 4. 说明边界
const longDescDraft = { ...empty, title: '有效标题', description: 'x'.repeat(2001), options: ['A', 'B'] }
assert.equal(validatePollDraft(longDescDraft), '投票说明最多 2000 个字符')

// 5. 选项数量边界
const oneOptionDraft = { ...empty, title: '有效标题', options: ['A', '  '] }
assert.equal(validatePollDraft(oneOptionDraft), '投票至少需要 2 个选项')

const elevenOptions = Array.from({ length: 11 }, (_, i) => `Option ${i + 1}`)
const tooManyOptionsDraft = { ...empty, title: '有效标题', options: elevenOptions }
assert.equal(validatePollDraft(tooManyOptionsDraft), '投票最多 10 个选项')

const longOptionDraft = { ...empty, title: '有效标题', options: ['A', 'x'.repeat(501)] }
assert.equal(validatePollDraft(longOptionDraft), '单个选项最多 500 个字符')
console.log('[PASS] 投票选项数量与字符长度约束校验通过')

// 6. 多选模式边界
const invalidMinChoices = {
  ...empty,
  title: '有效标题',
  choiceMode: 'multiple',
  minChoices: 0,
  maxChoices: 2,
  options: ['A', 'B', 'C']
}
assert.equal(validatePollDraft(invalidMinChoices), '最少选择数不能小于 1')

const minExceedsMax = {
  ...empty,
  title: '有效标题',
  choiceMode: 'multiple',
  minChoices: 3,
  maxChoices: 2,
  options: ['A', 'B', 'C']
}
assert.equal(validatePollDraft(minExceedsMax), '最多选择数不能小于最少选择数')

const maxExceedsTotal = {
  ...empty,
  title: '有效标题',
  choiceMode: 'multiple',
  minChoices: 1,
  maxChoices: 4,
  options: ['A', 'B', 'C']
}
assert.equal(validatePollDraft(maxExceedsTotal), '最多选择数不能超过选项数')

const validMultiple = {
  ...empty,
  title: '技术选型投票',
  choiceMode: 'multiple',
  minChoices: 1,
  maxChoices: 2,
  options: ['Vue 3', 'React', 'Angular']
}
assert.equal(validatePollDraft(validMultiple), null, '合法多选应通过校验')
console.log('[PASS] 多选模式范围与上下限校验通过')

// 7. toCreatePollInput 转换契约
const payload = toCreatePollInput(validMultiple)
assert.equal(payload.title, '技术选型投票')
assert.equal(payload.description, null, '空说明必须序列化为 null')
assert.equal(payload.choiceMode, 'multiple')
assert.equal(payload.minChoices, 1)
assert.equal(payload.maxChoices, 2)
assert.equal(payload.resultPolicy, 'always')
assert.deepEqual(payload.options, [{ text: 'Vue 3' }, { text: 'React' }, { text: 'Angular' }])

// 8. 源码核对：ChatDetailView 中的 AI 状态与重连防护
const chatDetailSource = fs.readFileSync(path.join(__dirname, '../src/views/ChatDetailView.vue'), 'utf8')
assert.match(chatDetailSource, /aiState\.value\s*=\s*await chatApi\.getAiState/, 'Chat 必须加载会话 AI 状态')
assert.match(chatDetailSource, /retryAiReply/, 'Chat 必须提供 AI 失败重试动作')
assert.match(chatDetailSource, /useChatHub/, 'Chat 必须集成 useChatHub composable')
console.log('[PASS] ChatDetailView 中 AI 状态、重连与失败重试接线审查通过')

console.log('>>> [H5] 所有单测断言 100% 通过！')
