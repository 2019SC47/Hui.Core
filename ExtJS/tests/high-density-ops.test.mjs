import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

console.log('>>> [ExtJS] 运行 OA/ERP/School 高密度列表操作静态回归...')

// 1. 分页列表的旧响应不能覆盖新条件：PagingBar 绑定时统一安装顺序守卫
const gridCrud = read('hui/app/util/GridCrud.js')
const guardLoad = gridCrud.match(/guardLoad: function \(store\) \{[\s\S]*?\n    \},/)

assert.ok(guardLoad, 'GridCrud 必须提供分页列表的加载顺序守卫')
assert.match(guardLoad[0], /store\.on\('beginload'/, '顺序守卫必须按每次 beginload 编号')
assert.match(guardLoad[0], /operation\.huiLoadToken = \+\+token/, '顺序守卫必须记录本次加载序号')
assert.match(guardLoad[0], /operation\.huiLoadToken !== token/, '顺序守卫必须丢弃非最后一次的响应')
assert.match(guardLoad[0], /proxy\.huiLoadGuarded/, '顺序守卫不能用同一 proxy 重复包一层')

const pagingBar = read('hui/app/component/PagingBar.js')

assert.match(pagingBar, /requires:\s*\['Hui\.util\.GridCrud'\]/, 'PagingBar 依赖 GridCrud 才能安装顺序守卫')
assert.match(pagingBar, /bindStore: function \(store, initial\) \{[\s\S]{0,160}?Hui\.util\.GridCrud\.guardLoad\(this\.store\)/,
  '分页条绑定 store 时必须安装加载顺序守卫，否则连点查询/翻页会被旧响应覆盖')

// 1.1 删掉本页最后一条后，父类会把空页置 0 并禁用翻页按钮，必须回退上一有效页
const pageRollback = pagingBar.match(/onLoad: function \(store, records, successful\) \{[\s\S]*?\n    \},/)

assert.ok(pageRollback, '分页条必须处理删空当前页后的回退')
assert.match(pageRollback[0], /successful && store\.getCount\(\) === 0 && store\.currentPage > 1/,
  '只在加载成功且当前页确为空时回退，失败响应不能触发重试')
assert.match(pageRollback[0], /Math\.min\(store\.currentPage - 1, pageCount\)/, '回退目标不能越过有效页范围')
assert.match(pageRollback[0], /Math\.max\(1, Math\.min/, '回退目标最低为第 1 页，避免死循环')
assert.match(pageRollback[0], /store\.loadPage\(target\)/, '空页必须回退加载上一有效页')
assert.match(pageRollback[0], /this\.callParent\(arguments\)/, '非空页必须交回父类处理')

// 2. 主从列表连点不同行：详情只允许最后一次选择落地
const officialDocuments = read('hui/app/view/oa/OfficialDocuments.js')

assert.match(officialDocuments, /detailToken = 0/, '公文详情必须维护请求序号')
assert.match(officialDocuments, /function loadDetail\(id\) \{[\s\S]{0,120}?var token = \+\+detailToken;/,
  '切换公文时必须先取号')
assert.match(officialDocuments, /loadDetail[\s\S]{0,600}?if \(token === detailToken\) \{\s*fillDetail\(dto\);/,
  '旧详情的成功响应不能覆盖当前选中公文')
assert.match(officialDocuments, /loadDetail[\s\S]{0,900}?if \(token !== detailToken\) \{\s*return;[\s\S]{0,200}?backToList\(\)/,
  '旧详情的失败响应不能把用户踢回列表')
assert.match(officialDocuments, /function backToList\(\) \{\s*detailToken\+\+;/,
  '返回列表必须作废在途详情请求，避免隐藏详情卡继续改 current')

// 3. 公告编辑窗：行内链接异步取详情，双击只能有一个窗口
const notices = read('hui/app/view/oa/Notices.js')

assert.match(notices, /editorWin = null/, '公告页必须持有当前编辑窗引用')
assert.match(notices, /function showEditorWindow\(detail, id\) \{\s*\/\/[^\n]*\n\s*if \(editorWin && !editorWin\.destroyed\) \{\s*editorWin\.toFront\(\);\s*return;/,
  '编辑窗已打开时必须复用并把现有窗提到前面，不能按响应数各开一个')
assert.match(notices, /editorWin = win;[\s\S]{0,120}?win\.on\('destroy', function \(\) \{\s*editorWin = null;/,
  '编辑窗销毁后必须清空引用，否则下次编辑无法再开窗')

// 3.1 School 首页下钻同样先异步取详情再建窗，双击只能有一个弹窗
const schoolHome = read('hui/app/view/school/Home.js')
const schoolDetail = schoolHome.match(/openDetailWindow: function \(title, height, items\) \{[\s\S]*?\n    \},/)

assert.match(schoolHome, /detailWin: null/, 'School 首页必须持有下钻弹窗引用')
assert.ok(schoolDetail, 'School 首页必须定义下钻弹窗')
assert.match(schoolDetail[0], /if \(win && !win\.destroyed\) \{[\s\S]{0,220}?win\.toFront\(\);/, '已有下钻窗时必须复用并提到前面')
assert.match(schoolDetail[0], /item\.destroy\(\)/, '丢弃的响应必须释放多建的构件，避免组件管理器残留')
assert.match(schoolDetail[0], /me\.detailWin = win;[\s\S]{0,160}?win\.on\('destroy', function \(\) \{\s*me\.detailWin = null;/,
  '下钻窗销毁后必须清空引用')
assert.match(schoolHome, /onDestroy: function \(\) \{[\s\S]{0,200}?me\.detailWin\.destroy\(\)/,
  '页面销毁必须释放下钻弹窗')

// 4. 公告发布/下线是状态流转：同一单据的在途请求只能有一次
assert.match(notices, /function Publish\(record\) \{\s*if \(actingId === record\.get\('id'\)\) \{\s*return;/,
  '发布必须挡住在途重复点击')
assert.match(notices, /function Offline\(record\) \{\s*if \(actingId === record\.get\('id'\)\) \{\s*return;/,
  '下线必须挡住在途重复点击')
assert.ok((notices.match(/actingId = null;/g) || []).length >= 4,
  '发布/下线的成功与失败分支都必须释放在途标记')

console.log('[PASS] ExtJS OA/ERP/School 高密度列表操作静态回归通过')
