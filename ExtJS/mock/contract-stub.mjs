/**
 * 本地契约桩（不是交付物）：Core Host 在本机 restore 失败时，用 Node 起一个与
 * Core 源码同契约的 HTTP 服务，让 ExtJS 前端能按真实 ajax 路径验证分页/CRUD/鉴权。
 * 路由与响应结构对照：System.HttpApi/Controllers/*、Application.Contracts 各 DTO、
 * framework/Hui.Core.Domain.Shared/Paging/{PageRequest,PageResult}.cs。
 * Core Host 可用后直接停掉本进程并把 appconfig 指回 5000 即可。
 *
 * 运行：node ExtJS/mock/contract-stub.mjs [port]   默认 5000
 */
import http from 'node:http';

const port = Number(process.argv[2] || 5000);
const origin = 'http://localhost:1841';

const users = [];
for (let i = 1; i <= 58; i++) {
    users.push({
        id: `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`,
        account: i === 1 ? 'hui' : `user${String(i).padStart(3, '0')}`,
        loginName: i === 1 ? 'hui' : `user${String(i).padStart(3, '0')}`,
        name: i === 1 ? '系统管理员' : `员工${i}`,
        state: i % 7 === 0 ? 0 : 1,
        lastLoginAt: i % 5 === 0 ? null : new Date(Date.now() - i * 36e5).toISOString(),
        remark: i % 3 === 0 ? '批量建账号' : null
    });
}

const orgs = [
    { id: 'o-root', parentId: null, code: 'NBDL', name: '宁波港东南物流集团', type: '总公司', sort: 10, enabled: true, remark: null },
    { id: 'o-tech', parentId: 'o-root', code: 'RD', name: '研发中心', type: '事业群', sort: 20, enabled: true, remark: null },
    { id: 'o-ops', parentId: 'o-root', code: 'OPS', name: '东南供应链分公司', type: '分公司', sort: 30, enabled: true, remark: null },
    { id: 'o-zs', parentId: null, code: 'ZS', name: '舟山港域作业分公司', type: '分公司', sort: 40, enabled: true, remark: null },
    { id: 'o-zs-1', parentId: 'o-zs', code: 'ZS-OPS', name: '舟山作业部', type: '部门', sort: 10, enabled: true, remark: null }
];

// Core RoleDto：Id/Code/Name/Description/Enabled/FixedRoleIds[]/PermCodes[]（ASP.NET 序列化为 camelCase）
const fixedRoles = [
    { id: 'fr-admin', code: 'platform-admin', name: '平台管理员', description: '内置超级管理员' },
    { id: 'fr-ops', code: 'ops-staff', name: '运维人员', description: '内置运维角色' },
    { id: 'fr-audit', code: 'auditor', name: '审计员', description: '内置只读审计角色' }
];

const roles = [
    {
        id: 'r-user-mgr', code: 'user-mgr', name: '用户管理员', description: '负责账号台账与停用',
        enabled: true, fixedRoleIds: ['fr-admin'], permCodes: ['system.user.view', 'system.user.save', 'system.user.delete']
    },
    {
        id: 'r-org-mgr', code: 'org-mgr', name: '组织管理员', description: '负责组织架构维护',
        enabled: true, fixedRoleIds: [], permCodes: ['system.org.view', 'system.org.save']
    },
    {
        id: 'r-menu-mgr', code: 'menu-mgr', name: '菜单管理员', description: null,
        enabled: true, fixedRoleIds: ['fr-ops'], permCodes: ['system.menu.view']
    },
    {
        id: 'r-dict-read', code: 'dict-read', name: '字典只读', description: '只允许查看字典配置',
        enabled: false, fixedRoleIds: ['fr-audit'], permCodes: ['system.dict.view']
    },
    {
        id: 'r-log-read', code: 'log-read', name: '日志查看', description: '运维排障用',
        enabled: true, fixedRoleIds: [], permCodes: []
    }
];

