const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8')

// 契约以 Core 实际源码为准，双端对照防止臆造字段与端点
const drawingApi = read('src/api/drawing.ts')
const drawingView = read('src/views/drawing/sheet/index.vue')
const wmsApi = read('src/api/wms.ts')
const locationView = read('src/views/wms/location/index.vue')
const putawayView = read('src/views/wms/putaway-task/index.vue')
const srmApi = read('src/api/srm.ts')
const qualificationView = read('src/views/srm/qualification/index.vue')
const reviewDraftView = read('src/views/srm/review-draft/index.vue')
const routes = read('src/router/routes.ts')

const coreDrawingController = read('../Core/modules/Drawing/Hui.Core.Drawing.Admin.HttpApi/Controllers/DrawingAdminController.cs')
const coreDrawingDtos = read('../Core/modules/Drawing/Hui.Core.Drawing.Admin.Application.Contracts/DrawingDtos.cs')
const coreWmsController = read('../Core/modules/WMS/Hui.Core.WMS.Admin.HttpApi/Controllers/WmsAdminController.cs')
const coreWmsDtos = read('../Core/modules/WMS/Hui.Core.WMS.Admin.Application.Contracts/WmsAdminDtos.cs')
const coreSrmController = read('../Core/modules/SRM/Hui.Core.SRM.Admin.HttpApi/Controllers/SrmAdminController.cs')
const coreSrmDtos = read('../Core/modules/SRM/Hui.Core.SRM.Admin.Application.Contracts/SrmAdminDtos.cs')

// ---------- Drawing：路径与 Core Controller 一一对应 ----------

const drawingUrls = [...drawingApi.matchAll(/\/admin\/erp\/drawings[a-zA-Z/${}._]*/g)].map(m => m[0]).sort()
assert.deepEqual(drawingUrls, [
  '/admin/erp/drawings',
  '/admin/erp/drawings/${id}',
  '/admin/erp/drawings/${id}/revisions',
  '/admin/erp/drawings/save'
], 'drawing.ts 请求路径超出契约白名单')
assert.match(coreDrawingController, /\[Route\("api\/v1\/admin\/erp\/drawings"\)\]/)
assert.match(coreDrawingController, /\[HttpPost\("save"\)\]/)
assert.match(coreDrawingController, /\[HttpPost\("\{id:guid\}\/revisions"\)\]/)

for (const field of ['DrawingNo', 'MaterialId', 'Revision', 'RevisionNo', 'Status', 'AttachmentCount', 'Note', 'CreatedByName', 'Revisions']) {
  assert.ok(coreDrawingDtos.includes(`public ${field.includes('(') ? '' : ''}${field} { get; set; }`) || coreDrawingDtos.includes(` ${field} { get; set; }`), `DrawingDtos 缺字段 ${field}`)
}
assert.match(drawingApi, /replayed: boolean/, '前端缺 replayed')
assert.match(drawingApi, /revisionNo: number/, '前端缺 revisionNo')
assert.doesNotMatch(drawingView, /prop="id"/, '图纸列表不得展示内部 Guid 列')

