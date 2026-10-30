const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

/**
 * OA 印章 / 用品 / 车辆：列表失败与空结果都要有明确状态，不能只剩一张空表。
 * 与 erp/master 各页同一套 EmptyState + ErrorState 口径。
 */

const root = path.join(__dirname, '..')
const pages = {
  印章: 'src/views/oa/seals/index.vue',
  用品: 'src/views/oa/supplies/index.vue',
  车辆: 'src/views/oa/vehicles/index.vue',
}

let checks = 0
function ok(condition, message) {
  assert.ok(condition, message)
  checks += 1
}

for (const [name, rel] of Object.entries(pages)) {
  const source = fs.readFileSync(path.join(root, rel), 'utf8')

  ok(source.includes("from '@/components/common/EmptyState.vue'"), `${name}页必须引用统一空态组件`)
  ok(source.includes("from '@/components/common/ErrorState.vue'"), `${name}页必须引用统一错误态组件`)

  const tables = source.match(/<el-table[\s>]/g) ?? []
  const emptySlots = source.match(/<template #empty>/g) ?? []
  ok(tables.length > 0, `${name}页应有列表`)
  ok(
    emptySlots.length === tables.length,
    `${name}页 ${tables.length} 张表都必须有 #empty，实际 ${emptySlots.length}`
  )

  // 每个列表请求失败都要落到错误态并清空行，不能保留上一页数据冒充成功
  const loads = [...source.matchAll(/async function (load\w+)\(\) \{([\s\S]*?)\n\}/g)]
  ok(loads.length > 0, `${name}页应有列表加载函数`)
  for (const [, fnName, body] of loads) {
    ok(/catch \{/.test(body), `${name}页 ${fnName} 必须处理失败`)
    ok(/\w+Error\.value = true/.test(body), `${name}页 ${fnName} 失败要置错误态`)
    ok(/\.value = \[\]/.test(body), `${name}页 ${fnName} 失败要清空列表`)
  }

  ok(
    /<ErrorState v-if="\w+Error" @retry="load\w+"/.test(source),
    `${name}页错误态要提供重新加载`
  )
}

console.log(`[PASS] OA 印章/用品/车辆 页面状态 ${checks} 项`)
