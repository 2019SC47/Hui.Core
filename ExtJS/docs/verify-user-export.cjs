const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const classes = {};
const base = path.resolve(__dirname, '../hui/app');
let created = 0, revoked = 0, clicked = 0;
const body = {
    appendChild(link) {link.parentNode = this;},
    removeChild(link) {link.parentNode = null;}
};
const context = {
    Promise, Intl, JSON, Date, isFinite,
    window: {
        AppConfig: {auth: {mode: 'real', baseUrl: '/api/v1/'}},
        setTimeout(callback) {callback();},
        URL: {createObjectURL() {created++; return 'blob:test';}, revokeObjectURL() {revoked++;}}
    },
    document: {body, createElement() {return {click() {clicked++;}};}},
    Hui: {util: {Session: {getAccessToken: () => 'token'}}},
    Ext: {
        define(name, config) {classes[name] = config;},
        decode: JSON.parse,
        Array: {each(items, visit) {items.forEach(visit);}},
        String: {htmlDecode: value => value.replace(/&amp;/g, '&')},
        util: {Format: {stripTags: value => value.replace(/<[^>]*>/g, '')}}
    }
};
vm.createContext(context);
for (const name of ['Api', 'GridExport']) {
    vm.runInContext(fs.readFileSync(path.join(base, 'util', name + '.js'), 'utf8'), context);
}
const api = classes['Hui.util.Api'];
const exporter = classes['Hui.util.GridExport'];
context.Hui.util.GridLayoutManager = {
    getRuntimeChildren: column => column.children || [],
    getColumnIdentity: column => ({id: column.layoutKey || column.dataIndex})
};
const leaf = (id, width = 100, hidden = false) => ({dataIndex: id, text: id, width, hidden});
const grid = columns => ({getHeaderContainer: () => ({items: {items: columns}})});
const layout = exporter.getLayout(grid([
    {text: '<b>用户 &amp; 信息</b>', children: [leaf('name', 12), leaf('account', 900), leaf('remark', 100, true)]},
    leaf('id'), leaf('actions'), leaf('state')
]), ['account', 'name', 'remark', 'state']);
assert.equal(layout.columns[0].title, '用户 & 信息');
assert.equal(layout.columns[0].children.map(x => x.columnId).join(','), 'name,account');
assert.equal(layout.columns[0].children[0].width, 40);
assert.equal(layout.columns[0].children[1].width, 600);
assert.equal(layout.columns[1].columnId, 'state');
assert.ok(layout.timeZone);
assert.equal(exporter.getLayout({lockedGrid: grid([leaf('name')]), normalGrid: grid([leaf('account')])},
    ['name', 'account']).columns.map(x => x.columnId).join(','), 'name,account');
assert.throws(() => exporter.getLayout(grid([leaf('id')]), ['account']));
assert.throws(() => exporter.getLayout(grid([leaf('account'), leaf('account')]), ['account']));
let nested = leaf('account');
for (let i = 0; i < 6; i++) {nested = {text: 'group', children: [nested]};}
assert.throws(() => exporter.getLayout(grid([nested]), ['account']));

function response(status, contentType, body, disposition = '') {
    return {ok: status < 400, status,
        headers: {get(key) {return {'content-type': contentType, 'content-disposition': disposition,
            'x-trace-id': 'trace'}[key.toLowerCase()] || null;}},
        text: async () => JSON.stringify(body), blob: async () => ({file: true})};
}

async function verifyMetadataFlow(user) {
    const source = user.slice(user.indexOf('        function ExportUsers(button)'),
        user.indexOf('        //#endregion', user.indexOf('        function ExportUsers(button)')));
    const metadata = [{columnId: 'account', kind: 'text', formatIds: []},
        {columnId: 'org', kind: 'text', formatIds: []}];
    const flush = () => new Promise(resolve => setImmediate(resolve));
    function fixture(request) {
        const requests = [], downloads = [], messages = [], layouts = [];
        const environment = {
            me: {destroyed: false, userExportAvailable: true},
            appliedSearch: {keyword: '已查询', state: 1}, pendingLoads: 0,
            exportBusy: false, exportController: null, scope: 'scope-a',
            checkScope() {}, updateExportButton() {},
            currentScope() {return environment.scope;},
            window: {AbortController, AppPermissions: {can: () => true}},
            Ext: {apply: (target, value) => Object.assign(target, value), toast: message => messages.push(message)},
            Hui: {util: {
                Api: {
                    request(options) {requests.push(options); return request(options);},
                    download(options) {downloads.push(options); return Promise.resolve();}
                },
                GridExport: {getLayout(_, allowed) {layouts.push(Array.from(allowed)); return {columns: []};}}
            }},
            m_grid: {},
            button: {destroyed: false, text: '导出', disabled: false,
                setDisabled(value) {this.disabled = value; return this;},
                setText(value) {this.text = value; return this;}}
        };
        vm.createContext(environment);
        vm.runInContext(source, environment);
        return {environment, requests, downloads, messages, layouts,
            click: () => environment.ExportUsers(environment.button)};
    }
    let resolveMetadata;
    const snapshot = fixture(() => new Promise(resolve => {resolveMetadata = resolve;}));
    snapshot.click(); snapshot.click();
    assert.equal(snapshot.requests.length, 1, 'metadata phase must reject duplicate clicks');
    assert.equal(snapshot.requests[0].url, 'admin/system/users/export-schema');
    snapshot.environment.appliedSearch.keyword = '未查询编辑';
    resolveMetadata(metadata); await flush();
    assert.equal(snapshot.downloads.length, 1);
    assert.equal(snapshot.downloads[0].data.filters.keyword, '已查询');
    assert.deepEqual(snapshot.layouts[0], ['account', 'org']);
    assert.equal(snapshot.environment.exportBusy, false);
    assert.equal(snapshot.environment.button.text, '导出');
    for (const change of ['abort', 'destroy', 'scope']) {
        let resolvePending;
        const pending = fixture(() => new Promise(resolve => {resolvePending = resolve;}));
        pending.click();
        if (change === 'abort') {pending.environment.exportController.abort();}
        if (change === 'destroy') {pending.environment.me.destroyed = true;}
        if (change === 'scope') {pending.environment.scope = 'scope-b';}
        resolvePending(metadata); await flush();
        assert.equal(pending.downloads.length, 0, 'old metadata must not trigger file request: ' + change);
        assert.equal(pending.environment.exportBusy, false);
    }
    for (const invalid of [null, [], {items: metadata}, [{columnId: 'account'}]]) {
        const bad = fixture(() => Promise.resolve(invalid));
        bad.click(); await flush();
        assert.equal(bad.downloads.length, 0);
        assert.ok(bad.messages[0].includes('可导出列'));
    }
    const denied = fixture(() => Promise.reject({status: 403, title: '无权读取导出列'}));
    denied.click(); await flush();
    assert.equal(denied.downloads.length, 0);
    assert.equal(denied.messages[0], '无权读取导出列');
    const repeated = fixture(() => Promise.resolve(metadata));
    repeated.click(); await flush(); repeated.click(); await flush();
    assert.equal(repeated.requests.length, 2, 'schema must be retrieved per export, without global cache');
}