// Core ApiActionDto 只取页面需要的字段；PermissionCode 是权限码候选清单来源
const apiActions = [
    { id: 'a1', name: '用户列表', controller: 'UserController', action: 'GetPagedAsync', httpMethod: 'GET', url: '/api/v1/admin/system/users', authType: 'Authenticated', roleCode: null, permissionCode: 'system.user.view', enabled: true },
    { id: 'a2', name: '保存用户', controller: 'UserController', action: 'SaveAsync', httpMethod: 'POST', url: '/api/v1/admin/system/users/save', authType: 'Authenticated', roleCode: null, permissionCode: 'system.user.save', enabled: true },
    { id: 'a3', name: '删除用户', controller: 'UserController', action: 'DeleteAsync', httpMethod: 'DELETE', url: '/api/v1/admin/system/users/{id}', authType: 'Authenticated', roleCode: null, permissionCode: 'system.user.delete', enabled: true },
    { id: 'a4', name: '组织列表', controller: 'OrgController', action: 'GetListAsync', httpMethod: 'GET', url: '/api/v1/admin/system/orgs', authType: 'Authenticated', roleCode: null, permissionCode: 'system.org.view', enabled: true },
    { id: 'a5', name: '保存组织', controller: 'OrgController', action: 'SaveAsync', httpMethod: 'POST', url: '/api/v1/admin/system/orgs/save', authType: 'Authenticated', roleCode: null, permissionCode: 'system.org.save', enabled: true },
    { id: 'a6', name: '菜单树', controller: 'MenuController', action: 'GetMyTreeAsync', httpMethod: 'GET', url: '/api/v1/admin/system/menus/my-tree', authType: 'Authenticated', roleCode: null, permissionCode: 'system.menu.view', enabled: true },
    { id: 'a7', name: '字典列表', controller: 'DictController', action: 'GetListAsync', httpMethod: 'GET', url: '/api/v1/admin/system/dicts', authType: 'Authenticated', roleCode: null, permissionCode: 'system.dict.view', enabled: true }
];

// Core 的 GET /admin/system/menus 返回扁平 MenuDto[]（只按 Sort 排序），树由调用方组装
// 列布局三表语义：方案 + 我的默认指向（管理员方案的全局默认直接标在方案行上）。
// 契约见 agents交流/20260926/20260926-010000-ExtJSAgent-回复-CoreAgent-列布局持久化接口诉求.md
const layouts = [];
const preferreds = [];
const columnPerms = [];
const MAX_PERSONAL_LAYOUTS = 5;
// 列权限的"全部"层：Core 侧建议用保留角色 id 或独立表，语义与 ERP_A 的 GROUP_ID=0 一致
const ALL_ROLE = { roleId: '*', roleName: '全部' };

const menus = [
    menu('m-sys', null, 'system', '系统管理', 'sys', null, 'x-fa fa-cog', 10),
    menu('m-user', 'm-sys', 'system.user', '用户管理', 'sys/user', 'sys/User', 'x-fa fa-user', 10),
    menu('m-role', 'm-sys', 'system.role', '角色管理', 'sys/role', 'sys/Role', 'x-fa fa-user-shield', 20),
    menu('m-menu', 'm-sys', 'system.menu', '菜单管理', 'sys/menu', 'dyn:SysMenu', 'x-fa fa-bars', 30),
    menu('m-org', 'm-sys', 'system.org', '组织管理', 'sys/org', 'sys/Org', 'x-fa fa-sitemap', 40),
    menu('m-demo', null, 'demo', '演示', 'demo', null, 'x-fa fa-flask', 90),
    menu('m-grid', 'm-demo', 'demo.grid', 'Grid 示例', 'demo/grid', 'demo/Grid', 'x-fa fa-table', 10),
    menu('m-dyn', 'm-demo', 'demo.dyn', '动态页示例', 'demo/dyn', 'dyn:BadPage', 'x-fa fa-bolt', 20)
];

