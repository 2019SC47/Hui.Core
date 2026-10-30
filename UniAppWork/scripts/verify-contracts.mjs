import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

import { createRequire } from 'node:module'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)

function loadTs(relPath) {
  const fullPath = path.join(__dirname, relPath)
  let source = fs.readFileSync(fullPath, 'utf8')
  // stub out imports from @/
  source = source.replace(/import\s+[^;]+from\s+['"]@\/[^'"]+['"];?/g, '')
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const loaded = { exports: {} }
  new Function('exports', 'module', 'require', transpiled)(loaded.exports, loaded, require)
  return loaded.exports
}

console.log('>>> [UniAppWork] 运行 OA / Workflow / 统一待办契约验证...')

// 1. OA 状态码与 Chip 映射
const {
  OA_REQUEST_STATUS,
  OA_REQUEST_STATUS_TEXT,
  oaStatusChip,
  OA_LEAVE_TYPES,
  OA_OVERTIME_SETTLEMENT_TYPES
} = loadTs('../src/api/oa.ts')

assert.equal(OA_REQUEST_STATUS.draft, 0)
assert.equal(OA_REQUEST_STATUS.pending, 1)
assert.equal(OA_REQUEST_STATUS.approved, 2)
assert.equal(OA_REQUEST_STATUS.rejected, 3)
assert.equal(OA_REQUEST_STATUS.canceled, 4)

assert.equal(OA_REQUEST_STATUS_TEXT[0], '草稿')
assert.equal(OA_REQUEST_STATUS_TEXT[1], '审批中')
assert.equal(OA_REQUEST_STATUS_TEXT[2], '已通过')
assert.equal(OA_REQUEST_STATUS_TEXT[3], '已驳回')
assert.equal(OA_REQUEST_STATUS_TEXT[4], '已撤销')

assert.equal(oaStatusChip(0), 'is-outline')
assert.equal(oaStatusChip(1), 'is-accent')
assert.equal(oaStatusChip(2), 'is-on')
assert.equal(oaStatusChip(3), 'is-top')
console.log('[PASS] OA 状态枚举、文本与胶囊颜色样式映射通过')

// 2. Workflow 状态机与动作文本
const {
  WORKFLOW_INSTANCE_STATUS,
  WORKFLOW_TASK_STATUS,
  WORKFLOW_INSTANCE_STATUS_TEXT,
  WORKFLOW_TASK_STATUS_TEXT,
  WORKFLOW_ACTION_TEXT
} = loadTs('../src/api/workflow.ts')

assert.equal(WORKFLOW_INSTANCE_STATUS.running, 'running')
assert.equal(WORKFLOW_INSTANCE_STATUS.approved, 'approved')
assert.equal(WORKFLOW_INSTANCE_STATUS.rejected, 'rejected')
assert.equal(WORKFLOW_INSTANCE_STATUS.cancelled, 'cancelled')

assert.equal(WORKFLOW_TASK_STATUS.pending, 'pending')
assert.equal(WORKFLOW_TASK_STATUS.completed, 'completed')
assert.equal(WORKFLOW_TASK_STATUS.rejected, 'rejected')

assert.equal(WORKFLOW_ACTION_TEXT.approve, '同意')
assert.equal(WORKFLOW_ACTION_TEXT.reject, '驳回')
console.log('[PASS] Workflow 实例与任务流转枚举及动作文本通过')

// 3. 统一待办动作码
const { WORK_ITEM_ACTION_CODES } = loadTs('../src/api/work-items.ts')
assert.equal(WORK_ITEM_ACTION_CODES.claim, 'workitem.claim')
assert.equal(WORK_ITEM_ACTION_CODES.release, 'workitem.release')
assert.equal(WORK_ITEM_ACTION_CODES.workflowTaskOpen, 'workflow.task.open')
assert.equal(WORK_ITEM_ACTION_CODES.workflowApprove, 'workflow.approve')
assert.equal(WORK_ITEM_ACTION_CODES.workflowReject, 'workflow.reject')
assert.equal(WORK_ITEM_ACTION_CODES.oaTaskComplete, 'oa.task.complete')
console.log('[PASS] 统一待办动作语义编码与派发契约通过')

// 4. 源码审查：instance.vue 中的审批与撤销校验
const instanceSource = fs.readFileSync(path.join(__dirname, '../src/pages/workflow/instance.vue'), 'utf8')
assert.match(instanceSource, /approveWorkflowTask/, '审批页必须接入 approve 动作')
assert.match(instanceSource, /rejectWorkflowTask/, '审批页必须接入 reject 动作')
assert.match(instanceSource, /cancelWorkflowInstance/, '审批页必须接入 cancel 动作')
assert.match(instanceSource, /canCancel/, '撤销操作必须受 canCancel 守卫保护')

console.log('[PASS] 审批详情页权限门控与动作提交审查通过')

// 5. AT02: 组织切换与生产管理上下文隔离审查
const systemSource = fs.readFileSync(path.join(__dirname, '../src/api/system.ts'), 'utf8')
assert.match(systemSource, /switchOrg\(orgId: string\)/, '系统 API 必须包含 switchOrg 组织切换契约')
assert.match(systemSource, /API_PATHS\.orgsSwitch/, 'switchOrg 必须指向 /api/v1/system/orgs/switch')
assert.match(systemSource, /listMyOrgs\(\)/, '必须提供 listMyOrgs 查询归属组织')

const mineSource = fs.readFileSync(path.join(__dirname, '../src/pages/mine/mine.vue'), 'utf8')
assert.match(mineSource, /switchTo\(org\)/, 'mine 页面必须实现 switchTo 组织切换逻辑')
assert.match(mineSource, /authStore\.applyNewTokens\(tokens\)/, '切组织后必须通过 applyNewTokens 替换本地会话')
assert.match(mineSource, /relaunchHome\(\)/, '切组织后必须执行 relaunchHome 重启首页并清空页面在途状态')

