import fs from 'node:fs';
import path from 'node:path';

const stub = fs.readFileSync('ExtJS/mock/contract-stub.mjs', 'utf8');
const comps = new Set();

for (const m of stub.matchAll(/menu\('m-[a-z0-9-]+',\s*'[^']*',\s*'[^']*',\s*'[^']*',\s*'[^']*',\s*'([^']*)'/g)) {
    if (m[1] && !m[1].startsWith('dyn:')) {
        comps.add(m[1]);
    }
}

const viewDir = 'ExtJS/hui/app/view';
const files = [];
const walk = (dir) => {
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
            walk(p);
        } else if (e.name.endsWith('.js')) {
            files.push(p.replace(/\\/g, '/').slice(viewDir.length + 1).replace(/\.js$/, ''));
        }
    }
};

walk(viewDir);
const fileSet = new Set(files);
const leafNoPage = [...comps].filter((c) => !fileSet.has(c)).sort();
const pageNoLeaf = files.filter((f) => !comps.has(f) && !/^(main|util|component)/.test(f)).sort();

console.log('桩叶 component 共', comps.size, '/ view 类共', files.length);
console.log('\n有菜单叶但没有页面类：\n' + (leafNoPage.join('\n') || '（无）'));
console.log('\n有页面类但桩里没菜单叶：\n' + (pageNoLeaf.join('\n') || '（无）'));