function menu(id, parentId, code, name, route, component, icon, sort) {
    return { id, parentId, systemCode: 'extjs', code, name, route, component, icon, sort, visible: true, enabled: true };
}

function menuTree(parentId) {
    return menus
        .filter((item) => (item.parentId || null) === (parentId || null))
        .sort((a, b) => a.sort - b.sort)
        .map((item) => ({ ...item, children: menuTree(item.id) }));
}

const tickets = new Map();
const tokens = new Map();

function guid() {
    return crypto.randomUUID();
}

function send(res, status, body, traceId) {
    const text = body === null || body === undefined ? '' : JSON.stringify(body);
    res.writeHead(status, {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers': 'Authorization,Content-Type,X-Requested-With',
        'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
        'Content-Type': status === 204 ? 'text/plain' : 'application/json; charset=utf-8',
        'X-Trace-Id': traceId || guid()
    });
    res.end(text);
}

function problem(res, status, title, traceId) {
    send(res, status, { type: 'https://tools.ietf.org/html/rfc9110', title, status, traceId: traceId || guid() }, traceId);
}

function readBody(req) {
    return new Promise((resolve) => {
        let raw = '';
        req.on('data', (chunk) => (raw += chunk));
        req.on('end', () => {
            try {
                resolve(raw ? JSON.parse(raw) : {});
            } catch {
                resolve({});
            }
        });
    });
}

function internalUser(req) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    return tokens.get(token) || null;
}

function page(list, query) {
    const pageIndex = Number(query.pageIndex || 1);
    const pageSize = Number(query.pageSize || 20);
    return {
        items: list.slice((pageIndex - 1) * pageSize, (pageIndex - 1) * pageSize + pageSize),
        totalCount: list.length,
        pageIndex,
        pageSize
    };
}

function pagedUsers(query) {
    const keyword = (query.keyword || '').trim();
    const state = query.state;
    return users.filter((u) => {
        if (keyword && !`${u.account}${u.loginName}${u.name}`.includes(keyword)) return false;
        if (state !== undefined && state !== '' && Number(state) !== u.state) return false;
        return true;
    });
}

function upsertUser(body) {
    if (!body.account || !body.name) {
        return null;
    }
    if (body.id) {
        const found = users.find((u) => u.id === body.id);
        if (!found) return null;
        Object.assign(found, {
            account: body.account, loginName: body.loginName || body.account, name: body.name,
            state: body.state ?? found.state, remark: body.remark ?? null
        });
        return found.id;
    }
    const created = {
        id: guid(), account: body.account, loginName: body.loginName || body.account, name: body.name,
        state: body.state ?? 1, lastLoginAt: null, remark: body.remark ?? null
    };
    users.unshift(created);
    return created.id;
}

function upsertRole(body) {
    if (!body.code || !body.name) return null;
    const dup = roles.find((r) => r.code === body.code && r.id !== body.id);
    if (dup) return 'DUP_CODE';
    const patch = {
        code: body.code, name: body.name, description: body.description ?? null,
        enabled: body.enabled ?? true,
        fixedRoleIds: body.fixedRoleIds || [], permCodes: body.permCodes || []
    };
    if (body.id) {
        const found = roles.find((r) => r.id === body.id);
        if (!found) return null;
        Object.assign(found, patch);
        return found.id;
    }
    const created = { id: guid(), ...patch };
    roles.unshift(created);
    return created.id;
}

function upsertOrg(body) {
    if (!body.code || !body.name) return null;
    if (body.id) {
        const found = orgs.find((o) => o.id === body.id);
        if (!found) return null;
        if (body.parentId === body.id) return 'SELF_PARENT';
        Object.assign(found, {
            parentId: body.parentId || null, code: body.code, name: body.name,
            type: body.type ?? null, sort: body.sort ?? found.sort, enabled: body.enabled ?? true, remark: body.remark ?? null
        });
        return found.id;
    }
    const created = {
        id: guid(), parentId: body.parentId || null, code: body.code, name: body.name,
        type: body.type ?? null, sort: body.sort ?? 0, enabled: body.enabled ?? true, remark: body.remark ?? null
    };
    orgs.push(created);
    return created.id;
}