const tokenSource = fs.readFileSync(path.join(__dirname, '../src/utils/token.ts'), 'utf8')
assert.match(tokenSource, /bumpSessionGeneration\(\)/, 'token 工具必须具备 bumpSessionGeneration 代数步进能力')
assert.match(tokenSource, /clearSession\(\)/, 'clearSession 必须递增会话代数')

console.log('[PASS] AT02 组织切换契约、Token 重签替换与会话代数步进审查通过')

// 6. AT11: 通知与落点深链解析及互联网业务降级审查
const notifApiSource = fs.readFileSync(path.join(__dirname, '../src/api/notification.ts'), 'utf8')
assert.match(notifApiSource, /notificationDeepLink/, 'notification.ts 必须提供 notificationDeepLink 深链解析函数')
assert.match(notifApiSource, /\/pages\/oa\/notice\?id=\$\{id\}/, 'oa.notice 必须深链至 /pages/oa/notice')
assert.match(notifApiSource, /\/pages\/workflow\/instance\?id=\$\{id\}/, 'workflow.task 与 workflow.instance 必须深链至工作流实例页')
assert.match(notifApiSource, /\/pages\/erp\/goods-receipt\?id=\$\{id\}/, 'erp.goods-receipt 必须深链至收货详情')
assert.match(notifApiSource, /\/pages\/oa\/detail\?type=\$\{type\}&id=\$\{id\}/, 'OA 单据必须深链至 /pages/oa/detail')

const notifPageSource = fs.readFileSync(path.join(__dirname, '../src/pages/notification/index.vue'), 'utf8')
assert.match(notifPageSource, /notificationDeepLink\(row\)/, 'notification/index.vue 必须调用 notificationDeepLink 获取深链')
assert.match(notifPageSource, /showToast\(row\.bizType \? '该业务暂无移动端详情页' : '该通知没有可跳转的业务'\)/, '未匹配业务落点时必须给出明确退路提示')

console.log('[PASS] AT11 生产端通知落点深链解析、OA/Workflow/ERP路由及互联网业务安全降级审查通过')

// 7. UW4 School: 身份 / 考勤 / 请假 / 成绩状态契约与页面接入审查
const {
  SCHOOL_SUBJECT_TYPES,
  SCHOOL_ATTENDANCE_STATUS,
  SCHOOL_ATTENDANCE_STATUS_TEXT,
  SCHOOL_ATTENDANCE_MARK_OPTIONS,
  SCHOOL_LEAVE_STATUS,
  SCHOOL_LEAVE_TYPE_TEXT,
  SCHOOL_LEAVE_TYPES,
  SCHOOL_GRADE_STATUS,
  SCHOOL_GRADE_STATUS_TEXT,
  schoolLeaveChip,
  schoolAttendanceChip
} = loadTs('../src/api/school.ts')

assert.equal(SCHOOL_SUBJECT_TYPES.student, 'STUDENT')
assert.equal(SCHOOL_SUBJECT_TYPES.teacher, 'TEACHER')

assert.equal(SCHOOL_ATTENDANCE_STATUS.normal, 'NORMAL')
assert.equal(SCHOOL_ATTENDANCE_STATUS.late, 'LATE')
assert.equal(SCHOOL_ATTENDANCE_STATUS.early, 'EARLY')
assert.equal(SCHOOL_ATTENDANCE_STATUS.absent, 'ABSENT')
assert.equal(SCHOOL_ATTENDANCE_STATUS.leave, 'LEAVE')
assert.deepEqual(SCHOOL_ATTENDANCE_MARK_OPTIONS, ['NORMAL', 'LATE', 'EARLY', 'ABSENT', 'LEAVE'])
assert.equal(SCHOOL_ATTENDANCE_STATUS_TEXT[SCHOOL_ATTENDANCE_STATUS.absent], '缺勤')

assert.equal(SCHOOL_LEAVE_STATUS.pending, 'PENDING')
assert.equal(SCHOOL_LEAVE_STATUS.approved, 'APPROVED')
assert.equal(SCHOOL_LEAVE_STATUS.rejected, 'REJECTED')
assert.equal(SCHOOL_LEAVE_STATUS.cancelled, 'CANCELLED')
assert.equal(SCHOOL_LEAVE_TYPES.personal, 'PERSONAL')
assert.equal(SCHOOL_LEAVE_TYPE_TEXT[SCHOOL_LEAVE_TYPES.sick], '病假')

assert.equal(SCHOOL_GRADE_STATUS.draft, 'DRAFT')
assert.equal(SCHOOL_GRADE_STATUS.submitted, 'SUBMITTED')
assert.equal(SCHOOL_GRADE_STATUS.published, 'PUBLISHED')
assert.equal(SCHOOL_GRADE_STATUS_TEXT[SCHOOL_GRADE_STATUS.published], '已发布')

assert.equal(schoolLeaveChip(SCHOOL_LEAVE_STATUS.approved), 'is-on')
assert.equal(schoolLeaveChip(SCHOOL_LEAVE_STATUS.pending), 'is-accent')
assert.equal(schoolLeaveChip(SCHOOL_LEAVE_STATUS.rejected), 'is-top')
assert.equal(schoolAttendanceChip(SCHOOL_ATTENDANCE_STATUS.normal), 'is-on')
assert.equal(schoolAttendanceChip(SCHOOL_ATTENDANCE_STATUS.absent), 'is-top')
assert.equal(schoolAttendanceChip(SCHOOL_ATTENDANCE_STATUS.late), 'is-accent')
console.log('[PASS] School 身份 / 考勤 / 请假 / 成绩状态枚举与胶囊样式映射通过')

const schoolConfigSource = fs.readFileSync(path.join(__dirname, '../src/config/index.ts'), 'utf8')
assert.match(schoolConfigSource, /me: '\/api\/v1\/school\/me'/, 'API_PATHS.school.me 必须指向 /api/v1/school/me')
assert.match(schoolConfigSource, /dashboard: '\/api\/v1\/school\/student\/dashboard'/, '学生看板路径必须对齐 Core')
assert.match(schoolConfigSource, /attendance: '\/api\/v1\/school\/teacher\/attendance'/, '教师点名提交路径必须对齐 Core')