async function run() {
    api.isExpired = () => false;
    let expired = 0, renewed = 0, sent = 0;
    api.expireSession = () => expired++;
    api.refresh = async () => renewed++;
    const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    context.window.fetch = async (_, request) => {
        sent++;
        assert.equal(request.headers.Authorization, 'Bearer token');
        return response(200, mime, null, "attachment; filename*=UTF-8''%E7%94%A8%E6%88%B7.xlsx");
    };
    let result = await api.download({url: 'admin/system/users/export', method: 'POST', data: {filters: {}}, safeToReplay: true});
    assert.equal(result.fileName, '用户.xlsx');
    assert.equal(created, 1); assert.equal(revoked, 1); assert.equal(clicked, 1);
    context.window.fetch = async () => response(400, 'application/json', {msg: '超过5000行，请收窄条件'});
    await assert.rejects(api.download({url: 'export', safeToReplay: true}), error => error.status === 400 && error.title.includes('5000') && error.traceId === 'trace');
    assert.equal(created, 1);
    context.window.fetch = async () => response(403, 'application/json', {msg: '无权导出'});
    await assert.rejects(api.download({url: 'export', safeToReplay: true}), error => error.status === 403);
    assert.equal(expired, 0); assert.equal(renewed, 0);
    let attempts = 0;
    context.window.fetch = async () => ++attempts === 1 ? response(401, 'application/json', {}) : response(200, mime);
    await api.download({url: 'export', safeToReplay: true});
    assert.equal(attempts, 2); assert.equal(renewed, 1); assert.equal(expired, 0);
    context.window.fetch = async () => response(401, 'application/json', {});
    await assert.rejects(api.download({url: 'export', safeToReplay: true}), error => error.status === 401);
    assert.equal(expired, 1); assert.equal(renewed, 2);
    api.isExpired = () => true;
    api.refresh = async () => {renewed++; throw {status: 401};};
    await assert.rejects(api.download({url: 'export', safeToReplay: true}), error => error.status === 401);
    assert.equal(renewed, 3);
    api.isExpired = () => false;
    context.window.fetch = async () => response(200, mime);
    await assert.rejects(api.download({url: 'export', signal: {aborted: true}}), error => error.name === 'AbortError');
    await assert.rejects(api.download({url: 'export', isCurrent: () => false}), error => error.name === 'AbortError');
    assert.equal(created, revoked);
    context.window.fetch = async () => response(200, 'text/html');
    await assert.rejects(api.download({url: 'export'}), error => error.title.includes('Excel'));
    const user = fs.readFileSync(path.join(base, 'view/sys/User.js'), 'utf8');
    assert.ok(user.includes('var exportFilters = Ext.apply({}, appliedSearch)'));
    assert.ok(user.includes('operation.huiExportFilters = Ext.apply({}, search)'));
    assert.ok(user.includes('userExportAvailable: true'));
    assert.ok(user.includes('operation.huiExportScope === currentScope()'));
    assert.ok(!user.includes("['account', 'name', 'loginName', 'state', 'lastLoginAt', 'remark']"));
    await verifyMetadataFlow(user);
    console.log('PASS: actual ExportUsers metadata request, click-time filters, dynamic columns, deduplication, malformed schema, metadata failure, abort/destroy/scope and no cache.');
    console.log('PASS: visible/grouped/locked layout, hidden/private columns, bounds, duplicate/depth, file stream, JSON error, 401 once, 403, cancellation and snapshot source guards.');
    console.log('Unit harness only: no ExtJS browser or real Core Host verification.');
}
run().catch(error => {console.error(error); process.exitCode = 1;});
