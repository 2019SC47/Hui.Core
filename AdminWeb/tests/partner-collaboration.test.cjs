const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')

const root = path.join(__dirname, '..')
const partnerApiSource = fs.readFileSync(path.join(root, 'src/api/partner.ts'), 'utf8')
const partnerViewSource = fs.readFileSync(path.join(root, 'src/views/erp/partner/index.vue'), 'utf8')
const collaborationSource = fs.readFileSync(path.join(root, 'src/views/erp/partner/collaboration.ts'), 'utf8')
const controllerSource = fs.readFileSync(
  path.join(root, '../Core/modules/Partner/Hui.Core.Partner.Admin.HttpApi/Controllers/PartnerAdminController.cs'),
  'utf8'
)
const enumsSource = fs.readFileSync(
  path.join(root, '../Core/modules/Partner/Hui.Core.Partner.Domain.Shared/PartnerEnums.cs'),
  'utf8'
)

const code = ts.transpileModule(collaborationSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText
const loaded = { exports: {} }
new Function('exports', 'module', code)(loaded.exports, loaded)
const {
  PARTNER_COMPANY_STATUS,
  PARTNER_BINDING_TYPE,
  PARTNER_ROLE,
  partnerCompanyStatusText,
  partnerCompanyStatusTag,
  partnerCompanyStatusActions,
  partnerCompanyPendingReview
} = loaded.exports

// 1. 开通协作必须命中 Core 的 PartnerAdminController 实际路由
assert.ok(
  partnerApiSource.includes("post('/admin/partner/invitations'"),
  'openSupplierCollaboration routes to /admin/partner/invitations'
)
assert.ok(
  !partnerApiSource.includes('/admin/partner/suppliers/open'),
  'legacy /admin/partner/suppliers/open route removed'
)
assert.ok(controllerSource.includes('[HttpPost("invitations")]'), 'Core exposes POST api/v1/admin/partner/invitations')

// 2. 组织标识对齐 Core 必填 Guid，前端不得传 null
assert.ok(partnerApiSource.includes('orgId: string'), 'AdminOpenSupplierCollaborationInput.orgId is required')
assert.ok(
  partnerViewSource.includes('当前会话缺少组织信息，无法开通外部协作'),
  'view blocks submission without org scope'
)

// 3. 企业列表 / 详情 / 状态变更端点与 Core 对齐
assert.ok(partnerApiSource.includes("get('/admin/partner/companies'"), 'company list route')
assert.ok(partnerApiSource.includes('/admin/partner/companies/${id}'), 'company detail route')
assert.ok(partnerApiSource.includes('/admin/partner/companies/${id}/status'), 'company status route')
assert.ok(controllerSource.includes('[HttpGet("companies")]'), 'Core company list route')
assert.ok(controllerSource.includes('[HttpGet("companies/{id:guid}")]'), 'Core company detail route')
assert.ok(controllerSource.includes('[HttpPost("companies/{id:guid}/status")]'), 'Core company status route')

// 4. 状态字典必须完整镜像 Core 的 PartnerCompanyStatuses
const companyStatusBlock = enumsSource
  .slice(enumsSource.indexOf('class PartnerCompanyStatuses'))
  .split('public static class PartnerMemberStatuses')[0]
const coreCompanyStatuses = [...companyStatusBlock.matchAll(/public const string \w+ = "(\w+)";/g)].map(m => m[1])
assert.equal(coreCompanyStatuses.length, 4, 'Core declares 4 company statuses')
for (const status of coreCompanyStatuses) {
  assert.ok(PARTNER_COMPANY_STATUS[status], `status ${status} has admin label`)
  assert.notEqual(partnerCompanyStatusText(status), status, `status ${status} renders Chinese text`)
  assert.notEqual(partnerCompanyStatusText(status), '—', `status ${status} is not treated as unknown`)
}

// 5. 绑定类型 / 角色字典覆盖 Core 枚举
for (const type of ['supplier', 'customer', 'outsourcer']) {
  assert.ok(PARTNER_BINDING_TYPE[type], `binding type ${type} localised`)
}
for (const role of ['owner', 'admin', 'commercial', 'logistics', 'finance', 'viewer']) {
  assert.ok(PARTNER_ROLE[role], `role ${role} localised`)
}

// 6. 状态动作：不把当前状态列为目标，已终止只允许重新发起
for (const status of coreCompanyStatuses) {
  const actions = partnerCompanyStatusActions(status)
  assert.ok(actions.length > 0, `status ${status} exposes transitions`)
  assert.ok(
    !actions.some(action => action.toStatus === status),
    `status ${status} does not transition to itself`
  )
}
assert.deepEqual(partnerCompanyStatusActions('closed'), [{ toStatus: 'pending', label: '重新发起' }])
assert.deepEqual(partnerCompanyStatusActions('unknown'), [])
assert.equal(partnerCompanyStatusTag('active'), 'success')
assert.equal(partnerCompanyStatusTag('unknown'), 'info')

// 7. 回看口径：待接受或外部无成员视为未完成回看
assert.equal(partnerCompanyPendingReview({ status: 'pending', bindingCount: 2, memberCount: 3 }), true)
assert.equal(partnerCompanyPendingReview({ status: 'active', bindingCount: 0, memberCount: 0 }), true)
assert.equal(partnerCompanyPendingReview({ status: 'active', bindingCount: 1, memberCount: 1 }), false)

// 8. 页面接入：外部协作 tab 复用往来单位页，不新增路由
assert.ok(partnerViewSource.includes('label="外部协作"'), 'partner page exposes collaboration tab')
assert.ok(partnerViewSource.includes('CollaborationTab'), 'partner page mounts CollaborationTab')
const routerSource = fs.readFileSync(path.join(root, 'src/router/index.ts'), 'utf8')
assert.ok(
  !routerSource.includes('partner/collaboration'),
  'no separate collaboration route added'
)

console.log('PASS partner collaboration contract tests')
