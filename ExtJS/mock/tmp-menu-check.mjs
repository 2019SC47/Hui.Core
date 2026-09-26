const base = 'http://localhost:5000/api/v1';

const post = async (url, body, token) => {
    const res = await fetch(base + url, {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}),
        body: JSON.stringify(body)
    });
    return res.json();
};

const get = async (url, token) => {
    const res = await fetch(base + url, { headers: { Authorization: 'Bearer ' + token } });
    return res.json();
};

const prepared = await post('/internal/auth/prepare', { account: 'hui', password: '123456' });
const login = await post('/internal/auth/login', { loginTicket: prepared.loginTicket, orgId: prepared.organizations[0].id });
const token = login.accessToken;
const tree = await get('/admin/system/menus/my-tree?systemCode=extjs', token);

const flat = [];
(function walk(nodes) {
    nodes.forEach((n) => {
        flat.push(n.name + ' | ' + (n.route || '') + ' | ' + (n.component || ''));
        if (n.children) walk(n.children);
    });
})(tree);

console.log('total ' + flat.length);
flat.forEach((x) => console.log(x));
