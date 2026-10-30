#!/usr/bin/env node
/**
 * 文档相对链接与本地引用校验：开发进度、派发台账和交流记录都靠相对路径互链，
 * 文件改名或目录调整后链接不会报错，只有点开才发现是死链。
 * 用法：node outputs/doc-link-check.mjs [检查目录...]   默认 docs、Core/docs、agents交流
 * 只校验本地相对链接；锚点（#xxx）与外链跳过，不校验正文措辞。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const targets = process.argv.slice(2).filter((a) => !a.startsWith('-'))
const scopes = targets.length ? targets : ['docs', 'Core/docs', 'agents交流']

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', 'obj', 'bin', '.git', 'build', 'ext'].includes(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (entry.name.endsWith('.md')) out.push(full)
  }
  return out
}

const files = scopes.flatMap((scope) => walk(path.join(root, scope)))
const broken = []

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8')
  const lines = text.split(/\r?\n/)
  let fenced = false
  lines.forEach((line, index) => {
    // ``` 代码块与 `行内代码` 里的方括号是示例文本，不是链接
    if (/^\s*```/.test(line)) {
      fenced = !fenced
      return
    }
    if (fenced) return
    const prose = line.replace(/(`{1,3})(?:.+?)\1/g, ' ')
    for (const match of prose.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      const raw = match[1]
      if (/^(https?:|mailto:|data:|\/\/)/i.test(raw)) continue
      const clean = raw.split('#')[0]
      if (!clean) continue
      // 中文路径在文档里常被写成已编码或未编码两种形态，两种都要能命中；正文里的裸 % 不是编码，解码失败按原文判断
      const decoded = (() => {
        try {
          return decodeURIComponent(clean)
        } catch {
          return clean
        }
      })()
      // file:/// 形态按本地绝对路径校验，不看当前 md 文件所在目录
      if (/^file:\/\//i.test(clean)) {
        const absolute = decoded.replace(/^file:\/\/\/?/i, '')
        if (!fs.existsSync(absolute)) broken.push({ file: path.relative(root, file), line: index + 1, link: raw })
        return
      }
      const resolved = [decoded, clean].some((candidate) => fs.existsSync(path.resolve(path.dirname(file), candidate)))
      if (!resolved) {
        broken.push({ file: path.relative(root, file), line: index + 1, link: raw })
      }
    }
  })
}

console.log(`检查 ${files.length} 个 Markdown 文件，断链 ${broken.length} 处`)
for (const item of broken) console.log(`  ${item.file}:${item.line} -> ${item.link}`)
if (broken.length) process.exitCode = 1
