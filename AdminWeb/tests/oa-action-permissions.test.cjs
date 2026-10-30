const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const root = path.join(__dirname, '..')
const seedPath = path.join(root, '../Core/sql/seed/122_oa_menu_permission_alignment.sql')
const seed = fs.readFileSync(seedPath, 'utf8')
const sqlDir = path.join(root, '../Core/sql')

const views = {
  'official-documents': 'src/views/oa/official-documents/index.vue',
  seals: 'src/views/oa/seals/index.vue',
  supplies: 'src/views/oa/supplies/index.vue',
  vehicles: 'src/views/oa/vehicles/index.vue',
}
const sources = Object.fromEntries(
  Object.entries(views).map(([key, rel]) => [key, fs.readFileSync(path.join(root, rel), 'utf8')])
)

let checks = 0
function ok(condition, message) {
  assert.ok(condition, message)
  checks += 1
}

// 1. 从 Core 种子解析 AdminWeb 侧登记的功能动作码，本端必须逐条挂上
const buttonBlock = seed.slice(seed.indexOf('with button_data'), seed.indexOf('insert into sys_menu_button'))
assert.ok(buttonBlock.length > 100, '未能定位 122 种子的 button_data 段')
const adminButtons = [...buttonBlock.matchAll(/\('admin',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*\d+\)/g)]
  .map((m) => ({ menuCode: m[1], code: m[2], name: m[3] }))
ok(adminButtons.length === 6, `AdminWeb 功能动作应为 6 条，实际 ${adminButtons.length}`)

for (const button of adminButtons) {
  const page = Object.values(sources).find((source) => source.includes(`v-permission="'${button.code}'"`))
  ok(page, `动作 ${button.code}（${button.name}）必须在本端按钮上挂 v-permission`)
}

// 2. 挂上去的码必须是 Core 真实登记过的，不许自造
const coreSqlText = fs
  .readdirSync(sqlDir)
  .filter((name) => /\.(sql|seed)$/i.test(name) || fs.statSync(path.join(sqlDir, name)).isDirectory())
  .flatMap((name) => {
    const full = path.join(sqlDir, name)
    if (fs.statSync(full).isFile()) return [fs.readFileSync(full, 'utf8')]
    return fs.readdirSync(full).filter((f) => f.endsWith('.sql')).map((f) => fs.readFileSync(path.join(full, f), 'utf8'))
  })
  .join('\n')

const usedCodes = Object.values(sources)
  .flatMap((source) => [...source.matchAll(/v-permission="'([^']+)'"/g)].map((m) => m[1]))
ok(usedCodes.length >= 6, '本端 OA 视图至少要挂上六个功能动作码')
for (const code of new Set(usedCodes)) {
  ok(coreSqlText.includes(`'${code}'`), `本端挂的权限码 ${code} 在 Core 种子里找不到，挂不存在的码会让按钮永不显示`)
}

// 3. Core 还没登记码的动作保持不挂，等登记再补，不提前猜
ok(!/v-permission[^>]*>出车/.test(sources.vehicles) && !/v-permission[^>]*>归车/.test(sources.vehicles),
  '出车与归车尚无登记权限码，不得自行编造')
for (const code of ['oa.official-document.archive', 'oa.seal.execute', 'oa.supply.stock-in', 'oa.supply.issue', 'oa.vehicle.dispatch']) {
  ok(coreSqlText.includes(code), `Core 种子需保留 ${code}`)
}

// 4. 门禁要挂在入口按钮上，不能只挡弹窗提交
ok(/v-permission="'oa.official-document.issue'"[^]*?@click="issueVisible = true"/.test(sources['official-documents']),
  '签发门禁要挡在打开弹窗的入口按钮')
ok(/v-permission="'oa.seal.execute'"[^]*?@click="openExecute\(/.test(sources.seals), '用印门禁要挡在执行登记入口')
ok(/v-permission="'oa.supply.stock-in'"[^]*?@click="openReceive\(/.test(sources.supplies), '补库存门禁要挡在入口')
ok(/v-permission="'oa.vehicle.dispatch'"[^]*?@click="openDispatch\(/.test(sources.vehicles), '派车门禁要挡在入口')

console.log(`PASS AdminWeb OA 功能动作权限码对齐：${checks} 项断言`)
