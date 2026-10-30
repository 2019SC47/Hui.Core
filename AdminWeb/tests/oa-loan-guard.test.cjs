const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const root = path.join(__dirname, '..')
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8')

const assetService = read('../Core/modules/OA/Hui.Core.OA.Admin.Application/OaAssetAdminService.cs')
const certificateService = read('../Core/modules/OA/Hui.Core.OA.Admin.Application/OaCertificateAdminService.cs')
const oaAdminApi = read('src/api/oa-admin.ts')
const assetPage = read('src/views/oa/assets/index.vue')
const certificatePage = read('src/views/oa/certificates/index.vue')
const extjsAssets = read('../ExtJS/hui/app/view/oa/Assets.js')
const extjsCertificates = read('../ExtJS/hui/app/view/oa/Certificates.js')

let checks = 0
function ok(condition, message) {
  assert.ok(condition, message)
  checks += 1
}

// Core 的真实规则：借出期间只有停用与换保管人被拒，其余字段照常可改
ok(/hasActiveLoan && \(!input\.Enabled \|\| current\.CustodianEmployeeId != input\.CustodianEmployeeId\)/.test(assetService),
  '资产借出守卫条件变化需同步两端')
ok(/hasActiveLoan && \(!input\.Enabled \|\| current\.KeeperEmployeeId != input\.KeeperEmployeeId\)/.test(certificateService),
  '证照借出守卫条件变化需同步两端')
ok(/OaAssetAdminDto[\s\S]{0,600}public bool IsOnLoan/.test(read('../Core/modules/OA/Hui.Core.OA.Admin.Application.Contracts/OaAssetAdminDtos.cs')),
  'Core 资产列表 DTO 需带 IsOnLoan')

// 两端 Row 模型都要接住字段
for (const [source, label] of [[oaAdminApi, 'AdminWeb'], [extjsAssets, 'ExtJS Assets'], [extjsCertificates, 'ExtJS Certificates']]) {
  ok(/isOnLoan/.test(source), `${label} 模型缺少 isOnLoan`)
}
ok(/OaAssetRow \{[\s\S]*?isOnLoan: boolean/.test(oaAdminApi), '资产行类型要声明 isOnLoan')
ok(/OaCertificateRow \{[\s\S]*?isOnLoan: boolean/.test(oaAdminApi), '证照行类型要声明 isOnLoan')

// 列表要给出借出状态，且未借出不能用"正常"这类替代表述
for (const [page, rowType] of [[assetPage, 'OaAssetRow'], [certificatePage, 'OaCertificateRow']]) {
  ok(page.includes(`(row as ${rowType}).isOnLoan`), '列表借出状态列要读真实字段')
  ok(page.includes('借出中') && page.includes('未借出'), '借出状态要有两种明确文案')
  ok(/editingOnLoan\.value = row\?\.isOnLoan \?\? false/.test(page), '编辑态要按当行借出状态设定')
  ok(/v-model="form\.(custodian|keeper)EmployeeId" :disabled="editingOnLoan"/.test(page), '借出中要锁住保管人选择')
  ok(/<el-switch v-model="form\.enabled" :disabled="editingOnLoan"/.test(page), '借出中要锁住启用开关')
  ok(!/Core 将拒绝停用或更换保管人/.test(page), '不得退回"能提交再吃服务端拒绝"的笼统提示')
  ok(!/\{ prop: '(custodianEmployeeId|keeperEmployeeId)'/.test(page), '普通列表不展示保管人内部 ID')
}

// ExtJS 侧按同款先例锁字段，并把原因写进字段标签而不是隐藏提示
for (const [source, field] of [[extjsAssets, 'custodianEmployeeId'], [extjsCertificates, 'keeperEmployeeId']]) {
  ok(source.includes(`form.down('[name=${field}]')`), '借出中要取到保管人字段')
  ok(source.includes("setFieldLabel('保管人（借出期间不可更换）')"), '禁用原因要写在字段标签上')
  ok(source.includes("setFieldLabel('状态（借出期间不可停用）')"), '停用禁用原因要写在字段标签上')
  ok(/dataIndex: 'isOnLoan'[\s\S]{0,160}hui-tag-warn/.test(source), '列表要有借出列并使用已有标签样式')
  ok(!/hui-tag-warn[^]*正常/.test(source), '未借出不给"正常"这种替代表述')
}

console.log(`PASS OA 借出门禁两端接线：${checks} 项断言`)
