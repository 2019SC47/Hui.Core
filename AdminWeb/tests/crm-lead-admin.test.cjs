const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8')

const crmApi = read('src/api/crm.ts')
const lead = read('src/views/crm/lead/index.vue')
const routes = read('src/router/routes.ts')
// 契约以 Core 实际源码为准，双端对照防止臆造字段与端点
const coreDtos = read('../Core/modules/CRM/Hui.Core.CRM.Admin.Application.Contracts/CrmLeadDtos.cs')
const coreController = read('../Core/modules/CRM/Hui.Core.CRM.Admin.HttpApi/Controllers/CrmLeadAdminController.cs')

// ---------- 调用路径与 Core Controller 一一对应 ----------

assert.match(crmApi, /get\('\/admin\/crm\/leads', /, '缺线索列表接口')
assert.match(crmApi, /get\(`\/admin\/crm\/leads\/\$\{id\}`\)/, '缺线索详情接口')
assert.match(crmApi, /post\('\/admin\/crm\/leads\/save', input\)/, '缺线索保存接口')
assert.match(crmApi, /get\('\/admin\/crm\/owners\/options', /, '缺负责人选项接口')
assert.match(crmApi, /get\(`\/admin\/crm\/leads\/\$\{leadId\}\/activities`, /, '缺跟进列表接口')
assert.match(crmApi, /post\(`\/admin\/crm\/leads\/\$\{leadId\}\/activities`, input\)/, '缺跟进登记接口')

assert.match(coreController, /\[HttpGet\("leads"\)\]/)
assert.match(coreController, /\[HttpGet\("leads\/\{id:guid\}"\)\]/)
assert.match(coreController, /\[HttpPost\("leads\/save"\)\]/)
assert.match(coreController, /\[HttpGet\("owners\/options"\)\]/)
assert.match(coreController, /\[HttpGet\("leads\/\{id:guid\}\/activities"\)\]/)
assert.match(coreController, /\[HttpPost\("leads\/\{id:guid\}\/activities"\)\]/)

// 首片无商机/转客户/删除/导入端点：全部请求路径必须落在已知白名单内
const apiUrls = [...crmApi.matchAll(/\/admin\/crm[a-zA-Z/${}._]*/g)].map(m => m[0]).sort()
assert.deepEqual(apiUrls, [
  '/admin/crm/leads',
  '/admin/crm/leads/${id}',
  '/admin/crm/leads/${leadId}/activities',
  '/admin/crm/leads/${leadId}/activities',
  '/admin/crm/leads/save',
  '/admin/crm/owners/options'
], 'crm.ts 请求路径超出契约白名单')
assert.doesNotMatch(crmApi, /\bdel\(|\.put\(/, 'crm.ts 出现契约外方法')
assert.doesNotMatch(lead, /prop="id"/, '列表不得展示内部 Guid 列')

// ---------- DTO 与 Core 源码反向对照 ----------

for (const name of ['Id', 'Title', 'CompanyName', 'ContactName', 'ContactPhone', 'OwnerUserId',
  'OwnerName', 'Description', 'Revision', 'CreatedAt', 'UpdatedAt']) {
  assert.ok(coreDtos.includes(`${name} { get; set; }`), `CrmLeadDto 缺字段 ${name}`)
  assert.match(crmApi, new RegExp(`\\b${name.charAt(0).toLowerCase() + name.slice(1)}[?]?:"?`), `前端 CrmLead 缺字段 ${name}`)
}
for (const name of ['CommandId', 'ExpectedRevision', 'Content', 'OccurredAt']) {
  assert.ok(coreDtos.includes(`${name} { get; set; }`), `AddCrmActivityInput 缺字段 ${name}`)
}
assert.ok(coreDtos.includes('record CrmLeadSaveResult(Guid Id, int Revision)'), 'SaveCrmLeadResult 契约变动')
assert.ok(coreDtos.includes('record CrmActivityResult(Guid Id, int LeadRevision, bool Replayed)'), 'CrmActivityResult 契约变动')
assert.match(crmApi, /leadRevision: number/, '前端缺 leadRevision')
assert.match(crmApi, /replayed: boolean/, '前端缺 replayed')

// ---------- 列表：失败不落空态，错误态可重试 ----------

const loadLeads = lead.slice(lead.indexOf('async function loadLeads'), lead.indexOf('function handlePageChange'))
assert.match(loadLeads, /loadError\.value = true/, '列表失败未置错误态')
assert.match(lead, /<ErrorState v-if="loadError" @retry="loadLeads" \/>/, '列表空插槽缺错误态分支')
assert.match(
  lead,
  /query\.keyword \|\| query\.ownerUserId \? '没有找到符合条件的线索'/,
  '筛选空态未区分'
)

// ---------- 保存：在途锁 + 条件更新 ----------

assert.match(lead, /:loading="saving" @click="saveLead"/, '保存按钮缺在途锁')
const saveLeadBody = lead.slice(lead.indexOf('async function saveLead'), lead.indexOf('function openDetail'))
assert.match(saveLeadBody, /saving\.value = true/, '保存未加锁')
assert.match(saveLeadBody, /expectedRevision: form\.id \? form\.expectedRevision : undefined/, '编辑未携带 expectedRevision')
assert.match(saveLeadBody, /finally \{\s*saving\.value = false/, '保存未在 finally 解锁')

// ---------- 详情：404 与失败态分离，票号丢弃迟到响应 ----------

assert.match(lead, /detailNotFound\.value = true/, '详情未处理 404')
assert.match(lead, /response\?\.status === 404/, '详情未按状态码识别 404')
assert.match(lead, /:show-retry="false"\s+description="这条线索无法查看，可能已不在你的数据范围内。"/, '404 文案或重试配置不符')
assert.match(lead, /const ticket = \+\+detailTicket/, '详情缺票号')
assert.match(lead, /if \(ticket !== detailTicket\) return/, '详情未校验票号')

// ---------- 跟进：commandId 重试复用 + 版本回写 + 在途锁 ----------

assert.match(lead, /commandId: activityCommandId/, '跟进未携带 commandId')
assert.match(lead, /if \(fingerprint !== lastActivityFingerprint\) \{[\s\S]{0,80}activityCommandId = newCommandId\(\)/, '跟进内容变更后未换新命令')
assert.match(lead, /detail\.revision = result\.leadRevision/, '跟进成功未按 leadRevision 刷新线索版本')
assert.match(lead, /:loading="activitySaving" @click="submitActivity"/, '跟进提交缺在途锁')
const submitActivity = lead.slice(lead.indexOf('async function submitActivity'), lead.lastIndexOf('onMounted('))
assert.match(submitActivity, /activitySaving\.value = true/, '跟进未加锁')
assert.match(submitActivity, /finally \{\s*activitySaving\.value = false/, '跟进未在 finally 解锁')
assert.match(lead, /occurredAt: toOffsetIso\(occurredAt\)/, '发生时间未按带时区 ISO8601 提交')

// ---------- 负责人：远程选项分页，不拉全量 ----------

assert.match(lead, /getCrmOwnerOptionsApi\(\{ pageIndex: 1, pageSize: 50/, '负责人选项未按分页取')

// ---------- 路由：seed 前本地联调入口 ----------

assert.match(routes, /path: 'crm\/leads'/, 'routes.ts 缺 CRM 线索本地路由')
assert.match(routes, /@\/views\/crm\/lead\/index\.vue/, '路由未指向 CRM 线索页面')

console.log('crm-lead-admin: all assertions passed')
