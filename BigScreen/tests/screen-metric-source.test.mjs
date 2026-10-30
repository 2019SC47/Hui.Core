import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const read = (rel) => fs.readFileSync(path.join(__dirname, rel), 'utf8')

const coreDto = read('../../Core/modules/ERP/Hui.Core.ERP.Application.Contracts/ErpDashboardDtos.cs')
const coreController = read('../../Core/modules/ERP/Hui.Core.ERP.HttpApi/Controllers/ErpDashboardController.cs')
const coreService = read('../../Core/modules/ERP/Hui.Core.ERP.Application/ErpDashboardService.cs')
const apiClient = read('../src/api/dashboard.ts')
const executive = read('../src/screens/executive/ExecutiveScreen.vue')
const supplyChain = read('../src/screens/supply-chain/SupplyChainScreen.vue')

console.log('>>> [BigScreen] 运行两屏指标来源与组织/币种边界核对...')

// 1. 前端调用的路由必须就是 Core 控制器暴露的路由，改名即变红
assert.match(coreController, /\[Route\("api\/v2\/erp\/dashboard"\)\]/)
assert.match(coreController, /\[HttpGet\("executive"\)\]/)
assert.match(coreController, /\[HttpGet\("supply-chain"\)\]/)
assert.match(apiClient, /\/v2\/erp\/dashboard\/executive'/)
assert.match(apiClient, /\/v2\/erp\/dashboard\/supply-chain'/)

// 2. 组织边界：orgId 只能来自登录态，前端不得自选组织
assert.doesNotMatch(coreController, /\[FromQuery\][^\n]*[Oo]rgId/)
assert.match(coreController, /User\.FindFirst\("OrgId"\)\?\.Value/)
assert.doesNotMatch(apiClient, /orgId/)

// 3. Core 每个金额块必须按币种分组下发，服务里不允许出现跨币种合计
const currencyGroups = coreService.match(/GroupBy\([^)]*[Cc]urrency/g) ?? []

assert.ok(currencyGroups.length >= 4, `金额按币种分组的 GroupBy 至少 4 处，实际 ${currencyGroups.length}`)

// 4. 逐字段核对两屏消费的指标确实来自 Core DTO
function parseClasses(source) {
  const result = new Map()
  const classPattern = /public sealed class (\w+)[\s\S]*?\n\}/g
  let classMatch

  while ((classMatch = classPattern.exec(source)) !== null) {
    const className = classMatch[1]
    const properties = new Map()

    for (const property of classMatch[0].matchAll(/public\s+([\w<>?,\s]+?)\s+(\w+)\s*\{\s*get;/g)) {
      properties.set(property[2], property[1].trim())
    }
    result.set(className, properties)
  }

  return result
}

const parsed = parseClasses(coreDto)

assert.ok(parsed.size >= 15, `Core 大屏 DTO 类应不少于 15 个，实际 ${parsed.size}`)

function unwrap(type) {
  const listMatch = type.match(/^List<(\w+)>$/)

  return listMatch ? listMatch[1] : type.replace(/\?$/, '')
}

const screenFields = (source) =>
  [...new Set([...source.matchAll(/data\.([a-zA-Z]+)\.([a-zA-Z]+)/g)].map((m) => [m[1], m[2]]))]

// risks.length 这类数组判空不走子 DTO
const executivePairs = screenFields(executive).filter(([group]) => group !== 'meta')
const supplyPairs = screenFields(supplyChain).filter(([group]) => group !== 'meta')

assert.ok(executivePairs.length >= 15, `经营屏指标引用过少，实际 ${executivePairs.length}，疑似解析失败`)
assert.ok(supplyPairs.length >= 15, `供应链屏指标引用过少，实际 ${supplyPairs.length}，疑似解析失败`)

for (const [label, rootClass, pairs] of [
  ['经营屏', 'ExecutiveSnapshotDto', executivePairs],
  ['供应链屏', 'SupplyChainSnapshotDto', supplyPairs]
]) {
  for (const [group, field] of pairs) {
    const root = parsed.get(rootClass)
    const propertyType = root.get(group.charAt(0).toUpperCase() + group.slice(1))

    assert.ok(propertyType, `${label} 引用了 Core 不存在的块：data.${group}`)

    const childClass = unwrap(propertyType)
    const child = parsed.get(childClass)

    if (child && field !== 'length') {
      assert.ok(
        child.has(field.charAt(0).toUpperCase() + field.slice(1)),
        `${label} 引用了 Core 不存在的指标：data.${group}.${field}`
      )
    } else if (field === 'length') {
      assert.match(propertyType, /^List</, `${label} 对非数组块 data.${group} 取了 length`)
    } else {
      assert.equal(field, 'length', `${label} 在标量块 data.${group} 上取了 ${field}`)
    }
  }
  console.log(`[PASS] ${label} ${pairs.length} 个指标字段全部来自 ${rootClass}`)
}

// 5. 金额只能按币种逐条渲染，两屏不得自行求和
for (const [label, source] of [['经营屏', executive], ['供应链屏', supplyChain]]) {
  assert.doesNotMatch(source, /\.reduce\(/, `${label} 出现 reduce，需确认是否跨币种相加`)
  assert.doesNotMatch(source, /orderedAmounts\.map\([^)]*\)\.join\(''\)/)
  assert.match(source, /currencyCode/, `${label} 必须展示币种，不能只展示数字`)
}

// 6. 财务金额块必须由 canView 分支门控（Core 无权限时只回 unavailableReason）
for (const [label, source] of [['经营屏', executive], ['供应链屏', supplyChain]]) {
  const canViewAt = source.indexOf('data.finance.canView')

  assert.notEqual(canViewAt, -1, `${label} 未判 canView`)

  const amountsAt = source.indexOf('data.finance.paidAmounts')

  assert.ok(amountsAt > canViewAt, `${label} 的 paidAmounts 必须出现在 canView 分支之后`)
  assert.match(source, /data\.finance\.unavailableReason/, `${label} 无财务权限时必须展示原因`)
}

console.log('>>> [BigScreen] 指标来源、组织边界与币种分支核对完成')
