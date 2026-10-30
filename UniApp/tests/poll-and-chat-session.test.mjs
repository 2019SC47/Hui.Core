import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function loadTs(relPath) {
  const source = fs.readFileSync(path.join(__dirname, relPath), 'utf8')
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const loaded = { exports: {} }
  new Function('exports', 'module', code)(loaded.exports, loaded)
  return loaded.exports
}

const {
  POLL_MAX_OPTIONS,
  POLL_MIN_OPTIONS,
  POLL_TITLE_MAX_LENGTH,
  POLL_OPTION_MAX_LENGTH,
  createEmptyPollDraft,
  validatePollDraft,
  toCreatePollInput
} = loadTs('../src/utils/poll.ts')

assert.equal(POLL_MIN_OPTIONS, 2)
assert.equal(POLL_MAX_OPTIONS, 10)
assert.equal(POLL_TITLE_MAX_LENGTH, 300)
assert.equal(POLL_OPTION_MAX_LENGTH, 500)

const empty = createEmptyPollDraft()
assert.equal(validatePollDraft(empty), '请填写投票标题')
assert.equal(validatePollDraft({ ...empty, title: 'a'.repeat(301), options: ['A', 'B'] }), '投票标题最多 300 个字符')
assert.equal(validatePollDraft({ ...empty, title: '有效标题', description: 'x'.repeat(2001), options: ['A', 'B'] }), '投票说明最多 2000 个字符')
assert.equal(validatePollDraft({ ...empty, title: '有效标题', options: ['A'] }), '投票至少需要 2 个选项')
assert.equal(
  validatePollDraft({ ...empty, title: '有效标题', options: Array.from({ length: 11 }, (_, i) => `选项${i}`) }),
  '投票最多 10 个选项'
)
assert.equal(validatePollDraft({ ...empty, title: '有效标题', options: ['A', 'x'.repeat(501)] }), '单个选项最多 500 个字符')
assert.equal(
  validatePollDraft({ ...empty, title: '有效标题', choiceMode: 'multiple', minChoices: 3, maxChoices: 2, options: ['A', 'B', 'C'] }),
  '最多选择数不能小于最少选择数'
)

const valid = {
  ...empty,
  title: ' 技术选型 ',
  description: '  ',
  choiceMode: 'multiple',
  minChoices: 1,
  maxChoices: 2,
  options: [' Vue ', 'React', ' ']
}
assert.equal(validatePollDraft(valid), null)
const payload = toCreatePollInput(valid)
assert.equal(payload.title, '技术选型')
assert.equal(payload.description, null)
assert.equal(payload.minChoices, 1)
assert.equal(payload.maxChoices, 2)
assert.deepEqual(payload.options, [{ text: 'Vue' }, { text: 'React' }])
const single = toCreatePollInput({ ...valid, choiceMode: 'single', minChoices: 2, maxChoices: 2 })
assert.equal(single.minChoices, 1)
assert.equal(single.maxChoices, 1)

const forum = fs.readFileSync(path.join(__dirname, '../src/pages/forum/post.vue'), 'utf8')
const space = fs.readFileSync(path.join(__dirname, '../src/pages/space/post.vue'), 'utf8')
assert.match(forum, /主题已发布，投票创建失败/)
assert.match(space, /动态已发布，投票创建失败/)

const detail = fs.readFileSync(path.join(__dirname, '../src/pages/chat/detail.vue'), 'utf8')
assert.match(detail, /let aiLoadSeq = 0/)
assert.match(detail, /if \(seq !== aiLoadSeq \|\| owner !== userId\.value\) return/)
assert.match(detail, /onHide\(\(\) => \{\s*void hub\.stop\(\)/)
assert.match(detail, /void backfill\(\)/)
assert.match(detail, /retryAiReply/)
assert.match(detail, /aiOwnerId !== userId\.value/)

const token = fs.readFileSync(path.join(__dirname, '../src/utils/token.ts'), 'utf8')
assert.match(token, /previousUserId|userId, ''\) !== tokens\.userId/)
assert.match(token, /function clearSession[\s\S]*bumpSessionGeneration/)

console.log('PASS UniApp poll contract, bind failure keeps the post, and chat account races')
