const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8')

const qmsApi = read('src/api/qms.ts')
const itemPage = read('src/views/qms/inspection-item/index.vue')
const planPage = read('src/views/qms/inspection-plan/index.vue')
const routes = read('src/router/routes.ts')
// 契约以 Core 实际源码为准，双端对照防止臆造字段与端点
const coreContracts = read('../Core/modules/QMS/Hui.Core.QMS.Admin.Application.Contracts/InspectionContracts.cs')
const coreController = read('../Core/modules/QMS/Hui.Core.QMS.Admin.HttpApi/Controllers/InspectionAdminController.cs')

// ---------- 调用路径与 Core Controller 一一对应 ----------

assert.match(qmsApi, /get\('\/admin\/qms\/inspection-items', /, '缺检验项目列表接口')
assert.match(qmsApi, /get\(`\/admin\/qms\/inspection-items\/\$\{id\}`\)/, '缺检验项目详情接口')
assert.match(qmsApi, /post\('\/admin\/qms\/inspection-items\/save', input\)/, '缺检验项目保存接口')
assert.match(qmsApi, /get\('\/admin\/qms\/inspection-plans', /, '缺检验方案列表接口')
assert.match(qmsApi, /get\(`\/admin\/qms\/inspection-plans\/\$\{id\}`\)/, '缺检验方案详情接口')
assert.match(qmsApi, /post\('\/admin\/qms\/inspection-plans\/save', input\)/, '缺检验方案保存接口')

assert.match(coreController, /\[HttpGet\("inspection-items"\)\]/)
assert.match(coreController, /\[HttpGet\("inspection-items\/\{id:guid\}"\)\]/)
assert.match(coreController, /\[HttpPost\("inspection-items\/save"\)\]/)
assert.match(coreController, /\[HttpGet\("inspection-plans"\)\]/)
assert.match(coreController, /\[HttpGet\("inspection-plans\/\{id:guid\}"\)\]/)
assert.match(coreController, /\[HttpPost\("inspection-plans\/save"\)\]/)

// 首片无删除/IQC任务/结果/放行改判端点：全部请求路径必须落在已知白名单内
const apiUrls = [...qmsApi.matchAll(/\/admin\/qms[a-zA-Z/${}._-]*/g)].map(m => m[0]).sort()
assert.deepEqual(apiUrls, [
  '/admin/qms/inspection-items',
  '/admin/qms/inspection-items/${id}',
  '/admin/qms/inspection-items/save',
  '/admin/qms/inspection-plans',
  '/admin/qms/inspection-plans/${id}',
  '/admin/qms/inspection-plans/save'
], 'qms.ts 请求路径超出契约白名单')
assert.doesNotMatch(qmsApi, /\bdel\(|\.put\(/, 'qms.ts 出现契约外方法')
for (const page of [itemPage, planPage, qmsApi]) {
  assert.doesNotMatch(page, /IQC|放行|改判|结果草稿|inspection-tasks|results|release/, '出现未交付能力入口')
  assert.doesNotMatch(page, /prop="id"/, '列表不得展示内部 Guid 列')
}

// ---------- DTO 与 Core 源码反向对照 ----------

for (const name of ['Id', 'Code', 'Name', 'MeasurementType', 'Unit', 'Enabled', 'Revision']) {
  assert.ok(coreContracts.includes(`${name} { get; set; }`), `InspectionItemDto 缺字段 ${name}`)
  assert.match(qmsApi, new RegExp(`\\b${name.charAt(0).toLowerCase() + name.slice(1)}[?]?:"?`), `前端 InspectionItem 缺字段 ${name}`)
}
for (const name of ['LineNo', 'InspectionItemId', 'ItemCode', 'ItemName', 'MeasurementType', 'Unit', 'ItemEnabled', 'AcceptanceCriteria', 'IsRequired']) {
  assert.ok(coreContracts.includes(`${name} { get; set; }`), `InspectionPlanLineDto 缺字段 ${name}`)
}
for (const name of ['Id', 'ExpectedRevision', 'Code', 'Name', 'MeasurementType', 'Unit', 'Enabled']) {
  assert.ok(coreContracts.includes(`${name} { get; set; }`), `SaveInspectionItemInput 缺字段 ${name}`)
}
for (const name of ['Id', 'ExpectedRevision', 'Code', 'Name', 'Enabled', 'Lines']) {
  assert.ok(coreContracts.includes(`${name} { get; set; }`), `SaveInspectionPlanInput 缺字段 ${name}`)
}
for (const name of ['InspectionItemId', 'AcceptanceCriteria', 'IsRequired']) {
  assert.ok(coreContracts.includes(`${name} { get; set; }`), `SaveInspectionPlanLineInput 缺字段 ${name}`)
}
assert.match(qmsApi, /lines: InspectionPlanLine\[\]/, '前端方案详情缺 lines')
assert.match(qmsApi, /lines: SaveInspectionPlanLineInput\[\]/, '前端保存输入缺完整行数组')

// ---------- 检验项目页：列表失败态、空态分叉、保存条件更新 ----------

const loadItems = itemPage.slice(itemPage.indexOf('async function loadItems'), itemPage.indexOf('function handlePageChange'))
assert.match(loadItems, /loadError\.value = true/, '列表失败未置错误态')
assert.match(itemPage, /<ErrorState v-if="loadError" @retry="loadItems" \/>/, '列表空插槽缺错误态分支')
assert.match(
  itemPage,
  /query\.keyword \|\| query\.enabled !== undefined \? '没有找到符合条件的检验项目'/,
  '筛选空态未区分'
)

assert.match(itemPage, /:loading="saving" @click="saveItem"/, '保存按钮缺在途锁')
const saveItemBody = itemPage.slice(itemPage.indexOf('async function saveItem'), itemPage.indexOf('onMounted('))
assert.match(saveItemBody, /saving\.value = true/, '保存未加锁')
assert.match(saveItemBody, /expectedRevision: form\.id \? form\.expectedRevision : undefined/, '编辑未携带 expectedRevision')
assert.match(saveItemBody, /finally \{\s*saving\.value = false/, '保存未在 finally 解锁')
assert.match(saveItemBody, /unit: form\.measurementType === 'quantitative' \? form\.unit\.trim\(\) \|\| null : null/, '定性项目单位未归空')
assert.match(itemPage, /定量检验项目必须填写单位/, '定量缺单位前端校验')
assert.match(itemPage, /:disabled="form\.measurementType !== 'quantitative'"/, '定性时单位输入未禁用')

// ---------- 检验方案页：详情回查、票号、404 分态 ----------

assert.match(planPage, /const ticket = \+\+detailTicket/, '方案编辑缺详情票号')
assert.match(planPage, /if \(ticket !== detailTicket\) return/, '方案编辑未校验票号丢弃迟到响应')
assert.match(planPage, /response\?\.status === 404/, '方案编辑未按状态码识别 404')
assert.match(
  planPage,
  /:show-retry="false"\s+description="这条检验方案无法查看，可能已不在你的数据范围内。"/,
  '404 文案或重试配置不符'
)
assert.match(planPage, /form\.expectedRevision = detail\.revision/, '编辑修订号未取自详情回查')

// ---------- 检验方案页：行明细校验与完整提交 ----------

assert.match(planPage, /required: true, whitespace: true, message: '请选择检验项目'/, '行项目缺必选校验')
assert.match(planPage, /required: true, whitespace: true, message: '请填写验收标准'/, '行标准缺必填校验')
assert.match(planPage, /maxlength="1000"/, '验收标准未限 1000 字')
assert.match(planPage, /请至少添加一行检验项/, '空行明细未拦截')
assert.match(planPage, /选择了同一检验项目，请合并/, '重复项目未拦截')
assert.match(planPage, /const MAX_LINES = 500/, '缺 500 行上限常量')
assert.match(planPage, /form\.lines\.length >= MAX_LINES/, '添加行未按上限拦截')
assert.match(planPage, /部分检验项目已停用，保存前请更换为启用中的项目。/, '停用项目无提示')
assert.match(planPage, /:loading="saving" @click="savePlan"/, '方案保存按钮缺在途锁')
const savePlanBody = planPage.slice(planPage.indexOf('async function savePlan'), planPage.indexOf('onMounted('))
assert.match(savePlanBody, /saving\.value = true/, '方案保存未加锁')
assert.match(savePlanBody, /expectedRevision: form\.id \? form\.expectedRevision : undefined/, '方案编辑未携带 expectedRevision')
assert.match(savePlanBody, /lines: lines\.map\(line => \(\{/, '保存未提交完整行数组')
assert.match(savePlanBody, /acceptanceCriteria: line\.acceptanceCriteria\.trim\(\)/, '行标准未裁剪提交')
assert.match(savePlanBody, /finally \{\s*saving\.value = false/, '方案保存未在 finally 解锁')

// ---------- 行项目候选：远程分页取启用项，不拉全量 ----------

const loadItemOptions = planPage.slice(planPage.indexOf('async function loadItemOptions'), planPage.indexOf('function onItemOptionsVisible'))
assert.match(loadItemOptions, /pageIndex: 1,\s*pageSize: 50,/, '项目候选未按分页取')
assert.match(loadItemOptions, /enabled: true/, '项目候选未限定启用项')

// ---------- 路由：seed 前本地联调入口 ----------

assert.match(routes, /path: 'qms\/inspection-items'/, 'routes.ts 缺检验项目本地路由')
assert.match(routes, /@\/views\/qms\/inspection-item\/index\.vue/, '路由未指向检验项目页面')
assert.match(routes, /path: 'qms\/inspection-plans'/, 'routes.ts 缺检验方案本地路由')
assert.match(routes, /@\/views\/qms\/inspection-plan\/index\.vue/, '路由未指向检验方案页面')

console.log('qms-inspection-admin: all assertions passed')
