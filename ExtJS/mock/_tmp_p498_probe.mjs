// P4.98 一次性探针：literature.audit 按 120 号种子进权限目录，并验角色授权链，跑完即删
const base = 'http://127.0.0.1:5001/api/v1';
let pass = 0, fail = 0;

function check(name, ok, detail) {
    if (ok) {
        pass++;
        console.log(`  ok   ${name}`);
    } else {
        fail++;
        console.log(`  FAIL ${name}  ${detail === undefined ? '' : JSON.stringify(detail)}`);
    }
}

async function call(method, path, body, token) {
    const res = await fetch(base + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body)
    });

    return { status: res.status, json: await res.json().catch(() => null) };
}

async function login(account) {
    const prepare = await call('POST', '/internal/auth/prepare', { account, password: '123456' });
    const done = await call('POST', '/internal/auth/login', { loginTicket: prepare.json.data.loginTicket, orgId: 'o-root' });

    return done.json.data.accessToken;
}

const hui = await login('hui');
const lit = await login('user003');

console.log('\n== 权限目录：120 号把 literature.audit 挂到 literature.work 叶子 ==');
const catalog = await call('GET', '/admin/system/menus/permission-catalog', undefined, hui);
const community = catalog.json.data.find((x) => x.businessSystemCode === 'community');
const item = community && community.items.find((x) => x.code === 'literature.manage');
check('community 域有 literature.manage 页面项（来自 118/119 的菜单行）', !!item, community && community.items.map((x) => x.code));
check('页面项代表行是作品治理（两个 extjs 叶子按 sort 合成一条，120 注释也说合成后是页面项）', item && item.name === '作品治理', item && item.name);
check('children 恰好一条且是 literature.audit（非空样本，免得"没有 manage"是恒真断言）',
    item && item.children.length === 1 && item.children[0].code === 'literature.audit', item && item.children);
const audit = item.children[0];
check('动作名与 menuCode 逐字对齐 110/120（小说内容治理 / literature.work）',
    audit.name === '小说内容治理' && audit.menuCode === 'literature.work' && audit.kind === 'action', audit);
check('literature.manage 自己不作为动作进目录（110 没给它 menu_id，120 也只动 audit）',
    !item.children.some((c) => c.code === 'literature.manage'), item.children);

console.log('\n== 授权链：只给 manage 时被拒 → 勾上 audit 放行 → 撤掉再被拒 ==');
const beforeDeny = await call('POST', '/admin/literature/comments/lit-cm-1/status', { status: 2 }, lit);
check('授权前 user003 隐藏评论 403 + 1200001',
    beforeDeny.status === 403 && beforeDeny.json.code === 1200001, beforeDeny.json);

const litRole = { id: 'r-lit-mgr', code: 'lit-mgr', name: '小说治理员', description: '只读小说台账，处置要另一个角色',
    enabled: true, fixedRoleIds: [], permCodes: ['literature.manage', 'literature.audit'] };
const grant = await call('POST', '/admin/system/roles/save', litRole, hui);
check('角色保存 200（页面勾"小说内容治理"就是往 permCodes 里加这个码）', grant.status === 200 && grant.json.data === 'r-lit-mgr', grant.json);

const permAfterGrant = await call('GET', '/admin/system/menus/my-permissions', undefined, lit);
check('同一 token 立刻读到两档权限码（角色权限在请求时按角色行取，不需要重登）',
    JSON.stringify(permAfterGrant.json.data.slice().sort()) === JSON.stringify(['literature.audit', 'literature.manage']),
    permAfterGrant.json.data);

const hide = await call('POST', '/admin/literature/comments/lit-cm-1/status', { status: 2 }, lit);
const listed = await call('GET', '/admin/literature/comments?workId=lit-w-1&status=2&pageSize=50', undefined, lit);
check('授权后隐藏 200 且状态过滤能读到它', hide.status === 200 && listed.json.data.items.some((x) => x.id === 'lit-cm-1'),
    { status: hide.status, ids: listed.json.data.items.map((x) => x.id) });
const show = await call('POST', '/admin/literature/comments/lit-cm-1/status', { status: 1 }, lit);
check('恢复也放行（audit 覆盖隐藏与恢复两个方向）', show.status === 200, show.json);

const revoke = await call('POST', '/admin/system/roles/save', { ...litRole, permCodes: ['literature.manage'] }, hui);
const afterRevoke = await call('POST', '/admin/literature/comments/lit-cm-1/status', { status: 2 }, lit);
const stillOk = await call('GET', '/admin/literature/comments?workId=lit-w-1&status=1&pageSize=50', undefined, lit);
check('撤掉 audit 后处置回到 403，读取仍可用',
    revoke.status === 200 && afterRevoke.status === 403 && afterRevoke.json.code === 1200001 &&
    stillOk.json.data.items.some((x) => x.id === 'lit-cm-1'),
    { revoke: revoke.status, afterRevoke: afterRevoke.json });

console.log('\n== 页面门控跟着权限码走（audit 有则出链接）==');
const pageGate = await call('GET', '/admin/system/menus/my-permissions', undefined, lit);
check('当前权限码不含 audit ⇒ 两页操作列应显示「无治理权限」（前端判的就是这个集合）',
    pageGate.json.data.indexOf('literature.audit') < 0, pageGate.json.data);

console.log(`\npass=${pass} fail=${fail}`);
process.exitCode = fail ? 1 : 0;