function upsertMenu(body) {
    const code = (body.code || '').trim(),
        name = (body.name || '').trim();

    if (!code || !name) return 'EMPTY';
    if (body.parentId) {
        const parent = menus.find((m) => m.id === body.parentId);
        if (!parent || parent.systemCode !== (body.systemCode || 'extjs')) return 'BAD_PARENT';
    }
    if (menus.some((m) => m.code === code && m.id !== body.id)) return 'DUP_CODE';

    const patch = {
        parentId: body.parentId || null,
        systemCode: body.systemCode || 'extjs',
        code,
        name,
        route: body.route ?? null,
        component: body.component ?? null,
        icon: body.icon ?? null,
        sort: body.sort ?? 0,
        visible: body.visible ?? true,
        enabled: body.enabled ?? true
    };
    if (body.id) {
        const found = menus.find((m) => m.id === body.id);
        if (!found) return null;
        Object.assign(found, patch);
        return found.id;
    }
    const created = { id: guid(), ...patch };
    menus.push(created);
    return created.id;
}

function isLayoutAdmin(user) {
    // Core 侧由角色判定；桩里固定 hui 为布局管理员，用于验证管理员方案与保存范围分支
    return user.account === 'hui';
}

function validateLayoutBody(body) {
    if (!body.menuCode || !body.gridKey) return '菜单编码与表格键不能为空。';
    if (!body.layoutName || !String(body.layoutName).trim()) return '布局名称不能为空。';
    if (String(body.layoutName).trim().length > 200) return '布局名称长度不能超过 200。';
    return validateLayoutJson(body.layoutJson);
}

function findLayout(layoutCode) {
    return layouts.find((x) => x.layoutCode === layoutCode);
}

// 覆盖/删除资格：个人方案只有本人，管理员方案要布局管理员
function mayWriteLayout(user, row) {
    if (!row) return '布局不存在或已被删除。';
    if (row.scopeType === 'P') return isLayoutAdmin(user) ? null : '仅布局管理员可维护管理员方案。';
    return row.ownerUserId === user.userId ? null : '只能维护本人创建的布局方案。';
}

function personalLayoutCount(user, body) {
    return layouts.filter((x) => x.scopeType === 'U' && x.ownerUserId === user.userId &&
        x.menuCode === body.menuCode && x.gridKey === body.gridKey && x.sceneKey === (body.sceneKey || 'DEFAULT')).length;
}

function validateLayoutJson(layoutJson) {
    let layout;
    try {
        layout = JSON.parse(layoutJson);
    } catch (e) {
        return '布局内容格式不正确。';
    }
    if (layout.schemaVersion !== 1 || !Array.isArray(layout.columns)) return '布局内容格式不正确。';
    if (!layout.columns.some((column) => column.hidden === false)) return '至少保留一个可见数据列。';
    return null;
}