const schoolPagesJson = fs.readFileSync(path.join(__dirname, '../src/pages.json'), 'utf8')
for (const page of [
  'pages/school/index',
  'pages/school/schedule',
  'pages/school/grades',
  'pages/school/attendance',
  'pages/school/exams',
  'pages/school/leaves',
  'pages/school/leave-form',
  'pages/school/teacher-today',
  'pages/school/attendance-mark',
  'pages/school/leave-review',
  'pages/school/grade-entry',
  'pages/school/advisor'
]) {
  assert.ok(schoolPagesJson.includes(page), `pages.json 必须登记 ${page}`)
}

const hubSource = fs.readFileSync(path.join(__dirname, '../src/pages/school/index.vue'), 'utf8')
assert.match(hubSource, /getSchoolMe/, '校园入口必须读取身份列表')
assert.match(hubSource, /SCHOOL_SUBJECT_TYPES\.student/, '校园入口必须按学生身份分发入口')
assert.match(hubSource, /SCHOOL_SUBJECT_TYPES\.teacher/, '校园入口必须按教师身份分发入口')

const markSource = fs.readFileSync(path.join(__dirname, '../src/pages/school/attendance-mark.vue'), 'utf8')
assert.match(markSource, /saveTeacherAttendance/, '点名页必须接入教师点名提交')
assert.match(markSource, /getSessionAttendance/, '点名页必须先拉取堂次名单')

const reviewSource = fs.readFileSync(path.join(__dirname, '../src/pages/school/leave-review.vue'), 'utf8')
assert.match(reviewSource, /reviewTeacherLeave/, '请假审核页必须接入审批动作')
assert.match(reviewSource, /approved/, '请假审核必须区分批准与驳回')

const gradeSource = fs.readFileSync(path.join(__dirname, '../src/pages/school/grade-entry.vue'), 'utf8')
assert.match(gradeSource, /saveTeacherGrade/, '成绩录入页必须接入逐生保存')
assert.match(gradeSource, /submitTeacherGrades/, '成绩录入页必须接入整班提交')

console.log('[PASS] UW4 School 移动端页面路由登记、身份分发与教师点名/审核/成绩录入口径审查通过')

// 8. UW3 ERP: 移动入口、页面路由登记与深链落点一致性审查
const pagesJsonSource = fs.readFileSync(path.join(__dirname, '../src/pages.json'), 'utf8')
for (const page of [
  'pages/erp/index',
  'pages/erp/inventory',
  'pages/erp/material',
  'pages/erp/goods-receipts',
  'pages/erp/goods-receipt'
]) {
  assert.ok(pagesJsonSource.includes(page), `pages.json 必须登记 ${page}`)
}

const erpHubSource = fs.readFileSync(path.join(__dirname, '../src/pages/erp/index.vue'), 'utf8')
assert.match(erpHubSource, /\/pages\/erp\/inventory/, 'ERP 入口必须链接库存查询')
assert.match(erpHubSource, /\/pages\/erp\/material/, 'ERP 入口必须链接物料查询')
assert.match(erpHubSource, /\/pages\/erp\/goods-receipts/, 'ERP 入口必须链接收货单列表')

const workbenchSource = fs.readFileSync(path.join(__dirname, '../src/pages/index/index.vue'), 'utf8')
assert.match(workbenchSource, /url: '\/pages\/erp\/index'/, '工作台必须登记 ERP 移动入口')

