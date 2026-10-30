const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const root = path.join(__dirname, '..')
const coreController = fs.readFileSync(
  path.join(root, '../Core/modules/Mall/Hui.Core.Mall.Admin.HttpApi/Controllers/MallAdminController.cs'),
  'utf8'
)
const coreContracts = fs.readFileSync(
  path.join(root, '../Core/modules/Mall/Hui.Core.Mall.Admin.Application.Contracts/MallAdminDtos.cs'),
  'utf8'
)
const coreService = fs.readFileSync(
  path.join(root, '../Core/modules/Mall/Hui.Core.Mall.Admin.Application/MallAdminService.cs'),
  'utf8'
)
const mallApi = fs.readFileSync(path.join(root, 'src/api/mall.ts'), 'utf8')
const logisticsPage = fs.readFileSync(path.join(root, 'src/views/mall/logistics/index.vue'), 'utf8')
const orderPage = fs.readFileSync(path.join(root, 'src/views/mall/order/index.vue'), 'utf8')

let checks = 0
function ok(condition, message) {
  assert.ok(condition, message)
  checks += 1
}

// Core 控制器上的物流与地区主数据路由，逐条要求前端已接
const basedataRoutes = [
  ['HttpGet', 'countries'],
  ['HttpPost', 'countries/save'],
  ['HttpDelete', 'countries/{id:guid}'],
  ['HttpGet', 'regions'],
  ['HttpPost', 'regions/save'],
  ['HttpPost', 'regions/import'],
  ['HttpDelete', 'regions/{id:guid}'],
  ['HttpGet', 'delivery-companies'],
  ['HttpPost', 'delivery-companies/save'],
  ['HttpDelete', 'delivery-companies/{id:guid}']
]

for (const [verb, template] of basedataRoutes) {
  ok(coreController.includes(`[${verb}("${template}")]`), `Core 缺少 ${verb} ${template}`)
  const clientPath = template.replace('{id:guid}', '${id}')
  ok(mallApi.includes(clientPath), `前端未接 ${verb} ${template}`)
}

// 前端拼写必须落在该控制器内，避免拼出没人发布的路径
const classRoute = coreController.match(/Route\("([^"]+)"\)/)[1]
ok(classRoute === 'api/v1/admin/mall', `控制器前缀与测试假设不符：${classRoute}`)
for (const match of mallApi.matchAll(/(?:get|post|del)<[^>]*>\(`(\/admin\/mall\/(?:countries|regions|delivery-companies)[^`]*)`/g)) {
  const suffix = match[1].replace('/admin/mall/', '')
  const known = basedataRoutes.some(([, template]) => {
    const expected = template.replace('{id:guid}', '').replace(/\/$/, '')
    return suffix === expected || suffix.startsWith(expected)
  })
  ok(known, `前端主数据路径对不上 Core：${match[1]}`)
}

// 发货入参：Core 认物流公司 ID，前端不得退回写死名称
const shipInput = coreContracts.slice(coreContracts.indexOf('class ShipMallOrderInput'))
const shipFields = [...shipInput.slice(0, shipInput.indexOf('}')).matchAll(/public (?:Guid\?|string\?) (\w+)/g)].map(m => m[1])
ok(shipFields.includes('DeliveryCompanyId'), 'Core 发货入参缺少 DeliveryCompanyId')
ok(/interface ShipOrderInput \{[\s\S]*?deliveryCompanyId\?: string \| null/.test(mallApi), '前端发货入参未镜像 deliveryCompanyId')
ok(/shipMallOrderApi\(targetOrder\.value\.id, \{\s*deliveryCompanyId:/.test(orderPage), '发货必须提交所选承运商 ID')
ok(!/顺丰|中通|圆通|京东物流|EMS/.test(orderPage), '发货弹窗不得再硬编码承运商名称')
ok(orderPage.includes('getMallDeliveryCompaniesApi'), '发货弹窗的承运商要取自主数据')
ok(/\.filter\(\(company\) => company\.enabled\)/.test(orderPage), '停用承运商不得进入发货下拉')

// 层级与删除保护要和 Core 的真实规则一致，不能写成前端自己的假设
const maxRegionLevel = Number(coreService.match(/parent\.Level >= (\d)/)[1])
ok(logisticsPage.includes(`(row as MallRegionItem).level < ${maxRegionLevel}`), `新增下级要按 Core 上限 ${maxRegionLevel} 收口`)
ok(coreService.includes('行政区划存在下级，不能删除'), 'Core 下级保护文案变化需同步页面提示')
ok(logisticsPage.includes('已有发货记录的承运商不能删除'), '承运商删除提示需与 Core 引用保护一致')
ok(logisticsPage.includes('{trackingNo}'), '运单跟踪模板要写明运单号占位符')

// 页面接线与状态分支
for (const api of ['getMallCountriesApi', 'saveMallCountryApi', 'deleteMallCountryApi',
  'getMallRegionsApi', 'saveMallRegionApi', 'importMallRegionsApi', 'deleteMallRegionApi',
  'getMallDeliveryCompaniesApi', 'saveMallDeliveryCompanyApi', 'deleteMallDeliveryCompanyApi']) {
  ok(logisticsPage.includes(api), `主数据页面缺少 ${api}`)
}
ok(logisticsPage.includes('不是合法的 JSON'), '批量导入要有解析失败分支，不能吞掉')
ok(logisticsPage.includes('导入完成：共'), '批量导入要回报 Core 返回的总数与新增/更新数')
ok((logisticsPage.match(/<ErrorState/g) || []).length === 3, '三张表各自都要有失败态')
ok((logisticsPage.match(/<EmptyState/g) || []).length === 3, '三张表各自都要有空态')
ok(!/prop="(countryId|parentId|deliveryCompanyId|id)"/.test(logisticsPage), '普通业务列表不展示内部 ID 列')

// 菜单种子与本端路由生成的契约：permission.ts 对同业务系统内的 route 重复是直接抛错，
// 组件路径没命中 glob 时整条菜单被剔除，两种失效都不出现在构建里
const seedAdminweb = fs.readFileSync(path.join(root, '../Core/sql/seed/026_adminweb_resources.sql'), 'utf8')
const seedLogistics = fs.readFileSync(path.join(root, '../Core/sql/seed/123_adminweb_mall_logistics_menu.sql'), 'utf8')
ok(seedLogistics.includes("'mall/logistics', 'mall/logistics'"), '123 种子的 route 与 component 必须与本端组件位置一致')
const mallRoutes = [...seedAdminweb.split(/\r?\n/), ...seedLogistics.split(/\r?\n/)]
  .map((line) => (line.match(/'mall\/[a-z-]+'/g) || [])[0])
  .filter(Boolean)
ok(mallRoutes.length >= 5, `采到的 mall 菜单行过少，检查种子格式：${mallRoutes.length}`)
ok(new Set(mallRoutes).size === mallRoutes.length, `mall 域 route 重复会让路由生成抛错：${mallRoutes.filter((r, i) => mallRoutes.indexOf(r) !== i).join(', ')}`)
ok(fs.existsSync(path.join(root, 'src/views/mall/logistics/index.vue')), '种子的 component 必须能在 import.meta.glob 里命中')

console.log(`PASS AdminWeb 物流与地区主数据：${checks} 项断言`)
