const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')

// 1. 测试 governance.ts 的评论治理逻辑
const source = fs.readFileSync(path.join(__dirname, '../src/views/content/literature/governance.ts'), 'utf8')
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText
const loaded = { exports: {} }
new Function('exports', 'module', code)(loaded.exports, loaded)
const {
  literatureCommentStatuses,
  literatureCommentStatusLabel,
  literatureCommentGovernanceAction
} = loaded.exports

assert.equal(literatureCommentStatuses.normal, 1)
assert.equal(literatureCommentStatuses.hidden, 2)

// 状态标签
assert.equal(literatureCommentStatusLabel(1), '正常')
assert.equal(literatureCommentStatusLabel(2), '已隐藏')
assert.equal(literatureCommentStatusLabel(0), '—')

// 治理动作流转：正常可隐藏违规，隐藏可恢复展示
assert.deepEqual(literatureCommentGovernanceAction(1), { toStatus: 2, label: '隐藏违规' })
assert.deepEqual(literatureCommentGovernanceAction(2), { toStatus: 1, label: '恢复展示' })
assert.equal(literatureCommentGovernanceAction(0), null)
assert.equal(literatureCommentGovernanceAction(99), null)

// 2. 测试 API 契约与路由
const apiSource = fs.readFileSync(path.join(__dirname, '../src/api/literature.ts'), 'utf8')
assert.match(
  apiSource,
  /getLiteratureCommentsApi\(params:\s*LiteratureAdminCommentQuery\):\s*Promise<PagedResult<LiteratureAdminComment>>\s*\{\s*return\s+get<PagedResult<LiteratureAdminComment>>\('\/admin\/literature\/comments'/
)
assert.match(
  apiSource,
  /changeLiteratureCommentStatusApi\(id:\s*string,\s*data:\s*ChangeLiteratureCommentStatusInput\):\s*Promise<void>\s*\{\s*return\s+post<void>\(`\/admin\/literature\/comments\/\$\{id\}\/status`/
)

// 3. 测试 LiteratureCommentDrawer.vue 抽屉与 index.vue 接线
const drawerSource = fs.readFileSync(
  path.join(__dirname, '../src/views/content/literature/components/LiteratureCommentDrawer.vue'),
  'utf8'
)
// 抽屉必须受 literature.audit 门控
assert.match(drawerSource, /v-permission="'literature\.audit'"/)
// 必须接入 changeLiteratureCommentStatusApi
assert.match(drawerSource, /changeLiteratureCommentStatusApi\(row\.id,\s*\{\s*status:\s*action\.toStatus\s*\}\)/)
// 必须有二次确认提示
assert.match(drawerSource, /ElMessageBox\.confirm/)

// 4. index.vue 必须挂载该抽屉
const indexSource = fs.readFileSync(path.join(__dirname, '../src/views/content/literature/index.vue'), 'utf8')
assert.match(indexSource, /<LiteratureCommentDrawer/)
assert.match(indexSource, /openComments/)

console.log('PASS literature comment governance actions, drawer and view wiring')