const inventorySource = fs.readFileSync(path.join(__dirname, '../src/pages/erp/inventory.vue'), 'utf8')
assert.match(inventorySource, /uni\.scanCode\(/, '库存查询必须支持现场扫码')
assert.match(inventorySource, /#ifdef MP-WEIXIN/, '扫码入口必须限定微信小程序端')
assert.match(inventorySource, /toastError/, '仓库列表加载失败必须提示而非静默吞掉')
assert.match(inventorySource, /\$\{item\.code\} \$\{item\.name\}/, '仓库选择必须展示编码和名称')

const materialSource = fs.readFileSync(path.join(__dirname, '../src/pages/erp/material.vue'), 'utf8')
assert.match(materialSource, /uni\.scanCode\(/, '物料查询必须支持现场扫码')
assert.match(materialSource, /#ifdef MP-WEIXIN/, '物料扫码入口必须限定微信小程序端')
assert.match(materialSource, /getMaterialByCode/, '物料扫码必须按物料编码查询')

const goodsReceiptListSource = fs.readFileSync(path.join(__dirname, '../src/pages/erp/goods-receipts.vue'), 'utf8')
assert.doesNotMatch(goodsReceiptListSource, /uni\.scanCode\(/, '收货单列表在缺少单号查询条件时不能出现扫码')
assert.match(
  goodsReceiptListSource,
  /listGoodsReceipts\(\{[\s\S]*?warehouseId:[\s\S]*?status:[\s\S]*?pageIndex,[\s\S]*?pageSize,[\s\S]*?\}\)/,
  '收货单列表只能按仓库和状态查询'
)

// 通知深链落点若未在 pages.json 登记即指向不存在页面，属交付缺口，须阻断回归
const deepLinkTargets = [...notifApiSource.matchAll(/\/pages\/[a-z0-9-]+(?:\/[a-z0-9-]+)*/g)].map((m) => m[0].slice(1))
assert.ok(deepLinkTargets.length, 'notification.ts 未解析到任何深链落点')
for (const target of new Set(deepLinkTargets)) {
  assert.ok(pagesJsonSource.includes(`"${target}"`), `通知深链落点 ${target} 必须在 pages.json 登记`)
}

// OA 会议：状态值、端点与页面门禁都要跟着 Core 真值，不能各写一套
const oaConstantsSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/OA/Hui.Core.OA.Domain.Shared/OaConstants.cs'),
  'utf8'
)
const meetingBlock = oaConstantsSource
  .slice(oaConstantsSource.indexOf('class OaMeetingStatuses'))
  .split('public static class')[0]
const coreMeetingStatuses = [...meetingBlock.matchAll(/public const short (\w+) = (\d+);/g)].map((m) => m[2])
assert.equal(coreMeetingStatuses.length, 3, 'Core OaMeetingStatuses 应为三个状态')

const {
  OA_MEETING_STATUS,
  OA_MEETING_STATUS_TEXT,
  oaMeetingStatusChip,
} = loadTs('../src/api/oa.ts')
assert.deepEqual(
  [OA_MEETING_STATUS.scheduled, OA_MEETING_STATUS.canceled, OA_MEETING_STATUS.completed].map(String),
  coreMeetingStatuses,
  '本端会议状态值必须与 Core OaMeetingStatuses 一致'
)
assert.equal(OA_MEETING_STATUS_TEXT[0], '待召开')
assert.equal(OA_MEETING_STATUS_TEXT[1], '已取消')
assert.equal(OA_MEETING_STATUS_TEXT[2], '已完成')
assert.equal(oaMeetingStatusChip(0), 'is-accent')
assert.equal(oaMeetingStatusChip(2), 'is-on')
assert.equal(oaMeetingStatusChip(1), 'is-top')

const oaControllerSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/OA/Hui.Core.OA.HttpApi/Controllers/OaController.cs'),
  'utf8'
)
for (const verbTemplate of [
  ['HttpGet', 'meetings'],
  ['HttpGet', 'meetings/{id:guid}'],
  ['HttpPost', 'meetings/{id:guid}/cancel'],
  ['HttpPost', 'meetings/{id:guid}/complete'],
]) {
  assert.ok(
    oaControllerSource.includes(`[${verbTemplate[0]}("${verbTemplate[1]}")]`),
    `Core 缺少 ${verbTemplate[0]} ${verbTemplate[1]}`
  )
}
const oaConfigSource = fs.readFileSync(path.join(__dirname, '../src/config/index.ts'), 'utf8')
assert.match(oaConfigSource, /meetings: '\/api\/v1\/oa\/meetings'/, '会议列表路径必须对齐 Core')
assert.match(oaConfigSource, /meeting: \(id: string\) => `\/api\/v1\/oa\/meetings\/\$\{id\}`/, '会议详情路径必须对齐 Core')
assert.match(oaConfigSource, /cancelMeeting: \(id: string\) => `\/api\/v1\/oa\/meetings\/\$\{id\}\/cancel`/, '取消会议路径必须对齐 Core')
assert.match(oaConfigSource, /completeMeeting: \(id: string\) => `\/api\/v1\/oa\/meetings\/\${id}\/complete`/, '完成会议路径必须对齐 Core')

const meetingsPageSource = fs.readFileSync(path.join(__dirname, '../src/pages/oa/meetings.vue'), 'utf8')
const meetingPageSource = fs.readFileSync(path.join(__dirname, '../src/pages/oa/meeting.vue'), 'utf8')
assert.match(meetingsPageSource, /usePagedList/, '会议列表必须走统一分页')
assert.match(meetingsPageSource, /onPullDownRefresh/, '会议列表必须支持下拉刷新')
assert.match(meetingsPageSource, /list\.load\(true\)/, '从详情返回后要重拉，状态可能已变')
// Core 只对发起人的待召开会议放开取消/完成，前端不判断就会必败
assert.match(meetingPageSource, /item\.value\.organizerUserId === auth\.userId/, '详情页必须按发起人判断可操作性')
assert.match(
  meetingPageSource,
  /canOrganize && item\.status === OA_MEETING_STATUS\.scheduled/,
  '取消与完成按钮必须同时受发起人和待召开状态约束'
)
assert.match(meetingPageSource, /acting\.value/, '会议动作必须防重复点击')
assert.match(meetingPageSource, /error\.status === 404/, '会议详情要处理不在参会名单的 404')
// 成员只下发 userId，姓名必须走批量解析，不能把 Guid 当名字显示
assert.doesNotMatch(meetingPageSource, /users\.ensure|useUsersStore/, '会议姓名已内联，不再额外反查用户')
assert.match(meetingPageSource, /member\.userName \|\| '未知用户'/, '会议成员直接消费内联名称，缺失用户保留兜底')
const userMeetingDtoSource = fs.readFileSync(path.join(__dirname, '../../Core/modules/OA/Hui.Core.OA.Application.Contracts/OaDtos.cs'), 'utf8')
assert.match(userMeetingDtoSource, /string\? OrganizerName/, 'Core会议发起人名称契约')
assert.match(userMeetingDtoSource, /string\? UserName/, 'Core会议成员名称契约')

console.log('[PASS] OA 会议状态、端点契约与页面门禁一致性审查通过')
console.log('[PASS] UW3 ERP 移动入口、页面路由登记与通知深链落点一致性审查通过')

// 9. 会议发起：会议室空闲查询 / 保存端点 + 参会人同事搜索 + 发起页门禁
for (const verbTemplate of [
  ['HttpGet', 'meeting-rooms'],
  ['HttpGet', 'meeting-rooms/availability'],
  ['HttpPost', 'meetings/save'],
]) {
  assert.ok(
    oaControllerSource.includes(`[${verbTemplate[0]}("${verbTemplate[1]}")]`),
    `Core 缺少 ${verbTemplate[0]} ${verbTemplate[1]}`
  )
}

const socialControllerSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/Social/Hui.Core.Social.HttpApi/Controllers/SocialController.cs'),
  'utf8'
)
assert.ok(
  socialControllerSource.includes('[HttpGet("users")]'),
  'Core SocialController 必须暴露用户端 GET users 同事查询'
)
const oaSaveDtosSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/OA/Hui.Core.OA.Application.Contracts/OaDtos.cs'),
  'utf8'
)
// 服务端只认 Title / StartAt / EndAt / RoomId / MemberIds，前端不能自造别的字段名
for (const field of ['Title', 'RoomId', 'StartAt', 'EndAt', 'MemberIds']) {
  assert.ok(
    oaSaveDtosSource.includes(field),
    `Core SaveOaMeetingInput 缺少 ${field}`
  )
}

assert.match(
  oaConfigSource,
  /meetingRoomsAvailability: '\/api\/v1\/oa\/meeting-rooms\/availability'/,
  '可用会议室路径必须对齐 Core'
)
assert.match(oaConfigSource, /saveMeeting: '\/api\/v1\/oa\/meetings\/save'/, '会议保存路径必须对齐 Core')
assert.match(oaConfigSource, /users: '\/api\/v1\/social\/users'/, '同事查询必须走用户端 social/users 端点')

const oaApiSource = fs.readFileSync(path.join(__dirname, '../src/api/oa.ts'), 'utf8')
assert.match(oaApiSource, /export function getAvailableMeetingRooms/, 'oa.ts 必须提供可用会议室查询')
assert.match(oaApiSource, /export function saveOaMeeting/, 'oa.ts 必须提供会议保存')
const userApiSource = fs.readFileSync(path.join(__dirname, '../src/api/user.ts'), 'utf8')
assert.match(userApiSource, /export function searchUsers/, 'user.ts 必须提供同事搜索')

assert.ok(pagesJsonSource.includes('pages/oa/meeting-create'), 'pages.json 必须登记会议发起页')
assert.match(meetingsPageSource, /create\(\)/, '会议列表必须提供发起入口')
assert.match(meetingsPageSource, /\/pages\/oa\/meeting-create/, '发起入口必须指向会议发起页')

const createPageSource = fs.readFileSync(path.join(__dirname, '../src/pages/oa/meeting-create.vue'), 'utf8')
assert.match(createPageSource, /请填写会议主题/, '发起页必须校验主题必填')
assert.match(createPageSource, /结束时间必须晚于开始时间/, '发起页必须校验结束晚于开始')
assert.match(createPageSource, /会议室容量不足/, '发起页必须校验会议室容量')
assert.match(createPageSource, /selected\.value\.findIndex/, '参会人选择必须按 userId 去重')
assert.match(createPageSource, /memberIds: selected\.value\.map/, '提交必须把已选参会人映射为 memberIds')
assert.match(createPageSource, /getAvailableMeetingRooms/, '会议室选择必须走空闲查询')
assert.match(createPageSource, /searchUsers\(/, '参会人必须走同事搜索')
assert.match(createPageSource, /saveOaMeeting/, '发起页必须接入会议保存')
// 服务端把发起人写进成员并按 MinCapacity 过滤会议室，客户端要传参会人 + 1
assert.match(createPageSource, /minCapacity: selected\.value\.length \+ 1/, '空闲查询要按参会人 + 发起人算最小容量')

console.log('[PASS] OA 会议发起：会议室空闲查询 / 保存端点、同事搜索与发起页门禁一致性审查通过')

// OA 公文传阅：状态与方向都是 Core 存库的字符串，签收门禁必须只按服务端真实约束写
const circulationEntitySource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/OA/Hui.Core.OA.Domain/Entities/OaOfficialDocumentEntities.cs'),
  'utf8'
)
const circulationStatusMatch = circulationEntitySource.match(
  /class OaCirculation\b[\s\S]{0,600}?ColumnName = "status"[\s\S]{0,40}?Status \{ get; set; \} = "(\w+)";/
)
assert.ok(circulationStatusMatch, 'Core 传阅实体的初始状态必须可解析')
const circulationServiceSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/OA/Hui.Core.OA.Application/OaCirculationService.cs'),
  'utf8'
)
const closedStatusMatch = circulationServiceSource.match(/Status = "(\w+)", Revision/)
assert.ok(closedStatusMatch, 'Core 全员签收后写入的关闭状态必须可解析')