// 默认指向行：全局默认落在方案行标记上，个人默认是独立指向表
function scopeOf(query) {
    return { menuCode: query.menuCode, gridKey: query.gridKey, sceneKey: query.sceneKey || 'DEFAULT' };
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const query = Object.fromEntries(url.searchParams.entries());

    if (req.method === 'OPTIONS') return send(res, 204, null);

    if (path === '/internal/auth/prepare' && req.method === 'POST') {
        const body = await readBody(req);
        if (body.account !== 'hui' || body.password !== '123456') return problem(res, 401, '账号或密码不正确');
        const ticket = guid();
        tickets.set(ticket, body.account);
        return send(res, 200, {
            loginTicket: ticket,
            expiresAt: new Date(Date.now() + 5 * 60000).toISOString(),
            organizations: [
                { employeeId: 'e-1', orgId: 'o-root', orgName: '宁波港东南物流集团', topDeptId: 'd-1', topDeptName: '总部', deptId: 'd-1', deptName: '总部' },
                { employeeId: 'e-2', orgId: 'o-zs', orgName: '舟山港域作业分公司', topDeptId: 'd-2', topDeptName: '舟山作业部', deptId: 'd-2', deptName: '舟山作业部' }
            ]
        });
    }

    if (path === '/internal/auth/login' && req.method === 'POST') {
        const body = await readBody(req);
        const account = tickets.get(body.loginTicket);
        if (!account) return problem(res, 401, '登录票据无效或已过期');
        tickets.delete(body.loginTicket);
        const accessToken = guid();
        const owner = users.find((u) => u.account === account);
        // 列权限以角色为权限组：桩里给 hui 全部启用角色，其余账号只给只读类角色
        const memberRoles = (account === 'hui' ? roles : roles.filter((r) => !r.enabled)).filter((r) => r.enabled).map((r) => r.id);
        tokens.set(accessToken, { account, userId: owner ? owner.id : guid(), orgId: body.orgId, roles: memberRoles });
        return send(res, 200, {
            userId: 'u-1', platform: 'internal', employeeId: 'e-1', orgId: body.orgId,
            topDeptId: 'd-1', deptId: 'd-1', tokenType: 'Bearer', accessToken, expiresIn: 3600,
            refreshToken: guid(), refreshTokenExpiresAt: new Date(Date.now() + 7 * 864e5).toISOString()
        });
    }

    if (path === '/auth/refresh' && req.method === 'POST') {
        return problem(res, 401, '桩未实现刷新，请重新登录');
    }

    // Core MenuController.my-permissions：当前用户权限码清单，'*' 表示全部
    if (path === '/admin/system/menus/my-permissions') {
        const user = internalUser(req);
        if (!user) return problem(res, 401, '未登录');
        return send(res, 200, user.account === 'hui' ? ['*'] : ['system.user.view', 'system.org.view', 'system.menu.view']);
    }
    if (path === '/admin/system/menus/my-tree') {
        if (!internalUser(req)) return problem(res, 401, '未登录');
        return send(res, 200, menuTree(null));
    }

    if (path.startsWith('/admin/system/')) {
        if (!internalUser(req)) return problem(res, 401, '未登录或票据失效');

        if (path === '/admin/system/users' && req.method === 'GET') {
            return send(res, 200, page(pagedUsers(query), query));
        }
        if (path === '/admin/system/users/save' && req.method === 'POST') {
            const id = upsertUser(await readBody(req));
            if (!id) return problem(res, 400, '账号与姓名为必填项');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/users/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = users.findIndex((u) => u.id === id);
            if (index < 0) return problem(res, 404, '用户不存在');
            users.splice(index, 1);
            return send(res, 204, null);
        }
        if (path === '/admin/system/orgs' && req.method === 'GET') {
            return send(res, 200, orgs);
        }
        if (path === '/admin/system/orgs/save' && req.method === 'POST') {
            const id = upsertOrg(await readBody(req));
            if (id === 'SELF_PARENT') return problem(res, 400, '上级组织不能选择自己');
            if (!id) return problem(res, 400, '组织编码与名称为必填项');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/orgs/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = orgs.findIndex((o) => o.id === id);
            if (index < 0) return problem(res, 404, '组织不存在');
            if (orgs.some((o) => o.parentId === id)) return problem(res, 400, '存在下级组织，不能删除');
            orgs.splice(index, 1);
            return send(res, 204, null);
        }
        if (path === '/admin/system/menus' && req.method === 'GET') {
            return send(res, 200, [...menus].sort((a, b) => a.sort - b.sort));
        }
        if (path === '/admin/system/menus/save' && req.method === 'POST') {
            const result = upsertMenu(await readBody(req));
            if (result === 'EMPTY') return problem(res, 400, '菜单编码和名称不能为空。');
            if (result === 'BAD_PARENT') return problem(res, 400, '父菜单必须属于同一系统。');
            if (result === 'DUP_CODE') return problem(res, 400, '菜单编码已存在。');
            return send(res, 200, result);
        }
        if (path.startsWith('/admin/system/menus/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = menus.findIndex((m) => m.id === id);
            if (index < 0) return problem(res, 404, '菜单不存在');
            if (menus.some((m) => m.parentId === id)) return problem(res, 400, '请先删除子菜单。');
            menus.splice(index, 1);
            return send(res, 204, null);
        }
        if (path === '/admin/system/grid-layouts/context' && req.method === 'GET') {
            const user = internalUser(req);
            if (!query.menuCode) return problem(res, 400, '菜单编码不能为空。');

            const mine = layouts.filter((x) => x.menuCode === query.menuCode);
            return send(res, 200, {
                isLayoutAdmin: isLayoutAdmin(user),
                layouts: mine.map((x) => ({
                    gridKey: x.gridKey, sceneKey: x.sceneKey, layoutCode: x.layoutCode,
                    layoutName: x.layoutName, scopeType: x.scopeType, layoutJson: x.layoutJson,
                    ownerUserId: x.ownerUserId, isOwner: x.ownerUserId === user.userId
                })),
                preferreds: preferreds.filter((x) => x.menuCode === query.menuCode && x.userId === user.userId)
                    .map((x) => ({ gridKey: x.gridKey, sceneKey: x.sceneKey, layoutCode: x.layoutCode })),
                publicDefaults: mine.filter((x) => x.isPublicDefault)
                    .map((x) => ({ gridKey: x.gridKey, sceneKey: x.sceneKey, layoutCode: x.layoutCode })),
                columnPerms: columnPerms.filter((x) => x.menuCode === query.menuCode &&
                    (x.roleId === '*' || user.roles.indexOf(x.roleId) !== -1))
                    .map((x) => ({ gridKey: x.gridKey, sceneKey: x.sceneKey, columnId: x.columnId, canView: x.canView, canEdit: x.canEdit }))
            });
        }
        if (path === '/admin/system/grid-layouts/layouts' && req.method === 'POST') {
            const user = internalUser(req), body = await readBody(req),
                sceneKey = body.sceneKey || 'DEFAULT',
                scopeType = body.scopeType === 'P' ? 'P' : 'U';

            const invalid = validateLayoutBody(body);
            if (invalid) return problem(res, 400, invalid);
            if (scopeType === 'P' && !isLayoutAdmin(user)) return problem(res, 403, '仅布局管理员可保存管理员方案。');
            if (scopeType === 'U' && personalLayoutCount(user, body) >= MAX_PERSONAL_LAYOUTS) {
                return problem(res, 400, `个人布局方案最多保存 ${MAX_PERSONAL_LAYOUTS} 套，请先删除不需要的方案。`);
            }
            if (layouts.some((x) => x.menuCode === body.menuCode && x.gridKey === body.gridKey &&
                x.sceneKey === sceneKey && x.layoutName === String(body.layoutName).trim())) {
                return problem(res, 400, '同名布局已存在，请换个名称。');
            }

            const row = {
                layoutCode: guid(), menuCode: body.menuCode, gridKey: body.gridKey, sceneKey,
                layoutName: String(body.layoutName).trim(), scopeType, layoutJson: body.layoutJson,
                ownerUserId: user.userId, isPublicDefault: false, updatedAt: new Date().toISOString()
            };
            layouts.push(row);
            return send(res, 200, row.layoutCode);
        }
        if (path.startsWith('/admin/system/grid-layouts/layouts/') && req.method === 'DELETE') {
            const user = internalUser(req),
                row = findLayout(path.split('/').pop()),
                denied = mayWriteLayout(user, row);

            if (denied) return problem(res, row ? 403 : 404, denied);

            layouts.splice(layouts.indexOf(row), 1);
            row.isPublicDefault = false;
            preferreds.splice(0, preferreds.length, ...preferreds.filter((x) => x.layoutCode !== row.layoutCode));
            return send(res, 204, null);
        }
        // 覆盖方案内容与改名共用 PUT，缺省的字段不动
        if (path.startsWith('/admin/system/grid-layouts/layouts/') && req.method === 'PUT') {
            const user = internalUser(req),
                row = findLayout(path.split('/').pop()),
                denied = mayWriteLayout(user, row),
                body = await readBody(req);

            if (denied) return problem(res, row ? 403 : 404, denied);

            if (body.layoutJson !== undefined) {
                const invalid = validateLayoutJson(body.layoutJson);
                if (invalid) return problem(res, 400, invalid);
                row.layoutJson = body.layoutJson;
            }
            if (typeof body.layoutName === 'string') {
                const name = body.layoutName.trim();
                if (!name) return problem(res, 400, '布局名称不能为空。');
                if (layouts.some((x) => x !== row && x.menuCode === row.menuCode && x.gridKey === row.gridKey &&
                    x.sceneKey === row.sceneKey && x.layoutName === name)) {
                    return problem(res, 400, '同名布局已存在，请换个名称。');
                }
                row.layoutName = name;
            }
            row.updatedAt = new Date().toISOString();
            return send(res, 204, null);
        }
        if (path === '/admin/system/grid-layouts/preferred' && req.method === 'POST') {
            const user = internalUser(req), body = await readBody(req),
                row = findLayout(body.layoutCode);

            if (!row) return problem(res, 404, '布局不存在或已被删除。');
            if (row.menuCode !== body.menuCode || row.gridKey !== body.gridKey ||
                row.sceneKey !== (body.sceneKey || 'DEFAULT')) return problem(res, 400, '布局与当前表格不匹配。');

            const found = preferreds.find((x) => x.userId === user.userId && x.menuCode === row.menuCode &&
                x.gridKey === row.gridKey && x.sceneKey === row.sceneKey);

            if (found) {
                found.layoutCode = row.layoutCode;
            } else {
                preferreds.push({ userId: user.userId, menuCode: row.menuCode, gridKey: row.gridKey, sceneKey: row.sceneKey, layoutCode: row.layoutCode });
            }
            return send(res, 204, null);
        }
        if (path === '/admin/system/grid-layouts/preferred' && req.method === 'DELETE') {
            const user = internalUser(req), scope = scopeOf(query),
                index = preferreds.findIndex((x) => x.userId === user.userId && x.menuCode === scope.menuCode &&
                    x.gridKey === scope.gridKey && x.sceneKey === scope.sceneKey);

            // 没有指向时按幂等处理，恢复系统默认不该因为"本来就没设过"而报错
            if (index >= 0) preferreds.splice(index, 1);
            return send(res, 204, null);
        }
        if (path === '/admin/system/grid-layouts/public-default' && req.method === 'POST') {
            const user = internalUser(req), body = await readBody(req),
                row = findLayout(body.layoutCode);

            if (!isLayoutAdmin(user)) return problem(res, 403, '仅布局管理员可设置全局默认布局。');
            if (!row) return problem(res, 404, '布局不存在或已被删除。');
            if (row.scopeType !== 'P') return problem(res, 400, '仅管理员方案可设为全局默认。');

            layouts.forEach((x) => {
                if (x.menuCode === row.menuCode && x.gridKey === row.gridKey && x.sceneKey === row.sceneKey) {
                    x.isPublicDefault = x === row;
                }
            });
            return send(res, 204, null);
        }
        if (path === '/admin/system/grid-layouts/public-default' && req.method === 'DELETE') {
            const user = internalUser(req), scope = scopeOf(query);

            if (!isLayoutAdmin(user)) return problem(res, 403, '仅布局管理员可设置全局默认布局。');
            layouts.forEach((x) => {
                if (x.menuCode === scope.menuCode && x.gridKey === scope.gridKey && x.sceneKey === scope.sceneKey) {
                    x.isPublicDefault = false;
                }
            });
            return send(res, 204, null);
        }
        // 列权限：以 Core 角色为权限组，'*' 是全局那一层；只存禁止项也能表达，但矩阵整存更简单
        if (path === '/admin/system/grid-layouts/column-perms' && req.method === 'GET') {
            const scope = scopeOf(query);
            if (!scope.menuCode || !scope.gridKey) return problem(res, 400, '菜单编码与表格键不能为空。');

            return send(res, 200, {
                roles: [ALL_ROLE].concat(roles.map((r) => ({ roleId: r.id, roleName: r.name }))),
                perms: columnPerms.filter((x) => x.menuCode === scope.menuCode &&
                    x.gridKey === scope.gridKey && x.sceneKey === scope.sceneKey)
            });
        }
        if (path === '/admin/system/grid-layouts/column-perms' && req.method === 'POST') {
            const user = internalUser(req), body = await readBody(req), scope = scopeOf(body);

            if (!isLayoutAdmin(user)) return problem(res, 403, '仅布局管理员可维护列权限。');
            if (!Array.isArray(body.rows) || body.rows.length === 0) return problem(res, 400, '列权限内容不能为空。');

            const byRole = {};
            body.rows.forEach((row) => {
                (byRole[row.roleId] || (byRole[row.roleId] = [])).push(row);
            });
            const empty = Object.keys(byRole).find((roleId) => !byRole[roleId].some((row) => row.canView));
            if (empty) {
                const name = empty === '*' ? '全部' : (roles.find((r) => r.id === empty) || {}).name || empty;
                return problem(res, 400, `角色「${name}」没有可查看的列，至少需要保留一个。`);
            }
            //多角色取交集后仍要至少一列共同可见，否则挂多个角色时整表无列
            const roleIds = Object.keys(byRole);
            const common = byRole[roleIds[0]].filter((row) => row.canView).filter((row) => roleIds.every((roleId) =>
                byRole[roleId].some((candidate) => candidate.columnId === row.columnId && candidate.canView)));
            if (common.length === 0) return problem(res, 400, '各角色必须共同保留至少一个可查看的列。');

            const stored = body.rows.map((row) => ({
                menuCode: scope.menuCode, gridKey: scope.gridKey, sceneKey: scope.sceneKey,
                roleId: row.roleId, columnId: row.columnId, canView: row.canView !== false, canEdit: row.canEdit !== false
            }));
            const savedKeys = Object.keys(byRole);
            columnPerms.splice(0, columnPerms.length, ...columnPerms.filter((x) => !(x.menuCode === scope.menuCode &&
                x.gridKey === scope.gridKey && x.sceneKey === scope.sceneKey && savedKeys.indexOf(x.roleId) !== -1)));
            columnPerms.push(...stored);
            return send(res, 204, null);
        }
        // 角色：Core RoleController 的 GET 返回全量 List<RoleDto>，没有分页包装
        if (path === '/admin/system/roles/fixed' && req.method === 'GET') {
            return send(res, 200, fixedRoles);
        }
        if (path === '/admin/system/roles' && req.method === 'GET') {
            return send(res, 200, roles);
        }
        if (path === '/admin/system/roles/save' && req.method === 'POST') {
            const id = upsertRole(await readBody(req));
            if (id === 'DUP_CODE') return problem(res, 400, '角色编码已存在');
            if (!id) return problem(res, 400, '角色编码与名称为必填项');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/roles/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = roles.findIndex((r) => r.id === id);
            if (index < 0) return problem(res, 404, '角色不存在');
            roles.splice(index, 1);
            return send(res, 204, null);
        }
        if (path === '/admin/system/api-actions' && req.method === 'GET') {
            return send(res, 200, apiActions);
        }
    }

    return problem(res, 404, `契约桩未实现 ${req.method} ${url.pathname}`);
});

server.listen(port, () => console.log(`contract stub on http://localhost:${port} (origin ${origin})`));
