import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const source = fs.readFileSync(path.join(root, 'hui/app/view/literature/Work.js'), 'utf8')

console.log('>>> [ExtJS] 运行文学章节列表迟到响应回归...')

assert.match(source, /chapterTicket = 0/, '章节请求必须有递增序号')

const start = source.indexOf('function LoadChapters(workId)')
assert.ok(start >= 0, '未找到 LoadChapters')

const body = source.slice(start, source.indexOf('//#endregion', start))

assert.match(body, /var ticket = \+\+chapterTicket;/, '每次加载必须先取序号')
assert.ok(
  body.indexOf('var ticket = ++chapterTicket;') < body.indexOf("if (!workId)"),
  '取序号必须早于清空分支，否则取消选中时在途响应仍会写回'
)
assert.equal(
  (body.match(/ticket !== chapterTicket/g) || []).length,
  2,
  '成功与失败分支都必须丢弃过期响应'
)

const thenBody = body.slice(body.indexOf('.then('), body.indexOf('.catch('))
assert.ok(
  thenBody.indexOf('ticket !== chapterTicket') < thenBody.indexOf('s_store.loadData'),
  '过期响应不得写入章节列表'
)

const catchBody = body.slice(body.indexOf('.catch('))
assert.ok(
  catchBody.indexOf('ticket !== chapterTicket') < catchBody.indexOf('s_store.removeAll()'),
  '过期失败不得清空当前作品的章节'
)

console.log('[PASS] 文学章节列表迟到响应守卫通过')
