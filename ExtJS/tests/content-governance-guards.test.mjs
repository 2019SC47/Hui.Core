import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

console.log('>>> [ExtJS] 运行论坛/社区治理页行级在途锁回归...')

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

function assertRowLock(body, lockVar, label) {
  assert.match(body, new RegExp(`if \\(${lockVar} === record\\.get\\('id'\\)\\) \\{\\s*return;\\s*\\}`),
    `${label} 必须在同一行已有在途请求时提前返回`)
  assert.ok(
    body.indexOf(`${lockVar} = record.get('id')`) < body.indexOf('Hui.util.Api.request'),
    `${label} 必须先占用在途标记再发请求`
  )
  assert.match(body, new RegExp(`\\.finally\\(function \\(\\) \\{\\s*${lockVar} = null;\\s*\\}\\)`),
    `${label} 无论成功失败都要释放在途标记`)
}

// 1. 论坛主题：删除主题/删除回帖按行挡在途重复 DELETE
const forum = read('hui/app/view/content/Forum.js')

assert.match(forum, /topicActingId = null/, '论坛页必须声明主题删除在途标记')
assert.match(forum, /replyActingId = null/, '论坛页必须声明回帖删除在途标记')

const deleteTopic = bodyOf(forum, 'function deleteTopic(record)')

assertCancelReturnsBeforeRequest(deleteTopic, '论坛主题删除')
assertRowLock(deleteTopic, 'topicActingId', '论坛主题删除')
assert.match(deleteTopic, /topics\/' \+ record\.get\('id'\)/, '主题删除必须使用已占用行的 ID')

const deleteReply = bodyOf(forum, 'function deleteReply(record)')

assertCancelReturnsBeforeRequest(deleteReply, '论坛回帖删除')
assertRowLock(deleteReply, 'replyActingId', '论坛回帖删除')

// 2. 社区动态：删除动态/删除评论按行挡在途重复 DELETE
const space = read('hui/app/view/content/Space.js')

assert.match(space, /postActingId = null/, '社区页必须声明动态删除在途标记')
assert.match(space, /commentActingId = null/, '社区页必须声明评论删除在途标记')

const deletePost = bodyOf(space, 'function deletePost(record)')

assertCancelReturnsBeforeRequest(deletePost, '社区动态删除')
assertRowLock(deletePost, 'postActingId', '社区动态删除')

const deleteComment = bodyOf(space, 'function deleteComment(record)')

assertCancelReturnsBeforeRequest(deleteComment, '社区评论删除')
assertRowLock(deleteComment, 'commentActingId', '社区评论删除')

// 3. 论坛版块：任命按钮无禁用态，任命/移除按"版块/用户"对挡在途
const forumBoard = read('hui/app/view/content/ForumBoard.js')

assert.match(forumBoard, /managerActingId = null/, '版块页必须声明版主操作在途标记')

const bindManager = bodyOf(forumBoard, 'function bindManager()')

assert.match(bindManager, /managerActingId === actingKey/, '任命必须挡住同一"版块/用户"对的在途请求')
assert.ok(
  bindManager.indexOf('managerActingId = actingKey') < bindManager.indexOf('Hui.util.Api.request'),
  '任命必须先占用在途标记再发请求'
)
assert.match(bindManager, /\.finally\(function \(\) \{\s*managerActingId = null;\s*\}\)/,
  '任命无论成功失败都要释放在途标记')

const unbindManager = bodyOf(forumBoard, 'function unbindManager(record)')

assertCancelReturnsBeforeRequest(unbindManager, '移除版主')
assert.match(unbindManager, /managerActingId === actingKey/, '移除必须挡住同一"版块/用户"对的在途请求')
assert.match(unbindManager, /\.finally\(function \(\) \{\s*managerActingId = null;\s*\}\)/,
  '移除无论成功失败都要释放在途标记')

console.log('[PASS] ExtJS 论坛/社区治理页行级在途锁静态回归通过')
