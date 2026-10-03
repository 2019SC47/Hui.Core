// 兄弟端点回归：宿舍页 loadSources 依赖的候选接口 + 上一刀账号绑定页，确认桩改动没波及既有契约。用完即删。
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PORT = 5323;
const BASE = `http://localhost:${PORT}`;
const HERE = fileURLToPath(new URL('.', import.meta.url));
const child = spawn(process.execPath, [HERE + 'contract-stub.mjs', String(PORT)], { stdio: ['ignore', 'ignore', 'inherit'] });

let token = '';
let pass = 0;
const bad = [];
const ok = (name, cond, extra = '') => { if (cond) pass += 1; else bad.push(name + (extra ? ' || ' + extra : '')); };

async function api(method, path, options = {}) {
    let url = BASE + '/api/v1' + path;
    if (options.query) url += '?' + new URLSearchParams(options.query).toString();
    const res = await fetch(url, {
        method,
        headers: options.auth === false ? {} : { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }
    });
    let json = null;
    try { json = await res.json(); } catch {}
    return { status: res.status, code: json && json.code, msg: json && json.msg, data: json && json.data };
}

for (let i = 0; i < 60; i += 1) {
    try {
        const prepare = await (await fetch(BASE + '/api/v1/internal/auth/prepare', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account: 'hui', password: '123456' })
        })).json();
        const res = await fetch(BASE + '/api/v1/internal/auth/login', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ loginTicket: prepare.data.loginTicket, orgId: prepare.data.organizations[0].orgId })
        });
        const json = await res.json();
        if (json && json.data && json.data.accessToken) { token = json.data.accessToken; break; }
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
}

const lists = [
    '/admin/school/org/schools', '/admin/school/org/campuses', '/admin/school/org/departments',
    '/admin/school/academic/terms', '/admin/school/academic/grades', '/admin/school/academic/majors',
    '/admin/school/academic/classes', '/admin/school/academic/classrooms', '/admin/school/academic/courses',
    '/admin/school/people/teachers', '/admin/school/people/students',
    '/admin/school/people/account-bindings', '/admin/school/teaching/offerings', '/admin/oa/leaves'
];
for (const path of lists) {
    const r = await api('GET', path, { query: { pageSize: '500', pageIndex: '1' } });
    ok('列表 ' + path, r.status === 200 && Array.isArray(r.data && r.data.items) &&
        typeof r.data.totalCount === 'number', r.status + ' ' + r.msg);
}

const binding = await api('GET', '/admin/school/people/account-bindings', { query: { pageSize: '1001' } });
ok('账号绑定仍按 [Range] 拦 pageSize=1001', binding.status === 400 && binding.msg === '请求参数错误。');
const bindingEnabled = await api('GET', '/admin/school/people/account-bindings', { query: { enabled: '1' } });
ok('账号绑定 enabled=1 仍是 400', bindingEnabled.status === 400);
const bindingNull = await api('POST', '/admin/school/people/account-bindings/save', {
    body: { id: '', schoolId: 'sch-1', userId: '00000000-0000-4000-8000-000000000003', subjectType: 'TEACHER', subjectId: 'sch-tch-1', enabled: true }
});
ok('账号绑定 save 的 id 空串仍是 400（共用 helper 改成小写键后没退化）', bindingNull.status === 400, bindingNull.status + ' ' + bindingNull.msg);

console.log(`\n兄弟回归通过 ${pass} 条，失败 ${bad.length} 条`);
bad.forEach((line) => console.log('  ✗ ' + line));
child.kill();