// 保存/开版携带 commandId；同内容重试复用、变更换新命令
assert.match(drawingView, /commandId: saveCommandId/, '保存未携带 commandId')
assert.match(drawingView, /commandId: reviseCommandId/, '开版未携带 commandId')
assert.match(drawingView, /if \(fingerprint !== lastSaveFingerprint\) \{[\s\S]{0,60}saveCommandId = newCommandId\(\)/, '保存内容变更后未换新命令')
// 编辑按详情快照原样回传附件：save 端全量替换，不传会清空
assert.match(drawingView, /attachments: form\.id \? draftAttachments : null/, '编辑保存未回传附件快照')
assert.match(drawingView, /getDrawingSheetApi\(row\.id\)/, '编辑前未回查详情')
// 列表不发 status 假筛选（服务端仅接受空或 draft 且不过滤）
assert.doesNotMatch(drawingView, /status:\s*query\.status/, '图纸列表出现契约外 status 筛选')
// 开新版次携带 expectedRevision
assert.match(drawingView, /expectedRevision: reviseForm\.expectedRevision/, '开版未携带 expectedRevision')

// ---------- WMS：路径与 Core Controller 一一对应 ----------

const wmsUrls = [...wmsApi.matchAll(/\/admin\/wms[a-zA-Z/${}._-]*/g)].map(m => m[0]).sort()
assert.deepEqual(wmsUrls, [
  '/admin/wms/locations',
  '/admin/wms/locations/${id}',
  '/admin/wms/locations/available',
  '/admin/wms/locations/save',
  '/admin/wms/locations/zones',
  '/admin/wms/putaway-tasks',
  '/admin/wms/putaway-tasks/${id}',
  '/admin/wms/warehouses'
], 'wms.ts 请求路径超出契约白名单')
for (const route of ['warehouses', 'locations/zones', 'locations', 'locations/available', 'locations/{id:guid}', 'locations/save', 'putaway-tasks', 'putaway-tasks/{id:guid}']) {
  assert.ok(coreWmsController.includes(`[HttpGet("${route}")]`) || coreWmsController.includes(`[HttpPost("${route}")]`), `WmsAdminController 缺路由 ${route}`)
}
assert.match(coreWmsDtos, /public Guid\? WarehouseId \{ get; set; \}/, 'WmsLocationQuery 契约变动')
assert.match(wmsApi, /warehouseId\?: string/, '前端缺 warehouseId 筛选')

// 库位页：仓库/库区下拉用 WMS 自己的选项端点，不依赖 ERP options
assert.match(locationView, /getWmsWarehouseOptionsApi\(\)/, '仓库下拉未用 WMS 选项端点')
assert.match(locationView, /getWmsLocationZonesApi\(warehouseId\)/, '库区下拉未用 WMS 库区端点')
assert.doesNotMatch(locationView, /admin\/erp\/warehouses/, '库位页不得回退 ERP 仓库接口')
// 保存：新建不带修订号、编辑携带行修订号；在途锁 + finally 解锁
assert.match(locationView, /expectedRevision: form\.id \? form\.expectedRevision : undefined/, '库位编辑未携带 expectedRevision')
const saveLocationBody = locationView.slice(locationView.indexOf('async function saveLocation'))
assert.match(saveLocationBody, /saving\.value = true/, '库位保存未加锁')
assert.match(saveLocationBody, /finally \{\s*saving\.value = false/, '库位保存未在 finally 解锁')
// 库区允许录入新值（库区无独立主数据）
assert.match(locationView, /allow-create/, '库区下拉未允许录入新库区')
assert.doesNotMatch(locationView, /prop="id"/, '库位列表不得展示内部 Guid 列')

// 待上架页：只读，不引入写接口、不出现执行按钮；不发 status 参数（服务端仅支持 PENDING）
assert.doesNotMatch(putawayView, /saveWmsLocationApi|getWmsAvailableLocationsApi/, '待上架页引入了写接口或契约外接口')
assert.doesNotMatch(putawayView, /<el-button[^>]*type="success"/, '待上架页出现主操作按钮')
assert.doesNotMatch(putawayView, /status:\s*query\.status/, '待上架页出现契约外 status 筛选')
assert.match(putawayView, /getWmsPutawayTaskApi\(taskId\)/, '待上架详情未调用详情端点')
assert.match(putawayView, /detailNotFound\.value = true/, '待上架详情未处理 404')

// ---------- SRM：路径与 Core Controller 一一对应 ----------

const srmUrls = [...srmApi.matchAll(/\/admin\/srm[a-zA-Z/${}._-]*/g)].map(m => m[0]).sort()
assert.deepEqual(srmUrls, [
  '/admin/srm/qualifications',
  '/admin/srm/qualifications/${id}',
  '/admin/srm/qualifications/save',
  '/admin/srm/review-drafts',
  '/admin/srm/review-drafts/${id}',
  '/admin/srm/review-drafts/save',
  '/admin/srm/suppliers/options'
], 'srm.ts 请求路径超出契约白名单')
for (const route of ['qualifications', 'qualifications/{id:guid}', 'qualifications/save', 'suppliers/options', 'review-drafts', 'review-drafts/{id:guid}', 'review-drafts/save']) {
  assert.ok(coreSrmController.includes(`[HttpGet("${route}")]`) || coreSrmController.includes(`[HttpPost("${route}")]`), `SrmAdminController 缺路由 ${route}`)
}
for (const field of ['SupplierCode', 'SupplierName', 'Category', 'ExpireState', 'ValidUntil', 'AttachmentCount', 'Conclusion', 'Summary', 'ReviewerName']) {
  assert.ok(coreSrmDtos.includes(` ${field} { get; set; }`) || coreSrmDtos.includes(`? ${field} { get; set; }`), `SrmAdminDtos 缺字段 ${field}`)
}
assert.match(srmApi, /replayed: boolean/, '前端缺 replayed')
assert.doesNotMatch(srmApi, /\bdel\(|\.put\(/, 'srm.ts 出现契约外方法')
assert.doesNotMatch(qualificationView, /admin\/erp\/suppliers/, '供应商下拉不得直连 ERP 端点')

// 资质保存：commandId 指纹复用 + 编辑回传附件快照 + expectedRevision
assert.match(qualificationView, /commandId: saveCommandId/, '资质保存未携带 commandId')
assert.match(qualificationView, /if \(fingerprint !== lastSaveFingerprint\) \{[\s\S]{0,60}saveCommandId = newCommandId\(\)/, '资质内容变更后未换新命令')
assert.match(qualificationView, /attachments: form\.id \? editAttachments : null/, '资质编辑保存未回传附件快照')
assert.match(qualificationView, /getSrmQualificationApi\(row\.id\)/, '资质编辑前未回查详情')
assert.match(qualificationView, /expireState: query\.expireState \|\| undefined/, '有效期筛选未按可选参数归一')
assert.doesNotMatch(qualificationView, /prop="id"/, '资质列表不得展示内部 Guid 列')

// 评审草稿：revision 条件更新、无 commandId；同供应商唯一由服务端裁决
assert.doesNotMatch(reviewDraftView, /commandId/, '评审草稿契约无 commandId')
assert.match(reviewDraftView, /expectedRevision: form\.id \? form\.expectedRevision : 0/, '草稿编辑未携带 expectedRevision')
assert.match(reviewDraftView, /conclusion: form\.conclusion \|\| null/, '草稿结论未归一为 null')
const saveDraftBody = reviewDraftView.slice(reviewDraftView.indexOf('async function saveDraft'))
assert.match(saveDraftBody, /saving\.value = true/, '草稿保存未加锁')
assert.match(saveDraftBody, /finally \{\s*saving\.value = false/, '草稿保存未在 finally 解锁')

// ---------- 三域通用：失败不落假空态、路由注册 ----------

for (const [name, view, reload] of [
  ['drawing', drawingView, 'loadSheets'],
  ['wms-location', locationView, 'loadLocations'],
  ['wms-putaway', putawayView, 'loadTasks'],
  ['srm-qualification', qualificationView, 'loadQualifications'],
  ['srm-review-draft', reviewDraftView, 'loadDrafts']
]) {
  assert.match(view, new RegExp(`<ErrorState v-if="loadError" @retry="${reload}" />`), `${name} 列表空插槽缺错误态分支`)
  assert.match(view, /没有找到符合条件的/, `${name} 筛选空态未区分`)
}

for (const [name, component] of [
  ['drawing/sheets', '@/views/drawing/sheet/index.vue'],
  ['wms/locations', '@/views/wms/location/index.vue'],
  ['wms/putaway-tasks', '@/views/wms/putaway-task/index.vue'],
  ['srm/qualifications', '@/views/srm/qualification/index.vue'],
  ['srm/review-drafts', '@/views/srm/review-draft/index.vue']
]) {
  assert.ok(routes.includes(`'${name}'`), `路由缺 ${name}`)
  assert.ok(routes.includes(component), `路由缺组件 ${component}`)
}

console.log('dev24 draw/wms/srm admin contract tests passed')
