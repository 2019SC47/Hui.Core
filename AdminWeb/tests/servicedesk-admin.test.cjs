const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8')

const sdApi = read('src/api/serviceDesk.ts')
const desk = read('src/views/serviceDesk/request/index.vue')
const routes = read('src/router/routes.ts')
// 契约以 Core 实际源码为准，双端对照防止臆造字段与端点
const coreDtos = read('../Core/modules/ServiceDesk/Hui.Core.ServiceDesk.Application.Contracts/ServiceDeskDtos.cs')
const coreAdminContracts = read('../Core/modules/ServiceDesk/Hui.Core.ServiceDesk.Admin.Application.Contracts/IServiceDeskAdminService.cs')
const coreController = read('../Core/modules/ServiceDesk/Hui.Core.ServiceDesk.Admin.HttpApi/Controllers/ServiceDeskAdminController.cs')
const coreStatuses = read('../Core/modules/ServiceDesk/Hui.Core.ServiceDesk.Domain/ServiceDeskStatuses.cs')

// ---------- 调用路径与 Core Controller 一一对应 ----------

assert.match(sdApi, /get\('\/admin\/service-desk\/requests', /, '缺工单列表接口')
assert.match(sdApi, /get\(`\/admin\/service-desk\/requests\/\$\{id\}`\)/, '缺工单详情接口')
assert.match(sdApi, /get\('\/admin\/service-desk\/handlers\/options', /, '缺处理人选项接口')
assert.match(sdApi, /get\(`\/admin\/service-desk\/requests\/\$\{requestId\}\/notes`, /, '缺处理记录列表接口')
assert.match(sdApi, /post\(`\/admin\/service-desk\/requests\/\$\{requestId\}\/assign`, input\)/, '缺指派接口')
assert.match(sdApi, /post\(`\/admin\/service-desk\/requests\/\$\{requestId\}\/notes`, input\)/, '缺处理登记接口')

assert.match(coreController, /\[HttpGet\("requests"\)\]/)
assert.match(coreController, /\[HttpGet\("requests\/\{id:guid\}"\)\]/)
assert.match(coreController, /\[HttpGet\("handlers\/options"\)\]/)
assert.match(coreController, /\[HttpGet\("requests\/\{id:guid\}\/notes"\)\]/)
assert.match(coreController, /\[HttpPost\("requests\/\{id:guid\}\/assign"\)\]/)
assert.match(coreController, /\[HttpPost\("requests\/\{id:guid\}\/notes"\)\]/)

// 首片无创建（用户线）/关闭/完成/SLA 端点：全部请求路径必须落在已知白名单内
const apiUrls = [...sdApi.matchAll(/\/admin\/service-desk[a-zA-Z/${}._]*/g)].map(m => m[0]).sort()
assert.deepEqual(apiUrls, [
  '/admin/service-desk/handlers/options',
  '/admin/service-desk/requests',
  '/admin/service-desk/requests/${id}',
  '/admin/service-desk/requests/${requestId}/assign',
  '/admin/service-desk/requests/${requestId}/notes',
  '/admin/service-desk/requests/${requestId}/notes'
], 'serviceDesk.ts 请求路径超出契约白名单')
assert.doesNotMatch(sdApi, /\bdel\(|\.put\(/, 'serviceDesk.ts 出现契约外方法')
assert.doesNotMatch(sdApi, /admin\/service-desk\/[^\s'`]*(close|complete|finish|sla)/i, 'api 层出现关闭/完成/SLA/用户线臆造端点')
assert.doesNotMatch(sdApi, /ServiceDeskCreateResult/, '用户线创建契约不得出现在管理端 api')
assert.doesNotMatch(desk, /关闭工单|完成工单|结单|SLA/, '页面出现无后端语义的关闭/完成/SLA 入口')

// ---------- DTO 与 Core 源码反向对照 ----------

for (const name of ['Id', 'Title', 'Description', 'Status', 'RequesterUserId', 'RequesterName',
  'AssigneeUserId', 'AssigneeName', 'Revision', 'CreatedAt', 'UpdatedAt']) {
  assert.ok(coreDtos.includes(`${name} { get; set; }`), `ServiceDeskRequestDto 缺字段 ${name}`)
  assert.match(sdApi, new RegExp(`\\b${name.charAt(0).toLowerCase() + name.slice(1)}[?]?:"?`), `前端 ServiceDeskRequest 缺字段 ${name}`)
}
for (const name of ['Id', 'Kind', 'Content', 'AssigneeUserId', 'RequestRevision', 'CreatedBy', 'CreatedByName', 'CreatedAt']) {
  assert.ok(coreDtos.includes(`${name} { get; set; }`), `ServiceDeskNoteDto 缺字段 ${name}`)
  assert.match(sdApi, new RegExp(`\\b${name.charAt(0).toLowerCase() + name.slice(1)}[?]?:"?`), `前端 ServiceDeskNote 缺字段 ${name}`)
}
for (const name of ['UserId', 'EmployeeNo', 'Name']) {
  assert.ok(coreAdminContracts.includes(`${name} { get; set; }`), `ServiceDeskHandlerDto 缺字段 ${name}`)
  assert.match(sdApi, new RegExp(`\\b${name.charAt(0).toLowerCase() + name.slice(1)}`), `前端 ServiceDeskHandlerOption 缺字段 ${name}`)
}
for (const name of ['CommandId', 'ExpectedRevision', 'AssigneeUserId', 'Content']) {
  assert.ok(coreAdminContracts.includes(`${name} { get; set; }`), `AssignServiceDeskRequestInput 缺字段 ${name}`)
}
assert.ok(coreAdminContracts.includes('public sealed class AddServiceDeskNoteInput'), 'AddServiceDeskNoteInput 契约变动')
assert.ok(
  coreAdminContracts.includes('record ServiceDeskCommandResult(Guid Id, int Revision, string Status, bool Replayed)'),
  'ServiceDeskCommandResult 契约变动'
)
assert.match(sdApi, /replayed: boolean/, '前端缺 replayed')
assert.match(sdApi, /revision: number/, '前端缺 revision')
assert.match(sdApi, /status: string/, '前端缺 status')

// ---------- 状态只有 OPEN/ASSIGNED/PROCESSING，与 Core 状态机一致 ----------

assert.ok(coreStatuses.includes('Open = "OPEN"'), 'Core 状态枚举变动')
assert.ok(coreStatuses.includes('Assigned = "ASSIGNED"'), 'Core 状态枚举变动')
assert.ok(coreStatuses.includes('Processing = "PROCESSING"'), 'Core 状态枚举变动')
assert.match(desk, /\{ OPEN: '待指派', ASSIGNED: '已指派', PROCESSING: '处理中' \}/, '状态文案与 Core 三态不一致')
assert.doesNotMatch(sdApi + desk, /'CLOSED'|'COMPLETED'|'CANCELLED'/, '出现 Core 不存在的状态')

// ---------- 列表：失败不落空态，错误态可重试 ----------

const loadRequests = desk.slice(desk.indexOf('async function loadRequests'), desk.indexOf('function handlePageChange'))
assert.match(loadRequests, /loadError\.value = true/, '列表失败未置错误态')
assert.match(desk, /<ErrorState v-if="loadError" @retry="loadRequests" \/>/, '列表空插槽缺错误态分支')
assert.match(desk, /query\.keyword \|\| query\.status \? '没有找到符合条件的工单'/, '筛选空态未区分')

// ---------- 指派：在途锁 + commandId 指纹复用 + expectedRevision + 版本回写 ----------

assert.match(desk, /:loading="assignSaving" @click="submitAssign"/, '指派按钮缺在途锁')
const submitAssign = desk.slice(desk.indexOf('async function submitAssign'), desk.indexOf('function toggleNoteForm'))
assert.match(submitAssign, /assignSaving\.value = true/, '指派未加锁')
assert.match(submitAssign, /finally \{\s*assignSaving\.value = false/, '指派未在 finally 解锁')
assert.match(submitAssign, /commandId: assignCommandId/, '指派未携带 commandId')
assert.match(submitAssign, /if \(fingerprint !== lastAssignFingerprint\) \{[\s\S]{0,80}assignCommandId = newCommandId\(\)/, '指派内容变更后未换新命令')
assert.match(submitAssign, /expectedRevision: detail\.revision/, '指派未携带 expectedRevision')
assert.match(submitAssign, /detail\.status = result\.status/, '指派成功未按返回刷新状态')
assert.match(submitAssign, /detail\.revision = result\.revision/, '指派成功未按返回刷新版本')
// 后端约定：成功即命令已消费，下次提交走新命令；失败重试才复用原命令
assert.match(submitAssign, /detail\.revision = result\.revision[\s\S]{0,200}assignCommandId = newCommandId\(\)/, '指派成功后未重置命令指纹')

// ---------- 处理记录：OPEN 阻断登记 + 在途锁 + commandId 复用 ----------

assert.match(desk, /v-if="requestDetail\.status !== 'OPEN'"/, 'OPEN 工单仍显示登记处理入口')
assert.match(desk, /if \(detail\.status === 'OPEN'\) return/, '登记处理缺 OPEN 前置阻断')
assert.match(desk, /待指派工单需先指派处理人，才能登记处理记录。/, 'OPEN 工单缺指引提示')
assert.match(desk, /:loading="noteSaving" @click="submitNote"/, '登记处理按钮缺在途锁')
const submitNote = desk.slice(desk.indexOf('async function submitNote'), desk.lastIndexOf('onMounted('))
assert.match(submitNote, /noteSaving\.value = true/, '登记处理未加锁')
assert.match(submitNote, /finally \{\s*noteSaving\.value = false/, '登记处理未在 finally 解锁')
assert.match(submitNote, /commandId: noteCommandId/, '登记处理未携带 commandId')
assert.match(submitNote, /if \(content !== lastNoteFingerprint\) \{[\s\S]{0,80}noteCommandId = newCommandId\(\)/, '处理内容变更后未换新命令')
assert.match(submitNote, /expectedRevision: detail\.revision/, '登记处理未携带 expectedRevision')
const revisionWrites = (desk.match(/detail\.revision = result\.revision/g) || []).length
assert.ok(revisionWrites >= 2, '指派与登记处理均需回写 revision')
assert.match(submitNote, /detail\.revision = result\.revision[\s\S]{0,200}noteCommandId = newCommandId\(\)/, '登记处理成功后未重置命令指纹')

// ---------- 详情：404 与失败态分离，票号丢弃迟到响应 ----------

assert.match(desk, /detailNotFound\.value = true/, '详情未处理 404')
assert.match(desk, /response\?\.status === 404/, '详情未按状态码识别 404')
assert.match(desk, /:show-retry="false"\s+description="这条工单无法查看，可能已不在你的数据范围内。"/, '404 文案或重试配置不符')
assert.match(desk, /const ticket = \+\+detailTicket/, '详情缺票号')
assert.match(desk, /if \(ticket !== detailTicket\) return/, '详情未校验票号')
assert.match(desk, /const ticket = \+\+noteTicket/, '处理记录缺票号')
assert.match(desk, /if \(ticket !== noteTicket\) return/, '处理记录未校验票号')
assert.doesNotMatch(desk, /prop="id"/, '列表不得展示内部 Guid 列')

// ---------- 处理人：远程选项分页，不拉全量 ----------

assert.match(desk, /getServiceDeskHandlerOptionsApi\(\{ pageIndex: 1, pageSize: 50/, '处理人选项未按分页取')

// ---------- 路由：seed 前本地联调入口 ----------

assert.match(routes, /path: 'service-desk\/requests'/, 'routes.ts 缺服务工单本地路由')
assert.match(routes, /@\/views\/serviceDesk\/request\/index\.vue/, '路由未指向服务工单页面')

console.log('servicedesk-admin: all assertions passed')
