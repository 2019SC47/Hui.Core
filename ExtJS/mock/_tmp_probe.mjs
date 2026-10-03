import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PORT = 5321;
const BASE = `http://localhost:${PORT}`;
const HERE = fileURLToPath(new URL('.', import.meta.url));
const child = spawn(process.execPath, [HERE + 'contract-stub.mjs', String(PORT)], { stdio: ['ignore', 'ignore', 'inherit'] });

async function req(method, path, body) {
    const res = await fetch(BASE + '/api/v1' + path, {
        method,
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    return { status: res.status, json: await res.json().catch(() => null) };
}

let token = '';
for (let i = 0; i < 60; i += 1) {
    try {
        const p = await req0();
        if (p) { token = await login(p); break; }
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
}
async function req0() {
    const res = await fetch(BASE + '/api/v1/internal/auth/prepare', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account: 'hui', password: '123456' })
    });
    return res.ok ? res.json() : null;
}
async function login(p) {
    const res = await fetch(BASE + '/api/v1/internal/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginTicket: p.data.loginTicket, orgId: p.data.organizations[0].orgId })
    });
    return (await res.json()).data.accessToken;
}

const save = await req('POST', '/admin/school/student/dormitory/buildings/save',
    { schoolId: 'sch-1', campusId: 'sch-cmp-2', code: 'z', name: 'Z 楼' });
console.log('save 缺 genderLimit →', save.status, JSON.stringify(save.json));
const list = await req('GET', '/admin/school/student/dormitory/buildings');
console.log('列表 codes =', list.json.data && list.json.data.items.map((x) => x.code + '/' + x.id).join(' '));
child.kill();
