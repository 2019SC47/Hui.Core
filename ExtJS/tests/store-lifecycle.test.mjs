import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

console.log('>>> [ExtJS] 运行 Store/Window 生命周期与共享资源静态回归...')

function listScripts(dir) {
  const absolute = path.join(root, dir)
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

const scripts = listScripts('hui/app')
const sources = new Map(scripts.map((rel) => [rel, read(rel)]))

assert.ok(scripts.length >= 100, `hui/app 应被完整扫描（实际 ${scripts.length} 个脚本）`)

// 1. 全局事件不随组件树销毁，绑了就必须在同文件解绑（单例一次性钩子除外）
let globalBindings = 0

sources.forEach((source, rel) => {
  for (const match of source.matchAll(/Ext\.(?:globalEvents|GlobalEvents)\.on\('([^']+)'/g)) {
    const event = match[1]

    globalBindings++
    assert.match(source, new RegExp(`Ext\\.(?:globalEvents|GlobalEvents)\\.un\\('${event}'`),
      `${rel} 绑定的全局事件 ${event} 必须在销毁时解绑`)
  }
})

assert.ok(globalBindings >= 2, `应至少覆盖工作台与主控制器的全局事件（实际 ${globalBindings} 处）`)

// 2. Ext.interval 返回的句柄不归组件管，销毁必须自己 clearInterval
let intervals = 0

sources.forEach((source, rel) => {
  for (const _ of source.matchAll(/Ext\.interval\(/g)) {
    intervals++
    assert.match(source, /clearInterval\(/, `${rel} 用 Ext.interval 起定时器，销毁时必须 clearInterval`)
  }
})

assert.ok(intervals >= 2, `应覆盖工作台刷新与公告轮播两个定时器（实际 ${intervals} 处）`)

// 3. closeAction:'hide' 的窗口不进父容器销毁链，同文件必须显式 destroy
let hideWindows = 0

sources.forEach((source, rel) => {
  if (/closeAction:\s*'hide'/.test(source)) {
    hideWindows++
    assert.match(source, /\.destroy\(\)/, `${rel} 的复用窗口用 hide 关闭，必须在页面销毁时 destroy`)
  }
})

assert.equal(hideWindows, 1, `当前只有 School Home 的教学班弹窗用 hide 复用（实际 ${hideWindows} 处）`)

// 4. 挂在 me./this. 上的窗口脱离组件树，必须由页面负责销毁
let stashedWindows = 0

sources.forEach((source, rel) => {
  for (const match of source.matchAll(/(?:me|this)\.([A-Za-z0-9_]+)\s*=\s*Ext\.create\('Ext\.window\.Window'/g)) {
    const name = match[1]

    stashedWindows++
    assert.match(source, new RegExp(`${name}\\.destroy\\(\\)`),
      `${rel} 把窗口挂在 ${name} 上跨次复用，必须在 onDestroy 里销毁`)
  }
})

assert.equal(stashedWindows, 1, `当前只有 School Home 缓存教学班弹窗（实际 ${stashedWindows} 处）`)

// 5. 自建 store 才归页面销毁；取全局 store 后再 destroy 会把别人的数据源打掉
sources.forEach((source, rel) => {
  assert.ok(!/Ext\.getStore\(|StoreManager\.lookup\(/.test(source),
    `${rel} 不应从全局 StoreManager 取 store`)
  assert.ok(!/\.getStore\(\)\.destroy\(\)/.test(source),
    `${rel} 销毁的 store 必须是自己 Ext.create 的，不能销毁共享 store`)
})

// 6. 弹窗字段复用父级 combo.getStore() 时属于借用，不得标记 autoDestroy
sources.forEach((source, rel) => {
  for (const match of source.matchAll(/store:\s*([A-Za-z0-9_]+)\.getStore\(\)/g)) {
    const combo = match[1]

    assert.ok(!new RegExp(`${combo}\\.getStore\\(\\)\\s*\\.destroy\\(\\)`).test(source),
      `${rel} 的 ${combo} 把 store 借给弹窗字段，销毁弹窗时不能连带销毁它`)
  }
})

// 7. 公告是异步取的：响应晚于页签关闭时不能再对已销毁组件 startAutoPlay
const carousel = read('hui/app/component/home/AnnounceCarousel.js')

assert.match(carousel, /setData: function \(list\) \{[\s\S]{0,200}?if \(me\.destroyed\) \{\s*return;\s*\}/,
  '公告轮播销毁后再次 setData 必须直接返回，否则会重启一个没人清理的定时器')

// 8. 两侧列布局的每列必须给 columnWidth，否则列宽按 0 塌陷
let columnLayoutFiles = 0

sources.forEach((source, rel) => {
  if (/layout:\s*'column'|type:\s*'column'/.test(source)) {
    columnLayoutFiles++
    assert.match(source, /columnWidth:/, `${rel} 用 column 布局但没有 columnWidth，列会塌陷`)
  }
})

assert.ok(columnLayoutFiles >= 10, `两侧列布局应覆盖 ERP/OA/School 表单（实际 ${columnLayoutFiles} 个文件）`)

console.log('[PASS] ExtJS Store/Window 生命周期与共享资源静态回归通过')
