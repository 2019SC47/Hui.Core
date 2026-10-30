import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', 'obj', 'bin', '.git'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function normalize(raw) {
  return raw
    .split('?')[0]
    .replace(/\$\{[^}]*\}/g, '{}')
    .replace(/\/\{[^}:]*(?::[^}]*)?\}/g, '/{}')
    .replace(/:([A-Za-z][A-Za-z0-9]*)\b(?=\/|$)/g, '{}')
    .toLowerCase()
    .replace(/\/+/g, '/')
    .replace(/\/$/, '');
}

// 收集所有客户端调用的路由
const clientRoutes = new Set();
const clients = [
  'AdminWeb/src',
  'Web/src',
  'H5/src',
  'UniApp/src',
  'UniAppWork/src',
  'Electron/src',
  'BigScreen/src',
  'PartnerPortal/src',
  'ExtJS/hui/app'
];

for (const c of clients) {
  for (const f of walk(path.join(root, c)).filter(f => /\.(ts|vue|js)$/.test(f))) {
    const text = fs.readFileSync(f, 'utf8');
    for (const m of text.matchAll(/[`'"]((?:\/api\/v\d+|\/v\d|\/admin|\/auth|\/erp|\/oa|\/school|\/workflow|\/system)[^`'"]*)[`'"]/g)) {
      let r = m[1];
      if (/^\/v\d/.test(r)) r = '/api' + r;
      if (/^\/(admin|auth|erp|oa|school|workflow|system)/.test(r)) r = '/api/v1' + r;
      clientRoutes.add(normalize(r));
    }
  }
}

// 收集 Core 控制器
const coreByController = {};
for (const file of walk(path.join(root, 'Core')).filter(f => f.endsWith('.cs') && /[\\/]Controllers[\\/]/.test(f))) {
  const ctrlName = path.basename(file, '.cs');
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  let classRoute = '';
  for (const line of lines) {
    const routeMatch = line.match(/Route\("([^"]+)"\)/);
    if (routeMatch) classRoute = routeMatch[1];
    const method = line.match(/\[(HttpGet|HttpPost|HttpPut|HttpPatch|HttpDelete)(?:\("([^"]*)"\))?[^\]]*\]/);
    if (!method || !classRoute) continue;
    const methodRoute = (method[2] || '').replace(/^\//, '');
    const full = normalize('/' + [classRoute.replace(/^\//, ''), methodRoute].filter(Boolean).join('/'));
    if (!full.startsWith('/api/')) continue;
    if (!coreByController[ctrlName]) coreByController[ctrlName] = [];
    coreByController[ctrlName].push(full);
  }
}

// 统计控制器覆盖率
const zeroCoverage = [];
const partialCoverage = [];
for (const [ctrl, routes] of Object.entries(coreByController)) {
  let hits = 0;
  for (const r of routes) {
    const matched = [...clientRoutes].some(cr => {
      const t = r.split('/').filter(Boolean);
      const a = cr.split('/').filter(Boolean);
      if (t.length !== a.length) return false;
      return t.every((seg, i) => seg === '{}' || seg === a[i]);
    });
    if (matched) hits++;
  }
  if (hits === 0) {
    zeroCoverage.push({ ctrl, total: routes.length, routes });
  } else if (hits < routes.length) {
    partialCoverage.push({
      ctrl,
      hits,
      total: routes.length,
      missingRoutes: routes.filter(r => ![...clientRoutes].some(cr => {
        const t = r.split('/').filter(Boolean);
        const a = cr.split('/').filter(Boolean);
        return t.length === a.length && t.every((seg, i) => seg === '{}' || seg === a[i]);
      }))
    });
  }
}

console.log('完全未被客户端调用的 Controller 数量:', zeroCoverage.length);
zeroCoverage.forEach(z => console.log(`  - ${z.ctrl} (${z.total} routes): ${z.routes.join(', ')}`));

console.log(`\n部分端点未被客户端调用的 Controller (${partialCoverage.length} 个):`);
partialCoverage.sort((a,b) => (b.total - b.hits) - (a.total - a.hits)).slice(0, 20).forEach(p => {
  console.log(`  - ${p.ctrl} (${p.hits}/${p.total}) 缺少 ${p.missingRoutes.length} 条:`);
  p.missingRoutes.forEach(r => console.log(`      * ${r}`));
});
