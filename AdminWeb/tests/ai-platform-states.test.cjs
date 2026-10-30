const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

/**
 * AI 治理台：Provider / 模型 / 路由 / Prompt / Assistant / 用量 / 审计 / 版本八张表，
 * 失败必须与「没有数据」区分开，并给出对应列表的重试入口。
 */

const root = path.join(__dirname, '..')
const source = fs.readFileSync(path.join(root, 'src/views/system/ai-platform/index.vue'), 'utf8')

let checks = 0
function ok(condition, message) {
  assert.ok(condition, message)
  checks += 1
}

ok(source.includes("from '@/components/common/EmptyState.vue'"), '必须引用统一空态组件')
ok(source.includes("from '@/components/common/ErrorState.vue'"), '必须引用统一错误态组件')

const tables = source.match(/<el-table[\s>]/g) ?? []
const emptySlots = source.match(/<template #empty>/g) ?? []
ok(tables.length === 8, `AI 治理台应有 8 张表，实际 ${tables.length}`)
ok(emptySlots.length === tables.length, `8 张表都要有 #empty，实际 ${emptySlots.length}`)

// 每个列表加载都要单独记录失败，不能整页共用一个错误标志
const TABLE_LOADERS = ['loadProviders', 'loadModels', 'loadRoutes', 'loadPrompts', 'loadAssistants', 'loadUsage', 'loadAudit']
const loaders = [...source.matchAll(/async function (load\w+)\(\) \{([\s\S]*?)\n\}/g)]
  .filter(([, fnName]) => TABLE_LOADERS.includes(fnName))
ok(loaders.length === TABLE_LOADERS.length, `表格加载函数应齐 ${TABLE_LOADERS.length} 个，实际 ${loaders.length}`)
for (const [, fnName, body] of loaders) {
  ok(/catch \{/.test(body), `${fnName} 必须处理失败`)
  ok(/loadErrors\.\w+=true/.test(body), `${fnName} 失败要置对应列表的错误态`)
}

// 八个列表各自的重试入口
for (const key of ['providers', 'models', 'routes', 'prompts', 'assistants', 'usage', 'audit', 'versions']) {
  ok(source.includes(`loadErrors.${key}`), `${key} 缺少独立错误态`)
}
ok(
  /<ErrorState v-if="loadErrors\.providers" @retry="loadProviders"/.test(source),
  'Provider 表重试要重新加载 Provider'
)
ok(
  /<ErrorState v-if="loadErrors\.usage" @retry="loadUsage"/.test(source),
  '用量表重试要重新加载用量'
)
ok(
  /<ErrorState v-if="loadErrors\.audit" @retry="loadAudit"/.test(source),
  '审计表重试要重新加载审计'
)

console.log(`[PASS] AI 治理台页面状态 ${checks} 项`)