const {
  OA_CIRCULATION_STATUS,
  OA_CIRCULATION_STATUS_TEXT,
  OA_DOCUMENT_DIRECTION_TEXT,
  OA_CIRCULATION_COMMENT_MAX,
  oaCirculationStatusChip,
} = loadTs('../src/api/oa.ts')
assert.equal(OA_CIRCULATION_STATUS.open, circulationStatusMatch[1], '待签收状态值必须跟 Core 实体默认值')
assert.equal(OA_CIRCULATION_STATUS.closed, closedStatusMatch[1], '已关闭状态值必须跟 Core 条件更新写入值')
assert.equal(oaCirculationStatusChip(OA_CIRCULATION_STATUS.open), 'is-accent')
assert.equal(oaCirculationStatusChip(OA_CIRCULATION_STATUS.closed), 'is-on')

const documentAdminSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/OA/Hui.Core.OA.Admin.Application/OaOfficialDocumentAdminService.cs'),
  'utf8'
)
const coreDirections = [...documentAdminSource.matchAll(/is not \("(\w+)" or "(\w+)"\)/g)][0].slice(1)
assert.deepEqual(Object.keys(OA_DOCUMENT_DIRECTION_TEXT).sort(), [...coreDirections].sort(), '公文方向文案必须覆盖 Core 允许的全部取值')

const circulationDtoSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/OA/Hui.Core.OA.Application.Contracts/OaCirculationDtos.cs'),
  'utf8'
)
const coreAck = circulationDtoSource.slice(circulationDtoSource.indexOf('class AcknowledgeOaCirculationInput'))
const coreCommentMax = coreAck.match(/StringLength\((\d+)\)\]\s*public string\? Comment/)[1]
assert.equal(OA_CIRCULATION_COMMENT_MAX, Number(coreCommentMax), '签收意见上限必须与 Core StringLength 一致')
for (const field of ['RevisionId', 'CommandId', 'Comment']) {
  assert.ok(coreAck.includes(`${field} { get; set; }`), `Core 签收入参缺少 ${field}`)
}
const apiOaSource = fs.readFileSync(path.join(__dirname, '../src/api/oa.ts'), 'utf8')
const localAck = apiOaSource.slice(apiOaSource.indexOf('interface AcknowledgeOaCirculationInput'))
for (const field of ['revisionId', 'commandId', 'comment']) {
  assert.ok(localAck.includes(field), `本端签收入参缺少 ${field}，与 Core AcknowledgeOaCirculationInput 不对齐`)
}

const circulationControllerSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/OA/Hui.Core.OA.HttpApi/Controllers/OaCirculationController.cs'),
  'utf8'
)
assert.ok(circulationControllerSource.includes('[Route("api/v1/oa/circulations")]'), '传阅控制器前缀变了要同步本端路径')
for (const template of ['[HttpGet]', '[HttpGet("{id:guid}")]', '[HttpPost("{id:guid}/acknowledge")]']) {
  assert.ok(circulationControllerSource.includes(template), `Core 缺少传阅端点 ${template}`)
}
assert.match(oaConfigSource, /circulations: '\/api\/v1\/oa\/circulations'/, '传阅列表路径必须对齐 Core')
assert.match(oaConfigSource, /circulation: \(id: string\) => `\/api\/v1\/oa\/circulations\/\$\{id\}`/, '传阅详情路径必须对齐 Core')
assert.match(oaConfigSource, /acknowledgeCirculation: \(id: string\) => `\/api\/v1\/oa\/circulations\/\$\{id\}\/acknowledge`/, '签收路径必须对齐 Core')

const circulationsPageSource = fs.readFileSync(path.join(__dirname, '../src/pages/oa/circulations.vue'), 'utf8')
const circulationPageSource = fs.readFileSync(path.join(__dirname, '../src/pages/oa/circulation.vue'), 'utf8')
assert.match(circulationsPageSource, /usePagedList/, '传阅列表必须走统一分页')
assert.match(circulationsPageSource, /onPullDownRefresh/, '传阅列表必须支持下拉刷新')
assert.match(circulationsPageSource, /list\.load\(true\)/, '从详情签收返回后要重拉，逾期与状态会变')
// Core 的 ReadAt 只随签收写入，没有独立已读端点：列表不得展示读/未读这种永远不变的状态
assert.doesNotMatch(circulationsPageSource, /未读|已读/, '传阅没有已读端点，不得伪造已读状态')
assert.doesNotMatch(circulationPageSource, /markOa|Read\(id/, '传阅没有已读端点，不得调用不存在的接口')

// Core 只校验「本人是接收人 + 冻结版次 + 未签收」，不校验传阅是否关闭；前端加状态门禁会变成假门禁
assert.match(circulationPageSource, /v-if="!item\.acknowledgedAt"/, '签收入口只能按本人是否已签收出现')
assert.doesNotMatch(circulationPageSource, /OA_CIRCULATION_STATUS\.open === |status === OA_CIRCULATION_STATUS\.open/, '不得自作主张加传阅状态门禁')
assert.match(circulationPageSource, /revisionId: item\.value\.revisionId/, '签收必须回传服务端下发的冻结版次')
assert.match(circulationPageSource, /commandId: commandId\.value/, '签收必须带幂等命令 ID')
assert.match(circulationPageSource, /commandId\.value = newCommandId\(\)/, '命令 ID 在页面进入时生成一次，重试沿用')
assert.match(circulationPageSource, /acting\.value/, '签收必须防重复点击')
assert.match(circulationPageSource, /error\.status === 404/, '非接收人取详情会得到 404，必须落到错误页')
assert.ok(
  circulationServiceSource.includes('"签收版次与传阅冻结版次不一致。"') &&
    circulationPageSource.includes('签收只生效一次'),
  'Core 版次守卫与本端不可撤回文案要同时在场'
)

// 传阅通知的业务ID必须落到接收人详情，不能当成公文主表ID。
const notificationTypesSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/System/Hui.Core.System.Domain.Shared/Notifications/NotificationTypes.cs'),
  'utf8'
)
assert.match(notificationTypesSource, /OaCirculation = "oa\.circulation"/, 'Core 必须登记公文传阅通知类型')
const notificationApiSource = fs.readFileSync(path.join(__dirname, '../src/api/notification.ts'), 'utf8')
assert.match(notificationApiSource, /bt === 'oa\.circulation'[\s\S]*?return `\/pages\/oa\/circulation\?id=\$\{id\}`/, '传阅通知必须跳转已有详情页')
const { notificationDeepLink } = loadTs('../src/api/notification.ts')
assert.equal(notificationDeepLink({ bizType: 'oa.circulation', bizId: 'circulation-id' }), '/pages/oa/circulation?id=circulation-id')
assert.equal(notificationDeepLink({ bizType: ' OA.CIRCULATION ', bizId: ' circulation-id ' }), '/pages/oa/circulation?id=circulation-id')
assert.equal(notificationDeepLink({ bizType: 'oa.circulation', bizId: ' ' }), '')
assert.equal(notificationDeepLink({ bizType: 'unsupported', bizId: 'circulation-id' }), '')

assert.ok(pagesJsonSource.includes('"path": "pages/oa/circulations"'), '传阅列表必须登记路由')
assert.ok(pagesJsonSource.includes('"path": "pages/oa/circulation"'), '传阅详情必须登记路由')
const indexPageSource = fs.readFileSync(path.join(__dirname, '../src/pages/index/index.vue'), 'utf8')
assert.match(indexPageSource, /url: '\/pages\/oa\/circulations'/, '首页入口必须能进收件箱')

console.log('[PASS] OA 公文传阅状态、签收契约与页面门禁一致性审查通过')

// OA 知识文档：可见范围与状态都由 Core 的私有常量决定，本端只能镜像不能自创
const knowledgeControllerSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/OA/Hui.Core.OA.HttpApi/Controllers/OaKnowledgeController.cs'),
  'utf8'
)
assert.ok(knowledgeControllerSource.includes('[Route("api/v1/oa/knowledge-documents")]'), '知识文档控制器前缀变了要同步本端路径')
for (const template of [
  '[HttpGet]',
  '[HttpGet("{id:guid}")]',
  '[HttpPost]',
  '[HttpGet("{id:guid}/versions")]',
  '[HttpPost("{id:guid}/versions")]',
]) {
  assert.ok(knowledgeControllerSource.includes(template), `Core 缺少知识文档端点 ${template}`)
}
// Core 没有发布/归档端点，状态只有 DRAFT：本端不得出现发布动作或状态筛选
assert.doesNotMatch(knowledgeControllerSource, /publish|archive/i, 'Core 若补了发布端点，本端才能出现发布动作')

const knowledgeServiceSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/OA/Hui.Core.OA.Application/OaKnowledgeService.cs'),
  'utf8'
)
const coreTeamVisibility = knowledgeServiceSource.match(/const string TeamVisibility = "(\w+)"/)
const coreDraftStatus = knowledgeServiceSource.match(/const string DraftStatus = "(\w+)"/)
assert.ok(coreTeamVisibility && coreDraftStatus, 'Core 知识文档的可见范围与草稿状态常量必须可解析')

const {
  OA_KNOWLEDGE_VISIBILITY,
  OA_KNOWLEDGE_VISIBILITY_TEXT,
  OA_KNOWLEDGE_STATUS,
  OA_KNOWLEDGE_STATUS_TEXT,
  OA_KNOWLEDGE_TITLE_MAX,
  OA_KNOWLEDGE_VERSION_NOTE_MAX,
  oaKnowledgeStatusChip,
} = loadTs('../src/api/oa.ts')
assert.equal(OA_KNOWLEDGE_VISIBILITY.team, coreTeamVisibility[1], '可见范围取值必须跟 Core 常量')
assert.equal(OA_KNOWLEDGE_STATUS.draft, coreDraftStatus[1], '草稿状态取值必须跟 Core 常量')
assert.deepEqual(Object.keys(OA_KNOWLEDGE_VISIBILITY_TEXT), [coreTeamVisibility[1]], 'Core 只支持 TEAM，本端不得多出可选可见范围')
assert.equal(Object.keys(OA_KNOWLEDGE_STATUS_TEXT).length, 1, 'Core 只有 DRAFT 一个状态，文案表不得预先编状态')
assert.equal(oaKnowledgeStatusChip(OA_KNOWLEDGE_STATUS.draft), 'is-accent')

const knowledgeDtoSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/OA/Hui.Core.OA.Application.Contracts/OaKnowledgeDtos.cs'),
  'utf8'
)
assert.equal(
  OA_KNOWLEDGE_TITLE_MAX,
  Number(knowledgeDtoSource.match(/StringLength\((\d+)\)\]\s*public string Title/)[1]),
  '标题上限必须跟 Core StringLength'
)
assert.equal(
  OA_KNOWLEDGE_VERSION_NOTE_MAX,
  Number(knowledgeDtoSource.match(/StringLength\((\d+)\)\]\s*public string\? VersionNote/)[1]),
  '版本说明上限必须跟 Core StringLength'
)
assert.match(knowledgeDtoSource, /\[Required\] public string Content/, 'Core 正文只必填不限长')
assert.match(knowledgeDtoSource, /public string\? Keyword/, '列表关键字检索依赖 Core 的 Keyword 查询字段')

const knowledgePageSource = fs.readFileSync(path.join(__dirname, '../src/pages/oa/knowledge.vue'), 'utf8')
const knowledgeDocSource = fs.readFileSync(path.join(__dirname, '../src/pages/oa/knowledge-doc.vue'), 'utf8')
assert.match(oaConfigSource, /knowledgeDocuments: '\/api\/v1\/oa\/knowledge-documents'/, '知识文档列表路径必须对齐 Core')
assert.match(oaConfigSource, /knowledgeDocument: \(id: string\) => `\/api\/v1\/oa\/knowledge-documents\/\$\{id\}`/, '知识文档详情路径必须对齐 Core')
assert.match(oaConfigSource, /knowledgeVersions: \(id: string\) => `\/api\/v1\/oa\/knowledge-documents\/\$\{id\}\/versions`/, '版本端点路径必须对齐 Core')
// 本端还没有项目工作台，创建只建不带项目的文档；接项目选择要连 OaCollaborationController 一起做
assert.doesNotMatch(oaConfigSource, /\/api\/v1\/oa\/projects/, '带项目创建属于项目上下文批次，本端不得先行接路径')
const createDocFnSource = apiOaSource.slice(
  apiOaSource.indexOf('export function createOaKnowledgeDocument'),
  apiOaSource.indexOf('export function listOaKnowledgeVersions')
)
assert.doesNotMatch(createDocFnSource, /projectId/, '创建文档不得带本端无法取到的 projectId')
assert.match(createDocFnSource, /visibility: OA_KNOWLEDGE_VISIBILITY\.team/, '创建必须显式带 Core 唯一支持的可见范围')

assert.match(knowledgePageSource, /usePagedList/, '知识文档列表必须走统一分页')
assert.match(knowledgePageSource, /confirm-type="search"/, '关键字检索要支持回车触发')
assert.match(knowledgePageSource, /clearKeyword/, '关键字必须可清空，否则会看着像筛选坏了')
assert.doesNotMatch(knowledgePageSource, /STATUS_FILTERS/, 'Core 只有 DRAFT 一个状态，列表不得造状态筛选')
assert.match(knowledgePageSource, /users\.nameOf\(row\.createdBy\)/, '创建人姓名要走 users store 批量解析')
assert.match(knowledgePageSource, /OA_KNOWLEDGE_TITLE_MAX/, '标题上限要在本端先拦一次')
assert.match(knowledgeDocSource, /<textarea[\s\S]*?\/>/, '正文编辑必须有输入区')
const contentTextareaTag = knowledgeDocSource.match(/<textarea[\s\S]*?\/>/)[0]
assert.doesNotMatch(contentTextareaTag, /maxlength/, 'Core 正文不限长，本端不得自设长度上限')
assert.match(knowledgeDocSource, /expectedRevision: item\.value\.revision/, '追加版本必须带回服务端乐观版本')
assert.doesNotMatch(knowledgeDocSource, /expectedRevision: .*revision \+ 1/, '客户端不得自增版本号')
assert.match(knowledgeDocSource, /OA_KNOWLEDGE_STATUS\.draft/, '写新版入口必须按服务端 DRAFT 门禁')
assert.match(knowledgeDocSource, /listOaKnowledgeVersions/, '版本历史必须走分页端点')
assert.match(knowledgeDocSource, /刷新失败不能报成保存失败/, '保存成功后的刷新失败不得伪装成保存失败')
assert.match(knowledgeDocSource, /versions\.load\(true\)\.catch/, '版本历史加载失败要有可重试的失败态')
assert.doesNotMatch(knowledgeDocSource, /发布|归档/, 'Core 没有发布端点前本端不得出现发布动作')

