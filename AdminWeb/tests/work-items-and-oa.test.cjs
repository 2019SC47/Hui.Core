const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')

const root = path.join(__dirname, '..')
const workItemApiSource = fs.readFileSync(path.join(root, 'src/api/work-items.ts'), 'utf8')
const todoViewSource = fs.readFileSync(path.join(root, 'src/views/workflow/todo/index.vue'), 'utf8')
const oaAdminApiSource = fs.readFileSync(path.join(root, 'src/api/oa-admin.ts'), 'utf8')
const assetViewSource = fs.readFileSync(path.join(root, 'src/views/oa/assets/index.vue'), 'utf8')

// 1. 提取并编译 work-items.ts 常量定义
const cleanSource = workItemApiSource.replace(/import\s+[^;]+from\s+['"][^'"]+['"];?/g, '')
const code = ts.transpileModule(cleanSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText
const loaded = { exports: {} }
new Function('exports', 'module', 'require', code)(loaded.exports, loaded, (name) => ({}))
const { WORK_ITEM_ACTION_CODES } = loaded.exports

assert.ok(WORK_ITEM_ACTION_CODES, 'WORK_ITEM_ACTION_CODES must be defined')
assert.equal(WORK_ITEM_ACTION_CODES.claim, 'workitem.claim', 'claim code matches workitem.claim')
assert.equal(WORK_ITEM_ACTION_CODES.release, 'workitem.release', 'release code matches workitem.release')
assert.equal(WORK_ITEM_ACTION_CODES.workflowTaskOpen, 'workflow.task.open', 'workflow open matches workflow.task.open')
assert.equal(WORK_ITEM_ACTION_CODES.workflowApprove, 'workflow.approve', 'workflow approve matches workflow.approve')
assert.equal(WORK_ITEM_ACTION_CODES.workflowReject, 'workflow.reject', 'workflow reject matches workflow.reject')
assert.equal(WORK_ITEM_ACTION_CODES.oaTaskComplete, 'oa.task.complete', 'oa complete matches oa.task.complete')

// 2. 待办工作项接口路径规范
assert.ok(
  workItemApiSource.includes("get<PagedResult<WorkItemItem>>('/work-items/pending'"),
  'getPendingWorkItemsApi calls GET /work-items/pending'
)
assert.ok(
  workItemApiSource.includes("post<WorkItemClaimState>(`/work-items/${id}/claim`"),
  'claimWorkItemApi calls POST /work-items/${id}/claim'
)
assert.ok(
  workItemApiSource.includes("post<WorkItemClaimState>(`/work-items/${id}/release`"),
  'releaseWorkItemApi calls POST /work-items/${id}/release'
)
assert.ok(
  workItemApiSource.includes("/oa/projects/${item.contextId}/tasks/${item.sourceItemId}/complete"),
  'completeOaWorkItemApi calls POST /oa/projects/{contextId}/tasks/{sourceItemId}/complete'
)

// 3. 幂等与并发控制参数（expectedRevision + commandId）
assert.ok(
  workItemApiSource.includes('expectedRevision: item.revision') && workItemApiSource.includes('commandId,'),
  'completeOaWorkItemApi passes commandId and expectedRevision for concurrency idempotency'
)

// 4. Todo 视图源码逻辑审查
assert.ok(
  todoViewSource.includes('claimWorkItemApi') && todoViewSource.includes('releaseWorkItemApi'),
  'todo/index.vue imports and handles claim and release APIs'
)
assert.ok(
  todoViewSource.includes('WORK_ITEM_ACTION_CODES.claim'),
  'todo/index.vue guards claim action with code matching'
)
assert.ok(
  todoViewSource.includes('canRelease'),
  'todo/index.vue checks canRelease before showing release button'
)
assert.ok(
  todoViewSource.includes("activeTab === 'todo'"),
  'todo/index.vue differentiates pending work items tab from applied/done workflow tabs'
)

// 5. OA 行政资产与借用并发控制审查
assert.ok(
  oaAdminApiSource.includes("get('/admin/oa/assets'"),
  'getAssetsApi calls GET /admin/oa/assets'
)
assert.ok(
  oaAdminApiSource.includes("post('/admin/oa/assets/save'"),
  'saveAssetApi calls POST /admin/oa/assets/save'
)
assert.ok(
  oaAdminApiSource.includes('expectedRevision: number'),
  'SaveOaAssetInput includes expectedRevision to guard against concurrent writes'
)
assert.ok(
  oaAdminApiSource.includes('custodianEmployeeId: string'),
  'SaveOaAssetInput binds custodianEmployeeId'
)
assert.ok(
  /editingOnLoan\.value = row\?\.isOnLoan \?\? false/.test(assetViewSource) &&
  /<el-switch v-model="form\.enabled" :disabled="editingOnLoan"/.test(assetViewSource),
  'assets/index.vue uses Core isOnLoan to lock custody and enabled while on loan'
)

console.log('PASS: 5 AT07 work-items and OA asset governance contract assertions passed.')
