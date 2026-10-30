import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

console.log('>>> [ExtJS] 运行 ERP/OA 列表加载守卫与行级在途锁回归...')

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

// 用大括号配对截出函数体，避免正则跨函数误判
function bodyOf(source, signature) {
  const start = source.indexOf(signature)
  assert.ok(start >= 0, `未找到函数：${signature}`)

  const open = source.indexOf('{', start)
  let depth = 0

  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') {
      depth++
    } else if (source[i] === '}') {
      depth--
      if (depth === 0) {
        return source.slice(open, i + 1)
      }
    }
  }

  throw new Error(`函数体未闭合：${signature}`)
}

function assertCancelReturnsBeforeRequest(body, label) {
  const cancel = body.indexOf("if (choice !== 'yes')")
  const request = body.indexOf('Hui.util.Api.request')

  assert.ok(cancel >= 0, `${label} 缺少取消分支`)
  assert.ok(request > cancel, `${label} 的请求必须写在取消分支之后`)
  assert.match(body.slice(cancel, request), /return;/, `${label} 取消后必须 return，不能继续发请求`)
}

// 1. 没有分页条的表格页必须自己安装加载守卫：分页页由 PagingBar 统一安装，这里只锁定例外
const unguardedViews = ['oa', 'erp', 'school'].flatMap(listViews).filter((rel) => {
  const source = read(rel)

  return /grid\.Panel|tree\.Panel/.test(source) && !/hui-paging/.test(source)
})

assert.deepEqual(unguardedViews.sort(), [
  'hui/app/view/erp/master/MaterialCategory.js',
  'hui/app/view/oa/Rooms.js'
], '无分页条的列表页只剩这两页，新增页面必须显式接入加载守卫')

// 2. OA 会议室：全量手动 load 接入 GridCrud.guardLoad，删除按行挡重复提交
const rooms = read('hui/app/view/oa/Rooms.js')

assert.match(rooms, /Hui\.util\.GridCrud\.guardLoad\(m_store\)/, '会议室列表必须安装加载序号守卫')

const roomsRemove = bodyOf(rooms, 'function Remove(record)')

assertCancelReturnsBeforeRequest(roomsRemove, '会议室删除')
assert.match(roomsRemove, /if \(deletingId === record\.get\('id'\)\) \{\s*return;\s*\}/,
  '会议室删除必须在同一行已有在途请求时提前返回')
assert.match(roomsRemove, /deletingId = record\.get\('id'\)/, '发起删除前记录在途行')
assert.match(roomsRemove, /\.finally\(function \(\) \{\s*deletingId = null;\s*\}\)/,
  '会议室删除无论成功失败都要释放在途标记')

// 3. ERP 物料分类：树列表自行请求，切筛选时只认最后一次响应，失败保留旧树
const materialCategory = read('hui/app/view/erp/master/MaterialCategory.js')
const loadAll = bodyOf(materialCategory, 'function LoadAll()')

assert.match(loadAll, /token = \+\+loadToken/, '物料分类每次加载必须递增序号')
assert.equal((loadAll.match(/token !== loadToken/g) || []).length, 2,
  '成功与失败分支都要丢弃过期响应')
assert.doesNotMatch(loadAll.slice(loadAll.indexOf('function (error)')), /allRows = \[\];/,
  '加载失败不能清空已有分类树')

const deleteNode = bodyOf(materialCategory, 'function DeleteNode(record)')

assertCancelReturnsBeforeRequest(deleteNode, '物料分类删除')
assert.match(deleteNode, /if \(deletingId === record\.get\('id'\)\) \{\s*return;\s*\}/,
  '物料分类删除必须挡住在途重复提交')
assert.match(deleteNode, /\.finally\(function \(\) \{\s*deletingId = null;\s*\}\)/,
  '物料分类删除必须释放在途标记')

// 4. ERP 询价发布、报价提交：确认后按单据行挡重复 POST
const inquiry = read('hui/app/view/erp/purchase/Inquiry.js')
const publish = bodyOf(inquiry, 'function Publish(record)')

assert.match(inquiry, /publishingId = null/, '询价页必须声明发布在途标记')
assertCancelReturnsBeforeRequest(publish, '询价发布')
assert.match(publish, /if \(publishingId === record\.get\('id'\)\) \{\s*return;\s*\}/,
  '同一询价单发布在途时不能再次提交')
assert.match(publish, /\.finally\(function \(\) \{\s*publishingId = null;\s*\}\)/,
  '询价发布必须释放在途标记')

const quotation = read('hui/app/view/erp/purchase/Quotation.js')
const submit = bodyOf(quotation, 'function Submit(record)')

assert.match(quotation, /submittingId = null/, '报价页必须声明提交在途标记')
assertCancelReturnsBeforeRequest(submit, '报价提交')
assert.match(submit, /if \(submittingId === record\.get\('id'\)\) \{\s*return;\s*\}/,
  '同一报价单提交在途时不能再次提交')
assert.match(submit, /\.finally\(function \(\) \{\s*submittingId = null;\s*\}\)/,
  '报价提交必须释放在途标记')

// 5. OA 公告删除与发布/下线共用行级锁，状态流转不会叠加
const notices = read('hui/app/view/oa/Notices.js')
const noticesRemove = bodyOf(notices, 'function Remove(record)')

assertCancelReturnsBeforeRequest(noticesRemove, '公告删除')
assert.match(noticesRemove, /if \(actingId === record\.get\('id'\)\) \{\s*return;\s*\}/,
  '公告删除必须在同一行已有状态流转时提前返回')
assert.match(noticesRemove, /\.finally\(function \(\) \{\s*actingId = null;\s*\}\)/,
  '公告删除必须释放行级锁')

console.log('[PASS] ExtJS ERP/OA 列表加载守卫与行级在途锁静态回归通过')
