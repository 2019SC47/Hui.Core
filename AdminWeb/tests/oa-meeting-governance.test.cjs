const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')

const root = path.join(__dirname, '..')
const oaAdminApiSource = fs.readFileSync(path.join(root, 'src/api/oa-admin.ts'), 'utf8')
const meetingViewSource = fs.readFileSync(path.join(root, 'src/views/oa/meeting-room/index.vue'), 'utf8')

// 1. 编译并提取 oa-admin.ts 中的常量
const cleanSource = oaAdminApiSource.replace(/import\s+[^;]+from\s+['"][^'"]+['"];?/g, '')
const code = ts.transpileModule(cleanSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText
const loaded = { exports: {} }
new Function('exports', 'module', 'require', code)(loaded.exports, loaded, (name) => ({}))
const { OA_MEETING_STATUSES, OA_MEETING_STATUS_MAP } = loaded.exports

assert.ok(OA_MEETING_STATUSES, 'OA_MEETING_STATUSES must be defined')
assert.equal(OA_MEETING_STATUSES.scheduled, 0, 'scheduled is 0')
assert.equal(OA_MEETING_STATUSES.canceled, 1, 'canceled is 1')
assert.equal(OA_MEETING_STATUSES.completed, 2, 'completed is 2')
assert.ok(OA_MEETING_STATUS_MAP[0] && OA_MEETING_STATUS_MAP[1] && OA_MEETING_STATUS_MAP[2], 'Status map defines tags for all 3 states')

// 2. 检查 OA 会议管理接口路径与幂等参数契约
assert.ok(
  oaAdminApiSource.includes("get('/admin/oa/meetings'"),
  'getOaMeetingsAdminApi calls GET /admin/oa/meetings'
)
assert.ok(
  oaAdminApiSource.includes("get(`/admin/oa/meetings/${id}`)"),
  'getOaMeetingAdminApi calls GET /admin/oa/meetings/${id}'
)
assert.ok(
  oaAdminApiSource.includes("post(`/admin/oa/meetings/${id}/cancel`"),
  'cancelOaMeetingAdminApi calls POST /admin/oa/meetings/${id}/cancel'
)
assert.ok(
  oaAdminApiSource.includes("get(`/admin/oa/meetings/${id}/actions`)"),
  'getOaMeetingActionsAdminApi calls GET /admin/oa/meetings/${id}/actions'
)
assert.ok(
  oaAdminApiSource.includes('commandId: string') && oaAdminApiSource.includes('expectedRevision: number'),
  'CancelOaMeetingAdminInput requires commandId and expectedRevision for idempotency'
)

// 3. 检查 meeting-room/index.vue 双页签与会议治理交互
assert.ok(
  meetingViewSource.includes('label="会议室档案"') && meetingViewSource.includes('label="会议治理调度"'),
  'meeting-room/index.vue contains both rooms and meetings tabs'
)
assert.ok(
  meetingViewSource.includes('cancelOaMeetingAdminApi') && meetingViewSource.includes('newCommandId()'),
  'meeting-room/index.vue uses cancelOaMeetingAdminApi with generated commandId'
)
assert.ok(
  meetingViewSource.includes('expectedRevision: cancelingMeeting.value.revision'),
  'cancel action passes current revision as expectedRevision'
)
assert.ok(
  meetingViewSource.includes('status === OA_MEETING_STATUSES.scheduled'),
  'cancellation button only shown for scheduled meetings'
)

console.log('PASS: 3 OA meeting governance and admin contract assertions passed.')
