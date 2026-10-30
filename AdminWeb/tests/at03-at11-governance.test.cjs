const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')

function loadTsModule(relativePath) {
  const filePath = path.join(__dirname, '..', relativePath)
  const source = fs.readFileSync(filePath, 'utf8')
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const loaded = { exports: {} }
  new Function('exports', 'module', code)(loaded.exports, loaded)
  return loaded.exports
}

console.log('>>> [AdminWeb] 运行 AT03 内容治理全端流转与 AT11 生产端任务/通知门禁测试...')

// 1. AT03: Literature 治理状态机与草稿隔离审查
const { literatureGovernanceAction, literatureStatusLabel } = loadTsModule('src/views/content/literature/governance.ts')
assert.equal(literatureStatusLabel(0), '草稿', 'Status 0 必须明确标记为草稿')
assert.equal(literatureGovernanceAction(0), null, '草稿状态下管理端不能直接操作下架或发布，草稿对公共端完全不可见')
assert.deepEqual(literatureGovernanceAction(1), { toStatus: 2, label: '下架' }, '已发布内容(1)管理端治理动作为下架(2)')
assert.deepEqual(literatureGovernanceAction(2), { toStatus: 1, label: '恢复发布' }, '已下架内容(2)管理端治理动作为恢复发布(1)')
console.log('[PASS] AT03 Literature 状态机与草稿隔离断言通过')

// 2. AT03: Creative Asset 治理状态机审查
const { creativeAssetGovernanceAction, creativeAssetStatusLabel } = loadTsModule('src/views/content/creative-asset/governance.ts')
assert.equal(creativeAssetStatusLabel(0), '草稿', 'Asset 0 状态必须标记为草稿')
assert.equal(creativeAssetGovernanceAction(0), null, 'Asset 草稿状态不能执行下架动作')
assert.deepEqual(creativeAssetGovernanceAction(1), { toStatus: 2, label: '下架' }, 'Asset 已发布可下架')
assert.deepEqual(creativeAssetGovernanceAction(2), { toStatus: 1, label: '恢复上架' }, 'Asset 已下架可恢复')
console.log('[PASS] AT03 Creative Asset 状态机与草稿隔离断言通过')

// 3. AT03: Mod 治理状态机审查
const { modGovernanceAction, modStatusLabel } = loadTsModule('src/views/content/mod/governance.ts')
assert.equal(modStatusLabel(0), '草稿', 'Mod 0 状态必须标记为草稿')
assert.equal(modGovernanceAction(0), null, 'Mod 草稿状态不能执行下架动作')
assert.deepEqual(modGovernanceAction(1), { toStatus: 2, label: '下架' }, 'Mod 已发布可下架')
assert.deepEqual(modGovernanceAction(2), { toStatus: 1, label: '恢复上架' }, 'Mod 已下架可恢复')
console.log('[PASS] AT03 Mod 状态机与草稿隔离断言通过')

// 4. AT11: AdminWeb 生产管理待办与通知边界审查
const workItemApiSource = fs.readFileSync(path.join(__dirname, '../src/api/work-items.ts'), 'utf8')
assert.match(workItemApiSource, /WORK_ITEM_ACTION_CODES/, '待办必须包含标准化动作码')
assert.match(workItemApiSource, /claimWorkItemApi/, '必须具备领取接口')
assert.match(workItemApiSource, /releaseWorkItemApi/, '必须具备释放接口')

const todoViewSource = fs.readFileSync(path.join(__dirname, '../src/views/workflow/todo/index.vue'), 'utf8')
assert.match(todoViewSource, /handleClaim/, 'Todo 页面必须实现待办领取')
assert.match(todoViewSource, /handleRelease/, 'Todo 页面必须实现待办释放')
assert.match(todoViewSource, /executeWorkItemAction/, '必须通过统一派发执行待办动作')

// 校验通知已读并不自动完成待办（两者物理隔离）
const notifApiSource = fs.readFileSync(path.join(__dirname, '../src/api/notification.ts'), 'utf8')
assert.doesNotMatch(notifApiSource, /work-items\/pending/, '通知 API 绝对不能耦合或越权触发待办完成')

console.log('[PASS] AT11 生产端统一待办与通知职责隔离断言通过')
console.log('>>> [AdminWeb] AT03/AT11 专项断言全部 100% 通过！')
