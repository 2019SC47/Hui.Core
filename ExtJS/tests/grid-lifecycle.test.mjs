import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

console.log('>>> [ExtJS] 运行 OA/ERP/School Grid 生命周期静态回归...')

function listViews(dir) {
  const absolute = path.join(root, 'hui/app/view', dir)
  const files = []

  ;(function walk(current) {
    fs.readdirSync(current, { withFileTypes: true }).forEach((entry) => {
      const full = path.join(current, entry.name)

      if (entry.isDirectory()) {
        walk(full)
      } else if (entry.name.endsWith('.js')) {
        files.push(path.relative(root, full).replace(/\\/g, '/'))
      }
    })
  })(absolute)

  return files
}

const views = ['oa', 'erp', 'school'].flatMap(listViews)

assert.ok(views.length >= 40, `OA/ERP/School 页面应被完整扫描（实际 ${views.length} 个）`)

// 1. 远程分页口径：pageIndex/pageSize，禁用 Ext 默认的 page/start/limit
views.forEach((rel) => {
  const source = read(rel)

  for (const match of source.matchAll(/pageParam:\s*([^,\n]+)/g)) {
    assert.ok(['\'pageIndex\'', 'null'].includes(match[1].trim()),
      `${rel} 的 pageParam 只允许 pageIndex/null：${match[1].trim()}`)
  }
  for (const match of source.matchAll(/startParam:\s*([^,\n]+)/g)) {
    assert.equal(match[1].trim(), 'null', `${rel} 的 startParam 必须是 null`)
  }
  for (const match of source.matchAll(/limitParam:\s*([^,\n]+)/g)) {
    assert.ok(['\'pageSize\'', 'null'].includes(match[1].trim()),
      `${rel} 的 limitParam 只允许 pageSize/null：${match[1].trim()}`)
  }
})

// 2. 常驻弹窗/Store 不挂在组件树上，页面销毁必须自己释放
const schoolHome = read('hui/app/view/school/Home.js')
const schoolHomeDestroy = schoolHome.match(/onDestroy: function \(\) \{[\s\S]*?\n    \}/)

assert.match(schoolHome, /closeAction:\s*'hide'/, '教学班弹窗用 hide 复用，必须由页面负责销毁')
assert.ok(schoolHomeDestroy, 'School Home 必须定义 onDestroy 释放常驻弹窗与 store')
assert.match(schoolHomeDestroy[0], /me\.tcWindow\.destroy\(\)/, '销毁页面时销毁教学班弹窗')
assert.match(schoolHomeDestroy[0], /me\.tcStore\.destroy\(\)/, '销毁页面时销毁教学班 store')
assert.match(schoolHomeDestroy[0], /me\.tcStore = null/, '清空 store 引用，避免被销毁页面继续持有')
assert.match(schoolHomeDestroy[0], /me\.callParent\(arguments\)/, '自定义 onDestroy 必须回到基类')
assert.ok(schoolHomeDestroy[0].indexOf('tcWindow.destroy') < schoolHomeDestroy[0].indexOf('tcStore.destroy'),
  '先销毁弹窗（含 grid），再销毁 store')

// 3. 常驻定时器与全局事件必须解绑
const workbench = read('hui/app/view/home/Workbench.js')

assert.match(workbench, /onDestroy: function \(\) \{[\s\S]{0,200}?clearInterval\(me\.refreshTimer\)/,
  '工作台销毁必须清掉自动刷新定时器')
assert.match(workbench, /Ext\.globalEvents\.un\('huirecentmenu', me\.onRecentMenuChange, me\)/,
  '工作台销毁必须解绑全局最近菜单事件')

const carousel = read('hui/app/component/home/AnnounceCarousel.js')

assert.match(carousel, /me\.on\('destroy', me\.stopAutoPlay, me\)/, '公告轮播销毁必须停止自动播放')
assert.match(carousel, /stopAutoPlay: function \(\) \{[\s\S]{0,120}?clearInterval\(this\.autoTimer\)/,
  '公告轮播停止自动播放时必须清掉定时器')

// 4. 列布局插件自身解绑 grid 事件（含两侧锁定列场景的生命周期）
const gridLayout = read('hui/app/plugin/GridLayout.js')

assert.match(gridLayout, /destroy: function \(\) \{[\s\S]{0,500}?grid\.un\('reconfigure'/,
  '列布局插件销毁时必须解绑 reconfigure')
assert.match(gridLayout, /grid\.un\('beforegridlayoutapply'/, '列布局插件销毁时必须解绑 beforegridlayoutapply')
assert.match(gridLayout, /grid\.un\('gridlayoutapplied'/, '列布局插件销毁时必须解绑 gridlayoutapplied')
assert.match(gridLayout, /this\.callParent\(\)/, '列布局插件销毁必须回到基类')

// 5. 换账号后主控制器不能继续响应旧会话的 hash 变更
const mainController = read('hui/app/view/main/MainController.js')

assert.match(mainController, /Ext\.util\.History\.on\('change', me\.onTokenChange, me\)/,
  '主控制器绑定的是 History change')
assert.match(mainController, /Ext\.util\.History\.un\('change', this\.onTokenChange, this\)/,
  '主控制器销毁必须用同一事件名解绑')

console.log('[PASS] ExtJS OA/ERP/School Grid 生命周期静态回归通过')
