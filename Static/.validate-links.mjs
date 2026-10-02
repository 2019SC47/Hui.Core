import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('Static');
const htmlFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.html')) htmlFiles.push(full);
  }
}
walk(root);
const broken = [];
const re = /(?:href|src)=["']([^"']+)["']/g;
for (const file of htmlFiles) {
  const text = fs.readFileSync(file, 'utf8');
  for (const match of text.matchAll(re)) {
    const ref = match[1];
    if (!ref || ref.startsWith('#') || /^(?:https?:|mailto:|javascript:|data:)/i.test(ref)) continue;
    const clean = ref.split('#')[0].split('?')[0];
    if (!clean) continue;
    const target = path.resolve(path.dirname(file), clean);
    if (!fs.existsSync(target)) broken.push(`${path.relative(root, file)} -> ${ref}`);
  }
}
console.log(`HTML=${htmlFiles.length}`);
console.log(`BROKEN=${broken.length}`);
for (const item of broken) console.log(item);
process.exitCode = broken.length ? 1 : 0;
