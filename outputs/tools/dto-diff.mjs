import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = 'D:/Project/PEMS';

function walk(dir, ext, out = []) {
  let entries;
  try { entries = readdirSync(dir); } catch { return out; }
  for (const name of entries) {
    if (name === 'node_modules' || name === 'bin' || name === 'obj' || name === '.git' || name === 'dist') continue;
    const full = join(dir, name);
    let st;
    try { st = statSync(full); } catch { continue; }
    if (st.isDirectory()) walk(full, ext, out);
    else if (extname(name) === ext) out.push(full);
  }
  return out;
}

// ---- Core DTO 属性 ----
const coreDtos = new Map(); // className -> Set(props)
for (const file of walk(join(ROOT, 'Core/modules'), '.cs')) {
  const text = readFileSync(file, 'utf8');
  const re = /(?:public\s+(?:sealed\s+|abstract\s+)?class|public\s+record)\s+(\w+)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const name = m[1];
    if (!/(Dto|Input|Query|Result)$/.test(name)) continue;
    // 取类体（大括号匹配）
    let i = text.indexOf('{', m.index);
    if (i < 0) continue;
    let depth = 0, end = i;
    for (let j = i; j < text.length; j++) {
      if (text[j] === '{') depth++;
      else if (text[j] === '}') { depth--; if (depth === 0) { end = j; break; } }
    }
    const body = text.slice(i, end);
    const props = new Set();
    const pre = /\{\s*get;\s*set;\s*\}|;\s*$/;
    for (const line of body.split('\n')) {
      const pm = line.match(/^\s*(?:\[[^\]]*\]\s*)*public\s+(?!override\b)[\w<>,?\[\]\s\.]+?\s+(\w+)\s*(\{|\{?\s*=>|=)/);
      if (!pm) continue;
      const prop = pm[1];
      if (prop === 'Id' && false) continue;
      if (pre.test(line) || /\{\s*get;/.test(line) || /=/.test(line)) props.add(prop);
    }
    if (props.size === 0) continue;
    const camel = new Set([...props].map((p) => p.charAt(0).toLowerCase() + p.slice(1)));
    if (coreDtos.has(name)) for (const p of camel) coreDtos.get(name).add(p);
    else coreDtos.set(name, camel);
  }
}

// ---- 客户端 interface ----
const clients = ['Web', 'H5', 'UniApp', 'UniAppWork', 'Electron', 'BigScreen', 'PartnerPortal'];
const findings = [];
for (const client of clients) {
  for (const file of walk(join(ROOT, client, 'src'), '.ts')) {
    const text = readFileSync(file, 'utf8');
    const re = /export\s+interface\s+(\w+)(?:\s+extends\s+[\w<>,\s]+)?\s*\{/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      const name = m[1];
      const core = coreDtos.get(name);
      if (!core) continue;
      let i = text.indexOf('{', m.index);
      let depth = 0, end = i;
      for (let j = i; j < text.length; j++) {
        if (text[j] === '{') depth++;
        else if (text[j] === '}') { depth--; if (depth === 0) { end = j; break; } }
      }
      const body = text.slice(i + 1, end);
      const clientProps = new Set();
      for (const line of body.split('\n')) {
        const pm = line.match(/^\s*(?:readonly\s+)?(\w+)\??\s*:/);
        if (pm) clientProps.add(pm[1]);
      }
      const missing = [...core].filter((p) => !clientProps.has(p));
      const extra = [...clientProps].filter((p) => !core.has(p));
      if (extra.length > 0) {
        findings.push({ client, file, name, kind: '客户端多出（Core 无此字段）', props: extra });
      }
      if (missing.length > 0 && missing.length <= 4) {
        findings.push({ client, file, name, kind: '客户端缺少 Core 字段', props: missing });
      }
    }
  }
}

const byKind = new Map();
for (const f of findings) {
  if (!byKind.has(f.kind)) byKind.set(f.kind, []);
  byKind.get(f.kind).push(f);
}
for (const [kind, list] of byKind) {
  console.log(`\n## ${kind} (${list.length})`);
  for (const f of list) {
    console.log(`  ${f.client}/${f.name}: ${f.props.join(', ')}`);
    console.log(`      ${f.file.replace(ROOT + '/', '')}`);
  }
}