assert.ok(knowledgePageSource && pagesJsonSource.includes('"path": "pages/oa/knowledge"'), '知识文档列表必须登记路由')
assert.ok(pagesJsonSource.includes('"path": "pages/oa/knowledge-doc"'), '知识文档详情必须登记路由')
assert.match(indexPageSource, /url: '\/pages\/oa\/knowledge'/, '首页入口必须能进知识文档')

console.log('[PASS] OA 知识文档可见范围、版本并发与页面门禁一致性审查通过')

// OPT13 重复点击：只对「服务端没有幂等命令」的写操作要求本端防重，不做成全站规则
const gradeSqlSource = fs.readFileSync(
  path.join(__dirname, '../../Core/sql/064_school_attendance_exam_grade.sql'),
  'utf8'
)
assert.match(
  gradeSqlSource,
  /uk_school_course_grade unique \(teaching_class_id, student_id\)/,
  '成绩表唯一约束变了要重判重复提交的后果'
)
const gradePortalSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/School/Hui.Core.School.Application/SchoolPortalService.cs'),
  'utf8'
)
const gradeSaveBody = gradePortalSource.slice(
  gradePortalSource.indexOf('SaveTeacherCourseGradeAsync'),
  gradePortalSource.indexOf('SaveTeacherCourseGradeAsync') + 4000
)
assert.doesNotMatch(gradeSaveBody, /CommandId/, '成绩保存没有幂等命令，重复请求会撞唯一约束报错')

const gradeEntrySource = fs.readFileSync(path.join(__dirname, '../src/pages/school/grade-entry.vue'), 'utf8')
const saveEditorBody = gradeEntrySource.slice(
  gradeEntrySource.indexOf('async function saveEditor'),
  gradeEntrySource.indexOf('async function submitGrades')
)
assert.match(saveEditorBody, /saving\.value/, '逐生成绩保存必须防重复点击')
assert.match(saveEditorBody, /finally \{\s*saving\.value = false/, '保存状态必须在 finally 复位，失败后不能永久锁住')
assert.match(gradeEntrySource, /\{\{ saving \? '保存中' : '保存' \}\}/, '按钮要有进行态文案，与同页提交按钮同口径')
const examScoresSource = fs.readFileSync(path.join(__dirname, '../src/pages/school/exam-scores.vue'), 'utf8')
assert.match(examScoresSource, /if \(!exam \|\| saving\.value\) \{/, '考试分保存的既有防重不得回退')

const knowledgePageForGuard = fs.readFileSync(path.join(__dirname, '../src/pages/oa/knowledge.vue'), 'utf8')
const createBody = knowledgePageForGuard.slice(
  knowledgePageForGuard.indexOf('async function create'),
  knowledgePageForGuard.indexOf('function openDetail')
)
assert.match(createBody, /creating\.value/, '新建知识文档必须防重复点击')
assert.match(createBody, /finally \{\s*creating\.value = false/, '创建状态必须复位')
// 创建入参没有 CommandId，连点会落两篇同名草稿
const knowledgeCreateBody = knowledgeServiceSource.slice(
  knowledgeServiceSource.indexOf('CreateDocumentAsync'),
  knowledgeServiceSource.indexOf('GetVersionsAsync')
)
assert.doesNotMatch(knowledgeCreateBody, /CommandId/, 'Core 创建知识文档没有幂等命令，本端防重不能撤')

console.log('[PASS] OPT13 无幂等命令写操作的重复点击防护审查通过')

const scheduleDtoSource = fs.readFileSync(
  path.join(__dirname, '../../Core/modules/OA/Hui.Core.OA.Application.Contracts/OaDtos.cs'),
  'utf8'
)
const scheduleSaveInput = scheduleDtoSource.slice(
  scheduleDtoSource.indexOf('class SaveOaScheduleInput'),
  scheduleDtoSource.indexOf('class OaScheduleDto')
)
assert.match(scheduleSaveInput, /StringLength\(30\)\] public string ScheduleType/, '日程类型仍是自由文本，上限 30')
assert.doesNotMatch(scheduleSaveInput, /enum/, 'ScheduleType 不是服务端枚举')
for (const verbTemplate of [
  ['HttpGet', 'schedules'],
  ['HttpPost', 'schedules/save'],
  ['HttpDelete', 'schedules/{id:guid}'],
]) {
  assert.ok(
    oaControllerSource.includes(`[${verbTemplate[0]}("${verbTemplate[1]}")]`),
    `Core 缺少 ${verbTemplate[0]} ${verbTemplate[1]}`
  )
}
assert.match(oaConfigSource, /schedules: '\/api\/v1\/oa\/schedules'/)
assert.match(oaConfigSource, /saveSchedule: '\/api\/v1\/oa\/schedules\/save'/)
assert.match(pagesJsonSource, /pages\/oa\/schedules/)
assert.match(pagesJsonSource, /pages\/oa\/schedule-form/)
const scheduleListSource = fs.readFileSync(path.join(__dirname, '../src/pages/oa/schedules.vue'), 'utf8')
const scheduleFormSource = fs.readFileSync(path.join(__dirname, '../src/pages/oa/schedule-form.vue'), 'utf8')
assert.match(scheduleListSource, /sameScheduleOwner/, '日程列表必须在换号后丢弃上一账号的结果')
assert.match(scheduleFormSource, /saving\.value \|\| deleting\.value/, '日程保存和删除必须防重复点击')
assert.match(scheduleFormSource, /toastError\(error, '日程保存失败'\)/, '日程保存失败必须提示')
assert.doesNotMatch(scheduleFormSource, /签到/, '日程页不得接会议签到')

console.log('[PASS] OA 日程列表、保存、删除与换号门禁一致性审查通过')
console.log('>>> [UniAppWork] 所有契约断言 100% 通过！')


