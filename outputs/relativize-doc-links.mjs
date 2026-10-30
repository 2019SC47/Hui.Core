#!/usr/bin/env node
/**
 * 把交流记录里的 file:///<本机绝对路径> 链接换成仓库相对路径。
 * 绝对链接绑定本机目录，且中文常被 URL 编码——编码写错时链接静默失效，点开才发现。
 * 用法：node outputs/relativize-doc-links.mjs [--apply] [--dry 默认]
 * 只替换目标文件确实存在的链接；指向已删除文件的链接保持原样并列出，交人工判断。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const apply = process.argv.includes('--apply')

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) walk(path.join(dir, entry.name), out)
    else if (entry.name.endsWith('.md')) out.push(path.join(dir, entry.name))
  }
  return out
}

const files = walk(path.join(root, 'agents交流')).filter((f) => /ChatGPTAgent/.test(path.basename(f)))
let rewritable = 0
const stale = []

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8')
  // 保留原换行符，否则整文件 CRLF 会被换成 LF，diff 里全是无关改动
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  const lines = text.split(/\r?\n/)
  let changed = 0

  const next = lines.map((line) =>
    line.replace(/\]\((file:\/\/\/[^)\s]+)\)/gi, (whole, raw) => {
      let decoded
      try {
        decoded = decodeURIComponent(raw)
      } catch {
        stale.push({ file: path.relative(root, file), raw, reason: 'URL 编码不完整' })
        return whole
      }
      const absolute = decoded.replace(/^file:\/\/\/?/i, '')
      if (!fs.existsSync(absolute)) {
        stale.push({ file: path.relative(root, file), raw, reason: '目标文件不存在' })
        return whole
      }
      const relative = path.relative(path.dirname(file), path.resolve(absolute)).replace(/\\/g, '/')
      rewritable += 1
      changed += 1
      return `](${relative.includes('..') ? relative : './' + relative})`
    })
  )

  if (changed && apply) fs.writeFileSync(file, next.join(eol), 'utf8')
}

console.log(`${apply ? '已改写' : '可改写'} ${rewritable} 条 file:/// 链接，扫描 ${files.length} 个本 Agent 记录`)
console.log(`保持原样 ${stale.length} 条：`)
for (const item of stale) console.log(`  ${item.file}\n    ${item.raw.slice(0, 110)}  [${item.reason}]`)
