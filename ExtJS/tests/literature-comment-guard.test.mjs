import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const source = fs.readFileSync(path.join(root, 'hui/app/view/literature/Comment.js'), 'utf8')

console.log('>>> [ExtJS] 运行文学评论处置在途锁回归...')

assert.match(source, /var statusActingId = null;/, '隐藏/恢复必须有在途标记')

const guardStart = source.indexOf('function setStatus(record, status)')
assert.ok(guardStart > 0, '未找到 setStatus')

const guardBody = source.slice(guardStart, source.indexOf('m_grid.on(\'cellclick\'', guardStart))
assert.match(guardBody, /if \(statusActingId\) \{\s*return;\s*\}/, '在途时必须提前返回，避免连点重复发请求')
assert.ok(
  guardBody.indexOf('statusActingId = record.get(\'id\')') < guardBody.indexOf('Hui.util.Api.request'),
  '必须先占用在途标记再发请求'
)
assert.match(guardBody, /\.finally\(function \(\) \{\s*statusActingId = null;\s*\}\)/, '请求结束必须释放在途标记')
assert.match(guardBody, /comments\/' \+ statusActingId \+ '\/status'/, '请求必须使用已占用的评论 ID')

console.log('[PASS] 文学评论处置在途锁通过')
