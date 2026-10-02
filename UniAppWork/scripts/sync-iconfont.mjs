/**
 * 从仓库根的 common/iconfont 同步业务图标到 UniApp。
 * 微信小程序不支持 @font-face 引用本地字体文件，这里只保留 woff2 的 base64 来源；
 * 图标名称与编码一律照抄源文件，不在客户端改定义。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceCss = resolve(root, '../common/iconfont/iconfont.css');
const targetScss = resolve(root, 'src/styles/iconfont.scss');

const css = readFileSync(sourceCss, 'utf8').replace(/\r\n/g, '\n');

const woff2 = css.match(/url\('(data:application\/x-font-woff2;charset=utf-8;base64,[^']+)'\)/);
if (!woff2) {
  console.error('源文件里没有 woff2 的 base64 字体，无法给小程序使用。');
  process.exit(1);
}

const glyphs = [...css.matchAll(/\.icon-([^:\s]+):before\s*\{\s*content:\s*("(?:[^"\\]|\\.)*");\s*\}/g)];
if (glyphs.length === 0) {
  console.error('没有解析到任何 icon-* 图标，检查 common/iconfont/iconfont.css 格式。');
  process.exit(1);
}

const rules = glyphs
  .map(([, name, content]) => `.icon-${name}:before {\n  content: ${content};\n}`)
  .join('\n');

const output = `/* 由 npm run sync:iconfont 从 common/iconfont/iconfont.css 生成，请勿手改。 */

@font-face {
  font-family: 'iconfont';
  src: url('${woff2[1]}') format('woff2');
  font-weight: normal;
  font-style: normal;
}

${rules}
`;

mkdirSync(dirname(targetScss), { recursive: true });
writeFileSync(targetScss, output, 'utf8');
console.log(`已同步 ${glyphs.length} 个图标 → src/styles/iconfont.scss`);
