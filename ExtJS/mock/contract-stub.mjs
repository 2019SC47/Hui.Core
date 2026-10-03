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

const port = Number(process.argv[2] || 5001);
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
        // 照 Core 现状：头像只有社区人物账号有（025_character_avatars.sql 种的是 /api/v1/seed-assets/... 相对路径），
        // 内部管理员 hui 没有。user002 给一条，用来验顶栏 <img> 分支与 hui 的默认图标分支都能走到。
        avatar: i === 2 ? '/api/v1/seed-assets/characters/portrait/user002.webp' : null,
        remark: i % 3 === 0 ? '批量建账号' : null
    });
}

// Core 列表 DTO 的取名口径：Nickname ?? Name ?? Account
const userNameOf = (id) => {
    const user = users.find((u) => u.id === id);
    return user ? (user.name || user.account) : null;
};

// keyword 在 Core 里同时命中标题、账号与昵称，账号这路要靠 sys_user 取
const userAccountOf = (id) => {
    const user = users.find((u) => u.id === id);
    return user ? user.account : '';
};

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

// 权限码口径照 Core `sql/seed/006_admin_roles_permissions.sql:32`：
// 菜单权限码本身就是权限码，接口权限使用相同编码，一个页面一个码，读与写共用，不造 .view/.save/.delete
const roles = [
    {
        id: 'r-user-mgr', code: 'user-mgr', name: '用户管理员', description: '负责账号台账与停用',
        enabled: true, fixedRoleIds: ['fr-admin'], permCodes: ['system.user', 'system.role']
    },
    {
        id: 'r-org-mgr', code: 'org-mgr', name: '组织管理员', description: '负责组织架构维护',
        enabled: true, fixedRoleIds: [], permCodes: ['system.org', 'system.department', 'system.employee']
    },
    {
        id: 'r-menu-mgr', code: 'menu-mgr', name: '菜单管理员', description: null,
        enabled: true, fixedRoleIds: ['fr-ops'], permCodes: ['system.menu']
    },
    {
        id: 'r-dict-read', code: 'dict-read', name: '字典只读', description: '只允许查看字典配置',
        enabled: false, fixedRoleIds: ['fr-audit'], permCodes: ['system.dict']
    },
    {
        id: 'r-log-read', code: 'log-read', name: '日志查看', description: '运维排障用',
        enabled: true, fixedRoleIds: [], permCodes: ['system.login-log', 'system.operation-log']
    }
];

// Core ApiActionDto 只取页面需要的字段；PermissionCode 是权限码候选清单来源
const apiActions = [
    { id: 'a1', name: '用户列表', controller: 'UserController', action: 'GetPagedAsync', httpMethod: 'GET', url: '/api/v1/admin/system/users', authType: 'Authenticated', roleCode: null, permissionCode: 'system.user', enabled: true },
    { id: 'a2', name: '保存用户', controller: 'UserController', action: 'SaveAsync', httpMethod: 'POST', url: '/api/v1/admin/system/users/save', authType: 'Authenticated', roleCode: null, permissionCode: 'system.user', enabled: true },
    { id: 'a3', name: '删除用户', controller: 'UserController', action: 'DeleteAsync', httpMethod: 'DELETE', url: '/api/v1/admin/system/users/{id}', authType: 'Authenticated', roleCode: null, permissionCode: 'system.user', enabled: true },
    { id: 'a4', name: '组织列表', controller: 'OrgController', action: 'GetListAsync', httpMethod: 'GET', url: '/api/v1/admin/system/orgs', authType: 'Authenticated', roleCode: null, permissionCode: 'system.org', enabled: true },
    { id: 'a5', name: '保存组织', controller: 'OrgController', action: 'SaveAsync', httpMethod: 'POST', url: '/api/v1/admin/system/orgs/save', authType: 'Authenticated', roleCode: null, permissionCode: 'system.org', enabled: true },
    { id: 'a6', name: '菜单树', controller: 'MenuController', action: 'GetMyTreeAsync', httpMethod: 'GET', url: '/api/v1/admin/system/menus/my-tree', authType: 'Authenticated', roleCode: null, permissionCode: 'system.menu', enabled: true },
    { id: 'a7', name: '字典列表', controller: 'DictController', action: 'GetListAsync', httpMethod: 'GET', url: '/api/v1/admin/system/dicts', authType: 'Authenticated', roleCode: null, permissionCode: 'system.dict', enabled: true },
    // ERP 基础资料的权限码沿用菜单叶子编码（Core 006 之后按 url 前缀归组，erp 域一份 master 权限）
    { id: 'a8', name: '供应商列表', controller: 'ErpMasterAdminController', action: 'GetSuppliersAsync', httpMethod: 'GET', url: '/api/v1/admin/erp/suppliers', authType: 'Authenticated', roleCode: null, permissionCode: 'erp.master.supplier', enabled: true },
    { id: 'a9', name: '保存供应商', controller: 'ErpMasterAdminController', action: 'SaveSupplierAsync', httpMethod: 'POST', url: '/api/v1/admin/erp/suppliers/save', authType: 'Authenticated', roleCode: null, permissionCode: 'erp.master.supplier', enabled: true },
    { id: 'a10', name: '物料列表', controller: 'ErpMasterAdminController', action: 'GetMaterialsAsync', httpMethod: 'GET', url: '/api/v1/admin/erp/materials', authType: 'Authenticated', roleCode: null, permissionCode: 'erp.master.material', enabled: true },
    { id: 'a11', name: '物料分类清单', controller: 'ErpMasterAdminController', action: 'GetMaterialCategoriesAsync', httpMethod: 'GET', url: '/api/v1/admin/erp/material-categories/tree', authType: 'Authenticated', roleCode: null, permissionCode: 'erp.master.material-category', enabled: true },
    // Core 的 ApiActionSyncService 会把这两条也登记进 sys_api_action，但它们不挂权限码：中间件固定放行
    { id: 'a12', name: '我的组织清单', controller: 'OrgController', action: 'GetMyOrgsAsync', httpMethod: 'GET', url: '/api/v1/admin/system/orgs/mine', authType: 'Authenticated', roleCode: null, permissionCode: null, enabled: true },
    { id: 'a13', name: '免密切换组织', controller: 'OrgController', action: 'SwitchAsync', httpMethod: 'POST', url: '/api/v1/admin/system/orgs/switch', authType: 'Authenticated', roleCode: null, permissionCode: null, enabled: true }
];

// 桩专属：Core 的 sys_function_action 行（编码与名称取自 seed/026_adminweb_resources.sql 的 action_data），
// menuCode 代替 Core 的 menu_id 绑定；permission-catalog 只读这三张表（sys_menu / sys_menu_button / sys_function_action），
// 不读 sys_api_action。这里只挑 extjs 与 admin 同码的 system.* 页面，保证绑定后能挂到目录项下面。
const functionActions = [
    { code: 'system.user.save', name: '维护用户', menuCode: 'system.user', enabled: true },
    { code: 'system.user.delete', name: '删除用户', menuCode: 'system.user', enabled: true },
    { code: 'system.user.reset-password', name: '重置密码', menuCode: 'system.user', enabled: true },
    { code: 'system.org.view', name: '查看组织', menuCode: 'system.org', enabled: true },
    { code: 'system.org.save', name: '维护组织', menuCode: 'system.org', enabled: true },
    { code: 'system.org.delete', name: '删除组织', menuCode: 'system.org', enabled: true },
    { code: 'system.role.view', name: '查看角色', menuCode: 'system.role', enabled: true },
    { code: 'system.role.save', name: '维护角色', menuCode: 'system.role', enabled: true },
    { code: 'system.role.delete', name: '删除角色', menuCode: 'system.role', enabled: true },
    { code: 'system.dict.view', name: '查看字典', menuCode: 'system.dict', enabled: true },
    { code: 'system.dict.save', name: '维护字典', menuCode: 'system.dict', enabled: true },
    { code: 'system.dict.delete', name: '删除字典', menuCode: 'system.dict', enabled: true },
    { code: 'system.menu.view', name: '查看菜单', menuCode: 'system.menu', enabled: true },
    { code: 'system.menu.save', name: '维护菜单', menuCode: 'system.menu', enabled: true },
    { code: 'system.menu.delete', name: '删除菜单', menuCode: 'system.menu', enabled: true },
    { code: 'system.report.handle', name: '处理举报', menuCode: 'system.report', enabled: true },
    { code: 'content.game.sync', name: '同步 Steam 目录', menuCode: 'content.game', enabled: true },
    { code: 'erp.sales.delivery.post', name: '发货过账', menuCode: 'erp.sales.delivery', enabled: true },
    { code: 'erp.stock.transfer.post', name: '调拨过账', menuCode: 'erp.stock.transfer', enabled: true },
    { code: 'erp.stock.goods-receipt.confirm', name: '收货确认', menuCode: 'erp.stock.goods-receipt', enabled: true },
    { code: 'erp.stock.receipt.post', name: '入库过账', menuCode: 'erp.stock.receipt', enabled: true },
    { code: 'oa.meeting.cancel', name: '取消会议', menuCode: 'oa.meeting', enabled: true },
    // Core 067 只登记动作、没有写 menu_id（绑菜单是 031 的活），桩按页面叶 school.academic.term 挂。
    { code: 'school.academic.term.set-current', name: '设为当前学期', menuCode: 'school.academic.term', enabled: true },
    { code: 'school.student.academic-change.review', name: '审核学籍异动', menuCode: 'school.student.academic-change', enabled: true }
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

// ===== 字典 / 部门 / 员工 / 系统配置 / 登录日志种子（字段与 Core Application.Contracts DTO 对齐）=====

const dictTypes = [
    { id: 'dt-gender', code: 'gender', name: '性别', description: '员工与联系人共用', sort: 10, enabled: true },
    { id: 'dt-emp-state', code: 'employee-state', name: '员工状态', description: null, sort: 20, enabled: true },
    { id: 'dt-doc-type', code: 'document-type', name: '单据类型', description: '业务单据分类', sort: 30, enabled: true },
    { id: 'dt-currency', code: 'currency', name: '币种', description: '结算币种，停用它等于不让再选', sort: 40, enabled: false }
];

const dictItems = [
    { id: 'di-1', typeId: 'dt-gender', key: '1', value: '男', description: null, sort: 1, enabled: true },
    { id: 'di-2', typeId: 'dt-gender', key: '2', value: '女', description: null, sort: 2, enabled: true },
    { id: 'di-3', typeId: 'dt-emp-state', key: 'onjob', value: '在职', description: '默认可登录', sort: 10, enabled: true },
    { id: 'di-4', typeId: 'dt-emp-state', key: 'leave', value: '休假', description: '不计考勤', sort: 20, enabled: true },
    { id: 'di-5', typeId: 'dt-emp-state', key: 'resigned', value: '离职', description: '回收权限', sort: 30, enabled: true },
    { id: 'di-6', typeId: 'dt-doc-type', key: 'PO', value: '采购单', description: '供应链', sort: 10, enabled: true },
    { id: 'di-7', typeId: 'dt-doc-type', key: 'SO', value: '销售单', description: '供应链', sort: 20, enabled: true },
    { id: 'di-8', typeId: 'dt-doc-type', key: 'IC', value: '入库单', description: null, sort: 30, enabled: false },
    { id: 'di-9', typeId: 'dt-currency', key: 'CNY', value: '人民币', description: '本位币', sort: 10, enabled: true },
    { id: 'di-10', typeId: 'dt-currency', key: 'USD', value: '美元', description: null, sort: 20, enabled: true }
];

const departments = [
    { id: 'd-board', orgId: 'o-root', parentId: null, code: 'BOARD', name: '总裁办', sort: 10, enabled: true, remark: null },
    { id: 'd-it', orgId: 'o-root', parentId: null, code: 'IT', name: '信息中心', sort: 20, enabled: true, remark: '负责平台与运维' },
    { id: 'd-it-dev', orgId: 'o-root', parentId: 'd-it', code: 'IT-DEV', name: '研发组', sort: 10, enabled: true, remark: null },
    { id: 'd-it-ops', orgId: 'o-root', parentId: 'd-it', code: 'IT-OPS', name: '运维组', sort: 20, enabled: true, remark: null },
    { id: 'd-it-db', orgId: 'o-root', parentId: 'd-it', code: 'IT-DB', name: '数据组', sort: 30, enabled: false, remark: '待重组' },
    { id: 'd-scm', orgId: 'o-root', parentId: null, code: 'SCM', name: '供应链部', sort: 30, enabled: true, remark: null },
    { id: 'd-scm-pur', orgId: 'o-root', parentId: 'd-scm', code: 'SCM-PUR', name: '采购科', sort: 10, enabled: true, remark: null },
    { id: 'd-zs-ops', orgId: 'o-zs', parentId: null, code: 'ZS-OPS', name: '舟山作业部', sort: 10, enabled: true, remark: null },
    { id: 'd-zs-safe', orgId: 'o-zs', parentId: 'd-zs-ops', code: 'ZS-SAFE', name: '安全科', sort: 20, enabled: true, remark: null }
];

const jobTitles = ['工程师', '主管', '经理', '操作员', '分析员'];
const employees = [];
for (let i = 0; i < 46; i++) {
    const account = users[i];
    const orgId = i % 5 === 0 ? 'o-zs' : 'o-root';
    const deptId = orgId === 'o-zs' ? (i % 2 === 0 ? 'd-zs-ops' : 'd-zs-safe') : ['d-it-dev', 'd-it-ops', 'd-scm-pur', 'd-board'][i % 4];

    employees.push({
        id: `emp-${String(i + 1).padStart(3, '0')}`,
        userId: account.id,
        account: account.account,
        orgId,
        orgName: orgId === 'o-zs' ? '舟山港域作业分公司' : '宁波港东南物流集团',
        topDeptId: orgId === 'o-zs' ? 'd-zs-ops' : 'd-it',
        topDeptName: orgId === 'o-zs' ? '舟山作业部' : '信息中心',
        deptId,
        deptName: departments.find((d) => d.id === deptId).name,
        employeeNo: `E${String(1001 + i)}`,
        name: account.name,
        jobTitle: jobTitles[i % jobTitles.length],
        mobile: i % 6 === 0 ? null : `13${String(10000000 + i * 137).slice(0, 9)}`,
        email: i % 4 === 0 ? null : `${account.account}@hui.example`,
        state: i % 9 === 0 ? 0 : 1,
        joinedAt: new Date(Date.UTC(2019 + (i % 6), i % 12, 1 + (i % 27))).toISOString(),
        leftAt: i % 9 === 0 ? new Date(Date.UTC(2025, i % 12, 3)).toISOString() : null
    });
}

const configs = [
    { id: 'cf-1', configKey: 'sys.password.minLength', configValue: '8', groupCode: 'sys', description: '登录密码最小长度', isPublic: false, enabled: true },
    { id: 'cf-2', configKey: 'sys.login.maxFail', configValue: '5', groupCode: 'sys', description: '连续失败锁定阈值', isPublic: false, enabled: true },
    { id: 'cf-3', configKey: 'sys.token.accessMinutes', configValue: '60', groupCode: 'sys', description: 'Access Token 有效期', isPublic: false, enabled: true },
    { id: 'cf-4', configKey: 'ui.defaultPageSize', configValue: '50', groupCode: 'ui', description: '列表默认每页条数', isPublic: true, enabled: true },
    { id: 'cf-5', configKey: 'ui.theme', configValue: 'neptune', groupCode: 'ui', description: '后台主题', isPublic: true, enabled: true },
    { id: 'cf-6', configKey: 'ui.crumbs', configValue: 'on', groupCode: 'ui', description: '顶栏面包屑', isPublic: true, enabled: false },
    { id: 'cf-7', configKey: 'mail.host', configValue: 'smtp.example.com', groupCode: 'mail', description: '发信服务', isPublic: false, enabled: true },
    { id: 'cf-8', configKey: 'mail.port', configValue: '465', groupCode: 'mail', description: null, isPublic: false, enabled: true },
    { id: 'cf-9', configKey: 'mail.from', configValue: 'no-reply@hui.example', groupCode: 'mail', description: '统一发信地址', isPublic: false, enabled: true },
    { id: 'cf-10', configKey: 'report.exportMaxRows', configValue: '20000', groupCode: 'report', description: '导出行数上限', isPublic: false, enabled: true },
    { id: 'cf-11', configKey: 'report.watermark', configValue: 'on', groupCode: 'report', description: '导出加水印', isPublic: false, enabled: false }
];

const platforms = ['web', 'extjs', 'h5', 'uniapp', 'wpf'];
const loginLogs = [];
for (let i = 0; i < 64; i++) {
    const who = users[i % users.length];
    const success = i % 7 !== 0;

    loginLogs.push({
        id: `ll-${String(i + 1).padStart(3, '0')}`,
        userId: success ? who.id : null,
        account: i % 11 === 0 ? 'unknown' : who.account,
        platform: platforms[i % platforms.length],
        success,
        failureReason: success ? null : (i % 3 === 0 ? '密码错误' : '账号已停用'),
        ip: `10.${8 + (i % 4)}.${i % 250}.${3 + (i % 200)}`,
        userAgent: i % 5 === 0 ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' : null,
        createdAt: new Date(Date.now() - i * 51 * 60000).toISOString()
    });
}

const httpMethods = ['GET', 'POST', 'PUT', 'DELETE'];
const opPaths = [
    '/api/v1/admin/system/users/save', '/api/v1/admin/system/users/00000000-0000-0000-0000-000000000002',
    '/api/v1/admin/system/orgs', '/api/v1/admin/system/departments/save',
    '/api/v1/admin/system/menus/my-tree', '/api/v1/admin/system/dicts/type/save',
    '/api/v1/admin/system/configs/save', '/api/v1/admin/system/grid-layouts/layouts',
    '/api/v1/admin/system/employees', '/api/v1/admin/jobs/logs'
];
const operationLogs = [];
for (let i = 0; i < 90; i++) {
    const who = users[i % users.length];
    const success = i % 8 !== 0;

    operationLogs.push({
        id: `ol-${String(i + 1).padStart(3, '0')}`,
        userId: who.id,
        employeeId: i % 8 === 0 ? null : `emp-${String((i % 46) + 1).padStart(3, '0')}`,
        orgId: i % 5 === 0 ? 'o-zs' : 'o-root',
        method: httpMethods[i % httpMethods.length],
        path: opPaths[i % opPaths.length],
        statusCode: success ? (i % 3 === 0 ? 204 : 200) : (i % 16 === 0 ? 500 : 400),
        success,
        durationMs: 3 + ((i * 37) % 900),
        ip: `10.${8 + (i % 4)}.${(i * 7) % 250}.${11 + (i % 180)}`,
        userAgent: i % 4 === 0 ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' : null,
        traceId: `tr-${(1000 + i).toString(16)}`,
        createdAt: new Date(Date.now() - i * 23 * 60000).toISOString()
    });
}

const blacklists = [
    { id: 'bl-1', type: 'user', userId: '00000000-0000-0000-0000-000000000041', value: null, reason: '连续暴力破解', expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(), enabled: true, createdAt: new Date(Date.now() - 3 * 86400000).toISOString() },
    { id: 'bl-2', type: 'ip', userId: null, value: '203.0.113.77', reason: '扫描后台路径', expiresAt: null, enabled: true, createdAt: new Date(Date.now() - 12 * 86400000).toISOString() },
    { id: 'bl-3', type: 'ip', userId: null, value: '198.51.100.24', reason: '刷接口', expiresAt: new Date(Date.now() - 86400000).toISOString(), enabled: false, createdAt: new Date(Date.now() - 40 * 86400000).toISOString() },
    { id: 'bl-4', type: 'device', userId: null, value: 'dev-8f21-c4', reason: '共享设备异常登录', expiresAt: null, enabled: true, createdAt: new Date(Date.now() - 6 * 86400000).toISOString() },
    { id: 'bl-5', type: 'user', userId: '00000000-0000-0000-0000-000000000044', value: null, reason: '离职未回收', expiresAt: null, enabled: false, createdAt: new Date(Date.now() - 80 * 86400000).toISOString() }
];

const i18nLanguages = ['zh-CN', 'en'];
const i18nKeys = [
    ['common.save', '保存', 'Save'], ['common.delete', '删除', 'Delete'], ['common.search', '查询', 'Search'],
    ['common.confirm', '确定', 'Confirm'], ['common.cancel', '取消', 'Cancel'], ['common.export', '导出', 'Export'],
    ['sys.user.title', '用户管理', 'Users'], ['sys.user.account', '账号', 'Account'],
    ['sys.department.title', '部门管理', 'Departments'], ['sys.dict.title', '字典管理', 'Dictionaries'],
    ['job.title', '定时任务', 'Scheduled jobs'], ['job.runNow', '立即执行', 'Run now'],
    ['error.unauthorized', '登录状态已失效', 'Session expired'], ['error.forbidden', '没有权限', 'Forbidden']
];
const i18nResources = [];
for (const systemCode of ['extjs', 'adminweb']) {
    i18nKeys.forEach((entry, i) => {
        i18nLanguages.forEach((language, li) => {
            i18nResources.push({
                id: `i18n-${systemCode}-${i}-${li}`,
                systemCode,
                resourceKey: entry[0],
                language,
                value: li === 0 ? entry[1] : entry[2],
                updatedAt: new Date(Date.now() - (i + 1) * 36 * 60000).toISOString()
            });
        });
    });
}

const jobClasses = [
    'Hui.Core.Job.Jobs.CleanupLoginLogJob',
    'Hui.Core.Job.Jobs.RefreshRecommendCacheJob',
    'Hui.Core.Job.Jobs.ArchiveOperationLogJob'
];
const jobs = [
    { id: 'j-1', code: 'cleanup-login-log', name: '清理登录日志', jobClass: jobClasses[0], cron: '0 30 3 * * ?', args: '{"keepDays":90}', enabled: true, lastRunAt: new Date(Date.now() - 5 * 3600000).toISOString(), nextRunAt: new Date(Date.now() + 73 * 3600000).toISOString() },
    { id: 'j-2', code: 'refresh-recommend', name: '刷新推荐缓存', jobClass: jobClasses[1], cron: '0 */10 * * * ?', args: null, enabled: true, lastRunAt: new Date(Date.now() - 12 * 60000).toISOString(), nextRunAt: new Date(Date.now() + 480000).toISOString() },
    { id: 'j-3', code: 'archive-operation-log', name: '归档操作日志', jobClass: jobClasses[2], cron: '0 0 4 * * 1', args: '{"keepMonths":12}', enabled: false, lastRunAt: new Date(Date.now() - 9 * 86400000).toISOString(), nextRunAt: null },
    { id: 'j-4', code: 'sync-dict-cache', name: '同步字典缓存', jobClass: jobClasses[1], cron: '0 0/5 * * * ?', args: null, enabled: true, lastRunAt: new Date(Date.now() - 3 * 60000).toISOString(), nextRunAt: new Date(Date.now() + 120000).toISOString() },
    { id: 'j-5', code: 'purge-expired-blacklist', name: '清理过期黑名单', jobClass: jobClasses[0], cron: '0 15 * * * ?', args: null, enabled: true, lastRunAt: new Date(Date.now() - 46 * 60000).toISOString(), nextRunAt: new Date(Date.now() + 3140000).toISOString() },
    { id: 'j-6', code: 'rebuild-grid-layout-cache', name: '重建列布局缓存', jobClass: jobClasses[2], cron: 'bad-cron', args: null, enabled: false, lastRunAt: null, nextRunAt: null }
];
const jobLogs = [];
for (let i = 0; i < 48; i++) {
    const job = jobs[i % jobs.length];
    const success = i % 6 !== 0;
    const startedAt = new Date(Date.now() - i * 17 * 60000);

    jobLogs.push({
        id: `jl-${String(i + 1).padStart(3, '0')}`,
        jobId: job.id,
        fireId: `fire-${(10000 + i * 37).toString(16)}`,
        startedAt: startedAt.toISOString(),
        finishedAt: new Date(startedAt.getTime() + 400 + (i % 9) * 900).toISOString(),
        durationMs: 400 + (i % 9) * 900,
        success,
        message: success ? `处理 ${20 + i} 行` : (i % 12 === 0 ? '目标表不存在，归档中断。' : '上游 Redis 连接超时。')
    });
}

function isCronValid(cron) {
    const parts = (cron || '').trim().split(/\s+/);
    if (parts.length !== 5 && parts.length !== 6) return false;
    return parts.every((part) => /^[\d*?,\/\-LW#A-Z]+$/i.test(part));
}

// ===== 举报治理（Core ReportService：targetType 入库时 Trim + 小写，查询是精确相等）=====
const reportVocabulary = [
    ['blog', '文章抄袭他人连载内容'],
    ['forum', '回帖辱骂他人'],
    ['space', '动态含广告导流'],
    ['video', '视频封面擦边'],
    ['dynamic', '重复刷同一话题']
];
const reports = [];
for (let i = 0; i < 64; i++) {
    const [targetType, reason] = reportVocabulary[i % reportVocabulary.length];
    const status = i % 5 === 0 ? 1 : (i % 7 === 0 ? 2 : 0);
    const createdAt = new Date(Date.now() - i * 5 * 3600000);

    reports.push({
        id: `rp-${String(i + 1).padStart(3, '0')}`,
        reporterUserId: users[(i * 3) % users.length].id,
        targetType,
        targetId: `00000000-0000-0000-${String(4000 + i).padStart(4, '0')}-000000000001`,
        reason: `${reason}（第 ${i + 1} 次）`,
        status,
        result: status === 0 ? null : (status === 1 ? '已下架并通知作者' : '经核查不构成违规'),
        handledBy: status === 0 ? null : users[0].id,
        handledAt: status === 0 ? null : new Date(createdAt.getTime() + 3600000).toISOString(),
        createdAt: createdAt.toISOString()
    });
}

// ===== 内容治理四模块（字段与 Blog/Forum/Space/Social 的 Admin.Application DTO 对齐）=====
// Blog/Forum 列表 DTO 带 authorName、Space 带 userName，都是服务端 join 出来的，前端不要自己映射
const blogTagNames = ['技术', '产品', '随笔', '行业观察', '读书', '摄影', '出行', '已废弃'];
const blogTags = blogTagNames.map((name, i) => ({
    id: `bt-${i + 1}`, name, sort: (i + 1) * 10, enabled: i !== blogTagNames.length - 1
}));

const blogPosts = [];
const blogComments = [];
for (let i = 0; i < 30; i++) {
    const author = users[(i * 5) % users.length];
    const createdAt = new Date(Date.now() - i * 9 * 3600000);
    const status = i % 6 === 0 ? 2 : (i % 4 === 0 ? 0 : 1);

    blogPosts.push({
        id: `bp-${String(i + 1).padStart(3, '0')}`,
        authorId: author.id,
        authorName: userNameOf(author.id),
        title: `关于${blogTagNames[i % blogTagNames.length]}的第 ${i + 1} 篇长文`,
        summary: i % 5 === 0 ? null : '草稿式摘要，用来看列表页是否会被撑高。',
        cover: i % 3 === 0 ? '/uploads/cover/' + (i + 1) + '.jpg' : null,
        status,
        publishedAt: status === 0 ? null : new Date(createdAt.getTime() + 600000).toISOString(),
        viewCount: 40 + i * 17,
        commentCount: 0,
        likeCount: i % 7,
        favoriteCount: i % 4,
        createdAt: createdAt.toISOString(),
        updatedAt: i % 8 === 0 ? new Date(createdAt.getTime() + 7200000).toISOString() : null
    });

    for (let c = 0; c < (i % 5); c++) {
        const commenter = users[(i + c * 3) % users.length];
        const root = {
            id: `bc-${i + 1}-${c}`,
            postId: blogPosts[i].id,
            userId: commenter.id,
            parentId: null,
            replyUserId: null,
            content: `补充一个观点：${blogTagNames[(i + c) % blogTagNames.length]}这块还需要例子。`,
            createdAt: new Date(createdAt.getTime() + (c + 1) * 1800000).toISOString()
        };
        blogComments.push(root);
        if (c % 2 === 0) {
            blogComments.push({
                id: root.id + '-r',
                postId: root.postId,
                userId: author.id,
                parentId: root.id,
                replyUserId: commenter.id,
                content: '谢谢指出，我在下一版补上。',
                createdAt: new Date(Date.parse(root.createdAt) + 900000).toISOString()
            });
        }
    }
    blogPosts[i].commentCount = blogComments.filter((x) => x.postId === blogPosts[i].id).length;
}

// Core 用 BlogPostTag 计数决定标签能否删除，桩里要有同样的关联关系才测得出那条 400
const blogPostTags = [];
blogPosts.forEach((post, i) => {
    blogPostTags.push({ postId: post.id, tagId: blogTags[i % blogTags.length].id });
    if (i % 3 === 0) {
        blogPostTags.push({ postId: post.id, tagId: blogTags[(i + 2) % blogTags.length].id });
    }
});

const forumBoards = [
    { id: 'fb-1', parentId: null, code: 'announce', name: '公告', description: '只读版块', icon: 'x-fa fa-bullhorn', sort: 10, enabled: true },
    { id: 'fb-2', parentId: null, code: 'tech', name: '技术', description: null, icon: 'x-fa fa-code', sort: 20, enabled: true },
    { id: 'fb-3', parentId: 'fb-2', code: 'tech-frontend', name: '前端', description: 'ExtJS / H5 / 小程序', icon: null, sort: 21, enabled: true },
    { id: 'fb-4', parentId: 'fb-2', code: 'tech-backend', name: '后端', description: '.NET / PostgreSQL', icon: null, sort: 22, enabled: true },
    { id: 'fb-5', parentId: null, code: 'life', name: '生活', description: '闲聊区', icon: 'x-fa fa-mug-hot', sort: 30, enabled: true },
    { id: 'fb-6', parentId: 'fb-5', code: 'life-photo', name: '摄影', description: null, icon: 'x-fa fa-camera', sort: 31, enabled: true },
    { id: 'fb-7', parentId: null, code: 'trade', name: '交易', description: '二手与拼团', icon: null, sort: 40, enabled: false },
    { id: 'fb-8', parentId: 'fb-7', code: 'trade-bid', name: '竞价', description: '停用父版块的子版', icon: null, sort: 41, enabled: true }
];

const forumTopics = [];
const forumReplies = [];
for (let i = 0; i < 24; i++) {
    const board = forumBoards[i % forumBoards.length];
    const author = users[(i * 4) % users.length];
    const createdAt = new Date(Date.now() - i * 11 * 3600000);
    const status = i % 9 === 0 ? 3 : (i % 5 === 0 ? 2 : 1);

    forumTopics.push({
        id: `ft-${String(i + 1).padStart(3, '0')}`,
        boardId: board.id,
        authorId: author.id,
        authorName: userNameOf(author.id),
        title: `[${board.name}] 求助：并发下 ${i + 1} 号问题复现`,
        status,
        isTop: i % 11 === 0,
        isEssence: i % 6 === 0,
        viewCount: 120 + i * 23,
        replyCount: 0,
        likeCount: i % 9,
        favoriteCount: i % 5,
        lastReplyAt: null,
        createdAt: createdAt.toISOString()
    });

    for (let r = 0; r < (i % 4); r++) {
        const replier = users[(i + r * 7) % users.length];
        const root = {
            id: `fr-${i + 1}-${r}`,
            topicId: forumTopics[i].id,
            userId: replier.id,
            parentId: null,
            replyUserId: null,
            content: `我也遇到过，堆栈见第 ${r + 1} 楼。`,
            createdAt: new Date(createdAt.getTime() + (r + 1) * 2400000).toISOString()
        };
        forumReplies.push(root);
        if (r === 0) {
            forumReplies.push({
                id: root.id + '-c',
                topicId: root.topicId,
                userId: author.id,
                parentId: root.id,
                replyUserId: replier.id,
                content: '已按这个方向排查，谢谢。',
                createdAt: new Date(Date.parse(root.createdAt) + 600000).toISOString()
            });
        }
    }
    const own = forumReplies.filter((x) => x.topicId === forumTopics[i].id);
    forumTopics[i].replyCount = own.length;
    forumTopics[i].lastReplyAt = own.length ? own[own.length - 1].createdAt : null;
}

const forumBoardManagers = forumBoards.slice(0, 4).map((board, i) => {
    const user = users[(i * 9) % users.length];
    return {
        boardId: board.id, userId: user.id, account: user.account, nickname: user.name,
        createdAt: new Date(Date.now() - (i + 1) * 86400000).toISOString()
    };
});

const spacePosts = [];
const spaceComments = [];
for (let i = 0; i < 30; i++) {
    const poster = users[(i * 6) % users.length];
    const createdAt = new Date(Date.now() - i * 4 * 3600000);

    spacePosts.push({
        id: `sp-${String(i + 1).padStart(3, '0')}`,
        userId: poster.id,
        userName: userNameOf(poster.id),
        content: `随手记 ${i + 1}：${i % 3 === 0 ? '加班到十一点，食堂的牛肉面收摊了。' : '把旧报告的口径重新核了一遍。'}`,
        visibility: i % 7 === 0 ? 2 : (i % 5 === 0 ? 1 : 0),
        commentCount: 0,
        likeCount: i % 11,
        createdAt: createdAt.toISOString(),
        updatedAt: null
    });

    for (let c = 0; c < (i % 3); c++) {
        const commenter = users[(i + c * 4) % users.length];
        spaceComments.push({
            id: `sc-${i + 1}-${c}`,
            postId: spacePosts[i].id,
            userId: commenter.id,
            parentId: null,
            replyUserId: null,
            content: c === 0 ? '+1' : '这家店我也去过，一般。',
            createdAt: new Date(createdAt.getTime() + (c + 1) * 1200000).toISOString()
        });
    }
    spacePosts[i].commentCount = spaceComments.filter((x) => x.postId === spacePosts[i].id).length;
}

const socialFriends = [];
for (let i = 0; i < 20; i++) {
    const owner = users[(i * 2) % users.length];
    const friend = users[(i * 2 + 1) % users.length];
    socialFriends.push({
        userId: owner.id,
        friendId: friend.id,
        userName: userNameOf(owner.id),
        friendName: userNameOf(friend.id),
        remark: i % 6 === 0 ? `同事-${i + 1}` : null,
        groupId: i % 4 === 0 ? 'fg-1' : null,
        createdAt: new Date(Date.now() - i * 3 * 86400000).toISOString()
    });
}

const socialRequests = [];
for (let i = 0; i < 16; i++) {
    const from = users[(i * 3) % users.length];
    const to = users[(i * 3 + 2) % users.length];
    const status = i % 4 === 0 ? 1 : (i % 5 === 0 ? 2 : 0);
    const createdAt = new Date(Date.now() - i * 6 * 3600000);

    socialRequests.push({
        id: `sr-${String(i + 1).padStart(3, '0')}`,
        fromUserId: from.id,
        toUserId: to.id,
        fromUserName: userNameOf(from.id),
        toUserName: userNameOf(to.id),
        message: status === 0 ? '好久不见，加个好友' : null,
        status,
        createdAt: createdAt.toISOString(),
        handledAt: status === 0 ? null : new Date(createdAt.getTime() + 5400000).toISOString()
    });
}

// ===== 会员治理（MemberAdminDto：join SUser/SUserInfo/MemberProfile/MemberAccount）=====
const members = users.map((user, i) => ({
    userId: user.id,
    account: user.account,
    nickname: user.name,
    level: i % 13 === 0 ? 'super' : 'normal',
    isSuper: i % 13 === 0,
    superExpiresAt: i % 13 === 0 ? new Date(Date.now() + (60 - i) * 864e5).toISOString() : null,
    totalCheckinCount: (i * 7) % 240,
    continuousCheckinDays: (i * 3) % 12,
    lastCheckinDate: i % 9 === 0 ? null : new Date(Date.now() - (i % 5) * 864e5).toISOString().slice(0, 10),
    experience: 120 + i * 37,
    growthLevel: 1 + (i % 6),
    balance: Number(((i * 13) % 900 + 20).toFixed(2)),
    points: (i * 91) % 5000
}));

// ===== 系统通知：点对点记录 + 不按用户展开的广播主体 =====
const notificationTitles = ['平台维护通知', '内容规范调整', '积分规则变更', '版本更新说明', '账号安全提醒'];
const notifications = [];
const notificationBroadcasts = [];
for (let i = 0; i < 40; i++) {
    const to = users[(i * 4) % users.length];
    const createdAt = new Date(Date.now() - i * 5 * 3600000);
    const isRead = i % 3 !== 0;

    notifications.push({
        id: `nt-${String(i + 1).padStart(3, '0')}`,
        userId: to.id,
        userName: userNameOf(to.id),
        isBroadcast: false,
        title: `${notificationTitles[i % notificationTitles.length]} · ${i + 1}`,
        content: i % 7 === 0 ? null : `第 ${i + 1} 条系统通知正文，用于验证列表列宽与换行表现。`,
        isRead,
        readAt: isRead ? new Date(createdAt.getTime() + 36e5).toISOString() : null,
        createdAt: createdAt.toISOString()
    });
}
for (let i = 0; i < 3; i++) {
    notificationBroadcasts.push({
        id: `nt-broadcast-${i + 1}`,
        userId: null,
        userName: '全体广播',
        isBroadcast: true,
        title: `全体广播 · ${i + 1}`,
        content: `第 ${i + 1} 条广播正文只保存一份，不按用户复制。`,
        isRead: false,
        readAt: null,
        createdAt: new Date(Date.now() - (i * 12 + 1) * 3600000).toISOString()
    });
}

// ===== 视频与播客治理（字段与 Video/Podcast 的 Admin.Application DTO 对齐）=====
// Core 的视频状态是 smallint，DTO 出参统一成 draft/published/offline（Hidden 映射 offline），
// 评论只有 normal/hidden 两态、置顶是独立字段，弹幕 mode 0/1/2 → scroll/top/bottom。
const videoCategories = [
    { id: 'vc-1', name: '技术分享', sort: 10, enabled: true },
    { id: 'vc-2', name: '港口实拍', sort: 20, enabled: true },
    { id: 'vc-3', name: '课程录播', sort: 30, enabled: true },
    { id: 'vc-4', name: '活动回顾', sort: 40, enabled: true },
    { id: 'vc-5', name: '已下线栏目', sort: 50, enabled: false },
    // 没有视频引用的分类，专门用来验"能删掉"这条路径
    { id: 'vc-6', name: '待定栏目', sort: 60, enabled: true }
];

const videos = [];
const videoComments = [];
const videoDanmaku = [];
for (let i = 0; i < 40; i++) {
    const author = users[(i * 3) % users.length];
    const createdAt = new Date(Date.now() - i * 7 * 3600000);
    const status = i % 8 === 0 ? 'draft' : (i % 11 === 0 ? 'offline' : 'published');

    videos.push({
        id: `vd-${String(i + 1).padStart(3, '0')}`,
        title: `${videoCategories[i % 5].name}｜第 ${i + 1} 期`,
        cover: i % 4 === 0 ? `/uploads/video/cover-${i + 1}.jpg` : null,
        authorId: author.id,
        authorName: userNameOf(author.id),
        // 每 9 条留一条未分类，验分类下拉的"（未分类）"与 categoryId 过滤
        categoryId: i % 9 === 8 ? null : videoCategories[i % 5].id,
        durationSeconds: 60 + i * 47,
        playCount: 120 + i * 37,
        likeCount: i % 13,
        danmakuCount: 0,
        status,
        publishedAt: status === 'draft' ? null : new Date(createdAt.getTime() + 900000).toISOString(),
        createdAt: createdAt.toISOString()
    });

    for (let c = 0; c < (i % 4); c++) {
        const commenter = users[(i + c * 7) % users.length];
        const root = {
            id: `vm-${i + 1}-${c}`,
            videoId: videos[i].id,
            userId: commenter.id,
            parentId: null,
            content: `看到 ${c + 1} 分 ${10 + c} 秒那里，节奏可以再快点。`,
            likeCount: (i + c) % 9,
            isTop: c === 0 && i % 7 === 0,
            hidden: (i + c) % 12 === 0,
            createdAt: new Date(createdAt.getTime() + (c + 1) * 2400000).toISOString()
        };
        videoComments.push(root);
        if (c % 2 === 0) {
            videoComments.push({
                id: root.id + '-r',
                videoId: root.videoId,
                userId: author.id,
                parentId: root.id,
                content: '收到，下期注意。',
                likeCount: 0,
                isTop: false,
                hidden: false,
                createdAt: new Date(Date.parse(root.createdAt) + 1200000).toISOString()
            });
        }
    }

    for (let d = 0; d < (i % 3) * 2; d++) {
        const sender = users[(i * 2 + d) % users.length];
        videoDanmaku.push({
            id: `dm-${i + 1}-${d}`,
            videoId: videos[i].id,
            userId: sender.id,
            content: d % 5 === 0 ? '名场面' : `弹幕 ${d + 1}：${['前方高能', '这段讲得清楚', '重复观看', '字幕对了', '音色好评'][d % 5]}`,
            timeSec: Number((d * 7.5 + (i % 6)).toFixed(1)),
            color: d % 6 === 0 ? '#ffd400' : '#ffffff',
            mode: d % 7 === 0 ? (d % 14 === 0 ? 1 : 2) : 0,
            // 停用态留几行，验弹幕"启用/停用"筛选与 PUT enabled
            enabled: d % 9 !== 0,
            createdAt: new Date(createdAt.getTime() + d * 600000).toISOString()
        });
    }
}
videoDanmaku.forEach((row) => {
    const video = videos.find((x) => x.id === row.videoId);
    if (video) video.danmakuCount += 1;
});

const podcastCategories = [
    { id: 'pc-1', name: '行业闲聊', sort: 10, enabled: true },
    { id: 'pc-2', name: '技术后台', sort: 20, enabled: true },
    { id: 'pc-3', name: '读书会长', sort: 30, enabled: true },
    { id: 'pc-4', name: '现场录音', sort: 40, enabled: false },
    { id: 'pc-5', name: '暂停更新', sort: 50, enabled: true }
];

const podcasts = [];
const podcastEpisodes = [];
for (let i = 0; i < 24; i++) {
    const author = users[(i * 6) % users.length];
    const createdAt = new Date(Date.now() - i * 13 * 3600000);
    const status = i % 7 === 0 ? 'draft' : (i % 10 === 0 ? 'offline' : 'published');
    const id = `pk-${String(i + 1).padStart(3, '0')}`;
    const episodeCount = 1 + (i % 6);

    podcasts.push({
        id,
        title: `${podcastCategories[i % 4].name} 播客 · 第 ${i + 1} 辑`,
        cover: i % 3 === 0 ? `/uploads/podcast/cover-${i + 1}.jpg` : null,
        authorId: author.id,
        authorName: userNameOf(author.id),
        categoryId: i % 8 === 7 ? null : podcastCategories[i % 4].id,
        episodeCount,
        subscribeCount: 5 + i * 9,
        description: i % 4 === 0 ? null : `第 ${i + 1} 辑的简介，用来看描述列换行与 tooltip。`,
        status,
        publishedAt: status === 'draft' ? null : new Date(createdAt.getTime() + 1800000).toISOString(),
        createdAt: createdAt.toISOString()
    });

    // Core 的 PlayCount 是 podcast_episode 的求和子查询，所以播放数必须落在分集上算
    for (let e = 0; e < episodeCount; e++) {
        podcastEpisodes.push({ id: `${id}-ep-${e + 1}`, podcastId: id, playCount: 300 + ((i + 1) * 53) * (e + 1) });
    }
}

// ===== Chat 管理端种子：会话/消息/成员，形状照 ChatSession / ChatMessage / ChatMember
// messageCount 与 memberCount 在 Core 里是落库字段，删消息不会回算，这里同样只跟着种子走
const chatSessions = [];
const chatMessages = [];
const chatMembers = [];
const chatSessionTypes = ['private', 'group', 'room'];
const chatMessageTypes = ['text', 'image', 'file', 'voice', 'recalled', 'system'];
for (let i = 0; i < 18; i++) {
    const type = chatSessionTypes[i % 3];
    const owner = users[(i * 3) % users.length];
    const createdAt = new Date(Date.now() - i * 20 * 3600000);
    const id = `cs-${String(i + 1).padStart(3, '0')}`;
    const messageCount = 2 + (i % 5);

    chatSessions.push({
        id,
        type,
        name: type === 'private' ? null : `${['平台值班群', '读书会客厅', '港口作业协调', '技术分享房', '客服工单群', '内测反馈'][i % 6]} ${i + 1}`,
        description: type === 'private' ? null : `第 ${i + 1} 个会话的说明文本，用来验证列宽与 tooltip。`,
        isPublic: type !== 'private' && i % 4 !== 3,
        bizType: i % 6 === 5 ? 'game' : null,
        bizId: i % 6 === 5 ? `biz-${i + 1}` : null,
        ownerId: owner.id,
        memberCount: type === 'private' ? 2 : 3 + (i % 7),
        messageCount,
        createdAt: createdAt.toISOString(),
        updatedAt: new Date(createdAt.getTime() + messageCount * 600000).toISOString()
    });

    chatMembers.push({ id: `${id}-cm-1`, sessionId: id, userId: owner.id });
    for (let m = 0; m < messageCount; m++) {
        const sender = users[(i + m) % users.length];
        const messageType = chatMessageTypes[(i + m) % chatMessageTypes.length];

        chatMessages.push({
            id: `${id}-msg-${m + 1}`,
            sessionId: id,
            senderId: sender.id,
            messageType,
            content: messageType === 'file' || messageType === 'image' ? null : `消息正文 ${i + 1}-${m + 1}`,
            fileUrl: messageType === 'file' || messageType === 'image' || messageType === 'voice'
                ? `/uploads/chat/${id}-${m + 1}.bin` : null,
            createdAt: new Date(createdAt.getTime() + m * 600000).toISOString()
        });
    }
}

// ===== Storage 管理端种子：文件台账 + 业务关联（relations 的 File 字段是 Core 的 join 结果）
const storageServers = ['ftp-main', 'ftp-image', 'ftp-backup'];
const storageFiles = [];
const storageRelations = [];
for (let i = 0; i < 26; i++) {
    const serverCode = storageServers[i % 3];
    const ext = ['jpg', 'png', 'pdf', 'zip', 'mp3'][i % 5];
    const id = `sf-${String(i + 1).padStart(3, '0')}`;

    storageFiles.push({
        id,
        originalName: `原始文件-${i + 1}.${ext}`,
        storedName: `${serverCode}-${i + 1}.${ext}`,
        extension: ext,
        contentType: ext === 'jpg' || ext === 'png' ? `image/${ext}` : 'application/octet-stream',
        fileSize: 1024 * (3 + i * 7),
        fileHash: i % 4 === 3 ? null : `sha256:${String(i + 1).padStart(4, '0')}`,
        ftpServerCode: serverCode,
        ftpPath: `/data/${serverCode}/${2026 - (i % 2)}/${String((i % 12) + 1).padStart(2, '0')}`,
        isPublic: i % 3 !== 2,
        contentUrl: `/api/v1/storage/files/${id}/content`,
        createdAt: new Date(Date.now() - i * 9 * 3600000).toISOString()
    });

    if (i % 2 === 0) {
        storageRelations.push({
            id: `sr-${String(i + 1).padStart(3, '0')}`,
            fileId: id,
            bizType: ['blog-post', 'forum-topic', 'chat-session'][i % 3],
            bizId: `biz-${i + 1}`,
            bizSubId: i % 6 === 0 ? `sub-${i + 1}` : null,
            displayName: i % 4 === 0 ? null : `展示名 ${i + 1}`,
            sort: (i % 5) * 10
        });
    }
}

// ===== ERP 基础资料（字段逐条对齐 ErpMasterDataDtos.cs）=====
// Core 分两套服务：ErpMasterAdminService 管项目/供应商/客户，ErpCatalogAdminService 管单位/币种/物料分类/物料/仓库。
// 组织维度照 Core：项目/供应商/客户/分类/物料都带 x.OrgId == GetOrgId()（OrgId 取自 Token 声明），
// 单位与币种是全局表不分组织；行上的 orgId 是桩里的"库表列"，Core 的 DTO 没有这个字段，前端不消费。
const erpIdOf = (n) => `e0000000-0000-4000-8000-${100000000000 + n}`;
const erpOrgIds = ['o-root', 'o-zs'];

const erpUoms = [
    { id: erpIdOf(1), code: 'PCS', name: '件', precisionDigits: 0, enabled: true },
    { id: erpIdOf(2), code: 'KG', name: '千克', precisionDigits: 3, enabled: true },
    { id: erpIdOf(3), code: 'M', name: '米', precisionDigits: 2, enabled: true },
    { id: erpIdOf(4), code: 'SET', name: '套', precisionDigits: 0, enabled: true },
    { id: erpIdOf(5), code: 'L', name: '升', precisionDigits: 2, enabled: false }
];

const erpCurrencies = [
    { id: erpIdOf(11), code: 'CNY', name: '人民币', decimalDigits: 2, enabled: true },
    { id: erpIdOf(12), code: 'USD', name: '美元', decimalDigits: 2, enabled: true },
    { id: erpIdOf(13), code: 'EUR', name: '欧元', decimalDigits: 2, enabled: true },
    { id: erpIdOf(14), code: 'JPY', name: '日元', decimalDigits: 0, enabled: true },
    { id: erpIdOf(15), code: 'HKD', name: '港币', decimalDigits: 2, enabled: false }
];

const erpMaterialCategories = [
    { id: erpIdOf(21), orgId: 'o-root', parentId: null, code: 'RAW', name: '原材料', sort: 10, enabled: true },
    { id: erpIdOf(22), orgId: 'o-root', parentId: erpIdOf(21), code: 'RAW-STL', name: '钢材', sort: 10, enabled: true },
    { id: erpIdOf(23), orgId: 'o-root', parentId: erpIdOf(21), code: 'RAW-PVC', name: '塑料件', sort: 20, enabled: true },
    { id: erpIdOf(24), orgId: 'o-root', parentId: null, code: 'ELEC', name: '电子件', sort: 20, enabled: true },
    { id: erpIdOf(25), orgId: 'o-root', parentId: erpIdOf(24), code: 'ELEC-SEN', name: '传感器', sort: 10, enabled: true },
    { id: erpIdOf(26), orgId: 'o-root', parentId: null, code: 'SVC', name: '服务类（已停用）', sort: 30, enabled: false },
    { id: erpIdOf(27), orgId: 'o-zs', parentId: null, code: 'ZRAW', name: '舟山原料', sort: 10, enabled: true },
    { id: erpIdOf(28), orgId: 'o-zs', parentId: erpIdOf(27), code: 'ZRAW-OIL', name: '燃油', sort: 10, enabled: true },
    { id: erpIdOf(29), orgId: 'o-zs', parentId: null, code: 'ZPART', name: '备件', sort: 20, enabled: true }
];

// Core 的负责人校验是"在本组织且在职"（SEmployee.State==1），桩从 employees 里取合法值，
// 页面的负责人下拉同样只喂这份清单，越权那条分支留给接口层验证
function erpActiveEmployeeIds(orgId, index) {
    const actives = employees.filter((e) => e.orgId === orgId && e.state === 1);

    return actives.length ? actives[index % actives.length].userId : null;
}

const erpProjects = [];
const projectNames = ['三期堆场改造', '跨海缆索检修', '智慧口岸标识', '冷藏堆场扩容', '闸口设备更新',
    '岸电系统', '集卡调度台', '危化品仓改建', '理货系统升级', '地磅换新', '环保喷淋', '夜间照明',
    '查验平台', '维修车间'];

for (let i = 0; i < 14; i++) {
    const orgId = erpOrgIds[i % 2];

    erpProjects.push({
        id: erpIdOf(101 + i),
        orgId,
        projectNo: `PRJ-${orgId === 'o-zs' ? 'ZS' : 'NB'}-${String(1001 + i)}`,
        name: `${projectNames[i]}项目`,
        managerUserId: erpActiveEmployeeIds(orgId, i),
        startDate: new Date(Date.UTC(2025, i % 12, 1 + (i % 20))).toISOString(),
        endDate: new Date(Date.UTC(2026, (i + 4) % 12, 3 + (i % 20))).toISOString(),
        enabled: i % 6 !== 0,
        description: i % 3 === 0 ? null : `由工程管理部立项（${projectNames[i]}）`
    });
}

const erpSuppliers = [];
const supplierKinds = ['国际货运', '船舶供应', '危化品运输', '仓储服务', '设备租赁', '钢材贸易', '电子元件', '劳务分包'];

for (let i = 0; i < 26; i++) {
    const orgId = erpOrgIds[i % 2];

    erpSuppliers.push({
        id: erpIdOf(201 + i),
        orgId,
        code: `SUP-${orgId === 'o-zs' ? 'ZS' : 'NB'}${String(101 + i)}`,
        name: `${supplierKinds[i % supplierKinds.length]}${i + 1}号供应商`,
        shortName: i % 4 === 0 ? null : `${supplierKinds[i % supplierKinds.length].slice(0, 2)}${i + 1}`,
        contactName: `联系人${i + 1}`,
        phone: i % 5 === 0 ? null : `139${String(10000000 + i * 733).slice(0, 8)}`,
        email: i % 3 === 0 ? null : `sup${i + 1}@supplier.example`,
        address: i % 7 === 0 ? null : `${orgId === 'o-zs' ? '舟山' : '宁波'}市港区${i + 1}号`,
        taxNo: i % 2 === 0 ? `91330${String(100000 + i).slice(0, 6)}X` : null,
        paymentTerms: i % 4 === 0 ? '月结 30 天' : null,
        enabled: i % 8 !== 0
    });
}

const erpCustomers = [];

for (let i = 0; i < 18; i++) {
    const orgId = erpOrgIds[i % 3 === 2 ? 1 : 0];

    erpCustomers.push({
        id: erpIdOf(301 + i),
        orgId,
        code: `CUS-${orgId === 'o-zs' ? 'ZS' : 'NB'}${String(201 + i)}`,
        name: `${['进出口贸易', '集装箱租赁', '冷链物流', '内河驳运', '货代', '工厂直客'][i % 6]}客户${i + 1}`,
        contactName: i % 5 === 0 ? null : `对接人${i + 1}`,
        phone: `0574-${String(80000000 + i * 61).slice(0, 8)}`,
        email: i % 4 === 0 ? null : `cus${i + 1}@customer.example`,
        address: i % 6 === 0 ? null : `${orgId === 'o-zs' ? '舟山' : '宁波'}市${i + 1}号写字楼`,
        enabled: i % 7 !== 0
    });
}

const erpMaterials = [];
const rootCategoryIds = [erpIdOf(22), erpIdOf(23), erpIdOf(25)];
const zsCategoryIds = [erpIdOf(28), erpIdOf(29)];

for (let i = 0; i < 40; i++) {
    const orgId = erpOrgIds[i % 3 === 2 ? 1 : 0];
    const categories = orgId === 'o-zs' ? zsCategoryIds : rootCategoryIds;

    erpMaterials.push({
        id: erpIdOf(401 + i),
        orgId,
        code: `MAT-${orgId === 'o-zs' ? 'ZS' : 'NB'}${String(1001 + i)}`,
        name: `${['钢板', '护栏', '传感器', '电缆', '润滑油', '轮胎', '螺栓', '喷淋头'][i % 8]}规格${i + 1}`,
        specification: i % 3 === 0 ? null : `${10 + i}×${20 + i} mm`,
        model: i % 4 === 0 ? null : `Model-${2000 + i}`,
        categoryId: i % 9 === 0 ? null : categories[i % categories.length],
        baseUomId: erpUoms[i % 4].id,
        stockManaged: i % 5 !== 0,
        safetyStock: i % 4 === 0 ? 0 : Number((i * 1.25).toFixed(2)),
        enabled: i % 10 !== 0
    });
}

const erpWarehouses = [];
const warehouseKinds = ['中心库', '保税库', '备件库', '危化品库', '冷藏库', '现场库'];

for (let i = 0; i < 16; i++) {
    const orgId = erpOrgIds[i % 2];

    erpWarehouses.push({
        id: erpIdOf(501 + i),
        orgId,
        code: `WH-${orgId === 'o-zs' ? 'ZS' : 'NB'}${String(11 + i)}`,
        name: `${warehouseKinds[i % warehouseKinds.length]}${i + 1}号`,
        managerUserId: i % 5 === 4 ? null : erpActiveEmployeeIds(orgId, i),
        address: i % 4 === 0 ? null : `${orgId === 'o-zs' ? '舟山' : '宁波'}港区${i + 1}号库区`,
        enabled: i % 8 !== 0
    });
}

// Core 的删除/改基础单位会查采购单据引用（四张单据的 item 表）。桩先建空集，等采购种子落完后按真实单据回填。
const erpReferencedProjectIds = new Set();
const erpReferencedSupplierIds = new Set();
const erpReferencedMaterialIds = new Set();

// ===== ERP 采购四单种子：直接来源字段 + 目标业务专属 Link。=====
// Core 的链路是"请购(APPROVED) → 询价(PUBLISHED) → 报价(SUBMITTED) → 订单(DRAFT)"，
// 普通单来源直接写目标行；多来源才写 Link；请购/报价累计下单量写 orderedQty。
const erpPurchaseRequests = [];
const erpPurchaseRequestItems = [];
const erpInquiries = [];
const erpInquiryItems = [];
const erpInquiryItemLinks = [];
const erpQuotations = [];
const erpQuotationItems = [];
const erpOrders = [];
const erpOrderItems = [];
const erpOrderItemLinks = [];

const erpDayMs = 864e5;
const erpIsoDate = (ms) => new Date(ms).toISOString().slice(0, 10);
const erpIsoTime = (ms) => new Date(ms).toISOString();
let erpDocSeq = 0;

// Core 的单号是 `PR{yyyyMMdd}{GUID 后 16 位 hex}`；桩用日期 + 自增序号，列表里稳定可读
function erpDocNo(prefix) {
    erpDocSeq += 1;
    return `${prefix}${erpIsoDate(Date.now()).replace(/-/g, '')}${String(100000 + erpDocSeq)}`;
}

// 一条全链路种子：请购(APPROVED) → 询价(PUBLISHED) → 报价(SUBMITTED) → 订单(DRAFT)，
// 四单明细逐行同物料同数量、来源全额挂上，让订单侧两条硬约束天然成立
function erpSeedChain(orgId, offset, lineCount) {
    const projects = erpProjects.filter((x) => x.orgId === orgId && x.enabled);
    const suppliers = erpSuppliers.filter((x) => x.orgId === orgId && x.enabled);
    const materials = erpMaterials.filter((x) => x.orgId === orgId && x.enabled);
    const currency = erpCurrencies.find((x) => x.enabled);

    if (!projects.length || !suppliers.length || materials.length < lineCount) return;

    const now = Date.now();
    const project = projects[offset % projects.length];
    const supplier = suppliers[offset % suppliers.length];
    const requestId = guid();
    const requestNo = erpDocNo('PR');
    const requestItems = [];

    erpPurchaseRequests.push({
        id: requestId, orgId, requestNo, projectId: project.id,
        applicantUserId: erpActiveEmployeeIds(orgId, offset) || erpIdOf(9000 + offset), departmentId: null,
        requestDate: erpIsoDate(now - offset * erpDayMs), reason: '现场设备检修备件补充',
        status: 'APPROVED', revision: 1, createdAt: erpIsoTime(now - (offset + 5) * erpDayMs)
    });
    for (let i = 0; i < lineCount; i++) {
        const material = materials[(offset + i) % materials.length];

        requestItems.push({
            id: guid(), requestId, lineNo: i + 1, materialId: material.id,
            materialName: material.name, specification: material.specification, uomId: material.baseUomId,
            quantity: 20 * (i + 1), requiredDate: erpIsoDate(now + (i + 3) * erpDayMs),
            orderedQty: 0, remark: i === 0 ? '首批先到' : null
        });
    }
    erpPurchaseRequestItems.push(...requestItems);

    const inquiryId = guid();
    const inquiryNo = erpDocNo('IQ');
    const inquiryItems = [];

    erpInquiries.push({
        id: inquiryId, orgId, inquiryNo, projectId: project.id,
        title: `${project.name}备件询价`, quoteDeadlineAt: erpIsoTime(now + 7 * erpDayMs),
        status: 'PUBLISHED', createdAt: erpIsoTime(now - (offset + 3) * erpDayMs)
    });
    requestItems.forEach((source, i) => {
        const item = {
            id: guid(), inquiryId, lineNo: i + 1, materialId: source.materialId, uomId: source.uomId,
            quantity: source.quantity, sourceRequestItemId: source.id,
            requiredDate: source.requiredDate, remark: null
        };

        inquiryItems.push(item);
    });
    erpInquiryItems.push(...inquiryItems);

    const quotationId = guid();
    const quotationNo = erpDocNo('QT');
    const quotationItems = [];

    erpQuotations.push({
        id: quotationId, orgId, quotationNo, inquiryId, supplierId: supplier.id, currencyId: currency.id,
        validUntil: erpIsoDate(now + 30 * erpDayMs), status: 'SUBMITTED',
        createdAt: erpIsoTime(now - (offset + 2) * erpDayMs)
    });
    inquiryItems.forEach((inquiryItem, i) => {
        const item = {
            id: guid(), quotationId, inquiryItemId: inquiryItem.id, quantity: inquiryItem.quantity,
            unitPrice: Number((118.5 + i * 12).toFixed(4)), taxRate: 0.13,
            orderedQty: 0, deliveryDate: erpIsoDate(now + (i + 10) * erpDayMs), remark: null
        };

        quotationItems.push(item);
    });
    erpQuotationItems.push(...quotationItems);

    const orderId = guid();
    const orderNo = erpDocNo('PO');

    erpOrders.push({
        id: orderId, orgId, orderNo, projectId: project.id, supplierId: supplier.id,
        supplierName: supplier.name, currencyId: currency.id, orderDate: erpIsoDate(now),
        expectedDate: erpIsoDate(now + 15 * erpDayMs), directPurchaseReason: null,
        status: 'DRAFT', revision: 0, createdAt: erpIsoTime(now)
    });
    quotationItems.forEach((quotationItem, i) => {
        const inquiryItem = inquiryItems[i];
        const orderItem = {
            id: guid(), orderId, lineNo: i + 1, materialId: inquiryItem.materialId,
            materialName: requestItems[i].materialName, specification: requestItems[i].specification,
            uomId: inquiryItem.uomId, orderedQty: quotationItem.quantity, unitPrice: quotationItem.unitPrice,
            taxRate: quotationItem.taxRate, expectedDate: quotationItem.deliveryDate, remark: null,
            quotationItemId: quotationItem.id, sourceRequestItemId: requestItems[i].id
        };

        erpOrderItems.push(orderItem);
    });
}

// 草稿请购：给列表状态筛选与"编辑请购单"留样本
function erpSeedDraftRequest(orgId, offset) {
    const projects = erpProjects.filter((x) => x.orgId === orgId && x.enabled);
    const materials = erpMaterials.filter((x) => x.orgId === orgId && x.enabled);

    if (!materials.length) return;

    const now = Date.now();
    const requestId = guid();
    const requestNo = erpDocNo('PR');

    erpPurchaseRequests.push({
        id: requestId, orgId, requestNo, projectId: projects.length ? projects[offset % projects.length].id : null,
        applicantUserId: erpActiveEmployeeIds(orgId, offset + 1) || erpIdOf(9100 + offset), departmentId: null,
        requestDate: erpIsoDate(now), reason: offset % 2 === 0 ? '临时请购，待补充说明' : '劳保用品零星补充',
        status: 'DRAFT', revision: 0, createdAt: erpIsoTime(now - offset * erpDayMs)
    });
    for (let i = 0; i < 2; i++) {
        const material = materials[(offset * 2 + i + 5) % materials.length];

        erpPurchaseRequestItems.push({
            id: guid(), requestId, lineNo: i + 1, materialId: material.id, materialName: material.name,
            specification: material.specification, uomId: material.baseUomId, quantity: 5 * (i + 1),
            orderedQty: 0, requiredDate: erpIsoDate(now + (i + 5) * erpDayMs), remark: null
        });
    }
}

// 草稿询价：直接保存单一请购来源，跑到询价单编辑与发布两条分支
function erpSeedDraftInquiry(orgId) {
    const request = erpPurchaseRequests.find((x) => x.orgId === orgId && x.status === 'APPROVED');
    const projects = erpProjects.filter((x) => x.orgId === orgId && x.enabled);

    if (!request) return;

    const items = erpPurchaseRequestItems.filter((x) => x.requestId === request.id);
    const now = Date.now();
    const inquiryId = guid();
    const inquiryNo = erpDocNo('IQ');

    erpInquiries.push({
        id: inquiryId, orgId, inquiryNo,
        projectId: request.projectId || (projects.length ? projects[0].id : null),
        title: '草稿询价（未发布）', quoteDeadlineAt: erpIsoTime(now + 5 * erpDayMs),
        status: 'DRAFT', createdAt: erpIsoTime(now)
    });
    items.forEach((source, i) => {
        const item = {
            id: guid(), inquiryId, lineNo: i + 1, materialId: source.materialId, uomId: source.uomId,
            quantity: source.quantity, sourceRequestItemId: source.id,
            requiredDate: source.requiredDate, remark: null
        };

        erpInquiryItems.push(item);
    });
}

// 草稿报价：挂在已发布询价下、换一个供应商，跑到报价编辑与提交两条分支
function erpSeedDraftQuotation(orgId) {
    const inquiry = erpInquiries.find((x) => x.orgId === orgId && x.status === 'PUBLISHED');
    const currency = erpCurrencies.find((x) => x.enabled);

    if (!inquiry || !currency) return;

    const usedSuppliers = erpQuotations.filter((x) => x.inquiryId === inquiry.id).map((x) => x.supplierId);
    const supplier = erpSuppliers.find((x) => x.orgId === orgId && x.enabled && !usedSuppliers.includes(x.id));

    if (!supplier) return;

    const now = Date.now();
    const quotationId = guid();
    const quotationNo = erpDocNo('QT');

    erpQuotations.push({
        id: quotationId, orgId, quotationNo, inquiryId: inquiry.id, supplierId: supplier.id,
        currencyId: currency.id, validUntil: erpIsoDate(now + 20 * erpDayMs), status: 'DRAFT',
        createdAt: erpIsoTime(now)
    });
    erpInquiryItems.filter((x) => x.inquiryId === inquiry.id).forEach((inquiryItem, i) => {
        const item = {
            id: guid(), quotationId, inquiryItemId: inquiryItem.id, quantity: inquiryItem.quantity,
            unitPrice: Number((131.2 + i * 9).toFixed(4)), taxRate: 0.09,
            orderedQty: 0, deliveryDate: erpIsoDate(now + (i + 12) * erpDayMs), remark: null
        };

        erpQuotationItems.push(item);
    });
}

// 直采订单：行上没有请购来源，靠单据头直采原因过关，跑到订单页"无来源行"那条约束
function erpSeedDirectOrder(orgId, offset) {
    const projects = erpProjects.filter((x) => x.orgId === orgId && x.enabled);
    const suppliers = erpSuppliers.filter((x) => x.orgId === orgId && x.enabled);
    const materials = erpMaterials.filter((x) => x.orgId === orgId && x.enabled);
    const currency = erpCurrencies.find((x) => x.enabled);

    if (!suppliers.length || !materials.length || !currency) return;

    const now = Date.now();
    const orderId = guid();
    const orderNo = erpDocNo('PO');
    const supplier = suppliers[(suppliers.length - 1 - offset) % suppliers.length];

    erpOrders.push({
        id: orderId, orgId, orderNo, projectId: projects.length ? projects[0].id : null,
        supplierId: supplier.id, supplierName: supplier.name, currencyId: currency.id,
        orderDate: erpIsoDate(now), expectedDate: erpIsoDate(now + 20 * erpDayMs),
        directPurchaseReason: '紧急直采：现场抢修，无对应请购与询价。',
        status: 'DRAFT', revision: 0, createdAt: erpIsoTime(now)
    });
    for (let i = 0; i < 2; i++) {
        const material = materials[(offset + i + 12) % materials.length];

        erpOrderItems.push({
            id: guid(), orderId, lineNo: i + 1, materialId: material.id, materialName: material.name,
            specification: material.specification, uomId: material.baseUomId, orderedQty: 3 * (i + 1),
            unitPrice: Number((88 + i * 7).toFixed(4)), taxRate: 0.13,
            expectedDate: erpIsoDate(now + (i + 6) * erpDayMs), remark: null
        });
    }
}

erpSeedChain('o-root', 0, 3);
erpSeedChain('o-root', 1, 2);
erpSeedChain('o-root', 2, 2);
erpSeedChain('o-zs', 0, 2);
erpSeedDraftRequest('o-root', 1);
erpSeedDraftRequest('o-zs', 2);
erpSeedDraftInquiry('o-root');
erpSeedDraftQuotation('o-root');
erpSeedDirectOrder('o-root', 1);

// 按真实种子单据回填"已被采购引用"的主数据（Core 删除/改基础单位时的前置检查）
erpPurchaseRequests.concat(erpInquiries, erpOrders).forEach((x) => {
    if (x.projectId) erpReferencedProjectIds.add(x.projectId);
});
erpQuotations.forEach((x) => erpReferencedSupplierIds.add(x.supplierId));
erpOrders.forEach((x) => erpReferencedSupplierIds.add(x.supplierId));
erpPurchaseRequestItems.concat(erpInquiryItems, erpOrderItems).forEach((x) => {
    if (x.materialId) erpReferencedMaterialIds.add(x.materialId);
});

// ===== ERP 销售订单种子：源码 ErpSalesOrder/Item 与 ErpSalesAdminService（ErpSalesDtos.cs），
//       状态内联字符串 OPEN/DELIVERING/COMPLETED；销售订单只有创建端点（无编辑/删除）=====
const erpSalesOrders = [];
const erpSalesOrderItems = [];
const salesNow = Date.parse('2026-09-28T00:00:00Z');

function erpSeedSalesOrder(index, orgId, custIdx, status, lineCount, hasProject) {
    const customers = erpCustomers.filter((x) => x.orgId === orgId && x.enabled);
    const projects = erpProjects.filter((x) => x.orgId === orgId && x.enabled);
    const materials = erpMaterials.filter((x) => x.orgId === orgId && x.enabled);

    if (!customers.length || !materials.length) return;

    const createdAt = salesNow + index * erpDayMs;
    const orderId = erpIdOf(701 + index);
    const customer = customers[custIdx % customers.length];

    erpSalesOrders.push({
        id: orderId, orgId, customerId: customer.id,
        orderNo: `SO${erpIsoDate(createdAt).replace(/-/g, '')}${String(700000 + index)}`,
        projectId: hasProject && projects.length ? projects[index % projects.length].id : null,
        orderDate: erpIsoDate(createdAt), status, revision: status === 'OPEN' ? 0 : 1,
        createdAt: erpIsoTime(createdAt)
    });

    for (let i = 0; i < lineCount; i++) {
        const material = materials[(index + i) % materials.length];
        const quantity = Number(((i + 1) * 10).toFixed(4));
        const deliveredQty = status === 'COMPLETED' ? quantity
            : status === 'DELIVERING' ? Number((quantity / 2).toFixed(4)) : 0;

        erpSalesOrderItems.push({
            id: guid(), orderId, lineNo: i + 1, materialId: material.id, uomId: material.baseUomId,
            quantity, deliveredQty, unitPrice: Number((120 + i * 15).toFixed(4))
        });
    }
}

erpSeedSalesOrder(0, 'o-root', 0, 'OPEN', 2, true);
erpSeedSalesOrder(1, 'o-root', 1, 'OPEN', 1, false);
erpSeedSalesOrder(2, 'o-root', 2, 'DELIVERING', 2, true);
erpSeedSalesOrder(3, 'o-root', 3, 'COMPLETED', 2, false);
erpSeedSalesOrder(4, 'o-zs', 0, 'OPEN', 1, true);
erpSeedSalesOrder(5, 'o-zs', 1, 'DELIVERING', 3, false);
erpSeedSalesOrder(6, 'o-zs', 2, 'COMPLETED', 2, true);

// ===== ERP 销售发货种子：源码 ErpDelivery/Item 与 ErpSalesAdminService（CreateDeliveryAsync/PostDeliveryAsync）
//       状态 DRAFT/POSTED，发货从销售订单行取来源（salesOrderItemId），过账走 CommandId + ExpectedRevision =====
const erpDeliveries = [];
const erpDeliveryItems = [];
const deliveryNow = Date.parse('2026-09-30T00:00:00Z');

// pickedLines：[{orderItemIndex, qty}]，只从该订单已有明细行里取来源
function erpSeedDelivery(orgId, orderIdxInOrg, whIdx, pickedLines, status) {
    const orders = erpSalesOrders.filter((x) => x.orgId === orgId);
    const order = orders[orderIdxInOrg];
    const warehouses = erpWarehouses.filter((x) => x.orgId === orgId && x.enabled);

    if (!order || !warehouses.length) return;

    const createdAt = deliveryNow + erpDeliveries.length * erpDayMs;
    const id = erpIdOf(801 + erpDeliveries.length);
    const warehouse = warehouses[whIdx % warehouses.length];

    erpDeliveries.push({
        id, orgId, warehouseId: warehouse.id, salesOrderId: order.id,
        deliveryNo: `DL${erpIsoDate(createdAt).replace(/-/g, '')}${String(800000 + erpDeliveries.length)}`,
        status, revision: status === 'POSTED' ? 1 : 0, createdAt: erpIsoTime(createdAt),
        postedAt: status === 'POSTED' ? erpIsoTime(createdAt + erpDayMs) : null,
        commandId: status === 'POSTED' ? guid() : null
    });

    const orderItems = erpSalesOrderItems.filter((x) => x.orderId === order.id).sort((a, b) => a.lineNo - b.lineNo);
    pickedLines.forEach((pick, index) => {
        const source = orderItems[pick.orderItemIndex];

        if (!source) return;
        erpDeliveryItems.push({
            id: guid(), deliveryId: id, lineNo: index + 1, salesOrderItemId: source.id,
            materialId: source.materialId, quantity: pick.qty
        });
    });
}

erpSeedDelivery('o-root', 2, 0, [{ orderItemIndex: 0, qty: 5 }], 'DRAFT');
erpSeedDelivery('o-root', 0, 1, [{ orderItemIndex: 0, qty: 3 }, { orderItemIndex: 1, qty: 4 }], 'DRAFT');
erpSeedDelivery('o-zs', 1, 0, [{ orderItemIndex: 0, qty: 6 }, { orderItemIndex: 1, qty: 8 }, { orderItemIndex: 2, qty: 10 }], 'POSTED');

// ===== ERP 仓间调拨种子：源码 ErpStockTransfer/Item 与 ErpStockTransferAdminService =====
//       状态 DRAFT → POSTED（过账）/ CANCELED（取消），只有 create + cancel + post（无编辑/删除）；行只有 物料+数量 =====
const erpStockTransfers = [];
const erpStockTransferItems = [];
const transferNow = Date.parse('2026-09-29T00:00:00Z');

function erpSeedTransfer(orgId, whFromIdx, whToIdx, lineQtySpec, status) {
    const warehouses = erpWarehouses.filter((x) => x.orgId === orgId && x.enabled);
    const materials = erpMaterials.filter((x) => x.orgId === orgId && x.enabled && x.stockManaged);

    if (warehouses.length < 2 || !materials.length) return;

    const createdAt = transferNow + erpStockTransfers.length * erpDayMs;
    const id = erpIdOf(851 + erpStockTransfers.length);

    erpStockTransfers.push({
        id, orgId,
        transferNo: `TR${erpIsoDate(createdAt).replace(/-/g, '')}${String(850000 + erpStockTransfers.length)}`,
        fromWarehouseId: warehouses[whFromIdx % warehouses.length].id,
        toWarehouseId: warehouses[whToIdx % warehouses.length].id,
        status, revision: status === 'DRAFT' ? 0 : 1,
        remark: status === 'CANCELED' ? '重复提交，作废。' : null,
        createdAt: erpIsoTime(createdAt), postedAt: status === 'POSTED' ? erpIsoTime(createdAt + erpDayMs) : null,
        commandId: null
    });
    lineQtySpec.forEach((qty, index) => {
        const material = materials[index % materials.length];

        erpStockTransferItems.push({ id: guid(), transferId: id, lineNo: index + 1, materialId: material.id, quantity: qty });
    });
}

erpSeedTransfer('o-root', 0, 1, [20, 15], 'DRAFT');
erpSeedTransfer('o-root', 1, 0, [10], 'POSTED');
erpSeedTransfer('o-zs', 0, 1, [30], 'DRAFT');
erpSeedTransfer('o-zs', 1, 0, [5, 7], 'CANCELED');

// ===== ERP 库存余额 / 流水只读台账种子：源码 ErpInventory / ErpInventoryFlow（ErpStockAdminService 只读投影）=====
//       余额 availableQty = onHandQty - reservedQty；流水 quantity/amount 带符号（入正/出负），flowType 与业务来源对应
const erpInventory = [];
const erpInventoryFlows = [];
const flowNow = Date.parse('2026-09-27T00:00:00Z');
const FLOW_KINDS = [
    { type: 'PURCHASE_IN', sign: 1 },
    { type: 'SALE_OUT', sign: -1 },
    { type: 'TRANSFER_IN', sign: 1 },
    { type: 'TRANSFER_OUT', sign: -1 }
];

(function erpSeedInventoryLedgers() {
    ['o-root', 'o-zs'].forEach((orgId) => {
        const warehouses = erpWarehouses.filter((x) => x.orgId === orgId && x.enabled);
        const materials = erpMaterials.filter((x) => x.orgId === orgId && x.enabled && x.stockManaged);

        // 每个仓库取前几条启用库存物料做余额，够列表分页与过滤演示
        warehouses.slice(0, 3).forEach((warehouse, whIndex) => {
            materials.slice(0, 3).forEach((material, matIndex) => {
                const onHand = Number((40 + whIndex * 15 + matIndex * 8).toFixed(4));
                const reserved = Number((matIndex % 2 === 0 ? 6 + matIndex : 0).toFixed(4));

                erpInventory.push({
                    orgId, warehouseId: warehouse.id, materialId: material.id,
                    onHandQty: onHand, reservedQty: reserved, availableQty: Number((onHand - reserved).toFixed(4)),
                    inventoryAmount: Number((onHand * (100 + matIndex * 20)).toFixed(2)), revision: whIndex + matIndex
                });
            });
        });

        // 流水：跨物料拼若干条带符号出入库，postedAt 递增供倒序分页
        for (let i = 0; i < 8; i++) {
            const warehouse = warehouses[i % warehouses.length];
            const material = materials[i % materials.length];
            const kind = FLOW_KINDS[i % FLOW_KINDS.length];
            const qty = Number(((i + 1) * 5).toFixed(4)) * kind.sign;
            const qtyAfter = Number((100 + i * 7).toFixed(4));

            erpInventoryFlows.push({
                id: guid(), orgId, warehouseId: warehouse.id, materialId: material.id,
                flowType: kind.type, sourceId: erpIdOf(900 + i), sourceItemId: erpIdOf(950 + i),
                quantity: qty, amount: Number((qty * 120).toFixed(2)),
                qtyAfter, amountAfter: Number((qtyAfter * 120).toFixed(2)),
                postedAt: erpIsoTime(flowNow + i * erpDayMs)
            });
        }
    });
})();

// ===== ERP 采购收货种子：ErpStockAdminService 的收货只认 ErpPurchaseOrder.Status=='OPEN'，
//       现有采购四单种子全 DRAFT/APPROVED 链，故补一张 OPEN 采购订单及其行作为收货来源 =====
const goodsNow = Date.parse('2026-09-26T00:00:00Z');

function erpSeedOpenPurchaseOrder(orgId) {
    const suppliers = erpSuppliers.filter((x) => x.orgId === orgId && x.enabled);
    const materials = erpMaterials.filter((x) => x.orgId === orgId && x.enabled);
    const currency = erpCurrencies.find((x) => x.enabled);

    if (!suppliers.length || !materials.length || !currency) return null;

    const createdAt = goodsNow;
    const orderId = erpIdOf(770 + (orgId === 'o-zs' ? 1 : 0));

    erpOrders.push({
        id: orderId, orgId, orderNo: erpDocNo('PO'), projectId: null,
        supplierId: suppliers[0].id, supplierName: suppliers[0].name, currencyId: currency.id,
        orderDate: erpIsoDate(createdAt), expectedDate: null, directPurchaseReason: null,
        status: 'OPEN', revision: 1, createdAt: erpIsoTime(createdAt)
    });
    for (let i = 0; i < 3; i++) {
        const material = materials[i % materials.length];

        erpOrderItems.push({
            id: guid(), orderId, lineNo: i + 1, materialId: material.id, materialName: material.name,
            specification: material.specification, uomId: material.baseUomId, orderedQty: 50 * (i + 1),
            receivedQty: 0, unitPrice: Number((90 + i * 10).toFixed(4)), taxRate: 0, expectedDate: null, remark: null
        });
    }
    return orderId;
}

const openPoRoot = erpSeedOpenPurchaseOrder('o-root');
const openPoZs = erpSeedOpenPurchaseOrder('o-zs');

// ===== ERP 采购收货台账种子：ErpGoodsReceipt/Item（GetGoodsReceipt*/CreateGoodsReceipt/ConfirmGoodsReceipt）
//       来源行取自 OPEN 采购订单 item；确认时累计合格量不得超过订单剩余 =====
const erpGoodsReceipts = [];
const erpGoodsReceiptItems = [];

function erpSeedGoodsReceipt(index, orgId, poId, whIdx, lineSpec, status) {
    const poItems = erpOrderItems.filter((x) => x.orderId === poId);
    const warehouses = erpWarehouses.filter((x) => x.orgId === orgId && x.enabled);

    if (!poId || !poItems.length || !warehouses.length) return;

    const createdAt = goodsNow + (index + 1) * erpDayMs;
    const id = erpIdOf(901 + index);

    erpGoodsReceipts.push({
        id, orgId,
        receiptNo: `GR${erpIsoDate(createdAt).replace(/-/g, '')}${String(900000 + index)}`,
        purchaseOrderId: poId, warehouseId: warehouses[whIdx % warehouses.length].id,
        status, revision: status === 'DRAFT' ? 0 : 1, createdAt: erpIsoTime(createdAt), commandId: null
    });
    lineSpec.forEach((spec, i) => {
        const source = poItems[spec.srcIndex % poItems.length];

        erpGoodsReceiptItems.push({
            id: guid(), receiptId: id, lineNo: i + 1, orderItemId: source.id, materialId: source.materialId,
            arrivedQty: spec.arrived, acceptedQty: spec.accepted, rejectedQty: spec.rejected,
            stockedQty: 0, unitCost: source.unitPrice
        });
        if (status === 'CONFIRMED') source.receivedQty = (source.receivedQty || 0) + spec.accepted;
    });
}

erpSeedGoodsReceipt(0, 'o-root', openPoRoot, 0, [{ srcIndex: 0, arrived: 20, accepted: 18, rejected: 2 }], 'DRAFT');
erpSeedGoodsReceipt(1, 'o-root', openPoRoot, 0, [{ srcIndex: 1, arrived: 30, accepted: 30, rejected: 0 }], 'CONFIRMED');
erpSeedGoodsReceipt(2, 'o-zs', openPoZs, 0, [{ srcIndex: 0, arrived: 15, accepted: 12, rejected: 3 }, { srcIndex: 1, arrived: 25, accepted: 25, rejected: 0 }], 'DRAFT');

// ===== ERP 采购入库台账种子：ErpStockReceipt/Item（GetStockReceipt*/CreateStockReceipt/PostStockReceipt）
//       来源行取自 CONFIRMED 收货单 item；过账时累计入库不得超过收货合格量 =====
const erpStockReceipts = [];
const erpStockReceiptItems = [];

function erpSeedStockReceipt(index, orgId, grId, lineQtySpec, status) {
    const gr = erpGoodsReceipts.find((x) => x.id === grId && x.orgId === orgId && x.status === 'CONFIRMED');
    const grItems = erpGoodsReceiptItems.filter((x) => x.receiptId === grId);

    if (!gr || !grItems.length) return;

    const createdAt = goodsNow + (index + 2) * erpDayMs;
    const id = erpIdOf(951 + index);

    erpStockReceipts.push({
        id, orgId,
        receiptNo: `SR${erpIsoDate(createdAt).replace(/-/g, '')}${String(950000 + index)}`,
        goodsReceiptId: grId, warehouseId: gr.warehouseId, status,
        revision: status === 'DRAFT' ? 0 : 1, createdAt: erpIsoTime(createdAt),
        postedAt: status === 'POSTED' ? erpIsoTime(createdAt + erpDayMs) : null, commandId: null
    });
    lineQtySpec.forEach((qty, i) => {
        const source = grItems[i % grItems.length];

        erpStockReceiptItems.push({
            id: guid(), receiptId: id, lineNo: i + 1, sourceItemId: source.id, materialId: source.materialId,
            quantity: qty, unitCost: source.unitCost, amount: Number((qty * source.unitCost).toFixed(2))
        });
        if (status === 'POSTED') source.stockedQty = (source.stockedQty || 0) + qty;
    });
}

// o-root 的 CONFIRMED 收货单 id = erpIdOf(902)
erpSeedStockReceipt(0, 'o-root', erpIdOf(902), [18], 'POSTED');
erpSeedStockReceipt(1, 'o-root', erpIdOf(902), [10], 'DRAFT');

// ===== Workflow / OA（V2 applications + routes）桩种子 =====
// 应用是全局定义（Core 的 WorkflowApplicationQuery 不带 orgId），路由按 organizationId（null=全局默认）。
// 字段与 WorkflowApplicationDto / WorkflowRouteDto 对齐；currentVersionId 非空即"已发布"，路由只能指向已发布且启用的 business 应用。
const wfNow = Date.parse('2026-10-01T00:00:00Z');
const workflowApplications = [
    {
        id: 'wf-app-pur', applicationCode: 'purchase-approval', applicationName: '采购审批流',
        businessSystemCode: 'erp', category: 'procurement', applicationType: 'business',
        bizType: 'erp.purchase.request', description: '按请购物料与金额路由', enabled: true,
        currentVersionId: 'wf-ver-pur-3', currentVersionNo: 3,
        createdAt: new Date(wfNow - 9 * 864e5).toISOString(), updatedAt: new Date(wfNow - 2 * 864e5).toISOString()
    },
    {
        id: 'wf-app-leave', applicationCode: 'leave-approval', applicationName: '请假审批流',
        businessSystemCode: 'oa', category: 'attendance', applicationType: 'business',
        bizType: 'oa.leave', description: '按天数分流', enabled: true,
        currentVersionId: 'wf-ver-leave-1', currentVersionNo: 1,
        createdAt: new Date(wfNow - 6 * 864e5).toISOString(), updatedAt: new Date(wfNow - 6 * 864e5).toISOString()
    },
    {
        id: 'wf-app-expense', applicationCode: 'expense-form', applicationName: '报销表单（草稿）',
        businessSystemCode: 'oa', category: 'finance', applicationType: 'dynamic',
        bizType: null, description: null, enabled: true,
        currentVersionId: null, currentVersionNo: null,
        createdAt: new Date(wfNow - 1 * 864e5).toISOString(), updatedAt: new Date(wfNow - 1 * 864e5).toISOString()
    }
];
const workflowRoutes = [
    {
        id: 'wf-route-pur', bizType: 'erp.purchase.request', organizationId: null,
        applicationId: 'wf-app-pur', ruleSchema: {}, priority: 0, enabled: true,
        createdAt: new Date(wfNow - 8 * 864e5).toISOString(), updatedAt: null
    },
    {
        id: 'wf-route-leave-nb', bizType: 'oa.leave', organizationId: 'o-root',
        applicationId: 'wf-app-leave', ruleSchema: { logic: 'and', conditions: [{ field: 'form.days', operator: 'gt', value: 3 }] },
        priority: 10, enabled: true,
        createdAt: new Date(wfNow - 5 * 864e5).toISOString(), updatedAt: null
    },
    {
        id: 'wf-route-leave-default', bizType: 'oa.leave', organizationId: null,
        applicationId: 'wf-app-leave', ruleSchema: {}, priority: 0, enabled: true,
        createdAt: new Date(wfNow - 4 * 864e5).toISOString(), updatedAt: null
    }
];

function wfAppOf(id) {
    return workflowApplications.find((a) => a.id === id) || null;
}

function wfRouteDto(route) {
    const app = wfAppOf(route.applicationId);

    return {
        id: route.id, bizType: route.bizType, organizationId: route.organizationId,
        organizationName: route.organizationId ? (loginOrgs.find((o) => o.orgId === route.organizationId) || {}).orgName : null,
        applicationId: route.applicationId, applicationCode: app ? app.applicationCode : null,
        applicationName: app ? app.applicationName : null, ruleSchema: route.ruleSchema,
        priority: route.priority, enabled: route.enabled, createdAt: route.createdAt, updatedAt: route.updatedAt
    };
}

// 流程实例（V2 Monitor WorkflowInstanceMonitorView）桩种子。status 全小写，
// 与 Core 的 WorkflowInstanceStatuses 一致（running/approved/rejected/cancelled/terminated）。
// 桩只提供监控视图字段（列表页绑 GET admin/workflow/instances）；终止读 V1 实例、置 cancelled。
const workflowInstances = [
    {
        id: 'wf-inst-leave-1', instanceNo: 'WF2026100001', title: '张三 请假 5 天',
        status: 'running', businessSystemCode: 'oa', bizType: 'oa.leave', bizId: 'leave-1001',
        startedAt: new Date(wfNow - 3 * 864e5).toISOString(), completedAt: null
    },
    {
        id: 'wf-inst-leave-2', instanceNo: 'WF2026090007', title: '李四 请假 1 天',
        status: 'approved', businessSystemCode: 'oa', bizType: 'oa.leave', bizId: 'leave-1002',
        startedAt: new Date(wfNow - 6 * 864e5).toISOString(), completedAt: new Date(wfNow - 5 * 864e5).toISOString()
    },
    {
        id: 'wf-inst-pur-1', instanceNo: 'WF2026090012', title: '采购请购 · 服务器机柜',
        status: 'running', businessSystemCode: 'erp', bizType: 'erp.purchase.request', bizId: 'pur-req-2001',
        startedAt: new Date(wfNow - 2 * 864e5).toISOString(), completedAt: null
    },
    {
        id: 'wf-inst-pur-2', instanceNo: 'WF2026090003', title: '采购请购 · 办公用品',
        status: 'rejected', businessSystemCode: 'erp', bizType: 'erp.purchase.request', bizId: 'pur-req-2002',
        startedAt: new Date(wfNow - 9 * 864e5).toISOString(), completedAt: new Date(wfNow - 8 * 864e5).toISOString()
    },
    {
        id: 'wf-inst-pur-3', instanceNo: 'WF2026080021', title: '采购请购 · 备件（已终止）',
        status: 'cancelled', businessSystemCode: 'erp', bizType: 'erp.purchase.request', bizId: 'pur-req-2003',
        startedAt: new Date(wfNow - 12 * 864e5).toISOString(), completedAt: new Date(wfNow - 11 * 864e5).toISOString()
    }
];

// 流程实例详情/时间线桩种子，镜像 V2 GetInstanceViewAsync（header + tasks→actors）与 GetTimelineAsync。
// description 已是 Core ParseEventDescription 解析后的中文文案，页面只展示、不重算；管理员（monitor）可看任意实例。
const workflowInstanceDetails = {
    'wf-inst-leave-1': {
        starterName: '张三',
        tasks: [
            {
                id: 'wf-task-l1-1', taskName: '部门经理审批', approvalMode: 'any', status: 'pending',
                createdAt: new Date(wfNow - 3 * 864e5 + 36e5).toISOString(), completedAt: null,
                actors: [
                    { userId: 'u-mgr-wang', userName: '王经理', status: 'pending', action: null, comment: null, handledAt: null },
                    { userId: 'u-mgr-zhao', userName: '赵副经理', status: 'pending', action: null, comment: null, handledAt: null }
                ]
            }
        ],
        events: [
            { sequence: 1, eventType: 'instance_started', nodeKey: null, operatorUserId: 'u-zhangsan', operatorName: '张三',
                description: '发起流程', comment: '家中有事，请假 5 天', occurredAt: new Date(wfNow - 3 * 864e5).toISOString() },
            { sequence: 2, eventType: 'node_entered', nodeKey: 'dept', operatorUserId: null, operatorName: null,
                description: '进入节点: 部门经理审批', comment: null, occurredAt: new Date(wfNow - 3 * 864e5 + 18e5).toISOString() },
            { sequence: 3, eventType: 'task_created', nodeKey: 'dept', operatorUserId: null, operatorName: null,
                description: '生成待办任务', comment: null, occurredAt: new Date(wfNow - 3 * 864e5 + 36e5).toISOString() }
        ]
    },
    'wf-inst-leave-2': {
        starterName: '李四',
        tasks: [
            {
                id: 'wf-task-l2-1', taskName: '部门经理审批', approvalMode: 'any', status: 'approved',
                createdAt: new Date(wfNow - 6 * 864e5 + 36e5).toISOString(), completedAt: new Date(wfNow - 5.6 * 864e5).toISOString(),
                actors: [
                    { userId: 'u-mgr-wang', userName: '王经理', status: 'approved', action: 'approve', comment: '同意', handledAt: new Date(wfNow - 5.6 * 864e5).toISOString() }
                ]
            }
        ],
        events: [
            { sequence: 1, eventType: 'instance_started', nodeKey: null, operatorUserId: 'u-lisi', operatorName: '李四',
                description: '发起流程', comment: '请假 1 天', occurredAt: new Date(wfNow - 6 * 864e5).toISOString() },
            { sequence: 2, eventType: 'node_entered', nodeKey: 'dept', operatorUserId: null, operatorName: null,
                description: '进入节点: 部门经理审批', comment: null, occurredAt: new Date(wfNow - 6 * 864e5 + 18e5).toISOString() },
            { sequence: 3, eventType: 'task_created', nodeKey: 'dept', operatorUserId: null, operatorName: null,
                description: '生成待办任务', comment: null, occurredAt: new Date(wfNow - 6 * 864e5 + 36e5).toISOString() },
            { sequence: 4, eventType: 'task_handled', nodeKey: 'dept', operatorUserId: 'u-mgr-wang', operatorName: '王经理',
                description: '审批通过', comment: '同意', occurredAt: new Date(wfNow - 5.6 * 864e5).toISOString() },
            { sequence: 5, eventType: 'instance_completed', nodeKey: null, operatorUserId: null, operatorName: null,
                description: '流程完成', comment: null, occurredAt: new Date(wfNow - 5 * 864e5).toISOString() }
        ]
    },
    'wf-inst-pur-1': {
        starterName: '采购部·陈明',
        tasks: [
            {
                id: 'wf-task-p1-1', taskName: '采购经理审批', approvalMode: 'all', status: 'pending',
                createdAt: new Date(wfNow - 2 * 864e5 + 36e5).toISOString(), completedAt: null,
                actors: [
                    { userId: 'u-buy-mgr', userName: '刘采购经理', status: 'pending', action: null, comment: null, handledAt: null },
                    { userId: 'u-fin-mgr', userName: '钱财务经理', status: 'pending', action: null, comment: null, handledAt: null }
                ]
            }
        ],
        events: [
            { sequence: 1, eventType: 'instance_started', nodeKey: null, operatorUserId: 'u-chenming', operatorName: '采购部·陈明',
                description: '发起流程', comment: '服务器机柜采购请购', occurredAt: new Date(wfNow - 2 * 864e5).toISOString() },
            { sequence: 2, eventType: 'task_created', nodeKey: 'buy', operatorUserId: null, operatorName: null,
                description: '生成待办任务', comment: null, occurredAt: new Date(wfNow - 2 * 864e5 + 36e5).toISOString() }
        ]
    },
    'wf-inst-pur-2': {
        starterName: '采购部·孙倩',
        tasks: [
            {
                id: 'wf-task-p2-1', taskName: '采购经理审批', approvalMode: 'any', status: 'rejected',
                createdAt: new Date(wfNow - 9 * 864e5 + 36e5).toISOString(), completedAt: new Date(wfNow - 8.4 * 864e5).toISOString(),
                actors: [
                    { userId: 'u-buy-mgr', userName: '刘采购经理', status: 'rejected', action: 'reject', comment: '预算不足，本月驳回', handledAt: new Date(wfNow - 8.4 * 864e5).toISOString() }
                ]
            }
        ],
        events: [
            { sequence: 1, eventType: 'instance_started', nodeKey: null, operatorUserId: 'u-sunqian', operatorName: '采购部·孙倩',
                description: '发起流程', comment: '办公用品采购请购', occurredAt: new Date(wfNow - 9 * 864e5).toISOString() },
            { sequence: 2, eventType: 'task_created', nodeKey: 'buy', operatorUserId: null, operatorName: null,
                description: '生成待办任务', comment: null, occurredAt: new Date(wfNow - 9 * 864e5 + 36e5).toISOString() },
            { sequence: 3, eventType: 'task_handled', nodeKey: 'buy', operatorUserId: 'u-buy-mgr', operatorName: '刘采购经理',
                description: '审批驳回', comment: '预算不足，本月驳回', occurredAt: new Date(wfNow - 8.4 * 864e5).toISOString() },
            { sequence: 4, eventType: 'instance_rejected', nodeKey: null, operatorUserId: null, operatorName: null,
                description: '流程已驳回', comment: null, occurredAt: new Date(wfNow - 8 * 864e5).toISOString() }
        ]
    },
    'wf-inst-pur-3': {
        starterName: '采购部·周浩',
        tasks: [
            {
                id: 'wf-task-p3-1', taskName: '采购经理审批', approvalMode: 'any', status: 'cancelled',
                createdAt: new Date(wfNow - 12 * 864e5 + 36e5).toISOString(), completedAt: null,
                actors: [
                    { userId: 'u-buy-mgr', userName: '刘采购经理', status: 'cancelled', action: null, comment: null, handledAt: null }
                ]
            }
        ],
        events: [
            { sequence: 1, eventType: 'instance_started', nodeKey: null, operatorUserId: 'u-zhouhao', operatorName: '采购部·周浩',
                description: '发起流程', comment: '备件采购请购', occurredAt: new Date(wfNow - 12 * 864e5).toISOString() },
            { sequence: 2, eventType: 'task_created', nodeKey: 'buy', operatorUserId: null, operatorName: null,
                description: '生成待办任务', comment: null, occurredAt: new Date(wfNow - 12 * 864e5 + 36e5).toISOString() },
            { sequence: 3, eventType: 'instance_cancelled', nodeKey: null, operatorUserId: 'u-admin', operatorName: '管理员',
                description: '流程已撤销', comment: '管理员终止流程', occurredAt: new Date(wfNow - 11 * 864e5).toISOString() }
        ]
    }
};

// ===== Game 目录（Admin.GameAdminDto/DetailDto）桩种子，community 业务系统 =====
// 列表投影 = 基本列 + FillRelated 回填的 followCount/lastSyncedAt/platforms[]；详情再加 description/officialUrl/community。
// releaseDate 是 DateOnly → 序列化成 "YYYY-MM-DD"；lastSyncedAt 取各 platform.syncedAt 的最大值（FillRelatedAsync）。
const gameNow = Date.parse('2026-10-02T00:00:00Z');
const games = [
    {
        id: 'g-cyberpunk', name: '赛博朋克 2077', nameEn: 'Cyberpunk 2077',
        developer: 'CD Projekt Red', publisher: 'CD Projekt', releaseDate: '2020-12-10',
        score: 8.5, enabled: true, cover: null, banner: null,
        description: '夜之城的开放世界动作角色扮演。', officialUrl: 'https://cyberpunk.net',
        community: { forumBoardId: 'fb-cyberpunk', chatSessionId: 'cs-cyberpunk' },
        platforms: [
            { platform: 'steam', externalId: '1091590', url: 'https://store.steampowered.com/app/1091590',
                externalUpdatedAt: new Date(gameNow - 2 * 864e5).toISOString(), priceChangeNumber: 123456, syncedAt: new Date(gameNow - 1 * 864e5).toISOString() },
            { platform: 'gog', externalId: 'cyberpunk_2077', url: null,
                externalUpdatedAt: null, priceChangeNumber: null, syncedAt: new Date(gameNow - 3 * 864e5).toISOString() }
        ],
        followCount: 3, createdAt: new Date(gameNow - 30 * 864e5).toISOString(), updatedAt: new Date(gameNow - 1 * 864e5).toISOString()
    },
    {
        id: 'g-elden', name: '艾尔登法环', nameEn: 'Elden Ring',
        developer: 'FromSoftware', publisher: 'Bandai Namco', releaseDate: '2022-02-25',
        score: 9.4, enabled: true, cover: null, banner: null,
        description: '辽阔狭地间的动作冒险。', officialUrl: 'https://en.bandainamcoent.eu/elden-ring',
        community: { forumBoardId: 'fb-elden', chatSessionId: null },
        platforms: [
            { platform: 'steam', externalId: '1245620', url: 'https://store.steampowered.com/app/1245620',
                externalUpdatedAt: new Date(gameNow - 4 * 864e5).toISOString(), priceChangeNumber: null, syncedAt: new Date(gameNow - 4 * 864e5).toISOString() }
        ],
        followCount: 5, createdAt: new Date(gameNow - 20 * 864e5).toISOString(), updatedAt: new Date(gameNow - 4 * 864e5).toISOString()
    },
    {
        id: 'g-zelda', name: '塞尔达传说 王国之泪', nameEn: 'Tears of the Kingdom',
        developer: 'Nintendo EPD', publisher: 'Nintendo', releaseDate: '2023-05-12',
        score: 9.6, enabled: false, cover: null, banner: null,
        description: null, officialUrl: null, community: null,
        platforms: [
            { platform: 'nintendo', externalId: 'switch-1000', url: null,
                externalUpdatedAt: null, priceChangeNumber: null, syncedAt: null }
        ],
        followCount: 1, createdAt: new Date(gameNow - 10 * 864e5).toISOString(), updatedAt: new Date(gameNow - 10 * 864e5).toISOString()
    },
    {
        id: 'g-balatro', name: '小丑牌', nameEn: 'Balatro',
        developer: 'LocalThunk', publisher: 'Playstack', releaseDate: '2024-02-20',
        score: 9.0, enabled: true, cover: null, banner: null,
        description: '扑克roguelike。', officialUrl: null, community: null,
        platforms: [
            { platform: 'steam', externalId: '2379780', url: 'https://store.steampowered.com/app/2379780',
                externalUpdatedAt: null, priceChangeNumber: null, syncedAt: new Date(gameNow - 6 * 36e5).toISOString() }
        ],
        followCount: 2, createdAt: new Date(gameNow - 8 * 864e5).toISOString(), updatedAt: new Date(gameNow - 6 * 36e5).toISOString()
    }
];

function gamePlatformsDto(game) {
    return game.platforms.map((p) => ({
        platform: p.platform, externalId: p.externalId, url: p.url,
        externalUpdatedAt: p.externalUpdatedAt, priceChangeNumber: p.priceChangeNumber, syncedAt: p.syncedAt
    }));
}

// 列表投影：基本列 + FillRelated 回填 platforms[]/followCount/lastSyncedAt（与 Core GameAdminDto 对齐）
function gameListDto(game) {
    return {
        id: game.id, name: game.name, nameEn: game.nameEn, cover: game.cover, banner: game.banner,
        developer: game.developer, publisher: game.publisher, releaseDate: game.releaseDate, score: game.score,
        enabled: game.enabled, followCount: game.followCount, createdAt: game.createdAt, updatedAt: game.updatedAt,
        lastSyncedAt: game.platforms.map((p) => p.syncedAt).filter(Boolean).sort().slice(-1)[0] || null,
        platforms: gamePlatformsDto(game)
    };
}

// ===== OA 公告（Admin OaNoticeAdminDto/DetailDto）桩种子，business_system=oa =====
// status: 0 草稿 / 1 已发布 / 2 已下线（OaNoticeStatuses）。target type: ALL / DEPARTMENT / USER。
// 新建 save 强制草稿；发布/下线/删除的状态约束与文案逐字取 OaAdminService。readCount 由子表统计，桩里直接存值。
const oaNotices = [
    {
        id: 'oa-n-draft', title: '国庆放假安排', content: '10-01 至 10-07 放假，值班另行安排。',
        noticeType: 'HOLIDAY', status: 0, isTop: false, publishAt: null,
        expireAt: new Date(gameNow + 30 * 864e5).toISOString(), readCount: 0,
        targets: [{ targetType: 'ALL', targetId: null }],
        createdAt: new Date(gameNow - 1 * 864e5).toISOString(), updatedAt: new Date(gameNow - 1 * 864e5).toISOString()
    },
    {
        id: 'oa-n-pub', title: '系统升级公告', content: '本周六 22:00-24:00 停机升级。',
        noticeType: 'SYSTEM', status: 1, isTop: true, publishAt: new Date(gameNow - 2 * 864e5).toISOString(),
        expireAt: null, readCount: 12,
        targets: [{ targetType: 'DEPARTMENT', targetId: 'd-tech' }],
        createdAt: new Date(gameNow - 3 * 864e5).toISOString(), updatedAt: new Date(gameNow - 2 * 864e5).toISOString()
    },
    {
        id: 'oa-n-off', title: '旧考勤制度说明', content: '原打卡制度自本月起停用。',
        noticeType: 'POLICY', status: 2, isTop: false, publishAt: new Date(gameNow - 8 * 864e5).toISOString(),
        expireAt: new Date(gameNow - 1 * 864e5).toISOString(), readCount: 3,
        targets: [{ targetType: 'USER', targetId: 'u-zhangsan' }],
        createdAt: new Date(gameNow - 10 * 864e5).toISOString(), updatedAt: new Date(gameNow - 1 * 864e5).toISOString()
    }
];

function oaNoticeListDto(x) {
    return {
        id: x.id, title: x.title, noticeType: x.noticeType, status: x.status, isTop: x.isTop,
        publishAt: x.publishAt, expireAt: x.expireAt, readCount: x.readCount, createdAt: x.createdAt
    };
}

// ===== OA 申请（leaves/trips/expenses，只读分页）与会议室（维护）桩种子 =====
// 申请 status：0草稿/1待审/2通过/3驳回/4撤销（OaRequestStatuses）。投影带 applicantName（Core join SUserInfo）。
// 会议室 save：Name/Location [Required]→缺失400、Capacity [Range(1,10000)]→越界400、更新不存在→403；删除有未结束 scheduled 会议→403。
const oaLeaves = [
    { id: 'oa-lv-1', requestNo: 'LV20261001', applicantUserId: 'u-zhangsan', applicantName: '张三',
        leaveType: 'ANNUAL', startAt: new Date(gameNow + 2 * 864e5).toISOString(), endAt: new Date(gameNow + 4 * 864e5).toISOString(),
        durationHours: 24, reason: '年假出行', status: 1, workflowInstanceId: 'wf-lv-1',
        createdAt: new Date(gameNow - 1 * 864e5).toISOString(), approvedAt: null, canceledAt: null },
    { id: 'oa-lv-2', requestNo: 'LV20260920', applicantUserId: 'u-lisi', applicantName: '李四',
        leaveType: 'SICK', startAt: new Date(gameNow - 5 * 864e5).toISOString(), endAt: new Date(gameNow - 5 * 864e5).toISOString(),
        durationHours: 8, reason: '感冒就医', status: 2, workflowInstanceId: 'wf-lv-2',
        createdAt: new Date(gameNow - 6 * 864e5).toISOString(), approvedAt: new Date(gameNow - 5.5 * 864e5).toISOString(), canceledAt: null }
];
const oaTrips = [
    { id: 'oa-tp-1', requestNo: 'TP20260928', applicantUserId: 'u-chenming', applicantName: '采购部·陈明',
        destination: '上海', startAt: new Date(gameNow + 1 * 864e5).toISOString(), endAt: new Date(gameNow + 3 * 864e5).toISOString(),
        reason: '供应商现场审核', estimatedAmount: 3200, status: 1, workflowInstanceId: 'wf-tp-1',
        createdAt: new Date(gameNow - 2 * 864e5).toISOString(), approvedAt: null, canceledAt: null }
];
const oaExpenses = [
    { id: 'oa-ex-1', requestNo: 'EX20260915', applicantUserId: 'u-zhangsan', applicantName: '张三',
        expenseType: 'TRAVEL', totalAmount: 1280.5, reason: '上月差旅报销', status: 3, workflowInstanceId: 'wf-ex-1',
        createdAt: new Date(gameNow - 12 * 864e5).toISOString(), approvedAt: null, canceledAt: null },
    { id: 'oa-ex-2', requestNo: 'EX20260918', applicantUserId: 'u-lisi', applicantName: '李四',
        expenseType: 'OFFICE', totalAmount: 320, reason: '办公用品', status: 4, workflowInstanceId: null,
        createdAt: new Date(gameNow - 9 * 864e5).toISOString(), approvedAt: null, canceledAt: new Date(gameNow - 8 * 864e5).toISOString() }
];
const oaRooms = [
    { id: 'oa-room-1', name: '会议室 A', location: '3F 东区', capacity: 12, equipment: '投影仪、白板', description: null, enabled: true, sort: 10, activeScheduledMeeting: false },
    { id: 'oa-room-2', name: '会议室 B', location: '5F 西区', capacity: 30, equipment: '视频会议终端', description: '可隔成两间', enabled: true, sort: 20, activeScheduledMeeting: true },
    { id: 'oa-room-3', name: '洽谈室', location: '1F 大厅旁', capacity: 6, equipment: null, description: null, enabled: false, sort: 30, activeScheduledMeeting: false }
];
// OA 会议（OaMeetingAdminDto 投影只有 GUID，无名字；组织者/成员/操作人靠前端拉候选回显，同 ERP 靠 map 回显口径）。
// 状态 OaMeetingStatuses：Scheduled=0 / Canceled=1 / Completed=2。会议无 org 作用域（控制器不按 OrgId 过滤）。
const oaMeetingUserId = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const oaMeetingNow = Date.now();
const oaMeetings = [
    { id: 'oa-mtg-1', title: '研发中心周会', roomId: 'oa-room-1', organizerUserId: oaMeetingUserId(1),
        startAt: new Date(oaMeetingNow + 2 * 864e5).toISOString(), endAt: new Date(oaMeetingNow + 2 * 864e5 + 36e5).toISOString(),
        status: 0, revision: 0, description: '对齐本迭代进度与阻塞。', minutes: null },
    { id: 'oa-mtg-2', title: '供应链季度复盘', roomId: 'oa-room-2', organizerUserId: oaMeetingUserId(2),
        startAt: new Date(oaMeetingNow + 5 * 864e5).toISOString(), endAt: new Date(oaMeetingNow + 5 * 864e5 + 72e5).toISOString(),
        status: 0, revision: 1, description: '复盘上季度交付与库存周转。', minutes: null },
    { id: 'oa-mtg-3', title: '产品评审会', roomId: 'oa-room-1', organizerUserId: oaMeetingUserId(1),
        startAt: new Date(oaMeetingNow - 4 * 864e5).toISOString(), endAt: new Date(oaMeetingNow - 4 * 864e5 + 54e5).toISOString(),
        status: 2, revision: 2, description: '评审下一版功能范围。', minutes: '已确认三项优先级，排期由 PM 跟进。' },
    { id: 'oa-mtg-4', title: '临时需求对齐', roomId: 'oa-room-3', organizerUserId: oaMeetingUserId(3),
        startAt: new Date(oaMeetingNow - 1 * 864e5).toISOString(), endAt: new Date(oaMeetingNow - 1 * 864e5 + 36e5).toISOString(),
        status: 1, revision: 1, description: '与业务方临时沟通。', minutes: null }
];
const oaMeetingMembers = [
    { meetingId: 'oa-mtg-1', userId: oaMeetingUserId(1) }, { meetingId: 'oa-mtg-1', userId: oaMeetingUserId(2) }, { meetingId: 'oa-mtg-1', userId: oaMeetingUserId(3) },
    { meetingId: 'oa-mtg-2', userId: oaMeetingUserId(2) }, { meetingId: 'oa-mtg-2', userId: oaMeetingUserId(4) },
    { meetingId: 'oa-mtg-3', userId: oaMeetingUserId(1) }, { meetingId: 'oa-mtg-3', userId: oaMeetingUserId(5) },
    { meetingId: 'oa-mtg-4', userId: oaMeetingUserId(3) }, { meetingId: 'oa-mtg-4', userId: oaMeetingUserId(2) }
];
const oaMeetingActions = [
    { id: 'oa-mtg-act-1', meetingId: 'oa-mtg-4', commandId: 'c0000000-0000-4000-8000-000000000001', operatorUserId: oaMeetingUserId(1),
        reason: '业务方临时改期，先取消本场。', occurredAt: new Date(oaMeetingNow - 3 * 864e5).toISOString() }
];

// School 学校组织（SchoolOrgAdminController.schools 段）。SchoolInfo 投影 SchoolDto：code/name/shortName/enabled + 审计。
// hasBusinessData 用来模拟 Core DeleteSchoolAsync 的下级业务数据引用检查（桩暂不建 campus/department 等实体表）。
const schoolNow = Date.now();
const schoolInfos = [
    { id: 'sch-1', code: 'NBGX', name: '宁波港学院', shortName: '宁港院', enabled: true, createdAt: new Date(schoolNow - 120 * 864e5).toISOString(), updatedAt: new Date(schoolNow - 10 * 864e5).toISOString(), hasBusinessData: true },
    { id: 'sch-2', code: 'ZSGX', name: '舟山港校', shortName: null, enabled: true, createdAt: new Date(schoolNow - 60 * 864e5).toISOString(), updatedAt: null, hasBusinessData: false },
    { id: 'sch-3', code: 'JDDX', name: '华东交通大学（停用示例）', shortName: 'JD', enabled: false, createdAt: new Date(schoolNow - 200 * 864e5).toISOString(), updatedAt: new Date(schoolNow - 30 * 864e5).toISOString(), hasBusinessData: false }
];
const schoolDtoOf = (x) => ({ id: x.id, code: x.code, name: x.name, shortName: x.shortName, enabled: x.enabled, createdAt: x.createdAt, updatedAt: x.updatedAt });

// 校区（SchoolOrgAdminController.campuses 段）。SchoolScopedAdminQuery：schoolId? + keyword + enabled。无单条 GET 详情。
// hasClassroom 模拟 DeleteCampusAsync 的教室引用检查（桩暂不建 classroom 表）。
const schoolCampuses = [
    { id: 'sch-cmp-1', schoolId: 'sch-1', code: 'MAIN', name: '主校区', address: '宁波市江东区', enabled: true, createdAt: new Date(schoolNow - 118 * 864e5).toISOString(), updatedAt: null, hasClassroom: true },
    { id: 'sch-cmp-2', schoolId: 'sch-1', code: 'BRANCH', name: '分校区', address: null, enabled: true, createdAt: new Date(schoolNow - 90 * 864e5).toISOString(), updatedAt: new Date(schoolNow - 5 * 864e5).toISOString(), hasClassroom: false },
    { id: 'sch-cmp-3', schoolId: 'sch-2', code: 'MAIN', name: '舟山校区', address: '舟山市定海区', enabled: true, createdAt: new Date(schoolNow - 55 * 864e5).toISOString(), updatedAt: null, hasClassroom: false }
];
const campusDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, code: x.code, name: x.name, address: x.address, enabled: x.enabled, createdAt: x.createdAt, updatedAt: x.updatedAt });

// 学院/系部（SchoolOrgAdminController.departments 段）。可成树（parentId）。hasBusinessData 模拟 delete 的下级/业务引用检查（桩暂不建 major/class/teacher/student/course）。
const schoolDepartments = [
    { id: 'sch-dept-1', schoolId: 'sch-1', parentId: null, code: 'CS', name: '计算机学院', departmentType: 'COLLEGE', sort: 10, enabled: true, createdAt: new Date(schoolNow - 115 * 864e5).toISOString(), updatedAt: null, hasBusinessData: true },
    { id: 'sch-dept-2', schoolId: 'sch-1', parentId: 'sch-dept-1', code: 'SE', name: '软件工程系', departmentType: 'DEPARTMENT', sort: 20, enabled: true, createdAt: new Date(schoolNow - 110 * 864e5).toISOString(), updatedAt: new Date(schoolNow - 8 * 864e5).toISOString(), hasBusinessData: false },
    { id: 'sch-dept-3', schoolId: 'sch-1', parentId: null, code: 'EE', name: 'Electrical Engineering', departmentType: 'COLLEGE', sort: 30, enabled: false, createdAt: new Date(schoolNow - 100 * 864e5).toISOString(), updatedAt: null, hasBusinessData: false },
    { id: 'sch-dept-4', schoolId: 'sch-2', parentId: null, code: 'LOG', name: '物流管理学院', departmentType: 'COLLEGE', sort: 10, enabled: true, createdAt: new Date(schoolNow - 50 * 864e5).toISOString(), updatedAt: null, hasBusinessData: false }
];
const departmentDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, parentId: x.parentId, code: x.code, name: x.name,
    departmentType: x.departmentType, sort: x.sort, enabled: x.enabled, createdAt: x.createdAt, updatedAt: x.updatedAt });

// 年级（SchoolAcademicAdminController.grades 段）。SchoolScopedAdminQuery。list 排序 EntryYear desc。
// hasClassOrStudent 模拟 DeleteGradeAsync 的班级/学生引用检查（桩暂不建 class/student 表）。
const schoolGrades = [
    { id: 'sch-grd-1', schoolId: 'sch-1', code: 'G2023', name: '2023 级', entryYear: 2023, graduationYear: 2027, enabled: true, createdAt: new Date(schoolNow - 300 * 864e5).toISOString(), updatedAt: null, hasClassOrStudent: true },
    { id: 'sch-grd-2', schoolId: 'sch-1', code: 'G2024', name: '2024 级', entryYear: 2024, graduationYear: 2028, enabled: true, createdAt: new Date(schoolNow - 120 * 864e5).toISOString(), updatedAt: null, hasClassOrStudent: false },
    { id: 'sch-grd-3', schoolId: 'sch-2', code: 'G2024', name: '2024 级', entryYear: 2024, graduationYear: null, enabled: true, createdAt: new Date(schoolNow - 100 * 864e5).toISOString(), updatedAt: null, hasClassOrStudent: false }
];
const gradeDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, code: x.code, name: x.name, entryYear: x.entryYear,
    graduationYear: x.graduationYear, enabled: x.enabled, createdAt: x.createdAt, updatedAt: x.updatedAt });

// 学期（SchoolAcademicAdminController.terms 段）。SchoolTermAdminQuery：schoolId? + isCurrent? + enabled? + keyword（学年/名称）。
// StartDate / EndDate 是 DateOnly，Core 序列化成 yyyy-MM-dd，不是 ISO datetime。list 排序 StartDate desc。
// hasAidProgram 模拟 DeleteTermAsync 的资助项目引用检查（桩暂不建 aid program 表）。
const schoolTerms = [
    { id: 'sch-trm-1', schoolId: 'sch-1', academicYear: '2025-2026', semester: 1, name: '2025-2026 学年第一学期',
        startDate: '2025-09-01', endDate: '2026-01-18', isCurrent: true, enabled: true,
        createdAt: new Date(schoolNow - 60 * 864e5).toISOString(), updatedAt: null, hasAidProgram: false },
    { id: 'sch-trm-2', schoolId: 'sch-1', academicYear: '2025-2026', semester: 2, name: '2025-2026 学年第二学期',
        startDate: '2026-02-23', endDate: '2026-07-10', isCurrent: false, enabled: true,
        createdAt: new Date(schoolNow - 20 * 864e5).toISOString(), updatedAt: null, hasAidProgram: false },
    { id: 'sch-trm-3', schoolId: 'sch-1', academicYear: '2024-2025', semester: 2, name: '2024-2025 学年第二学期',
        startDate: '2025-02-17', endDate: '2025-07-04', isCurrent: false, enabled: true,
        createdAt: new Date(schoolNow - 400 * 864e5).toISOString(), updatedAt: new Date(schoolNow - 200 * 864e5).toISOString(), hasAidProgram: true },
    { id: 'sch-trm-4', schoolId: 'sch-2', academicYear: '2025-2026', semester: 1, name: '2025 秋季学期',
        startDate: '2025-09-08', endDate: '2026-01-25', isCurrent: true, enabled: true,
        createdAt: new Date(schoolNow - 55 * 864e5).toISOString(), updatedAt: null, hasAidProgram: false },
    // 停用的历史学期：只为跑通 SetCurrentTermAsync 的「停用学期不能设为当前学期。」
    { id: 'sch-trm-5', schoolId: 'sch-1', academicYear: '2023-2024', semester: 1, name: '2023-2024 学年第一学期',
        startDate: '2023-09-01', endDate: '2024-01-19', isCurrent: false, enabled: false,
        createdAt: new Date(schoolNow - 700 * 864e5).toISOString(), updatedAt: null, hasAidProgram: false }
];
const termDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, academicYear: x.academicYear, semester: x.semester,
    name: x.name, startDate: x.startDate, endDate: x.endDate, isCurrent: x.isCurrent,
    enabled: x.enabled, createdAt: x.createdAt, updatedAt: x.updatedAt });

// 专业（SchoolAcademicAdminController.majors 段）。SchoolMajorAdminQuery：schoolId? + departmentId? + enabled? + keyword（编码/名称）。
// list 排序 Code asc。DepartmentId 必填且必须属于同一学校：Core SaveMajorAsync 首行就 EnsureDepartmentAsync、不单独 EnsureSchool，
// 所以学校填错时命中的是「学院/系部不存在或不属于当前学校。」而不是「学校不存在。」
// EducationLevel 与 DepartmentType 一样没有 Core 常量（只有 DDL 默认值 UNDERGRADUATE），服务按 NormalizeCode 大写存。
const schoolMajors = [
    { id: 'sch-maj-1', schoolId: 'sch-1', departmentId: 'sch-dept-1', code: 'CS', name: '计算机科学与技术',
        educationLevel: 'UNDERGRADUATE', durationYears: 4, enabled: true,
        createdAt: new Date(schoolNow - 110 * 864e5).toISOString(), updatedAt: null, hasClassOrStudent: true },
    { id: 'sch-maj-2', schoolId: 'sch-1', departmentId: 'sch-dept-2', code: 'SE', name: '软件工程',
        educationLevel: 'UNDERGRADUATE', durationYears: 4, enabled: true,
        createdAt: new Date(schoolNow - 105 * 864e5).toISOString(), updatedAt: new Date(schoolNow - 12 * 864e5).toISOString(), hasClassOrStudent: false },
    { id: 'sch-maj-3', schoolId: 'sch-1', departmentId: 'sch-dept-1', code: 'AI', name: '人工智能',
        educationLevel: 'JUNIOR_COLLEGE', durationYears: 3, enabled: false,
        createdAt: new Date(schoolNow - 40 * 864e5).toISOString(), updatedAt: null, hasClassOrStudent: false },
    { id: 'sch-maj-4', schoolId: 'sch-2', departmentId: 'sch-dept-4', code: 'LOG', name: '物流管理',
        educationLevel: 'UNDERGRADUATE', durationYears: 4, enabled: true,
        createdAt: new Date(schoolNow - 45 * 864e5).toISOString(), updatedAt: null, hasClassOrStudent: false }
];
const majorDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, departmentId: x.departmentId, code: x.code, name: x.name,
    educationLevel: x.educationLevel, durationYears: x.durationYears, enabled: x.enabled,
    createdAt: x.createdAt, updatedAt: x.updatedAt });

// 课程（SchoolAcademicAdminController.courses 段）。SchoolCourseAdminQuery：schoolId? + departmentId? + enabled? + keyword（编码/名称）。
// list 排序 Code asc。DepartmentId 可空；有值时 Core 先 EnsureSchool 再 EnsureDepartment（与专业页相反，学校错命中「学校不存在。」）。
// CourseType / AssessmentMethod 都是 NormalizeCode（必填、转大写），Core 无取值常量，只有 DDL 默认 REQUIRED / EXAM。
// DeleteCourseAsync 是纯删除：没有引用检查、没有 not-found，未命中也回 200。
const schoolCourses = [
    { id: 'sch-crs-1', schoolId: 'sch-1', departmentId: 'sch-dept-1', code: 'C001', name: '高等数学',
        credits: 5, totalHours: 80, courseType: 'REQUIRED', assessmentMethod: 'EXAM', enabled: true,
        createdAt: new Date(schoolNow - 108 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-crs-2', schoolId: 'sch-1', departmentId: 'sch-dept-2', code: 'C002', name: '数据结构',
        credits: 4, totalHours: 64, courseType: 'REQUIRED', assessmentMethod: 'EXAM', enabled: true,
        createdAt: new Date(schoolNow - 100 * 864e5).toISOString(), updatedAt: new Date(schoolNow - 15 * 864e5).toISOString() },
    { id: 'sch-crs-3', schoolId: 'sch-1', departmentId: null, code: 'E001', name: '创新创业概论',
        credits: 2, totalHours: 32, courseType: 'ELECTIVE', assessmentMethod: 'CHECK', enabled: true,
        createdAt: new Date(schoolNow - 40 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-crs-4', schoolId: 'sch-1', departmentId: 'sch-dept-1', code: 'P001', name: '体育',
        credits: 1, totalHours: 36, courseType: 'REQUIRED', assessmentMethod: 'CHECK', enabled: false,
        createdAt: new Date(schoolNow - 35 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-crs-5', schoolId: 'sch-2', departmentId: 'sch-dept-4', code: 'L101', name: '仓储与配送',
        credits: 3, totalHours: 48, courseType: 'MAJOR', assessmentMethod: 'EXAM', enabled: true,
        createdAt: new Date(schoolNow - 42 * 864e5).toISOString(), updatedAt: null }
];
const courseDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, departmentId: x.departmentId, code: x.code, name: x.name,
    credits: x.credits, totalHours: x.totalHours, courseType: x.courseType, assessmentMethod: x.assessmentMethod,
    enabled: x.enabled, createdAt: x.createdAt, updatedAt: x.updatedAt });

// 教室（SchoolAcademicAdminController.classrooms 段）。SchoolClassroomAdminQuery：schoolId? + campusId? + enabled? +
// keyword（教学楼/教室号/名称）。list 排序 BuildingName 再 RoomNo（Core 两个 OrderBy 拼一条 ORDER BY）。
// CampusId 必填且属于该学校；重复判定是「校区 + 教学楼 + 教室号」而不是学校维度。ClassroomType 可空且只 trim 不转大写。
// DeleteClassroomAsync 同样是纯删除。
const schoolClassrooms = [
    { id: 'sch-crm-1', schoolId: 'sch-1', campusId: 'sch-cmp-1', buildingName: '1号楼', roomNo: '101',
        name: '101 多媒体教室', capacity: 120, classroomType: 'MULTIMEDIA', enabled: true,
        createdAt: new Date(schoolNow - 95 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-crm-2', schoolId: 'sch-1', campusId: 'sch-cmp-1', buildingName: '1号楼', roomNo: '201',
        name: '201 普通教室', capacity: 60, classroomType: null, enabled: true,
        createdAt: new Date(schoolNow - 92 * 864e5).toISOString(), updatedAt: new Date(schoolNow - 9 * 864e5).toISOString() },
    { id: 'sch-crm-3', schoolId: 'sch-1', campusId: 'sch-cmp-2', buildingName: '实验楼', roomNo: '305',
        name: '305 机房', capacity: 80, classroomType: 'LAB', enabled: true,
        createdAt: new Date(schoolNow - 30 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-crm-4', schoolId: 'sch-2', campusId: 'sch-cmp-3', buildingName: 'A栋', roomNo: 'A101',
        name: 'A101 语音室', capacity: 40, classroomType: 'LAB', enabled: false,
        createdAt: new Date(schoolNow - 38 * 864e5).toISOString(), updatedAt: null }
];
const classroomDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, campusId: x.campusId, buildingName: x.buildingName,
    roomNo: x.roomNo, name: x.name, capacity: x.capacity, classroomType: x.classroomType,
    enabled: x.enabled, createdAt: x.createdAt, updatedAt: x.updatedAt });

// 教师（SchoolPeopleAdminController.teachers 段）。SchoolTeacherAdminQuery：schoolId? + departmentId? + status? + enabled? +
// keyword（工号/姓名/手机号）。list 排序 EmployeeNo asc；status 过滤前 Core 会 Trim+大写。
// DepartmentId 非空且必须属于所选学校：SaveTeacherAsync 首行就是 EnsureDepartmentAsync、不单独 EnsureSchool，
// 所以学校填错命中的也是「学院/系部不存在或不属于当前学校。」（与专业页同形，与课程/教室页不同）。
// EmployeeNo 与 Status 都走 NormalizeCode（Trim+大写）；Gender/Title/Phone/Email 走 Optional（只 trim、不转大写、空转 null）。
// Status Core 无取值常量，`057_school_phase1.sql:79` 只有 DDL 默认 'ACTIVE'。
// delete 拦六张表引用（班导师/教学班/课次/监考/请假审批/账号绑定），桩用 inUse 标志代；无 not-found 早退。
const schoolTeachers = [
    { id: 'sch-tch-1', schoolId: 'sch-1', departmentId: 'sch-dept-1', employeeNo: 'T1001', name: '张伟',
        gender: 'MALE', title: 'PROFESSOR', phone: '13800000001', email: 'zhangwei@nbgt.edu.cn', status: 'ACTIVE',
        enabled: true, createdAt: new Date(schoolNow - 108 * 864e5).toISOString(), updatedAt: null, inUse: true },
    { id: 'sch-tch-2', schoolId: 'sch-1', departmentId: 'sch-dept-2', employeeNo: 'T1002', name: '李娜',
        gender: 'FEMALE', title: 'ASSOCIATE_PROFESSOR', phone: '13800000002', email: 'lina@nbgt.edu.cn', status: 'ACTIVE',
        enabled: true, createdAt: new Date(schoolNow - 96 * 864e5).toISOString(), updatedAt: new Date(schoolNow - 14 * 864e5).toISOString(), inUse: false },
    { id: 'sch-tch-3', schoolId: 'sch-1', departmentId: 'sch-dept-1', employeeNo: 'T1003', name: '王强',
        gender: null, title: null, phone: null, email: null, status: 'VISITING',
        enabled: true, createdAt: new Date(schoolNow - 33 * 864e5).toISOString(), updatedAt: null, inUse: false },
    { id: 'sch-tch-4', schoolId: 'sch-2', departmentId: 'sch-dept-4', employeeNo: 'T2001', name: '陈静',
        gender: 'FEMALE', title: 'LECTURER', phone: '13900000001', email: null, status: 'LEFT',
        enabled: false, createdAt: new Date(schoolNow - 60 * 864e5).toISOString(), updatedAt: null, inUse: false }
];
const teacherDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, departmentId: x.departmentId, employeeNo: x.employeeNo,
    name: x.name, gender: x.gender, title: x.title, phone: x.phone, email: x.email, status: x.status,
    enabled: x.enabled, createdAt: x.createdAt, updatedAt: x.updatedAt });

// 行政班（SchoolAcademicAdminController.classes 段）。SchoolClassAdminQuery：schoolId? + departmentId? + majorId? +
// gradeId? + enabled? + keyword（编码/名称）。list 排序 Code asc；投影只给四个 GUID 无名字，全靠候选回显。
// save 是 School 域最长的外键校验链，顺序固定：EnsureDepartment → 专业（还必须属于所选院系，不只是同校）→
// 年级（属本校）→ 班主任（可空、属本校）→ NormalizeCode(code) → not-found → 本校 code dup → Require name。
// hasStudent 模拟 DeleteClassAsync 的学生引用检查（桩暂不建 student 表）。
const schoolClasses = [
    { id: 'sch-cla-1', schoolId: 'sch-1', departmentId: 'sch-dept-1', majorId: 'sch-maj-1', gradeId: 'sch-grd-2',
        advisorTeacherId: 'sch-tch-1', code: 'CS2024-01', name: '计算机2401班', enabled: true,
        createdAt: new Date(schoolNow - 90 * 864e5).toISOString(), updatedAt: null, hasStudent: true },
    { id: 'sch-cla-2', schoolId: 'sch-1', departmentId: 'sch-dept-1', majorId: 'sch-maj-1', gradeId: 'sch-grd-2',
        advisorTeacherId: null, code: 'CS2024-02', name: '计算机2402班', enabled: true,
        createdAt: new Date(schoolNow - 88 * 864e5).toISOString(), updatedAt: new Date(schoolNow - 6 * 864e5).toISOString(), hasStudent: false },
    { id: 'sch-cla-3', schoolId: 'sch-1', departmentId: 'sch-dept-2', majorId: 'sch-maj-2', gradeId: 'sch-grd-1',
        advisorTeacherId: 'sch-tch-2', code: 'SE2023-01', name: '软件工程2301班', enabled: true,
        createdAt: new Date(schoolNow - 300 * 864e5).toISOString(), updatedAt: null, hasStudent: false },
    { id: 'sch-cla-4', schoolId: 'sch-1', departmentId: 'sch-dept-1', majorId: 'sch-maj-3', gradeId: 'sch-grd-1',
        advisorTeacherId: 'sch-tch-3', code: 'AI2023-01', name: '人工智能2301班', enabled: false,
        createdAt: new Date(schoolNow - 295 * 864e5).toISOString(), updatedAt: null, hasStudent: false },
    { id: 'sch-cla-5', schoolId: 'sch-2', departmentId: 'sch-dept-4', majorId: 'sch-maj-4', gradeId: 'sch-grd-3',
        advisorTeacherId: 'sch-tch-4', code: 'LOG2024-01', name: '物流2401班', enabled: true,
        createdAt: new Date(schoolNow - 50 * 864e5).toISOString(), updatedAt: null, hasStudent: false },
    // 班级本身启用、但挂靠的院系与专业都已停用：只为跑通 GetTargetClassAsync 的第二条文案
    { id: 'sch-cla-6', schoolId: 'sch-1', departmentId: 'sch-dept-3', majorId: 'sch-maj-3', gradeId: 'sch-grd-2',
        advisorTeacherId: null, code: 'EE2024-01', name: '电气2401班', enabled: true,
        createdAt: new Date(schoolNow - 30 * 864e5).toISOString(), updatedAt: null, hasStudent: false }
];
const classDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, departmentId: x.departmentId, majorId: x.majorId,
    gradeId: x.gradeId, advisorTeacherId: x.advisorTeacherId, code: x.code, name: x.name, enabled: x.enabled,
    createdAt: x.createdAt, updatedAt: x.updatedAt });

// 学生（SchoolPeopleAdminController.students 段）。SchoolStudentAdminQuery：schoolId? + departmentId? + majorId? +
// gradeId? + classId? + status? + enabled? + keyword（学号/姓名）。list 排序 StudentNo asc。
// save 外键链最深：EnsureDepartment → 专业（须属本院系）→ 年级（须本校）→ **行政班须同时匹配院系+专业+年级四项** →
// 毕业早于入学 → NormalizeCode(学号) → not-found → **编辑锁定六字段（学校/院系/专业/年级/班级/学籍状态都不许改，
// 改动一律回「学校归属不能修改，学籍状态和行政班变更请使用学籍异动接口。」）** → 新建状态必须 ACTIVE → 本校学号 dup。
// EnrollmentDate / GraduationDate 是可空 DateOnly（线格式 yyyy-MM-dd，空值存 null，与学期页的非空 DateOnly 不同）。
// Core 更新还带 AcademicRevision 乐观并发（「学籍已变化，请刷新学生档案后重试。」）；DTO 不下发该值、桩内单请求顺序执行
// 不可能命中，故桩不模拟。inUse 模拟 DeleteStudentAsync 的九张表引用检查。
const schoolStudents = [
    { id: 'sch-stu-1', schoolId: 'sch-1', departmentId: 'sch-dept-1', majorId: 'sch-maj-1', gradeId: 'sch-grd-2',
        classId: 'sch-cla-1', studentNo: 'S2024001', name: '林一', gender: 'MALE', enrollmentYear: 2024,
        enrollmentDate: '2024-09-02', graduationDate: null, status: 'ACTIVE', enabled: true, academicRevision: 1,
        createdAt: new Date(schoolNow - 88 * 864e5).toISOString(), updatedAt: null, inUse: false },
    { id: 'sch-stu-2', schoolId: 'sch-1', departmentId: 'sch-dept-1', majorId: 'sch-maj-1', gradeId: 'sch-grd-2',
        classId: 'sch-cla-1', studentNo: 'S2024002', name: '陈二', gender: 'FEMALE', enrollmentYear: 2024,
        enrollmentDate: '2024-09-02', graduationDate: '2028-06-30', status: 'ACTIVE', enabled: true, academicRevision: 1,
        createdAt: new Date(schoolNow - 87 * 864e5).toISOString(), updatedAt: new Date(schoolNow - 20 * 864e5).toISOString(), inUse: true },
    { id: 'sch-stu-3', schoolId: 'sch-1', departmentId: 'sch-dept-2', majorId: 'sch-maj-2', gradeId: 'sch-grd-1',
        classId: 'sch-cla-3', studentNo: 'S2023010', name: '赵三', gender: null, enrollmentYear: 2023,
        enrollmentDate: null, graduationDate: null, status: 'ACTIVE', enabled: true, academicRevision: 1,
        createdAt: new Date(schoolNow - 298 * 864e5).toISOString(), updatedAt: null, inUse: false },
    { id: 'sch-stu-4', schoolId: 'sch-2', departmentId: 'sch-dept-4', majorId: 'sch-maj-4', gradeId: 'sch-grd-3',
        classId: 'sch-cla-5', studentNo: 'L2024001', name: '周四', gender: 'FEMALE', enrollmentYear: 2024,
        enrollmentDate: '2024-09-05', graduationDate: null, status: 'SUSPENDED', enabled: false, academicRevision: 1,
        createdAt: new Date(schoolNow - 48 * 864e5).toISOString(), updatedAt: null, inUse: false },
    { id: 'sch-stu-5', schoolId: 'sch-1', departmentId: 'sch-dept-2', majorId: 'sch-maj-2', gradeId: 'sch-grd-1',
        classId: 'sch-cla-3', studentNo: 'S2022008', name: '吴五', gender: 'MALE', enrollmentYear: 2022,
        enrollmentDate: '2022-09-01', graduationDate: null, status: 'WITHDRAWN', enabled: true, academicRevision: 2,
        createdAt: new Date(schoolNow - 640 * 864e5).toISOString(), updatedAt: new Date(schoolNow - 40 * 864e5).toISOString(), inUse: true }
];
const studentDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, departmentId: x.departmentId, majorId: x.majorId,
    gradeId: x.gradeId, classId: x.classId, studentNo: x.studentNo, name: x.name, gender: x.gender,
    enrollmentYear: x.enrollmentYear, enrollmentDate: x.enrollmentDate, graduationDate: x.graduationDate,
    status: x.status, enabled: x.enabled, createdAt: x.createdAt, updatedAt: x.updatedAt });

// 学籍异动（SchoolAcademicChangeAdminController + SchoolAcademicChangeAdminService）。这是 School 域唯一带
// 状态机与快照并发的接口：申请时把学生当时的 Status/ClassId/AcademicRevision 拍进变更单，批准要按快照命中，
// 档案被别的流程动过就拒（「学籍已变化，不能按旧快照批准。」）。
// 状态机（服务第 45-52 行 switch 字面量，源码即权威值域，不是臆造枚举）：
//   SUSPEND  ACTIVE→SUSPENDED / RESUME  SUSPENDED→ACTIVE / WITHDRAW ACTIVE|SUSPENDED→WITHDRAWN / TRANSFER ACTIVE→ACTIVE(只换班)
//   其余组合一律「异动类型或当前学籍状态不支持该操作。」
// 生命周期状态：PENDING→APPROVED|REJECTED，PENDING 可被申请人 CANCELLED；同一学生同时只允许一条 PENDING。
// academicRevision 与 studentRevision 是并发凭证，Core 的 Dto 不下发（页面只能拿 revision 做 expectedRevision）。
const academicChangeUser = (index) => `00000000-0000-0000-0000-${String(index).padStart(12, '0')}`;
const schoolAcademicChanges = [
    { id: 'sch-chg-1', schoolId: 'sch-1', studentId: 'sch-stu-1', changeType: 'TRANSFER', oldStatus: 'ACTIVE',
        newStatus: 'ACTIVE', oldClassId: 'sch-cla-1', newClassId: 'sch-cla-2', studentRevision: 1,
        reason: '宿舍区调整，申请转入计算机2402班。', status: 'PENDING', revision: 0,
        createdBy: academicChangeUser(1), createdAt: new Date(schoolNow - 2 * 864e5).toISOString(),
        reviewCommandId: null, reviewedBy: null, reviewedAt: null, reviewComment: null },
    { id: 'sch-chg-2', schoolId: 'sch-1', studentId: 'sch-stu-3', changeType: 'SUSPEND', oldStatus: 'ACTIVE',
        newStatus: 'SUSPENDED', oldClassId: 'sch-cla-3', newClassId: null, studentRevision: 1,
        reason: '因病休学一年，家长已提交医院证明。', status: 'PENDING', revision: 0,
        createdBy: academicChangeUser(2), createdAt: new Date(schoolNow - 30 * 36e5).toISOString(),
        reviewCommandId: null, reviewedBy: null, reviewedAt: null, reviewComment: null },
    { id: 'sch-chg-3', schoolId: 'sch-1', studentId: 'sch-stu-5', changeType: 'WITHDRAW', oldStatus: 'ACTIVE',
        newStatus: 'WITHDRAWN', oldClassId: 'sch-cla-3', newClassId: null, studentRevision: 1,
        reason: '学生本人申请退学创业，已谈话确认。', status: 'APPROVED', revision: 1,
        createdBy: academicChangeUser(1), createdAt: new Date(schoolNow - 45 * 864e5).toISOString(),
        reviewCommandId: 'c0000000-0000-4000-8000-000000000001', reviewedBy: academicChangeUser(3),
        reviewedAt: new Date(schoolNow - 41 * 864e5).toISOString(), reviewComment: '已报教务处处务会备案。' },
    { id: 'sch-chg-4', schoolId: 'sch-1', studentId: 'sch-stu-2', changeType: 'TRANSFER', oldStatus: 'ACTIVE',
        newStatus: 'ACTIVE', oldClassId: 'sch-cla-1', newClassId: 'sch-cla-2', studentRevision: 1,
        reason: '家长要求转入计算机2402班。', status: 'REJECTED', revision: 1,
        createdBy: academicChangeUser(1), createdAt: new Date(schoolNow - 12 * 864e5).toISOString(),
        reviewCommandId: 'c0000000-0000-4000-8000-000000000002', reviewedBy: academicChangeUser(3),
        reviewedAt: new Date(schoolNow - 9 * 864e5).toISOString(), reviewComment: '理由不充分，暂缓转班。' },
    { id: 'sch-chg-5', schoolId: 'sch-2', studentId: 'sch-stu-4', changeType: 'WITHDRAW', oldStatus: 'SUSPENDED',
        newStatus: 'WITHDRAWN', oldClassId: 'sch-cla-5', newClassId: null, studentRevision: 1,
        reason: '休学期满未申请复学，按退学处理（后由申请人撤回）。', status: 'CANCELLED', revision: 1,
        createdBy: academicChangeUser(2), createdAt: new Date(schoolNow - 60 * 864e5).toISOString(),
        reviewCommandId: null, reviewedBy: null, reviewedAt: null, reviewComment: null },
    // 陈旧快照：这张单拍的是 sch-stu-5 退学之前的学籍，档案后来被批准单改过，批准时必须按快照失配拒绝
    { id: 'sch-chg-6', schoolId: 'sch-1', studentId: 'sch-stu-5', changeType: 'TRANSFER', oldStatus: 'ACTIVE',
        newStatus: 'ACTIVE', oldClassId: 'sch-cla-3', newClassId: 'sch-cla-1', studentRevision: 1,
        reason: '退学前提交的转班申请，批准后学籍已被其他异动改掉。', status: 'PENDING', revision: 0,
        createdBy: academicChangeUser(1), createdAt: new Date(schoolNow - 50 * 864e5).toISOString(),
        reviewCommandId: null, reviewedBy: null, reviewedAt: null, reviewComment: null }
];
const academicChangeDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, studentId: x.studentId,
    changeType: x.changeType, oldStatus: x.oldStatus, newStatus: x.newStatus, oldClassId: x.oldClassId,
    newClassId: x.newClassId, reason: x.reason, status: x.status, revision: x.revision, createdBy: x.createdBy,
    createdAt: x.createdAt, reviewedBy: x.reviewedBy, reviewedAt: x.reviewedAt, reviewComment: x.reviewComment });

// 状态机：照服务第 45-52 行 switch 的字面量条件，返回 null 表示"异动类型或当前学籍状态不支持该操作。"
function academicNextStatus(kind, studentStatus) {
    if (kind === 'SUSPEND') return studentStatus === 'ACTIVE' ? 'SUSPENDED' : null;
    if (kind === 'RESUME') return studentStatus === 'SUSPENDED' ? 'ACTIVE' : null;
    if (kind === 'WITHDRAW') return studentStatus === 'ACTIVE' || studentStatus === 'SUSPENDED' ? 'WITHDRAWN' : null;
    if (kind === 'TRANSFER') return studentStatus === 'ACTIVE' ? 'ACTIVE' : null;
    return null;
}

// Core GetTargetClassAsync（服务第 132-141 行）：两条文案分别覆盖"班不在本校或已停用"与"班的院系·专业·年级失效"，
// 后一条把 major(须同校且挂本院系)/grade/department 三张表都要求 enabled，任一失效都回同一句。
function academicTargetClass(schoolId, classId) {
    const target = schoolClasses.find((x) => x.id === classId && x.schoolId === schoolId && x.enabled);
    if (!target) return { error: '目标行政班不属于当前学校或已停用。' };
    const majorOk = schoolMajors.some((x) => x.id === target.majorId && x.schoolId === schoolId &&
        x.departmentId === target.departmentId && x.enabled);
    const gradeOk = schoolGrades.some((x) => x.id === target.gradeId && x.schoolId === schoolId && x.enabled);
    const deptOk = schoolDepartments.some((x) => x.id === target.departmentId && x.schoolId === schoolId && x.enabled);
    return majorOk && gradeOk && deptOk ? { target } : { error: '目标行政班的院系、专业或年级已失效。' };
}

// 开课计划（SchoolTeachingAdminController.offerings 段 + SchoolTeachingAdminService）。
// SchoolCourseOfferingAdminQuery：schoolId? + termId? + departmentId? + courseId? + status? + keyword（编码/名称），list 排序 CreatedAt desc。
// save 顺序：结束周早于开始周 → 学校 → 学期（须本校）→ 院系（须本校）→ 课程（须本校；三条外键校验都不看 Enabled，
// 与"教师须启用"那类校验不同）→ NormalizeCode(编码) → 编辑 not-found → 同学期编码 dup → Require(名称)。
// Status 也走 NormalizeCode：纯空白能漏过 [Required]，落到服务里回的是「编码不能为空。」（方法名带的固定文案）。
// Core 对 Status 没有取值常量，只有 DDL 默认 DRAFT，所以桩里出现 DRAFT / PUBLISHED / CLOSED 都只是示例数据。
// delete 只拦教学班引用（「开课计划已有教学班，不能删除。」），无 not-found，未命中照样 200。
const schoolOfferings = [
    { id: 'sch-off-1', schoolId: 'sch-1', termId: 'sch-trm-1', departmentId: 'sch-dept-1', courseId: 'sch-crs-1',
        code: 'T20251-MATH', name: '高等数学（计算机学院）', capacity: 120, startWeek: 1, endWeek: 18,
        enrollmentEnabled: true, status: 'PUBLISHED', hasTeachingClass: true,
        createdAt: new Date(schoolNow - 1 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-off-2', schoolId: 'sch-1', termId: 'sch-trm-1', departmentId: 'sch-dept-2', courseId: 'sch-crs-2',
        code: 'T20251-DATA', name: '数据结构（软件工程）', capacity: 80, startWeek: 1, endWeek: 16,
        enrollmentEnabled: true, status: 'PUBLISHED', hasTeachingClass: false,
        createdAt: new Date(schoolNow - 3 * 864e5).toISOString(), updatedAt: new Date(schoolNow - 1 * 864e5).toISOString() },
    { id: 'sch-off-3', schoolId: 'sch-1', termId: 'sch-trm-2', departmentId: 'sch-dept-1', courseId: 'sch-crs-1',
        code: 'T20262-MATH-R', name: '高等数学（重修班）', capacity: 40, startWeek: 2, endWeek: 20,
        enrollmentEnabled: false, status: 'DRAFT', hasTeachingClass: false,
        createdAt: new Date(schoolNow - 6 * 864e5).toISOString(), updatedAt: null },
    // 课程的开课院系与开课计划的归属院系是两回事，Core 不做一致性校验：这里故意让系里没院系的通识课挂在已停用的电气学院
    { id: 'sch-off-4', schoolId: 'sch-1', termId: 'sch-trm-1', departmentId: 'sch-dept-3', courseId: 'sch-crs-3',
        code: 'T20251-INC', name: '创新创业概论（通识）', capacity: 200, startWeek: 1, endWeek: 12,
        enrollmentEnabled: true, status: 'CLOSED', hasTeachingClass: false,
        createdAt: new Date(schoolNow - 10 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-off-5', schoolId: 'sch-2', termId: 'sch-trm-4', departmentId: 'sch-dept-4', courseId: 'sch-crs-5',
        code: 'T20251-LOG', name: '仓储与配送', capacity: 60, startWeek: 1, endWeek: 18,
        enrollmentEnabled: false, status: 'DRAFT', hasTeachingClass: false,
        createdAt: new Date(schoolNow - 20 * 864e5).toISOString(), updatedAt: null }
];
const offeringDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, termId: x.termId, departmentId: x.departmentId,
    courseId: x.courseId, code: x.code, name: x.name, capacity: x.capacity, startWeek: x.startWeek,
    endWeek: x.endWeek, enrollmentEnabled: x.enrollmentEnabled, status: x.status,
    createdAt: x.createdAt, updatedAt: x.updatedAt });

// 教学班（SchoolTeachingAdminService.classes 段）。SchoolTeachingClassAdminQuery：schoolId? + termId? + offeringId? +
// teacherId? + status? + keyword（编码/名称），实体没有 Enabled 列；list 排序 CreatedAt desc。
// save 顺序：开课计划（须同校且同学期）→ 任课教师（须同校且启用）→ 容量不得大于开课计划容量 → NormalizeCode(code) →
// not-found → 同学期 dup → Require name。hasSchedule / hasEnrollment 模拟 DeleteClassAsync 的两项引用检查，
// 取值与下面的 schoolSchedules、schoolEnrollments 种子对齐（被课表或选课引用过的班删不掉，sch-tc-6 留作可删样本）。
// sch-tc-3 容量与开课计划容量相等（边界合法）、sch-tc-5 挂停用教师（历史记录回显，重新选择时会被服务端拦住）；
// sch-tc-6 容量 1，专门用来够到选课页的「教学班人数已满。」。
const schoolTeachingClasses = [
    { id: 'sch-tc-1', schoolId: 'sch-1', termId: 'sch-trm-1', offeringId: 'sch-off-1', teacherId: 'sch-tch-1',
        code: 'TC-20251-01', name: '高等数学1班', capacity: 60, status: 'ACTIVE',
        hasSchedule: true, hasEnrollment: true,
        createdAt: new Date(schoolNow - 1 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-tc-2', schoolId: 'sch-1', termId: 'sch-trm-1', offeringId: 'sch-off-1', teacherId: 'sch-tch-2',
        code: 'TC-20251-02', name: '高等数学2班', capacity: 55, status: 'ACTIVE',
        hasSchedule: true, hasEnrollment: true,
        createdAt: new Date(schoolNow - 2 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-tc-3', schoolId: 'sch-1', termId: 'sch-trm-1', offeringId: 'sch-off-2', teacherId: 'sch-tch-1',
        code: 'TC-20251-03', name: '数据结构1班', capacity: 80, status: 'ACTIVE',
        hasSchedule: true, hasEnrollment: false,
        createdAt: new Date(schoolNow - 4 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 1 * 864e5).toISOString() },
    { id: 'sch-tc-4', schoolId: 'sch-1', termId: 'sch-trm-2', offeringId: 'sch-off-3', teacherId: 'sch-tch-3',
        code: 'TC-20262-01', name: '高等数学重修班', capacity: 30, status: 'CLOSED',
        hasSchedule: true, hasEnrollment: false,
        createdAt: new Date(schoolNow - 8 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-tc-5', schoolId: 'sch-2', termId: 'sch-trm-4', offeringId: 'sch-off-5', teacherId: 'sch-tch-4',
        code: 'TC-20251-LOG', name: '仓储与配送班', capacity: 0, status: 'ACTIVE',
        hasSchedule: true, hasEnrollment: true,
        createdAt: new Date(schoolNow - 15 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-tc-6', schoolId: 'sch-1', termId: 'sch-trm-1', offeringId: 'sch-off-2', teacherId: 'sch-tch-2',
        code: 'TC-20251-04', name: '数据结构小班（限 1 人）', capacity: 1, status: 'ACTIVE',
        hasSchedule: false, hasEnrollment: false,
        createdAt: new Date(schoolNow - 16 * 864e5).toISOString(), updatedAt: null }
];
const teachingClassDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, termId: x.termId, offeringId: x.offeringId,
    teacherId: x.teacherId, code: x.code, name: x.name, capacity: x.capacity, status: x.status,
    createdAt: x.createdAt, updatedAt: x.updatedAt });

// 排课（SchoolTeachingAdminService.schedules 段）。SchoolScheduleAdminQuery：schoolId? + termId? + teachingClassId? +
// teacherId? + classroomId? + dayOfWeek?（基类的 keyword/enabled 服务端根本不用）；排序 DayOfWeek → StartSection 都升序。
// save 顺序：结束节次 → 结束周 → 教学班（须同校同学期）→ 教师须与教学班任课教师一致 → 教室（须同校且启用）→
// 时段冲突三条（教师 → 教室 → 教学班，同一 term+day、周次与节次区间都相交才算冲突，排除自身 id）→ not-found。
// 注意冲突判定排在"课表记录不存在"之前，与 Core 一致。delete 是裸删除，不查任何下游引用。
// sch-sch-5 挂停用教师与停用教室（回显可达、编辑必被服务端拒）；sch-sch-6 是教师与教学班任课教师不一致的历史脏行。
const schoolSchedules = [
    { id: 'sch-sch-1', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-1', teacherId: 'sch-tch-1',
        classroomId: 'sch-crm-1', dayOfWeek: 1, startSection: 1, endSection: 2, startWeek: 1, endWeek: 18,
        createdAt: new Date(schoolNow - 12 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-sch-2', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-1', teacherId: 'sch-tch-1',
        classroomId: 'sch-crm-2', dayOfWeek: 3, startSection: 3, endSection: 4, startWeek: 1, endWeek: 16,
        createdAt: new Date(schoolNow - 12 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-sch-3', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-2', teacherId: 'sch-tch-2',
        classroomId: 'sch-crm-1', dayOfWeek: 1, startSection: 3, endSection: 4, startWeek: 1, endWeek: 18,
        createdAt: new Date(schoolNow - 11 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-sch-4', schoolId: 'sch-1', termId: 'sch-trm-2', teachingClassId: 'sch-tc-4', teacherId: 'sch-tch-3',
        classroomId: 'sch-crm-3', dayOfWeek: 5, startSection: 5, endSection: 6, startWeek: 2, endWeek: 20,
        createdAt: new Date(schoolNow - 9 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-sch-5', schoolId: 'sch-2', termId: 'sch-trm-4', teachingClassId: 'sch-tc-5', teacherId: 'sch-tch-4',
        classroomId: 'sch-crm-4', dayOfWeek: 2, startSection: 1, endSection: 2, startWeek: 1, endWeek: 12,
        createdAt: new Date(schoolNow - 8 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-sch-6', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-3', teacherId: 'sch-tch-2',
        classroomId: 'sch-crm-2', dayOfWeek: 4, startSection: 7, endSection: 8, startWeek: 1, endWeek: 10,
        createdAt: new Date(schoolNow - 6 * 864e5).toISOString(), updatedAt: null }
];
const scheduleDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, termId: x.termId, teachingClassId: x.teachingClassId,
    teacherId: x.teacherId, classroomId: x.classroomId, dayOfWeek: x.dayOfWeek, startSection: x.startSection,
    endSection: x.endSection, startWeek: x.startWeek, endWeek: x.endWeek,
    createdAt: x.createdAt, updatedAt: x.updatedAt });

// 选课（SchoolTeachingAdminService.enrollments 段）。SchoolEnrollmentAdminQuery：teachingClassId? + studentId? + status?
// （表不带学校列，也没有 keyword/enabled 过滤）；排序 EnrolledAt desc。
// EnrollAsync 顺序：教学班存在 → 开课计划存在且 enrollmentEnabled → 学生（同班所属学校且启用）→ 已 ACTIVE 拒重复 →
// 容量>0 时按 ACTIVE 行数判满 → 有 DROPPED 行则翻回 ACTIVE 并复用原 id（不新增行）。
// 入参两个 Guid 都没有验证特性，缺字段绑 Guid.Empty 后命中「教学班不存在。」，这条链上没有 400。
// drop 只有"记录不存在"和"已 DROPPED 空操作"两支，没有并发凭证。
// sch-enr-4 挂在未开放选课的 sch-off-5 下且学生已停用：历史行能列出来，但重新选课必被拒。
const schoolEnrollments = [
    { id: 'sch-enr-1', teachingClassId: 'sch-tc-1', studentId: 'sch-stu-1', status: 'ACTIVE',
        enrolledAt: new Date(schoolNow - 5 * 864e5).toISOString(), droppedAt: null },
    { id: 'sch-enr-2', teachingClassId: 'sch-tc-1', studentId: 'sch-stu-2', status: 'ACTIVE',
        enrolledAt: new Date(schoolNow - 3 * 864e5).toISOString(), droppedAt: null },
    { id: 'sch-enr-3', teachingClassId: 'sch-tc-2', studentId: 'sch-stu-3', status: 'DROPPED',
        enrolledAt: new Date(schoolNow - 20 * 864e5).toISOString(),
        droppedAt: new Date(schoolNow - 10 * 864e5).toISOString() },
    { id: 'sch-enr-4', teachingClassId: 'sch-tc-5', studentId: 'sch-stu-4', status: 'ACTIVE',
        enrolledAt: new Date(schoolNow - 8 * 864e5).toISOString(), droppedAt: null }
];
const enrollmentDtoOf = (x) => ({ id: x.id, teachingClassId: x.teachingClassId, studentId: x.studentId,
    status: x.status, enrolledAt: x.enrolledAt, droppedAt: x.droppedAt });

// 实际课次（SchoolTeachingOperationAdminService.sessions 段）。SchoolClassSessionQuery：schoolId? + termId? +
// teachingClassId? + date?(DateOnly) + status?（基类 keyword/enabled 服务端不用）；排序 SessionDate desc → StartSection asc；
// 投影没有 createdAt/updatedAt，SessionDate 是 DateOnly（线格式 yyyy-MM-dd）。
// save 顺序：结束节次 → 教学班（同校同学期）→ 教师（同校，**不看 Enabled**）→ 教室（同校，**不看 Enabled**）→
// 来源课表（可空，有值才校验须属该班）→ 同学期同日冲突三条（只判 status != CANCELLED，节次区间闭区间相交，排除自身）→
// not-found。Status/SourceType 走 Normalize，失败文案是「值不能为空。」（与 School 基础资料页的「编码不能为空。」不同）。
// delete 只拦考勤记录（真查 schoolAttendanceRecords，没有 not-found）。
// generate 的日期换算与 Core 一致：firstMonday = 学期开始日回退到周一，date = firstMonday + (week-1)*7 + (dayOfWeek-1)，
// 超出学期起止日跳过，(来源课表,日期,起止节次) 已存在则跳过（同批次内也去重）。
// sch-ses-1 就是按 sch-sch-1 第 1 周生成的那节，用于验"再生成不重复"；sch-ses-5 挂停用教师与停用教室。
const schoolClassSessions = [
    { id: 'sch-ses-1', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-1', scheduleId: 'sch-sch-1',
        sessionDate: '2025-09-01', teacherId: 'sch-tch-1', classroomId: 'sch-crm-1', startSection: 1, endSection: 2,
        status: 'SCHEDULED', sourceType: 'SCHEDULE', topic: null,
        createdAt: new Date(schoolNow - 4 * 864e5).toISOString() },
    { id: 'sch-ses-2', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-1', scheduleId: null,
        sessionDate: '2025-09-08', teacherId: 'sch-tch-1', classroomId: 'sch-crm-3', startSection: 5, endSection: 6,
        status: 'SCHEDULED', sourceType: 'MANUAL', topic: '习题课',
        createdAt: new Date(schoolNow - 3 * 864e5).toISOString() },
    { id: 'sch-ses-3', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-2', scheduleId: 'sch-sch-3',
        sessionDate: '2025-09-01', teacherId: 'sch-tch-2', classroomId: 'sch-crm-1', startSection: 3, endSection: 4,
        status: 'CANCELLED', sourceType: 'SCHEDULE', topic: null,
        createdAt: new Date(schoolNow - 4 * 864e5).toISOString() },
    { id: 'sch-ses-4', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-3', scheduleId: 'sch-sch-6',
        sessionDate: '2025-09-04', teacherId: 'sch-tch-1', classroomId: 'sch-crm-2', startSection: 7, endSection: 8,
        status: 'SCHEDULED', sourceType: 'SCHEDULE', topic: null,
        createdAt: new Date(schoolNow - 2 * 864e5).toISOString() },
    { id: 'sch-ses-5', schoolId: 'sch-2', termId: 'sch-trm-4', teachingClassId: 'sch-tc-5', scheduleId: 'sch-sch-5',
        sessionDate: '2025-09-09', teacherId: 'sch-tch-4', classroomId: 'sch-crm-4', startSection: 1, endSection: 2,
        status: 'SCHEDULED', sourceType: 'SCHEDULE', topic: null,
        createdAt: new Date(schoolNow - 1 * 864e5).toISOString() }
];
const sessionDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, termId: x.termId, teachingClassId: x.teachingClassId,
    scheduleId: x.scheduleId, sessionDate: x.sessionDate, teacherId: x.teacherId, classroomId: x.classroomId,
    startSection: x.startSection, endSection: x.endSection, status: x.status, sourceType: x.sourceType,
    topic: x.topic });

// 考勤（SchoolTeachingOperationAdminService.attendance 段）。SchoolAttendanceQuery 继承 SchoolAdminQuery：
// 只有 sessionId? + studentId? + status?，**表不带学校与学期过滤**（基类 keyword/enabled 服务端同样不用）；排序 RecordedAt desc。
// save 入参没有 Id，按（课次, 学生）覆盖写入，且控制器没有删除考勤的端点。
// 服务顺序：课次存在 → 学生须在该课次教学班 ACTIVE 在选 → Normalize（空白撞「值不能为空。」）→ 五项白名单 → upsert。
// RecordedByTeacherId 服务端一行都不校验（存在性、同校、启用都不查），交什么写什么；更新时整列覆盖，留空就是清成 null。
// 请假批准（leaves/{id}/review）会把区间内未取消课次的考勤覆盖成 LEAVE，备注固定「已批准请假自动同步」。
// 四行都能由 API 造出来：sch-atd-1/2/3 走 save，sch-atd-4 的学生已停用但仍在选（服务端不查学生启用），
// 且记录教师写了一个不存在的 id（sch-tch-9），用来验"交什么写什么"与编辑窗保留原登记值。
const schoolAttendanceRecords = [
    { id: 'sch-atd-1', schoolId: 'sch-1', sessionId: 'sch-ses-1', studentId: 'sch-stu-1', status: 'NORMAL',
        remark: null, recordedByTeacherId: 'sch-tch-1',
        recordedAt: new Date(schoolNow - 3 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-atd-2', schoolId: 'sch-1', sessionId: 'sch-ses-1', studentId: 'sch-stu-2', status: 'LATE',
        remark: '第一节课后才到', recordedByTeacherId: 'sch-tch-1',
        recordedAt: new Date(schoolNow - 3 * 864e5 + 6e5).toISOString(), updatedAt: null },
    { id: 'sch-atd-3', schoolId: 'sch-1', sessionId: 'sch-ses-2', studentId: 'sch-stu-1', status: 'LEAVE',
        remark: '已批准请假自动同步', recordedByTeacherId: null,
        recordedAt: new Date(schoolNow - 2 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 2 * 864e5).toISOString() },
    { id: 'sch-atd-4', schoolId: 'sch-2', sessionId: 'sch-ses-5', studentId: 'sch-stu-4', status: 'ABSENT',
        remark: null, recordedByTeacherId: 'sch-tch-9',
        recordedAt: new Date(schoolNow - 1 * 864e5).toISOString(), updatedAt: null }
];
const attendanceDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, sessionId: x.sessionId, studentId: x.studentId,
    status: x.status, remark: x.remark, recordedByTeacherId: x.recordedByTeacherId, recordedAt: x.recordedAt });

// 学期开始日回退到周一（.NET DayOfWeek 0=周日，与 Core 的 (day+6)%7 同式）
function termWeekAnchor(term) {
    const start = new Date(term.startDate + 'T00:00:00Z').getTime();
    const end = new Date(term.endDate + 'T00:00:00Z').getTime();
    const dayOffset = (new Date(start).getUTCDay() + 6) % 7;

    return {start, end, firstMonday: start - dayOffset * 864e5};
}

// 数值范围判定照 MVC 的 [Range(decimal, ...)]：Ext 表单把数字提交成字符串，先 Number 再判
function erpInRange(value, min, max) {
    const n = Number(value);

    return Number.isFinite(n) && n >= min && n <= max;
}

// DateOnly 绑定口径：Core 收发 yyyy-MM-dd，缺字段绑成 default(DateOnly) 而不是报缺，
// 格式不合法才是模型绑定失败。返回 null 表示已按 400 应答，调用方直接结束。
function dateOnlyOr400(res, value, field) {
    if (value === null || value === undefined || value === '') return '0001-01-01';
    const text = String(value).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
        fail(res, 400, `The field ${field} is invalid.`);
        return null;
    }
    return text;
}

// ErpDocumentListDto 的取数与投影：按 org 隔离，keyword 命中单号（询价另命中标题），
// Status 空串不参与过滤（Core 的 WhereIF），排序照各服务统一按 CreatedAt 倒序
function erpDocListRows(source, orgId, query, noField, extraKeywordFields, supplierOf) {
    const keyword = erpText(query.keyword);
    const status = erpText(query.status).toUpperCase();
    const fields = [noField].concat(extraKeywordFields || []);

    return source
        .filter((x) => x.orgId === orgId)
        .filter((x) => !keyword || fields.some((field) => String(x[field] || '').includes(keyword)))
        .filter((x) => !status || x.status === status)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .map((x) => {
            // Core 的 ErpDocumentListDto 统一带可空 SupplierId/SupplierName：只有订单（快照列）与
            // 询价下报价（联 erp_supplier）回填，请购 / 询价列表保持 null
            const supplier = supplierOf ? supplierOf(x) : { supplierId: null, supplierName: null };

            return {
                id: x.id, documentNo: x[noField], status: x.status, projectId: x.projectId || null,
                supplierId: supplier.supplierId, supplierName: supplier.supplierName,
                createdAt: x.createdAt, revision: x.revision || 0
            };
        });
}

function erpRequestSourceCandidates(orgId, materialId) {
    const rows = erpPurchaseRequestItems
        .filter((item) => {
            const request = erpPurchaseRequests.find((x) => x.id === item.requestId);

            return request && request.orgId === orgId && request.status === 'APPROVED' &&
                (!materialId || item.materialId === materialId);
        })
        .map((item) => {
            const request = erpPurchaseRequests.find((x) => x.id === item.requestId);

            return {
                requestId: request.id, requestNo: request.requestNo, requestItemId: item.id,
                lineNo: item.lineNo, materialId: item.materialId, materialName: item.materialName,
                uomId: item.uomId, quantity: item.quantity,
                availableQuantity: Number(item.quantity) - Number(item.orderedQty || 0)
            };
        })
        .sort((a, b) => String(b.requestNo).localeCompare(String(a.requestNo)));

    return rows;
}

function erpQuotationSourceCandidates(orgId, materialId, supplierId) {
    const today = erpIsoDate(Date.now());
    const rows = [];

    erpQuotationItems.forEach((item) => {
        const quotation = erpQuotations.find((x) => x.id === item.quotationId);

        if (!quotation || quotation.orgId !== orgId || quotation.status !== 'SUBMITTED') return;
        if (quotation.validUntil && String(quotation.validUntil) < today) return;
        if (supplierId && quotation.supplierId !== supplierId) return;

        const inquiryItem = erpInquiryItems.find((x) => x.id === item.inquiryItemId);

        if (!inquiryItem || (materialId && inquiryItem.materialId !== materialId)) return;

        rows.push({
            quotationId: quotation.id, quotationNo: quotation.quotationNo, quotationItemId: item.id,
            supplierId: quotation.supplierId, currencyId: quotation.currencyId,
            materialId: inquiryItem.materialId, uomId: inquiryItem.uomId, quantity: item.quantity,
            availableQuantity: Number(item.quantity) - Number(item.orderedQty || 0),
            unitPrice: item.unitPrice, taxRate: item.taxRate
        });
    });
    rows.sort((a, b) => String(b.quotationNo).localeCompare(String(a.quotationNo)));
    return rows;
}

// 058_business_system_context.sql:19-25 的域定义，逐字照抄（含 icon 的 iconfont 类名）。
// homeMenuCode 指向的叶子在 extjs 菜单里还没有，正好用来验前端"该域没有首页叶子就退回第一个可用页"的兜底路径。
// icon 一律取 common/iconfont 里真实存在的 glyph：Core 已把全库 22 个不存在的类名换掉（业务系统图标是跨端共用字段，
// 不用 ExtJS 专属的 x-fa fa-*），ExtJS 直接把它当 iconCls 用，不再建前端映射表。
const businessSystems = [
    { code: 'platform', name: '平台管理', icon: 'iconfont icon-fenzhi', description: '账号、组织、权限、配置与平台治理。', homeMenuCode: 'platform.home', sort: 10 },
    { code: 'community', name: '社区运营', icon: 'iconfont icon-xianliaoshequ', description: '内容、社交、媒体、游戏与会员运营。', homeMenuCode: 'community.home', sort: 20 },
    { code: 'mall', name: '会员购', icon: 'iconfont icon-shangcheng', description: '商品、订单、预售、履约与售后。', homeMenuCode: 'mall.home', sort: 30 },
    { code: 'oa', name: 'OA办公', icon: 'iconfont icon-youjian', description: '公告、日程、会议与办公审批。', homeMenuCode: 'oa.home', sort: 40 },
    { code: 'erp', name: 'ERP', icon: 'iconfont icon-zu', description: '企业资源、采购、库存、销售、合同与预算。', homeMenuCode: 'erp.home', sort: 50 },
    { code: 'mes', name: 'MES', icon: 'iconfont icon-renwu', description: '制造执行、工单、设备、质量与生产现场。', homeMenuCode: 'mes.home', sort: 60 },
    { code: 'school', name: '学校管理', icon: 'iconfont icon-shizhong', description: '教务、教师、学生、排课、考试与成绩。', homeMenuCode: 'school.home', sort: 70 }
];

// 058 的回填按 code 前缀判域，桩用同一套规则，避免两边判定漂移
function businessSystemCodeOf(code) {
    if (/^(mall|oa|erp|mes|school)(\.|$)/.test(code)) return code.split('.')[0];
    if (/^(content|video|podcast|social|community|member|game)(\.|$)/.test(code)) return 'community';
    return 'platform';
}

const menus = [
    // 以下 31 条叶子 + 5 条目录逐字段照 Core/sql/seed/026_extjs_resources.sql（名称 / route / component /
    // 图标 / sort / 父子），桩不再自造第二套身份；只有 demo.* 与 erp.* 是桩专属，见数组末尾两段说明。
    menu('m-sys', null, 'system', '系统管理', 'sys', null, 'x-fa fa-cog', 10),
    menu('m-user', 'm-sys', 'system.user', '用户管理', 'sys/user', 'sys/User', 'x-fa fa-user', 10),
    menu('m-role', 'm-sys', 'system.role', '角色管理', 'sys/role', 'sys/Role', 'x-fa fa-users', 20),
    menu('m-menu', 'm-sys', 'system.menu', '菜单管理', 'sys/menu', 'dyn:SysMenu', 'x-fa fa-bars', 30),
    menu('m-org', 'm-sys', 'system.org', '组织管理', 'sys/org', 'sys/Org', 'x-fa fa-sitemap', 40),
    menu('m-dept', 'm-sys', 'system.department', '部门管理', 'sys/department', 'sys/Department', 'x-fa fa-sitemap', 50),
    menu('m-emp', 'm-sys', 'system.employee', '员工管理', 'sys/employee', 'sys/Employee', 'x-fa fa-id-badge', 60),
    menu('m-dict', 'm-sys', 'system.dict', '字典管理', 'sys/dict', 'sys/Dict', 'x-fa fa-book', 70),
    menu('m-i18n', 'm-sys', 'system.i18n', '多语言资源', 'sys/i18n', 'sys/I18n', 'x-fa fa-language', 80),
    menu('m-cfg', 'm-sys', 'system.config', '系统配置', 'sys/config', 'sys/Config', 'x-fa fa-sliders-h', 90),
    menu('m-apiaction', 'm-sys', 'system.api-action', '接口权限项', 'sys/api-action', 'sys/ApiAction', 'x-fa fa-key', 100),
    menu('m-notification', 'm-sys', 'system.notification', '系统通知', 'sys/notification', 'sys/Notification', 'x-fa fa-bell', 110),
    menu('m-job', 'm-sys', 'system.job', '任务调度', 'sys/job', 'sys/Job', 'x-fa fa-clock', 120),
    menu('m-storage', 'm-sys', 'system.storage', '存储管理', 'sys/storage', 'sys/Storage', 'x-fa fa-hdd', 130),
    // 210600 §2：security 只做目录，日志/黑名单是三个独立叶子，不合成一张 Tab 页
    menu('m-security', 'm-sys', 'system.security', '安全与日志', 'sys/security', null, 'x-fa fa-shield-alt', 140),
    menu('m-blacklist', 'm-security', 'system.blacklist', '黑名单', 'sys/blacklist', 'sys/Blacklist', 'x-fa fa-ban', 10),
    menu('m-loginlog', 'm-security', 'system.login-log', '登录日志', 'sys/login-log', 'sys/LoginLog', 'x-fa fa-sign-in-alt', 20),
    menu('m-oplog', 'm-security', 'system.operation-log', '操作日志', 'sys/operation-log', 'sys/OperationLog', 'x-fa fa-history', 30),

    menu('m-content', null, 'content', '内容治理', 'content', null, 'x-fa fa-newspaper', 20),
    menu('m-blog', 'm-content', 'content.blog', '博客文章', 'content/blog', 'content/Blog', 'x-fa fa-pen-nib', 10),
    menu('m-blogtag', 'm-content', 'content.blog-tag', '博客标签', 'content/blog-tag', 'content/BlogTag', 'x-fa fa-tags', 20),
    menu('m-forum', 'm-content', 'content.forum', '论坛主题', 'content/forum', 'content/Forum', 'x-fa fa-comments', 30),
    menu('m-forumboard', 'm-content', 'content.forum-board', '版块与版主', 'content/forum-board', 'content/ForumBoard', 'x-fa fa-layer-group', 40),
    menu('m-space', 'm-content', 'content.space', '社区动态', 'content/space', 'content/Space', 'x-fa fa-feather', 50),
    menu('m-social', 'm-content', 'content.social', '好友关系', 'content/social', 'content/Social', 'x-fa fa-user-friends', 60),
    menu('m-chat', 'm-content', 'content.chat', '聊天治理', 'content/chat', 'content/Chat', 'x-fa fa-comment-dots', 70),
    // Core 把 system.report 种在 community 的 content 目录下（026:60），编码前缀判不出这个域，只能显式指定
    menu('m-report', 'm-content', 'system.report', '举报治理', 'sys/report', 'sys/Report', 'x-fa fa-flag', 80, 'community'),

    menu('m-video', null, 'video', '视频治理', 'video', null, 'x-fa fa-video', 30),
    menu('m-videocat', 'm-video', 'video.category', '视频分类', 'video/category', 'video/Category', 'x-fa fa-tags', 10),
    menu('m-videolist', 'm-video', 'video.list', '视频管理', 'video/list', 'video/Video', 'x-fa fa-video', 20),
    menu('m-videocmt', 'm-video', 'video.comment', '评论管理', 'video/comment', 'video/Comment', 'x-fa fa-comments', 30),

    menu('m-podcast', null, 'podcast', '播客治理', 'podcast', null, 'x-fa fa-podcast', 40),
    menu('m-podcat', 'm-podcast', 'podcast.category', '播客分类', 'podcast/category', 'podcast/Category', 'x-fa fa-tags', 10),
    menu('m-podlist', 'm-podcast', 'podcast.list', '播客管理', 'podcast/list', 'podcast/Podcast', 'x-fa fa-podcast', 20),

    menu('m-member', null, 'member', '会员运营', 'member', null, 'x-fa fa-id-card', 50),
    menu('m-membermanage', 'm-member', 'member.manage', '会员管理', 'member/manage', 'sys/Member', 'x-fa fa-crown', 10),

    // 桩专属：Core 侧 demo 系列已被 026:129 整批停用，这里留着只为走通 dyn: 与编译页两条分支
    menu('m-demo', null, 'demo', '演示', 'demo', null, 'x-fa fa-flask', 90),
    menu('m-grid', 'm-demo', 'demo.grid', 'Grid 示例', 'demo/grid', 'demo/Grid', 'x-fa fa-table', 10),
    menu('m-dyn', 'm-demo', 'demo.dyn', '动态页示例', 'demo/dyn', 'dyn:Demo', 'x-fa fa-bolt', 20),
    // 桩专属：ERP 域名下的九行，route/component/sort 照抄 066，icon 按 Core/sql/seed/030 的现状分两套
    // （030 只对先放开的五行逐行设了 x-fa，其余仍是 066 那条统一表达式的 iconfont icon-zu）
    // 九行现已全部启用：030 放开五行，Core/sql/seed/032_extjs_erp_menu_enable_second.sql 放开第二批四行
    menu('m-erp-home', null, 'erp.home', 'ERP 基础资料', 'erp/home', null, 'x-fa fa-cubes', 10),
    menu('m-erp-project', 'm-erp-home', 'erp.master.project', '项目', 'erp/master/project', 'erp/master/Project', 'x-fa fa-project-diagram', 10),
    menu('m-erp-supplier', 'm-erp-home', 'erp.master.supplier', '供应商', 'erp/master/supplier', 'erp/master/Supplier', 'x-fa fa-truck', 20),
    menu('m-erp-customer', 'm-erp-home', 'erp.master.customer', '客户', 'erp/master/customer', 'erp/master/Customer', 'x-fa fa-handshake', 30),
    menu('m-erp-uom', 'm-erp-home', 'erp.master.uom', '计量单位', 'erp/master/uom', 'erp/master/Uom', 'iconfont icon-zu', 40),
    menu('m-erp-currency', 'm-erp-home', 'erp.master.currency', '币种', 'erp/master/currency', 'erp/master/Currency', 'iconfont icon-zu', 50),
    menu('m-erp-material-category', 'm-erp-home', 'erp.master.material-category', '物料分类', 'erp/master/material-category', 'erp/master/MaterialCategory', 'iconfont icon-zu', 60),
    menu('m-erp-material', 'm-erp-home', 'erp.master.material', '物料', 'erp/master/material', 'erp/master/Material', 'x-fa fa-boxes', 70),
    menu('m-erp-warehouse', 'm-erp-home', 'erp.master.warehouse', '仓库', 'erp/master/warehouse', 'erp/master/Warehouse', 'iconfont icon-zu', 80),
    // 采购四单：068_erp_purchase_draft.sql 已种下 extjs 域四行（parent 同 erp.home，icon iconfont icon-zu），
    // 但 030 把它们整批停用了；页面已落地，桩这里放开，erp 域菜单树应为 13 行
    menu('m-erp-pur-request', 'm-erp-home', 'erp.purchase.request', '采购请购', 'erp/purchase/request', 'erp/purchase/Request', 'iconfont icon-zu', 100),
    menu('m-erp-pur-inquiry', 'm-erp-home', 'erp.purchase.inquiry', '询价', 'erp/purchase/inquiry', 'erp/purchase/Inquiry', 'iconfont icon-zu', 110),
    menu('m-erp-pur-quotation', 'm-erp-home', 'erp.purchase.quotation', '供应商报价', 'erp/purchase/quotation', 'erp/purchase/Quotation', 'iconfont icon-zu', 120),
    menu('m-erp-pur-order', 'm-erp-home', 'erp.purchase.order', '采购订单', 'erp/purchase/order', 'erp/purchase/Order', 'iconfont icon-zu', 130)
];

// 桩自加：extjs 域 Workflow/OA 菜单行。Core 已落 `seed/034_extjs_workflow_menu.sql`（见 agents交流/20261001-163000），
// 目录 workflow + 三叶 applications/routes/instances 与下方编码逐字一致；permissionCode 用 Core 现有权限码。
menus.push(
    menu('m-wf-root', null, 'workflow', '流程管理', 'workflow', null, 'x-fa fa-sitemap', 10, 'oa'),
    menu('m-wf-app', 'm-wf-root', 'workflow.applications', '流程应用', 'workflow/applications', 'workflow/Applications', 'x-fa fa-diagram-project', 10, 'oa'),
    menu('m-wf-route', 'm-wf-root', 'workflow.routes', '流程路由', 'workflow/routes', 'workflow/Routes', 'x-fa fa-route', 20, 'oa'),
    menu('m-wf-inst', 'm-wf-root', 'workflow.instances', '流程实例', 'workflow/instances', 'workflow/Instances', 'x-fa fa-list-check', 30, 'oa')
);
menus.find((m) => m.id === 'm-wf-app').permissionCode = 'workflow.application.view';
menus.find((m) => m.id === 'm-wf-route').permissionCode = 'workflow.application.edit';
menus.find((m) => m.id === 'm-wf-inst').permissionCode = 'workflow.manage';

// Game 目录（community 业务系统）。已按 Core `20261002-171500` 定稿收口：不新造 game.view/game.save，
// 复用 AdminWeb 既有 `content.game`（页面权限即 content.game），挂现有 `m-content` 目录；Steam 同步单独作高风险动作 content.game.sync（见上方 functionActions）。
menus.push(
    menu('m-game-index', 'm-content', 'content.game', '游戏管理', 'game/index', 'game/Index', 'x-fa fa-gamepad', 90, 'community')
);

// OA 行政三页（business_system=oa）。已按 Core 181000 定稿口径收齐：目录 oa.admin + 叶 oa.notice/oa.request/oa.meeting-room，
// 权限统一复用 oa.manage，普通 CRUD 不拆独立动作（对齐 Core/sql/seed/038_extjs_oa_notice.sql 与 AdminWeb 同一业务页权限口径）。
menus.push(
    menu('m-oa-admin', null, 'oa.admin', '行政管理', 'oa', null, 'x-fa fa-building', 30, 'oa'),
    menu('m-oa-notice', 'm-oa-admin', 'oa.notice', '公告管理', 'oa/notices', 'oa/Notices', 'x-fa fa-bullhorn', 10, 'oa'),
    menu('m-oa-request', 'm-oa-admin', 'oa.request', '行政单据', 'oa/requests', 'oa/Requests', 'x-fa fa-clipboard-list', 20, 'oa'),
    menu('m-oa-room', 'm-oa-admin', 'oa.meeting-room', '会议室', 'oa/rooms', 'oa/Rooms', 'x-fa fa-door-open', 30, 'oa'),
    menu('m-oa-meeting', 'm-oa-admin', 'oa.meeting', '会议管理', 'oa/meetings', 'oa/Meetings', 'x-fa fa-users', 40, 'oa')
);
['m-oa-admin', 'm-oa-notice', 'm-oa-request', 'm-oa-room', 'm-oa-meeting'].forEach((id) => {
    menus.find((m) => m.id === id).permissionCode = 'oa.manage';
});

// ERP 销售订单/发货页（business_system=erp）。权限码对齐 Core 181600 已补齐的 erp.sales.order / erp.sales.delivery；
// 发货过账 erp.sales.delivery.post 作高风险动作绑到发货叶（见上方 functionActions）。调拨页待后续刀再建。
menus.push(
    menu('m-erp-sales-order', 'm-erp-home', 'erp.sales.order', '销售订单', 'erp/sales/order', 'erp/sales/Order', 'iconfont icon-zu', 140),
    menu('m-erp-sales-delivery', 'm-erp-home', 'erp.sales.delivery', '销售发货', 'erp/sales/delivery', 'erp/sales/Delivery', 'iconfont icon-zu', 150)
);

// ERP 仓间调拨页（business_system=erp，归 Core 171500 拟定的 erp.stock 目录）。权限码 erp.stock.transfer，
// 过账作高风险动作 erp.stock.transfer.post 绑该叶（见上方 functionActions）。调拨只有 create/cancel/post。
menus.push(
    menu('m-erp-stock', null, 'erp.stock', '库存管理', 'erp/stock', null, 'x-fa fa-warehouse', 20),
    menu('m-erp-stock-goods-receipt', 'm-erp-stock', 'erp.stock.goods-receipt', '采购收货', 'erp/stock/goods-receipt', 'erp/stock/GoodsReceipt', 'iconfont icon-zu', 5),
    menu('m-erp-stock-receipt', 'm-erp-stock', 'erp.stock.receipt', '采购入库', 'erp/stock/receipt', 'erp/stock/StockReceipt', 'iconfont icon-zu', 6),
    menu('m-erp-stock-transfer', 'm-erp-stock', 'erp.stock.transfer', '仓间调拨', 'erp/stock/transfer', 'erp/stock/Transfer', 'iconfont icon-zu', 10),
    menu('m-erp-stock-inventory', 'm-erp-stock', 'erp.stock.inventory', '库存余额', 'erp/stock/inventory', 'erp/stock/Inventory', 'iconfont icon-zu', 20),
    menu('m-erp-stock-flow', 'm-erp-stock', 'erp.stock.flow', '库存流水', 'erp/stock/flow', 'erp/stock/Flows', 'iconfont icon-zu', 30)
);

// School 学校组织（business_system=school）。Core 060_school_business_menu.sql 已种 extjs：school.org 目录 + school.org.school/campus/department 叶。
// 本页仅落地 school.org.school（component school/org/School）；campus/department 待后续刀。普通 CRUD 复用页面权限（permissionCode=code），无独立高风险动作。
menus.push(
    menu('m-school-org', null, 'school.org', '学校组织', 'school/org', null, 'iconfont icon-zu', 20, 'school'),
    menu('m-school-org-school', 'm-school-org', 'school.org.school', '学校', 'school/org/school', 'school/org/School', 'iconfont icon-zhuye', 10, 'school'),
    menu('m-school-org-campus', 'm-school-org', 'school.org.campus', '校区', 'school/org/campus', 'school/org/Campus', 'iconfont icon-weizhi', 20, 'school'),
    menu('m-school-org-department', 'm-school-org', 'school.org.department', '学院与系部', 'school/org/department', 'school/org/Department', 'iconfont icon-zu', 30, 'school')
);

// School 教务基础 academic 子系统（business_system=school）。Core 060 已种 school.academic 目录 + major/grade/class/term/course/classroom 六叶。
// 已落地 grade / term / major 叶（component school/academic/Grade、Term、Major），其余随后续页再加。页级学校下拉作 schoolScoped 上下文。
menus.push(
    menu('m-school-academic', null, 'school.academic', '教务基础', 'school/academic', null, 'iconfont icon-neirongxiezuo', 30, 'school'),
    menu('m-school-academic-major', 'm-school-academic', 'school.academic.major', '专业', 'school/academic/major', 'school/academic/Major', 'iconfont icon-neirongxiezuo', 10, 'school'),
    menu('m-school-academic-grade', 'm-school-academic', 'school.academic.grade', '年级', 'school/academic/grade', 'school/academic/Grade', 'iconfont icon-paixu', 20, 'school'),
    menu('m-school-academic-class', 'm-school-academic', 'school.academic.class', '行政班', 'school/academic/class', 'school/academic/Class', 'iconfont icon-zu', 30, 'school'),
    menu('m-school-academic-term', 'm-school-academic', 'school.academic.term', '学期', 'school/academic/term', 'school/academic/Term', 'iconfont icon-shizhong', 40, 'school'),
    menu('m-school-academic-course', 'm-school-academic', 'school.academic.course', '课程', 'school/academic/course', 'school/academic/Course', 'iconfont icon-neirongxiezuo', 50, 'school'),
    menu('m-school-academic-classroom', 'm-school-academic', 'school.academic.classroom', '教室', 'school/academic/classroom', 'school/academic/Classroom', 'iconfont icon-weizhi-i', 60, 'school'),
    // 师生档案（Core 060 extjs 行逐字镜像）。student / account-binding 两叶等对应页面落地再补，不预建空入口。
    menu('m-school-people', null, 'school.people', '师生档案', 'school/people', null, 'iconfont icon-yonghurenwu', 40, 'school'),
    menu('m-school-people-teacher', 'm-school-people', 'school.people.teacher', '教师', 'school/people/teacher', 'school/people/Teacher', 'iconfont icon-yonghu', 10, 'school'),
    menu('m-school-people-student', 'm-school-people', 'school.people.student', '学生', 'school/people/student', 'school/people/Student', 'iconfont icon-yonghu1', 20, 'school')
);

// 教学运行（Core 060_school_business_menu.sql 的 extjs 行：school.teaching 目录 sort 50 + 四叶，四叶已全部建页）。
// 课次叶由 064_school_attendance_exam_grade.sql:155 种出（实际课次 → school/teaching/Session，sort 50）；
// 考勤叶 064:156 一并镜像；exam / grade 两叶（064:157-158）等对应页落地再镜像，不预建空入口。
// 注意 026 把 extjs 的 school 域整体 visible=false/enabled=false，036 只放开了 school.student 目录与学籍异动叶，
// 所以真库里这一支仍不出菜单，需要 Core 补一次定向放开。
menus.push(
    menu('m-school-teaching', null, 'school.teaching', '教学运行', 'school/teaching', null, 'iconfont icon-renwu', 50, 'school'),
    menu('m-school-teaching-offering', 'm-school-teaching', 'school.teaching.offering', '开课计划',
        'school/teaching/offering', 'school/teaching/Offering', 'iconfont icon-neirongxiezuo', 10, 'school'),
    menu('m-school-teaching-class', 'm-school-teaching', 'school.teaching.class', '教学班',
        'school/teaching/class', 'school/teaching/TeachingClass', 'iconfont icon-zu', 20, 'school'),
    menu('m-school-teaching-schedule', 'm-school-teaching', 'school.teaching.schedule', '排课',
        'school/teaching/schedule', 'school/teaching/Schedule', 'iconfont icon-shizhong', 30, 'school'),
    menu('m-school-teaching-enrollment', 'm-school-teaching', 'school.teaching.enrollment', '选课',
        'school/teaching/enrollment', 'school/teaching/Enrollment', 'iconfont icon-cc-yes', 40, 'school'),
    menu('m-school-teaching-session', 'm-school-teaching', 'school.teaching.session', '实际课次',
        'school/teaching/session', 'school/teaching/Session', 'iconfont icon-shizhong', 50, 'school'),
    menu('m-school-teaching-attendance', 'm-school-teaching', 'school.teaching.attendance', '考勤',
        'school/teaching/attendance', 'school/teaching/Attendance', 'iconfont icon-cc-yes', 60, 'school')
);

// 学生事务（063 种 extjs school.student 目录；026 曾整域停用 School，036 只把 school.student 目录重新放开）。
// 学籍异动叶由 036 逐字种出：route school/student/academic-changes、**component school/AcademicChange（不在 student 子目录）**、
// icon x-fa fa-arrows-rotate、sort 30、permissionCode 同 code；审核动作 school.student.academic-change.review。
// dormitory / leave 两叶（063/064 已种）等对应页落地再镜像，不预建空入口。
menus.push(
    menu('m-school-student', null, 'school.student', '学生事务', 'school/student', null, 'iconfont icon-yonghu1', 60, 'school'),
    menu('m-school-student-academic-change', 'm-school-student', 'school.student.academic-change', '学籍异动',
        'school/student/academic-changes', 'school/AcademicChange', 'x-fa fa-arrows-rotate', 30, 'school')
);

function menu(id, parentId, code, name, route, component, icon, sort, businessSystemCode) {
    return {
        id, parentId, systemCode: 'extjs', code, name, route, component, icon, sort,
        businessSystemCode: businessSystemCode || businessSystemCodeOf(code),
        permissionCode: code,
        visible: true, enabled: true
    };
}

function menuTree(parentId, businessSystemCode) {
    return menus
        .filter((item) => (item.parentId || null) === (parentId || null))
        .filter((item) => !businessSystemCode || item.businessSystemCode === businessSystemCode)
        .sort((a, b) => a.sort - b.sort)
        .map((item) => ({ ...item, children: menuTree(item.id, businessSystemCode) }));
}

// Core MenuService.GetMyTreeAsync：'*' 直接给全树，否则按 permissionCode 命中叶子再把祖先节点补回来
function permittedTree(codes, businessSystemCode) {
    if (codes.indexOf('*') >= 0) return menuTree(null, businessSystemCode);

    const rows = menus.filter((m) => m.enabled && m.visible && (!businessSystemCode || m.businessSystemCode === businessSystemCode));
    const byId = new Map(rows.map((m) => [m.id, m]));
    const kept = new Set(rows.filter((m) => codes.indexOf(m.permissionCode) >= 0).map((m) => m.id));
    kept.forEach((id) => {
        let currentId = (byId.get(id) || {}).parentId;
        while (currentId) {
            kept.add(currentId);
            currentId = (byId.get(currentId) || {}).parentId;
        }
    });
    return menuTree(null, businessSystemCode).filter((node) => keepNode(node, kept));

    function keepNode(node, keptIds) {
        if (!keptIds.has(node.id)) return false;
        node.children = node.children.filter((child) => keepNode(child, keptIds));
        return true;
    }
}

// Core MenuService.GetPermissionCatalogAsync：按 (业务系统, 权限码) 合并多客户端的同页，代表行取 Sort 最小；
// 功能动作按绑定菜单挂到页面项下，动作码去重后按码升序；目录只读菜单与动作，不读 sys_api_action
function permissionCatalog() {
    const pages = new Map();
    [...menus]
        // Core 方案 A（见 agents交流/20261001-150500 §3）：目录型行（component 为空，如 system / content /
        // erp.home）不进目录——勾它无运行时副作用，只制造"漏配"错觉；页面项严格等于可打开页面
        .filter((m) => m.enabled && m.component)
        .sort((a, b) => a.sort - b.sort)
        .forEach((m) => {
            const code = m.permissionCode || m.code;
            const key = m.businessSystemCode + '|' + code;
            if (!pages.has(key)) {
                pages.set(key, {
                    code, name: m.name, businessSystemCode: m.businessSystemCode,
                    kind: 'page', menuCode: m.code, children: []
                });
            }
        });

    const actionsByPage = new Map();
    functionActions
        .filter((a) => a.enabled)
        .sort((a, b) => a.code.localeCompare(b.code))
        .forEach((a) => {
            // 归属按绑定菜单行的 businessSystemCode 判，不能按编码前缀猜（Core 把 system.report 种在 community 域）
            const menuRow = menus.find((m) => m.code === a.menuCode);
            // 页面在 pages 里按 (业务系统, permissionCode||code) 归并；动作要挂到所属页面同一 key，
            // 否则像 oa.meeting 这类复用 oa.manage 权限码的页，其高风险动作会因 key 不一致被丢弃
            const key = menuRow && menuRow.businessSystemCode + '|' + (menuRow.permissionCode || menuRow.code);
            if (!menuRow || !pages.has(key)) return;
            const list = actionsByPage.get(key) || [];
            if (!list.some((item) => item.code === a.code)) {
                list.push({
                    code: a.code, name: a.name, businessSystemCode: menuRow.businessSystemCode,
                    kind: 'action', menuCode: a.menuCode, children: []
                });
            }
            actionsByPage.set(key, list);
        });

    pages.forEach((page, key) => {
        page.children = actionsByPage.get(key) || [];
    });

    return businessSystems
        .filter((b) => [...pages.values()].some((p) => p.businessSystemCode === b.code))
        .map((b) => ({
            businessSystemCode: b.code,
            businessSystemName: b.name,
            items: [...pages.values()]
                .filter((p) => p.businessSystemCode === b.code)
                .sort((a, b2) => a.code.localeCompare(b2.code))
        }));
}

// 权限码只有一层：菜单码即接口码（Core sql/seed/006 第 32 行的口径），所以桩里从角色 permCodes 取并集
function permCodesOf(user) {
    if (user.account === 'hui') return ['*'];
    return [...new Set(user.roles.flatMap((id) => (roles.find((r) => r.id === id) || { permCodes: [] }).permCodes))];
}

const tickets = new Map();
const tokens = new Map();

// 内部登录可选的组织（prepare 返回、login 与 auth/me 都从这里取声明，避免两处字面量漂移）
const loginOrgs = [
    { employeeId: 'e-1', orgId: 'o-root', orgName: '宁波港东南物流集团', topDeptId: 'd-1', topDeptName: '总部', deptId: 'd-1', deptName: '总部' },
    { employeeId: 'e-2', orgId: 'o-zs', orgName: '舟山港域作业分公司', topDeptId: 'd-2', topDeptName: '舟山作业部', deptId: 'd-2', deptName: '舟山作业部' }
];

function guid() {
    return crypto.randomUUID();
}

// Core 的 HttpApi 层统一返回 ApiResponse 包络（`Core/docs/API基础约定.md`「返回」）：
// 2xx 一律 {success,msg,code:0,data}；原先返回 Task(204) 的写操作在 Core 已经是 200 + data:null。
// 桩只有这一个业务出口，包络集中加在这里，CORS 预检走 sendRaw 不包装。
function send(res, status, body, traceId) {
    if (status === 204) {
        return sendRaw(res, 200, { success: true, msg: 'success', code: 0, data: null }, traceId);
    }
    return sendRaw(res, status, {
        success: true, msg: 'success', code: 0, data: body === undefined ? null : body
    }, traceId);
}

function sendRaw(res, status, body, traceId) {
    const text = body === null || body === undefined ? '' : JSON.stringify(body);
    res.writeHead(status, {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers': 'Authorization,Content-Type,X-Requested-With',
        'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
        // Core 的 CORS 策略已加 WithExposedHeaders("X-Trace-Id")，跨域脚本才读得到；桩不加就测不出真实链路
        'Access-Control-Expose-Headers': 'X-Trace-Id',
        'Content-Type': status === 204 ? 'text/plain' : 'application/json; charset=utf-8',
        'X-Trace-Id': traceId || guid()
    });
    res.end(text);
}

// status→code 的映射照 Core 的 ApiResponseWriter.GetCode；HTTP 状态码仍按真实语义返回，
// 客户端的 401 刷新/403 权限判断继续看 status，code 只用于机器判断
const apiCodeOf = (status) => ({
    400: 1000001, 401: 1100001, 403: 1200001, 404: 1000002,
    409: 1000003, 413: 1000001, 429: 1000004
}[status] || (status >= 500 ? 1900001 : 1000001));

function fail(res, status, msg, traceId) {
    // Core 把 MVC 模型校验的 400 收口成固定 msg（InvalidModelStateResponseFactory），不会回显是哪个字段错。
    // 桩里各分支写的具体文案只打到控制台，返回给客户端的必须与真机一致，否则前端只在桩上验证过详细错误。
    if (status === 400) {
        console.log(`[stub 400] ${msg}`);
        msg = '请求参数错误。';
    }
    return sendRaw(res, status, { success: false, msg, code: apiCodeOf(status), data: null }, traceId);
}

// Core 的 BusinessExceptionEnvelopeFilter 把 UserFriendlyException 收口成统一包络：403 + code 1300001（业务规则未通过）。
// 不复用 fail() 是因为 apiCodeOf(403) 给的是 1200001（无权限），Core 特意让业务失败用另一个码以便机器区分。
function failBiz(res, message) {
    return sendRaw(res, 403, { success: false, msg: message, code: 1300001, data: null });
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

// ERP 列表过滤照 Core 的 WhereIF：keyword 命中编码或名称，enabled 是三态 bool?（空串不参与过滤），
// 排序按各实体的 OrderBy（项目按 projectNo，其余按 code）
function erpFilter(list, query, keywordFields, orderField) {
    const keyword = (query.keyword || '').trim();
    const enabled = query.enabled === undefined || query.enabled === ''
        ? null : (query.enabled === 'true' || query.enabled === '1');

    return list.filter((x) => {
        if (enabled !== null && x.enabled !== enabled) return false;
        if (keyword && !keywordFields.some((field) => String(x[field] || '').includes(keyword))) return false;
        return true;
    }).sort((a, b) => String(a[orderField]).localeCompare(String(b[orderField]), 'en'));
}

// Core 的服务先走 [Required]（MVC 校验，400），再走业务校验（UserFriendlyException → 403），
// 所以必填缺失在桩里仍是 400，其余文案逐字用 Core 的 UserFriendlyException 文本
function erpRequired(body, fields) {
    return fields.every((field) => String(body[field] || '').trim());
}

function erpText(value) {
    return String(value || '').trim();
}

// 列表过滤的小工具：Core 的状态入参是 short?，空串与缺省都不参与过滤
function shortOrNull(value) {
    return value === undefined || value === null || value === '' ? null : Number(value);
}

// 级联删除：Core 删帖子/主题/动态时按外键清掉整片评论
function removeBy(list, key, value) {
    for (let i = list.length - 1; i >= 0; i--) {
        if (list[i][key] === value) list.splice(i, 1);
    }
}

// 楼中楼子树删除：Core 删一条评论会连它下面所有层级的回复一起摘掉
function dropCommentSubtree(list, id) {
    const doomed = new Set([id]);
    let changed = true;

    while (changed) {
        changed = false;
        list.forEach((row) => {
            if (!doomed.has(row.id) && row.parentId && doomed.has(row.parentId)) {
                doomed.add(row.id);
                changed = true;
            }
        });
    }
    for (let i = list.length - 1; i >= 0; i--) {
        if (doomed.has(list[i].id)) list.splice(i, 1);
    }
}

// 版块的父级环检测：Core 不允许把版块挂到自己的子级下面
function isBoardDescendant(candidateParent, boardId) {
    let cursor = forumBoards.find((x) => x.id === candidateParent);
    while (cursor) {
        if (cursor.id === boardId) return true;
        cursor = cursor.parentId ? forumBoards.find((x) => x.id === cursor.parentId) : null;
    }
    return false;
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
    const id = body.id || guid();
    if (body.parentId && body.parentId === id) return 'SELF_PARENT';
    if (body.parentId && isDescendantOrg(id, body.parentId)) return 'MOVE_DESCENDANT';
    // Core 的编码唯一性对新增同样生效（新建时 id 是随机 Guid，任何同码记录都会命中）
    if (orgs.some((o) => o.code === body.code && o.id !== id)) return 'DUP_CODE';
    const patch = {
        parentId: body.parentId || null, code: body.code, name: body.name,
        type: body.type ?? null, sort: body.sort ?? 0, enabled: body.enabled ?? true, remark: body.remark ?? null
    };
    const found = orgs.find((o) => o.id === id);
    if (found) {
        if (!body.id) return null;
        Object.assign(found, patch);
        return found.id;
    }
    const created = { id, ...patch };
    orgs.push(created);
    return created.id;
}

// Core OrgService.IsDescendantAsync：把组织挂到自己的子孙下会形成环
function isDescendantOrg(rootId, candidateId) {
    const map = {};
    orgs.forEach((o) => { map[o.id] = o; });
    let currentId = candidateId;
    const visited = [];
    while (map[currentId] && map[currentId].parentId) {
        if (map[currentId].parentId === rootId) return true;
        if (visited.indexOf(currentId) !== -1) return true;
        visited.push(currentId);
        currentId = map[currentId].parentId;
    }
    return false;
}

// 058 之后 Core 的 save 多了三条校验：业务系统必须存在且启用、父子必须同客户端同业务系统、不能移动成环
function upsertMenu(body) {
    const code = (body.code || '').trim(),
        name = (body.name || '').trim(),
        businessSystemCode = (body.businessSystemCode || 'platform').trim().toLowerCase();

    if (!code || !name) return 'EMPTY';
    if (!businessSystems.some((b) => b.code === businessSystemCode)) return 'BAD_BUSINESS';
    if (body.parentId) {
        const parent = menus.find((m) => m.id === body.parentId);
        if (!parent || parent.systemCode !== (body.systemCode || 'extjs') ||
            parent.businessSystemCode !== businessSystemCode) return 'BAD_PARENT';
        if (body.id && (body.parentId === body.id || isDescendantMenu(body.id, body.parentId))) return 'MOVE_DESCENDANT';
    }
    if (menus.some((m) => m.code === code && m.id !== body.id)) return 'DUP_CODE';

    const patch = {
        parentId: body.parentId || null,
        systemCode: body.systemCode || 'extjs',
        businessSystemCode,
        code,
        // Core 的 NormalizePermissionCode：留空即回落菜单编码
        permissionCode: (body.permissionCode || '').trim() || code,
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

function isDescendantMenu(rootId, candidateId) {
    let cursor = menus.find((m) => m.id === candidateId);
    while (cursor) {
        if (cursor.id === rootId) return true;
        cursor = menus.find((m) => m.id === cursor.parentId);
    }
    return false;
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
    return row.ownerUserId === user.userId ? null : '只能修改自己的个人布局。';
}

function personalLayoutCount(user, scope) {
    return layouts.filter((x) => x.scopeType === 'U' && x.ownerUserId === user.userId && inScope(x, scope)).length;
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
// Core 的 ResolveScopeAsync（GridLayoutService.cs:397）：两个维度都给就直接用，
// 缺任一维度时按 menuCode 反查，只有唯一命中才放行，多义抛 403
function scopeOf(src) {
    const scope = {
        menuCode: src.menuCode,
        gridKey: src.gridKey,
        sceneKey: src.sceneKey || 'DEFAULT',
        systemCode: (src.systemCode || '').trim().toLowerCase(),
        businessSystemCode: (src.businessSystemCode || '').trim().toLowerCase()
    };
    if (scope.systemCode && scope.businessSystemCode) return scope;

    const hits = menus
        .filter((m) => m.code === src.menuCode &&
            (!scope.systemCode || m.systemCode === scope.systemCode) &&
            (!scope.businessSystemCode || m.businessSystemCode === scope.businessSystemCode))
        .map((m) => m.systemCode + '|' + m.businessSystemCode);
    const distinct = [...new Set(hits)];
    if (distinct.length !== 1) {
        scope.ambiguous = true;
        return scope;
    }
    const [systemCode, businessSystemCode] = distinct[0].split('|');
    scope.systemCode = systemCode;
    scope.businessSystemCode = businessSystemCode;
    return scope;
}

const AMBIGUOUS_SCOPE = '当前菜单存在多个客户端或业务系统，请传入 systemCode 和 businessSystemCode。';

// 定位键已升级为五元组，读写都必须带上两个维度，否则不同业务系统的同名菜单会互相串布局
function inScope(row, scope) {
    return row.menuCode === scope.menuCode && row.gridKey === scope.gridKey &&
        row.sceneKey === scope.sceneKey && row.systemCode === scope.systemCode &&
        row.businessSystemCode === scope.businessSystemCode;
}

function upsertDictType(body) {
    const code = (body.code || '').trim(),
        name = (body.name || '').trim();

    if (!code || !name) return 'EMPTY';
    if (dictTypes.some((x) => x.code === code && x.id !== body.id)) return 'DUP_CODE';

    const patch = {
        code, name,
        description: body.description ?? null,
        sort: Number(body.sort || 0),
        enabled: body.enabled !== false
    };
    if (body.id) {
        const found = dictTypes.find((x) => x.id === body.id);
        if (!found) return null;
        Object.assign(found, patch);
        return found.id;
    }
    const created = { id: guid(), ...patch };
    dictTypes.push(created);
    return created.id;
}

function upsertDictItem(body) {
    const key = (body.key || '').trim(),
        value = (body.value || '').trim();

    if (!body.typeId || !key || !value) return 'EMPTY';
    if (!dictTypes.some((x) => x.id === body.typeId)) return 'NO_TYPE';
    if (dictItems.some((x) => x.typeId === body.typeId && x.key === key && x.id !== body.id)) return 'DUP_KEY';

    const patch = {
        typeId: body.typeId, key, value,
        description: body.description ?? null,
        sort: Number(body.sort || 0),
        enabled: body.enabled !== false
    };
    if (body.id) {
        const found = dictItems.find((x) => x.id === body.id);
        if (!found) return null;
        Object.assign(found, patch);
        return found.id;
    }
    const created = { id: guid(), ...patch };
    dictItems.push(created);
    return created.id;
}

// 部门校验照 Core DepartmentService：组织有效、父级同组织、不能自父、不能下沉成自己子孙、组织内编码唯一
function upsertDepartment(body) {
    const code = (body.code || '').trim(),
        name = (body.name || '').trim(),
        parentId = body.parentId || null;

    if (!code || !name) return 'EMPTY';
    const org = orgs.find((x) => x.id === body.orgId);
    if (!org || !org.enabled) return 'NO_ORG';
    // 新建时 body.id 是 null，不先判空会把 null === null 当成"自己当自己父级"
    if (body.id && parentId === body.id) return 'SELF_PARENT';
    if (parentId) {
        const parent = departments.find((x) => x.id === parentId);
        if (!parent || parent.orgId !== body.orgId) return 'BAD_PARENT';
        let cursor = parent;
        while (cursor) {
            if (cursor.id === body.id) return 'CYCLE';
            cursor = departments.find((x) => x.id === cursor.parentId);
        }
    }
    if (departments.some((x) => x.orgId === body.orgId && x.code === code && x.id !== body.id)) return 'DUP_CODE';

    const patch = {
        orgId: body.orgId, parentId, code, name,
        sort: Number(body.sort || 0),
        enabled: body.enabled !== false,
        remark: body.remark ?? null
    };
    if (body.id) {
        const found = departments.find((x) => x.id === body.id);
        if (!found) return null;
        Object.assign(found, patch);
        return found.id;
    }
    const created = { id: guid(), ...patch };
    departments.push(created);
    return created.id;
}

function upsertEmployee(body) {
    const employeeNo = (body.employeeNo || '').trim(),
        name = (body.name || '').trim();

    if (!employeeNo || !name) return 'EMPTY';
    if (!users.some((x) => x.id === body.userId)) return 'NO_USER';
    const org = orgs.find((x) => x.id === body.orgId);
    if (!org || !org.enabled) return 'NO_ORG';
    if (!departments.some((x) => x.id === body.deptId && x.orgId === body.orgId)) return 'NO_DEPT';
    if (employees.some((x) => x.orgId === body.orgId && x.employeeNo === employeeNo && x.id !== body.id)) return 'DUP_NO';
    if (employees.some((x) => x.orgId === body.orgId && x.userId === body.userId && x.id !== body.id)) return 'DUP_USER';

    const dept = departments.find((x) => x.id === body.deptId);
    const patch = {
        userId: body.userId, orgId: body.orgId, deptId: body.deptId,
        orgName: org.name, deptName: dept.name,
        topDeptId: dept.parentId || dept.id, topDeptName: dept.parentId ? (departments.find((x) => x.id === dept.parentId) || dept).name : dept.name,
        employeeNo, name,
        jobTitle: body.jobTitle ?? null, mobile: body.mobile ?? null, email: body.email ?? null,
        state: body.state === 0 ? 0 : 1,
        joinedAt: body.joinedAt ?? null, leftAt: body.leftAt ?? null
    };
    if (body.id) {
        const found = employees.find((x) => x.id === body.id);
        const account = users.find((x) => x.id === body.userId);
        if (!found) return null;
        Object.assign(found, patch, { account: account ? account.account : found.account });
        return found.id;
    }
    const account = users.find((x) => x.id === body.userId);
    const created = { id: guid(), account: account ? account.account : null, ...patch };
    employees.push(created);
    return created.id;
}

function upsertConfig(body) {
    const key = (body.configKey || '').trim();

    if (!key) return 'EMPTY_KEY';
    if (configs.some((x) => x.configKey === key && x.id !== body.id)) return 'DUP_KEY';

    const patch = {
        configKey: key, configValue: body.configValue ?? null,
        groupCode: (body.groupCode || '').trim() || null,
        description: body.description ?? null,
        isPublic: body.isPublic === true,
        enabled: body.enabled !== false
    };
    if (body.id) {
        const found = configs.find((x) => x.id === body.id);
        if (!found) return null;
        Object.assign(found, patch);
        return found.id;
    }
    const created = { id: guid(), ...patch };
    configs.push(created);
    return created.id;
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const query = Object.fromEntries(url.searchParams.entries());

    if (req.method === 'OPTIONS') return sendRaw(res, 204, null);

    if (path === '/internal/auth/prepare' && req.method === 'POST') {
        const body = await readBody(req);
        // hui 是布局管理员；user002 无角色、非管理员，用来验跨用户的布局可见性与越权分支
        const loginAccounts = ['hui', 'user002'];
        if (!loginAccounts.includes(body.account) || body.password !== '123456') return fail(res, 401, '账号或密码不正确');
        const ticket = guid();
        tickets.set(ticket, body.account);
        return send(res, 200, {
            loginTicket: ticket,
            expiresAt: new Date(Date.now() + 5 * 60000).toISOString(),
            organizations: loginOrgs
        });
    }

    if (path === '/internal/auth/login' && req.method === 'POST') {
        const body = await readBody(req);
        const account = tickets.get(body.loginTicket);
        if (!account) return fail(res, 401, '登录票据无效或已过期');
        tickets.delete(body.loginTicket);
        const accessToken = guid();
        const owner = users.find((u) => u.account === account);
        // 列权限以角色为权限组：桩里给 hui 全部启用角色；user002 只给用户管理员，用来验权限反推的业务域收窄
        const memberRoles = account === 'hui' ? roles.filter((r) => r.enabled).map((r) => r.id) : ['r-user-mgr'];
        const refreshToken = guid();
        const org = loginOrgs.find((x) => x.orgId === body.orgId) || loginOrgs[0];
        tokens.set(accessToken, {
            account, userId: owner ? owner.id : guid(), orgId: org.orgId, roles: memberRoles, refreshToken,
            employeeId: org.employeeId, topDeptId: org.topDeptId, deptId: org.deptId
        });
        return send(res, 200, {
            userId: owner ? owner.id : 'u-1', platform: 'internal', employeeId: org.employeeId, orgId: org.orgId,
            topDeptId: org.topDeptId, deptId: org.deptId, tokenType: 'Bearer', accessToken, expiresIn: 3600,
            refreshToken, refreshTokenExpiresAt: new Date(Date.now() + 7 * 864e5).toISOString()
        });
    }

    // Core AuthController.GetMeAsync：Claims 给 id 与 account，name/avatar 查 sys_user_info
    // （AuthService 里是 Nickname ?? Name ?? account，头像为空时客户端自己出默认图形）
    if (path === '/auth/me' && req.method === 'GET') {
        const entry = internalUser(req);
        if (!entry) return fail(res, 401, '未登录或登录凭证无效。');
        const owner = users.find((u) => u.account === entry.account) || {};
        return send(res, 200, {
            userId: entry.userId, account: entry.account,
            name: owner.name || entry.account, avatar: owner.avatar || null,
            platform: 'internal', employeeId: entry.employeeId || null, orgId: entry.orgId || null,
            topDeptId: entry.topDeptId || null, deptId: entry.deptId || null
        });
    }

    // Core 把 sys_user_info.avatar 种成 /api/v1/seed-assets/... 相对路径，Host 侧是静态文件映射
    // （HuiCoreHttpApiHostModule.cs:189）。桩没有 webp 资产，这里回一张同路径的 SVG 测试替身，
    // 只为验证顶栏 <img> 那条分支真的能渲染。
    if (path.startsWith('/seed-assets/')) {
        const initial = (decodeURIComponent(path.split('/').pop()) || '?').charAt(0);
        res.writeHead(200, {
            'Access-Control-Allow-Origin': origin, 'Content-Type': 'image/svg+xml; charset=utf-8'
        });
        return res.end(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">` +
            `<rect width="64" height="64" rx="32" fill="#1784c7"/>` +
            `<text x="32" y="42" font-family="Segoe UI" font-size="30" fill="#fff" text-anchor="middle">${initial}</text></svg>`);
    }

    if (path === '/auth/refresh' && req.method === 'POST') {
        return fail(res, 401, '桩未实现刷新，请重新登录');
    }

    // Core AuthController：logout 是匿名端点，只撤销传入的 refreshToken，恒返回 204
    if (path === '/auth/logout' && req.method === 'POST') {
        const body = await readBody(req);
        const entry = [...tokens.entries()].find(([, v]) => v.refreshToken === body.refreshToken);
        if (entry) tokens.delete(entry[0]);
        return send(res, 204, null);
    }

    // logout-all 需要 Bearer，撤掉该用户全部刷新令牌
    if (path === '/auth/logout-all' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        [...tokens.entries()].forEach(([accessToken, v]) => {
            if (v.account === user.account) tokens.delete(accessToken);
        });
        return send(res, 204, null);
    }

    // Core MenuController.my-permissions：当前用户权限码清单，'*' 表示全部
    if (path === '/admin/system/menus/my-permissions') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        return send(res, 200, permCodesOf(user));
    }
    // Core MenuController.business-systems：全部启用域，不做权限过滤
    if (path === '/admin/system/menus/business-systems') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        return send(res, 200, businessSystems.map((b) => Object.assign({ enabled: true }, b)));
    }
    // my-business-systems：MenuService 用「权限码命中任一菜单」反推可进入的域，'*' 放行全部
    if (path === '/admin/system/menus/my-business-systems') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const codes = permCodesOf(user);
        const allowed = codes.indexOf('*') >= 0
            ? [...new Set(menus.map((m) => m.businessSystemCode))]
            : [...new Set(menus
                .filter((m) => m.enabled && m.visible && codes.indexOf(m.permissionCode) >= 0)
                .map((m) => m.businessSystemCode))];
        return send(res, 200, businessSystems
            .filter((b) => allowed.indexOf(b.code) >= 0)
            .map((b) => Object.assign({}, b)));
    }
    if (path === '/admin/system/menus/my-tree') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        // Core 的 WhereIF：不传 businessSystemCode 就不加过滤，两个域的菜单会混在一棵树里
        const businessSystemCode = (query.businessSystemCode || '').trim().toLowerCase();
        return send(res, 200, permittedTree(permCodesOf(user), businessSystemCode));
    }
    // Core MenuController.permission-catalog：只读目录，权限码 system.role（桩的这层守卫在 admin 段之外，只校验登录态）
    if (path === '/admin/system/menus/permission-catalog') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        return send(res, 200, permissionCatalog());
    }

    // 管理端：System 与 Job、内容治理（Blog/Forum/Space/Social/Chat）、会员、存储台账共用这一层鉴权
    const adminModuleRe = /^\/admin\/(blog|forum|space|social|members|video|podcast|chat|storage|erp)(\/|$)/;
    if (path.startsWith('/admin/system/') || path.startsWith('/admin/jobs') || adminModuleRe.test(path)) {
        if (!internalUser(req)) return fail(res, 401, '未登录或票据失效');

        if (path === '/admin/system/users' && req.method === 'GET') {
            return send(res, 200, page(pagedUsers(query), query));
        }
        if (path === '/admin/system/users/save' && req.method === 'POST') {
            const id = upsertUser(await readBody(req));
            if (!id) return fail(res, 400, '账号与姓名为必填项');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/users/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = users.findIndex((u) => u.id === id);
            if (index < 0) return failBiz(res, '用户不存在');
            users.splice(index, 1);
            return send(res, 204, null);
        }
        if (path === '/admin/system/orgs' && req.method === 'GET') {
            return send(res, 200, orgs);
        }
        // 会话内自服务，Core 的 AdminPermissionMiddleware 固定放行这两条，不校验 system.org，
        // 所以普通内部账号没有组织维护权限也能读自己的组织清单并切换
        if (path === '/admin/system/orgs/mine' && req.method === 'GET') {
            const entry = internalUser(req);
            if (!entry) return fail(res, 401, '未登录或登录凭证无效。');
            return send(res, 200, loginOrgs);
        }
        if (path === '/admin/system/orgs/switch' && req.method === 'POST') {
            const entry = internalUser(req), body = await readBody(req),
                target = loginOrgs.find((x) => x.orgId === body.orgId);

            if (!entry) return fail(res, 401, '未登录或登录凭证无效。');
            // 与 InternalAuthService.SwitchOrganizationAsync 一致：本人员工身份覆盖不到就是这条业务异常
            if (!target) return failBiz(res, '当前账号在该组织下没有可用的员工身份。');

            const accessToken = guid(), refreshToken = guid();
            tokens.set(accessToken, {
                account: entry.account, userId: entry.userId, orgId: target.orgId, roles: entry.roles,
                refreshToken, employeeId: target.employeeId, topDeptId: target.topDeptId, deptId: target.deptId
            });
            // 换组织不改角色，也不撤销旧 Access Token（Core 到过期为止仍有效）
            return send(res, 200, {
                userId: entry.userId, platform: 'internal', employeeId: target.employeeId, orgId: target.orgId,
                topDeptId: target.topDeptId, deptId: target.deptId, tokenType: 'Bearer', accessToken,
                expiresIn: 3600, refreshToken, refreshTokenExpiresAt: new Date(Date.now() + 7 * 864e5).toISOString()
            });
        }
        if (path === '/admin/system/orgs/save' && req.method === 'POST') {
            const id = upsertOrg(await readBody(req));
            if (id === 'SELF_PARENT') return failBiz(res, '组织不能选择自己作为父级。');
            if (id === 'MOVE_DESCENDANT') return failBiz(res, '不能把组织移动到自己的下级组织。');
            if (id === 'DUP_CODE') return failBiz(res, '组织编码已存在。');
            if (!id) return fail(res, 400, '组织编码与名称为必填项');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/orgs/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = orgs.findIndex((o) => o.id === id);
            // Core 还会查 sys_user_org 抛"组织下仍有关联用户"；mock 没有用户-组织关联数据，该分支留给真机
            if (orgs.some((o) => o.parentId === id)) return failBiz(res, '请先删除子组织。');
            if (index >= 0) orgs.splice(index, 1);
            return send(res, 204, null);
        }
        if (path === '/admin/system/menus' && req.method === 'GET') {
            // Core GetListAsync：businessSystemCode 为空时不加过滤，两个域一起回
            const businessSystemCode = (query.businessSystemCode || '').trim().toLowerCase();
            return send(res, 200, menus
                .filter((m) => !businessSystemCode || m.businessSystemCode === businessSystemCode)
                .sort((a, b) => a.sort - b.sort));
        }
        if (path === '/admin/system/menus/save' && req.method === 'POST') {
            const result = upsertMenu(await readBody(req));
            if (result === 'EMPTY') return failBiz(res, '菜单编码和名称不能为空。');
            if (result === 'BAD_BUSINESS') return failBiz(res, '业务系统不存在或已停用。');
            if (result === 'BAD_PARENT') return failBiz(res, '父菜单必须属于同一客户端和业务系统。');
            if (result === 'MOVE_DESCENDANT') return failBiz(res, '不能把菜单移动到自己的下级菜单。');
            if (result === 'DUP_CODE') return failBiz(res, '菜单编码已存在。');
            return send(res, 200, result);
        }
        if (path.startsWith('/admin/system/menus/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = menus.findIndex((m) => m.id === id);
            if (index < 0) return failBiz(res, '菜单不存在');
            if (menus.some((m) => m.parentId === id)) return failBiz(res, '请先删除子菜单。');
            menus.splice(index, 1);
            return send(res, 204, null);
        }
        if (path === '/admin/system/grid-layouts/context' && req.method === 'GET') {
            const user = internalUser(req), scope = scopeOf(query);
            if (!query.menuCode) return fail(res, 400, '菜单编码不能为空。');
            if (scope.ambiguous) return failBiz(res, AMBIGUOUS_SCOPE);

            // 与 Core 同口径：只回本人的个人方案与全部管理员方案，最近改动的排在前
            const mine = layouts.filter((x) => inScope(x, scope) &&
                (x.ownerUserId === user.userId || x.scopeType === 'P'))
                .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
            return send(res, 200, {
                isLayoutAdmin: isLayoutAdmin(user),
                layouts: mine.map((x) => ({
                    gridKey: x.gridKey, sceneKey: x.sceneKey, layoutCode: x.layoutCode,
                    layoutName: x.layoutName, scopeType: x.scopeType, layoutJson: x.layoutJson,
                    ownerUserId: x.ownerUserId, isOwner: x.ownerUserId === user.userId
                })),
                preferreds: preferreds.filter((x) => x.userId === user.userId && inScope(x, scope))
                    .map((x) => ({ gridKey: x.gridKey, sceneKey: x.sceneKey, layoutCode: x.layoutCode })),
                publicDefaults: mine.filter((x) => x.isPublicDefault)
                    .map((x) => ({ gridKey: x.gridKey, sceneKey: x.sceneKey, layoutCode: x.layoutCode })),
                columnPerms: columnPerms.filter((x) => inScope(x, scope) &&
                    (x.roleId === '*' || user.roles.indexOf(x.roleId) !== -1))
                    .map((x) => ({ gridKey: x.gridKey, sceneKey: x.sceneKey, roleId: x.roleId, columnId: x.columnId, canView: x.canView, canEdit: x.canEdit }))
            });
        }
        if (path === '/admin/system/grid-layouts/layouts' && req.method === 'POST') {
            const user = internalUser(req), body = await readBody(req),
                scope = scopeOf(body),
                sceneKey = body.sceneKey || 'DEFAULT',
                scopeType = body.scopeType === 'P' ? 'P' : 'U';

            const invalid = validateLayoutBody(body);
            if (invalid) return fail(res, 400, invalid);
            if (scope.ambiguous) return failBiz(res, AMBIGUOUS_SCOPE);
            if (scopeType === 'P' && !isLayoutAdmin(user)) return failBiz(res, '仅布局管理员可保存管理员方案。');
            if (scopeType === 'U' && personalLayoutCount(user, scope) >= MAX_PERSONAL_LAYOUTS) {
                return failBiz(res, `个人布局方案最多保存 ${MAX_PERSONAL_LAYOUTS} 套，请先删除不需要的方案。`);
            }
            if (layouts.some((x) => inScope(x, scope) && x.layoutName === String(body.layoutName).trim())) {
                return failBiz(res, '同名布局已存在，请换个名称。');
            }

            const row = {
                layoutCode: guid(), menuCode: body.menuCode, gridKey: body.gridKey, sceneKey,
                systemCode: scope.systemCode, businessSystemCode: scope.businessSystemCode,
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

            if (denied) return failBiz(res, denied);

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

            if (denied) return failBiz(res, denied);

            if (body.layoutJson !== undefined) {
                const invalid = validateLayoutJson(body.layoutJson);
                if (invalid) return fail(res, 400, invalid);
                row.layoutJson = body.layoutJson;
            }
            if (typeof body.layoutName === 'string') {
                const name = body.layoutName.trim();
                if (!name) return fail(res, 400, '布局名称不能为空。');
                if (layouts.some((x) => x !== row && inScope(x, scopeOf(row)) && x.layoutName === name)) {
                    return failBiz(res, '同名布局已存在，请换个名称。');
                }
                row.layoutName = name;
            }
            row.updatedAt = new Date().toISOString();
            return send(res, 204, null);
        }
        if (path === '/admin/system/grid-layouts/preferred' && req.method === 'POST') {
            const user = internalUser(req), body = await readBody(req),
                row = findLayout(body.layoutCode);

            if (!row) return failBiz(res, '布局不存在或已被删除。');
            if (row.menuCode !== body.menuCode || row.gridKey !== body.gridKey ||
                row.sceneKey !== (body.sceneKey || 'DEFAULT')) return failBiz(res, '布局与当前表格不匹配。');
            if (row.scopeType === 'U' && row.ownerUserId !== user.userId) {
                return failBiz(res, '不能使用其他用户的个人布局。');
            }

            const found = preferreds.find((x) => x.userId === user.userId && inScope(x, scopeOf(row)));

            if (found) {
                found.layoutCode = row.layoutCode;
            } else {
                preferreds.push({
                    userId: user.userId, menuCode: row.menuCode, gridKey: row.gridKey, sceneKey: row.sceneKey,
                    systemCode: row.systemCode, businessSystemCode: row.businessSystemCode,
                    layoutCode: row.layoutCode
                });
            }
            return send(res, 204, null);
        }
        if (path === '/admin/system/grid-layouts/preferred' && req.method === 'DELETE') {
            const user = internalUser(req), scope = scopeOf(query),
                index = preferreds.findIndex((x) => x.userId === user.userId && inScope(x, scope));

            if (scope.ambiguous) return failBiz(res, AMBIGUOUS_SCOPE);
            // 没有指向时按幂等处理，恢复系统默认不该因为"本来就没设过"而报错
            if (index >= 0) preferreds.splice(index, 1);
            return send(res, 204, null);
        }
        if (path === '/admin/system/grid-layouts/public-default' && req.method === 'POST') {
            const user = internalUser(req), body = await readBody(req),
                row = findLayout(body.layoutCode);

            if (!isLayoutAdmin(user)) return failBiz(res, '仅布局管理员可设置全局默认布局。');
            if (!row) return failBiz(res, '布局不存在或已被删除。');
            if (row.scopeType !== 'P') return failBiz(res, '仅管理员方案可设为全局默认。');

            layouts.forEach((x) => {
                if (inScope(x, scopeOf(row))) x.isPublicDefault = x === row;
            });
            return send(res, 204, null);
        }
        if (path === '/admin/system/grid-layouts/public-default' && req.method === 'DELETE') {
            const user = internalUser(req), scope = scopeOf(query);

            if (!isLayoutAdmin(user)) return failBiz(res, '仅布局管理员可设置全局默认布局。');
            if (scope.ambiguous) return failBiz(res, AMBIGUOUS_SCOPE);
            layouts.forEach((x) => {
                if (inScope(x, scope)) x.isPublicDefault = false;
            });
            return send(res, 204, null);
        }
        // 列权限：以 Core 角色为权限组，'*' 是全局那一层；只存禁止项也能表达，但矩阵整存更简单
        if (path === '/admin/system/grid-layouts/column-perms' && req.method === 'GET') {
            const scope = scopeOf(query);
            if (!scope.menuCode || !scope.gridKey) return fail(res, 400, '菜单编码与表格键不能为空。');
            if (scope.ambiguous) return failBiz(res, AMBIGUOUS_SCOPE);

            return send(res, 200, {
                // Core 只把启用角色交给配置弹窗，"全部"那一层固定排首位
                roles: [ALL_ROLE].concat(roles.filter((r) => r.enabled).map((r) => ({ roleId: r.id, roleName: r.name }))),
                perms: columnPerms.filter((x) => inScope(x, scope))
                    .map((x) => ({ gridKey: x.gridKey, sceneKey: x.sceneKey, roleId: x.roleId, columnId: x.columnId, canView: x.canView, canEdit: x.canEdit }))
            });
        }
        if (path === '/admin/system/grid-layouts/column-perms' && req.method === 'POST') {
            const user = internalUser(req), body = await readBody(req), scope = scopeOf(body);

            if (!isLayoutAdmin(user)) return failBiz(res, '仅布局管理员可维护列权限。');
            if (scope.ambiguous) return failBiz(res, AMBIGUOUS_SCOPE);
            if (!Array.isArray(body.rows) || body.rows.length === 0) return failBiz(res, '列权限内容不能为空。');
            if (body.rows.some((row) => !row.roleId)) return fail(res, 400, '角色不能为空。');
            if (body.rows.some((row) => !row.columnId)) return fail(res, 400, '列标识不能为空。');
            // Core 只认启用角色与保留的 '*'，其余判无效
            if (body.rows.some((row) => row.roleId !== '*' && !roles.some((r) => r.id === row.roleId && r.enabled))) {
                return failBiz(res, '列权限包含无效角色。');
            }

            const byRole = {};
            body.rows.forEach((row) => {
                (byRole[row.roleId] || (byRole[row.roleId] = [])).push(row);
            });
            const empty = Object.keys(byRole).find((roleId) => !byRole[roleId].some((row) => row.canView));
            if (empty) {
                const name = empty === '*' ? '全部' : (roles.find((r) => r.id === empty) || {}).name || empty;
                return failBiz(res, `角色「${name}」没有可查看的列，至少需要保留一个。`);
            }
            //多角色取交集后仍要至少一列共同可见，否则挂多个角色时整表无列
            const roleIds = Object.keys(byRole);
            const common = byRole[roleIds[0]].filter((row) => row.canView).filter((row) => roleIds.every((roleId) =>
                byRole[roleId].some((candidate) => candidate.columnId === row.columnId && candidate.canView)));
            if (common.length === 0) return failBiz(res, '各角色必须共同保留至少一个可查看的列。');

            const stored = body.rows.map((row) => ({
                menuCode: scope.menuCode, gridKey: scope.gridKey, sceneKey: scope.sceneKey,
                systemCode: scope.systemCode, businessSystemCode: scope.businessSystemCode,
                roleId: row.roleId, columnId: row.columnId, canView: row.canView !== false, canEdit: row.canEdit !== false
            }));
            const savedKeys = Object.keys(byRole);
            columnPerms.splice(0, columnPerms.length, ...columnPerms.filter((x) =>
                !(inScope(x, scope) && savedKeys.indexOf(x.roleId) !== -1)));
            columnPerms.push(...stored);
            return send(res, 204, null);
        }
        // ===== 字典：Core DictController（types 与 items 分别保存，删除类型要先清空明细）=====
        if (path === '/admin/system/dicts/types' && req.method === 'GET') {
            return send(res, 200, dictTypes.slice().sort((a, b) => a.sort - b.sort));
        }
        if (path === '/admin/system/dicts/items' && req.method === 'GET') {
            if (!query.typeId) return fail(res, 400, '字典类型不能为空。');
            return send(res, 200, dictItems.filter((x) => x.typeId === query.typeId).sort((a, b) => a.sort - b.sort));
        }
        if (path === '/admin/system/dicts/type/save' && req.method === 'POST') {
            const id = upsertDictType(await readBody(req));
            if (id === 'EMPTY') return fail(res, 400, '字典编码和名称不能为空。');
            if (id === 'DUP_CODE') return failBiz(res, '字典编码已存在。');
            if (!id) return failBiz(res, '字典不存在。');
            return send(res, 200, id);
        }
        if (path === '/admin/system/dicts/item/save' && req.method === 'POST') {
            const id = upsertDictItem(await readBody(req));
            if (id === 'EMPTY') return fail(res, 400, '字典 Key 与值不能为空。');
            if (id === 'NO_TYPE') return fail(res, 400, '字典不存在。');
            if (id === 'DUP_KEY') return failBiz(res, '当前字典中已存在相同 Key。');
            if (!id) return failBiz(res, '字典项不存在。');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/dicts/type/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = dictTypes.findIndex((x) => x.id === id);
            if (index < 0) return failBiz(res, '字典不存在。');
            if (dictItems.some((x) => x.typeId === id)) return failBiz(res, '请先删除字典项。');
            dictTypes.splice(index, 1);
            return send(res, 204, null);
        }
        if (path.startsWith('/admin/system/dicts/item/') && req.method === 'DELETE') {
            const index = dictItems.findIndex((x) => x.id === path.split('/').pop());
            if (index < 0) return failBiz(res, '字典项不存在。');
            dictItems.splice(index, 1);
            return send(res, 204, null);
        }

        // ===== 部门：Core DepartmentController，只给扁平列表，树由前端组装 =====
        if (path === '/admin/system/departments' && req.method === 'GET') {
            const list = departments.filter((x) => !query.orgId || x.orgId === query.orgId);
            return send(res, 200, list.slice().sort((a, b) => a.sort - b.sort));
        }
        if (path === '/admin/system/departments/save' && req.method === 'POST') {
            const id = upsertDepartment(await readBody(req));
            if (id === 'EMPTY') return fail(res, 400, '部门编码和名称不能为空。');
            if (id === 'NO_ORG') return failBiz(res, '组织不存在或已禁用。');
            if (id === 'SELF_PARENT') return failBiz(res, '部门不能选择自己作为父级。');
            if (id === 'BAD_PARENT') return failBiz(res, '父部门必须属于同一组织。');
            if (id === 'CYCLE') return failBiz(res, '不能把部门移动到自己的下级部门。');
            if (id === 'DUP_CODE') return failBiz(res, '当前组织下部门编码已存在。');
            if (!id) return failBiz(res, '当前部门不存在或不属于所选组织。');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/departments/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = departments.findIndex((x) => x.id === id);
            if (index < 0) return failBiz(res, '当前部门不存在或不属于所选组织。');
            if (departments.some((x) => x.parentId === id)) return failBiz(res, '请先删除子部门。');
            if (employees.some((x) => x.deptId === id)) return failBiz(res, '部门下仍有员工，不能删除。');
            departments.splice(index, 1);
            return send(res, 204, null);
        }

        // ===== 员工：Core EmployeeController，服务端分页 =====
        if (path === '/admin/system/employees' && req.method === 'GET') {
            const keyword = (query.keyword || '').trim();
            const filtered = employees.filter((x) => {
                if (query.orgId && x.orgId !== query.orgId) return false;
                if (query.deptId && x.deptId !== query.deptId) return false;
                if (query.state !== undefined && query.state !== '' && Number(query.state) !== x.state) return false;
                if (keyword && !`${x.employeeNo}${x.name}${x.account || ''}${x.jobTitle || ''}`.includes(keyword)) return false;
                return true;
            });
            return send(res, 200, page(filtered, query));
        }
        if (path === '/admin/system/employees/save' && req.method === 'POST') {
            const id = upsertEmployee(await readBody(req));
            if (id === 'EMPTY') return fail(res, 400, '员工工号与姓名不能为空。');
            if (id === 'NO_USER') return failBiz(res, '用户不存在或已禁用。');
            if (id === 'NO_ORG') return failBiz(res, '组织不存在或已禁用。');
            if (id === 'NO_DEPT') return failBiz(res, '当前部门不存在或不属于所选组织。');
            if (id === 'DUP_NO') return failBiz(res, '当前组织下员工工号已存在。');
            if (id === 'DUP_USER') return failBiz(res, '该用户在当前组织下已存在员工身份。');
            if (!id) return failBiz(res, '员工不存在。');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/employees/') && req.method === 'DELETE') {
            const index = employees.findIndex((x) => x.id === path.split('/').pop());
            if (index < 0) return failBiz(res, '员工不存在。');
            employees.splice(index, 1);
            return send(res, 204, null);
        }

        // ===== 系统配置：Core ConfigController，按分组过滤，整表返回无分页 =====
        if (path === '/admin/system/configs' && req.method === 'GET') {
            const list = configs.filter((x) => !query.groupCode || x.groupCode === query.groupCode);
            return send(res, 200, list.slice().sort((a, b) => (a.groupCode || '').localeCompare(b.groupCode || '') || a.configKey.localeCompare(b.configKey)));
        }
        if (path === '/admin/system/configs/save' && req.method === 'POST') {
            const id = upsertConfig(await readBody(req));
            if (id === 'EMPTY_KEY') return failBiz(res, '配置 Key 不能为空。');
            if (id === 'DUP_KEY') return failBiz(res, '配置 Key 已存在。');
            if (!id) return failBiz(res, '配置不存在。');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/configs/') && req.method === 'DELETE') {
            const index = configs.findIndex((x) => x.id === path.split('/').pop());
            if (index < 0) return failBiz(res, '配置不存在。');
            configs.splice(index, 1);
            return send(res, 204, null);
        }

        // ===== 登录日志：Core LoginLogController，只读分页 =====
        if (path === '/admin/system/login-logs' && req.method === 'GET') {
            const filtered = loginLogs.filter((x) => {
                if (query.account && !x.account.includes(query.account.trim())) return false;
                if (query.platform && x.platform !== query.platform) return false;
                if (query.success !== undefined && query.success !== '' && String(x.success) !== query.success) return false;
                if (query.startAt && x.createdAt < query.startAt) return false;
                if (query.endAt && x.createdAt > query.endAt) return false;
                return true;
            });
            return send(res, 200, page(filtered, query));
        }

        // ===== 操作日志：Core OperationLogController，只读分页 =====
        if (path === '/admin/system/operation-logs' && req.method === 'GET') {
            const keyword = (query.keyword || '').trim();
            const filtered = operationLogs.filter((x) => {
                if (query.orgId && x.orgId !== query.orgId) return false;
                if (query.method && x.method !== query.method) return false;
                if (query.success !== undefined && query.success !== '' && String(x.success) !== query.success) return false;
                if (keyword && !`${x.path}${x.ip}${x.traceId}`.includes(keyword)) return false;
                if (query.startAt && x.createdAt < query.startAt) return false;
                if (query.endAt && x.createdAt > query.endAt) return false;
                return true;
            });
            return send(res, 200, page(filtered, query));
        }

        // ===== 黑名单：Core BlacklistController，分页 + save + 删除 =====
        if (path === '/admin/system/blacklist' && req.method === 'GET') {
            const filtered = blacklists.filter((x) => {
                if (query.type && x.type !== query.type) return false;
                if (query.enabled !== undefined && query.enabled !== '' && String(x.enabled) !== query.enabled) return false;
                return true;
            });
            return send(res, 200, page(filtered, query));
        }
        if (path === '/admin/system/blacklist/save' && req.method === 'POST') {
            const body = await readBody(req),
                type = (body.type || '').trim(),
                value = (body.value || '').trim() || null;

            if (!['user', 'ip', 'device'].includes(type)) return failBiz(res, '不支持的黑名单类型。');
            if (type === 'user' && !users.some((u) => u.id === body.userId)) return failBiz(res, '用户不存在。');
            if (type !== 'user' && !value) return failBiz(res, '黑名单值不能为空。');
            const duplicate = blacklists.some((x) => x.id !== body.id && x.type === type
                && (type === 'user' ? x.userId === body.userId : x.value === value));
            if (duplicate) return failBiz(res, '相同黑名单记录已存在。');

            if (body.id) {
                const found = blacklists.find((x) => x.id === body.id);
                if (!found) return failBiz(res, '黑名单记录不存在。');
                Object.assign(found, {
                    type, userId: type === 'user' ? body.userId : null, value: type === 'user' ? null : value,
                    reason: (body.reason || '').trim() || null, expiresAt: body.expiresAt || null, enabled: body.enabled !== false
                });
                return send(res, 200, found.id);
            }
            const created = {
                id: guid(), type, userId: type === 'user' ? body.userId : null, value: type === 'user' ? null : value,
                reason: (body.reason || '').trim() || null, expiresAt: body.expiresAt || null,
                enabled: body.enabled !== false, createdAt: new Date().toISOString()
            };
            blacklists.unshift(created);
            return send(res, 200, created.id);
        }
        if (path.startsWith('/admin/system/blacklist/') && req.method === 'DELETE') {
            const index = blacklists.findIndex((x) => x.id === path.split('/').pop());
            if (index < 0) return failBiz(res, '黑名单记录不存在。');
            blacklists.splice(index, 1);
            return send(res, 204, null);
        }

        // ===== 接口权限项：Core ApiActionController，结构只读，只能改标注 =====
        if (path === '/admin/system/api-actions/save' && req.method === 'POST') {
            const body = await readBody(req),
                found = apiActions.find((x) => x.id === body.id);
            if (!found) return failBiz(res, '接口动作不存在，请重新同步接口。');
            Object.assign(found, {
                name: (body.name || '').trim() || found.name,
                permissionCode: (body.permissionCode || '').trim() || null,
                enabled: body.enabled !== false
            });
            return send(res, 204, null);
        }

        // ===== 多语言资源：Core I18nAdminController，分页 + save + 删除 =====
        if (path === '/admin/system/i18n' && req.method === 'GET') {
            const keyword = (query.keyword || '').trim().toLowerCase();
            const filtered = i18nResources.filter((x) => {
                if (query.systemCode && x.systemCode !== query.systemCode) return false;
                if (query.language && x.language !== query.language) return false;
                if (keyword && !`${x.resourceKey}${x.value}`.toLowerCase().includes(keyword)) return false;
                return true;
            });
            return send(res, 200, page(filtered, query));
        }
        if (path === '/admin/system/i18n/save' && req.method === 'POST') {
            const body = await readBody(req),
                resourceKey = (body.resourceKey || '').trim(),
                value = (body.value || '').trim();

            if (!resourceKey || !value) return failBiz(res, '资源 Key 和文本不能为空。');
            if (!body.systemCode) return failBiz(res, 'systemCode 不能为空。');
            if (!body.language) return failBiz(res, 'language 不能为空。');
            if (i18nResources.some((x) => x.id !== body.id && x.systemCode === body.systemCode
                && x.language === body.language && x.resourceKey === resourceKey)) {
                return failBiz(res, '相同系统、语言和 Key 的资源已存在。');
            }
            if (body.id) {
                const found = i18nResources.find((x) => x.id === body.id);
                if (!found) return failBiz(res, '资源不存在。');
                Object.assign(found, {
                    systemCode: body.systemCode, resourceKey, language: body.language, value,
                    updatedAt: new Date().toISOString()
                });
                return send(res, 200, found.id);
            }
            const created = {
                id: guid(), systemCode: body.systemCode, resourceKey, language: body.language, value,
                updatedAt: new Date().toISOString()
            };
            i18nResources.unshift(created);
            return send(res, 200, created.id);
        }
        if (path.startsWith('/admin/system/i18n/') && req.method === 'DELETE') {
            const index = i18nResources.findIndex((x) => x.id === path.split('/').pop());
            if (index < 0) return failBiz(res, '资源不存在。');
            i18nResources.splice(index, 1);
            return send(res, 204, null);
        }

        // ===== 定时任务：Core JobAdminController（路由在 admin/jobs，不在 admin/system 下）=====
        if (path === '/admin/jobs/logs' && req.method === 'GET') {
            const filtered = jobLogs.filter((x) => {
                if (query.jobId && x.jobId !== query.jobId) return false;
                if (query.success !== undefined && query.success !== '' && String(x.success) !== query.success) return false;
                return true;
            });
            return send(res, 200, page(filtered, query));
        }
        if (path === '/admin/jobs' && req.method === 'GET') {
            const keyword = (query.keyword || '').trim().toLowerCase();
            const filtered = jobs.filter((x) => {
                if (query.enabled !== undefined && query.enabled !== '' && String(x.enabled) !== query.enabled) return false;
                if (keyword && !`${x.code}${x.name}${x.jobClass}`.toLowerCase().includes(keyword)) return false;
                return true;
            });
            return send(res, 200, page(filtered, query));
        }
        if (path === '/admin/jobs/save' && req.method === 'POST') {
            const body = await readBody(req),
                code = (body.code || '').trim(),
                name = (body.name || '').trim(),
                jobClass = (body.jobClass || '').trim();

            if (!code || !name || !jobClass) return failBiz(res, '任务编码、名称、运行类不能为空。');
            if (!isCronValid(body.cron)) return failBiz(res, 'Cron 表达式无效。');
            if (!jobClasses.includes(jobClass)) return failBiz(res, '运行类不存在或未继承 ScheduledJobBase。');
            if (jobs.some((x) => x.code === code && x.id !== body.id)) return failBiz(res, '任务编码已存在。');

            if (body.id) {
                const found = jobs.find((x) => x.id === body.id);
                if (!found) return failBiz(res, '任务不存在。');
                Object.assign(found, {
                    code, name, jobClass, cron: (body.cron || '').trim(),
                    args: (body.args || '').trim() || null, enabled: body.enabled !== false
                });
                return send(res, 200, found.id);
            }
            const created = {
                id: guid(), code, name, jobClass, cron: (body.cron || '').trim(),
                args: (body.args || '').trim() || null, enabled: body.enabled !== false,
                lastRunAt: null, nextRunAt: null
            };
            jobs.push(created);
            return send(res, 200, created.id);
        }
        if (/^\/admin\/jobs\/[^/]+\/run$/.test(path) && req.method === 'POST') {
            const id = path.split('/')[3],
                job = jobs.find((x) => x.id === id);
            if (!job) return failBiz(res, '任务不存在。');
            if (!job.enabled) return fail(res, 400, '任务已停用，不能立即执行。');
            const now = new Date();
            job.lastRunAt = now.toISOString();
            jobLogs.unshift({
                id: guid(), jobId: job.id, fireId: `fire-manual-${Date.now() % 100000}`,
                startedAt: now.toISOString(), finishedAt: new Date(now.getTime() + 620).toISOString(),
                durationMs: 620, success: true, message: '手动触发完成。'
            });
            return send(res, 204, null);
        }
        if (path.startsWith('/admin/jobs/') && req.method === 'DELETE') {
            const index = jobs.findIndex((x) => x.id === path.split('/').pop());
            if (index < 0) return failBiz(res, '任务不存在。');
            jobs.splice(index, 1);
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
            if (id === 'DUP_CODE') return failBiz(res, '角色编码已存在。');
            if (!id) return fail(res, 400, '角色编码与名称为必填项');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/roles/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = roles.findIndex((r) => r.id === id);
            // Core 查 sys_user_role 后抛 403；mock 没有用户-角色关联数据，该分支只能等真机
            if (index >= 0) roles.splice(index, 1);
            return send(res, 204, null);
        }
        if (path === '/admin/system/api-actions' && req.method === 'GET') {
            return send(res, 200, apiActions);
        }

        // ===== 举报治理：列表按 createdAt 倒序；处理只能落 1/2，且只改待处理行 =====
        if (path === '/admin/system/reports' && req.method === 'GET') {
            const status = shortOrNull(query.status);
            const list = reports
                .filter((x) => (!query.targetType || x.targetType === String(query.targetType).toLowerCase()) &&
                    (status === null || x.status === status) &&
                    (!query.reporterUserId || x.reporterUserId === query.reporterUserId))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            return send(res, 200, page(list, query));
        }
        if (path.startsWith('/admin/system/reports/') && req.method === 'PUT') {
            const user = internalUser(req), parts = path.split('/'), body = await readBody(req),
                row = reports.find((x) => x.id === parts[4]);

            // HandleReportInput 上有 [Range]，越界先被 ABP 参数校验拦成 400；service 里的同名文案走 403
            if (body.status !== 1 && body.status !== 2) return failBiz(res, '不支持的举报处理状态。');
            if (!row || row.status !== 0) return failBiz(res, '举报不存在或已处理。');
            row.status = body.status;
            row.result = body.result && String(body.result).trim() ? String(body.result).trim() : null;
            row.handledBy = user.userId;
            row.handledAt = new Date().toISOString();
            return send(res, 204, null);
        }

        // ===== 系统通知：管理端只有分页查询与群发，标记已读/删除只在用户端 =====
        if (path === '/admin/system/notifications' && req.method === 'GET') {
            const keyword = (query.keyword || '').trim();
            const list = notifications.concat(notificationBroadcasts)
                .filter((x) => (!query.userId || x.userId === query.userId || x.isBroadcast) &&
                    (!query.from || x.createdAt >= new Date(query.from).toISOString()) &&
                    (!query.to || x.createdAt <= new Date(query.to).toISOString()) &&
                    (!keyword || x.title.includes(keyword) || (x.content || '').includes(keyword) ||
                        (x.userName || '').includes(keyword)))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            return send(res, 200, page(list, query));
        }
        if (path === '/admin/system/notifications' && req.method === 'POST') {
            const body = await readBody(req), title = String(body.title || '').trim(),
                content = body.content && String(body.content).trim() ? String(body.content).trim() : null;
            // Title 上是 [Required][StringLength(200)]，命中参数校验而不是业务异常，所以是 400
            if (!title) return fail(res, 400, 'The Title field is required.');
            if (title.length > 200) return fail(res, 400, 'The field Title must be a string with a maximum length of 200.');
            if (content && content.length > 500) return fail(res, 400, 'The field Content must be a string with a maximum length of 500.');

            // 指定用户仍是一人一行；全员发送只新增一个广播主体，返回值仍是当前启用用户数。
            const targets = body.userId
                ? users.filter((u) => u.id === body.userId && u.state === 1)
                : users.filter((u) => u.state === 1);
            const now = new Date().toISOString();
            if (body.userId) {
                targets.forEach((u) => notifications.unshift({
                    id: guid(), userId: u.id, userName: userNameOf(u.id), isBroadcast: false, title, content,
                    isRead: false, readAt: null, createdAt: now
                }));
            } else if (targets.length) {
                notificationBroadcasts.unshift({
                    id: guid(), userId: null, userName: '全体广播', isBroadcast: true, title, content,
                    isRead: false, readAt: null, createdAt: now
                });
            }
            return send(res, 200, targets.length);
        }

        // ===== 会员治理：列表按 user.CreatedAt 倒序；isSuper 与 level 是查询后按到期时间算出来的 =====
        if (path === '/admin/members' && req.method === 'GET') {
            const keyword = (query.keyword || '').trim(), nowIso = new Date().toISOString();
            const list = members
                .filter((m) => {
                    if (keyword && !(m.account.includes(keyword) || m.userId.includes(keyword) ||
                        (m.nickname || '').includes(keyword))) return false;
                    const superAlive = m.level === 'super' && (!m.superExpiresAt || m.superExpiresAt > nowIso);
                    if (query.level === 'super') return superAlive;
                    if (query.level === 'normal') return !superAlive;
                    return true;
                })
                .map((m) => {
                    const superAlive = m.level === 'super' && (!m.superExpiresAt || m.superExpiresAt > nowIso);
                    return Object.assign({}, m, {
                        isSuper: superAlive,
                        level: superAlive ? 'super' : 'normal'
                    });
                });
            return send(res, 200, page(list, query));
        }
        if (path === '/admin/members/super' && req.method === 'PUT') {
            const body = await readBody(req), row = members.find((m) => m.userId === body.userId);
            if (!row) return failBiz(res, '用户不存在。');
            if (body.expiresAt && new Date(body.expiresAt).getTime() <= Date.now()) {
                return failBiz(res, '超级会员到期时间必须晚于当前时间。');
            }
            row.level = 'super';
            row.superExpiresAt = body.expiresAt || null;
            // SetSuperAsync 返回 Task，所以是 200 空 body
            return send(res, 200, null);
        }
        if (path.startsWith('/admin/members/super/') && req.method === 'DELETE') {
            const row = members.find((m) => m.userId === path.split('/').pop());
            if (row) {
                row.level = 'normal';
                row.superExpiresAt = null;
            }
            return send(res, 200, null);
        }
        if (/^\/admin\/members\/[^/]+\/account\/adjust$/.test(path) && req.method === 'POST') {
            const body = await readBody(req), row = members.find((m) => m.userId === path.split('/')[3]);
            const amount = Number(body.amount);
            if (!row) return failBiz(res, '用户不存在。');
            if (body.assetType !== 'BALANCE' && body.assetType !== 'POINTS') return failBiz(res, '资产类型无效。');
            if (!amount) return failBiz(res, '调整金额不能为 0。');
            if (body.assetType === 'POINTS' && !Number.isInteger(amount)) return failBiz(res, '积分调整必须为整数。');
            if (body.assetType === 'BALANCE') {
                if (amount < 0 && row.balance + amount < 0) return failBiz(res, '账户余额不足。');
                row.balance = Number((row.balance + amount).toFixed(2));
            } else {
                if (amount < 0 && row.points + amount < 0) return failBiz(res, '账户积分不足。');
                row.points += amount;
            }
            return send(res, 200, null);
        }
        if (/^\/admin\/members\/[^/]+\/growth\/adjust$/.test(path) && req.method === 'POST') {
            const body = await readBody(req), delta = Number(body.deltaExperience),
                row = members.find((m) => m.userId === path.split('/')[3]);
            // Core 先判 delta 再判用户，顺序照抄
            if (!delta) return failBiz(res, '经验值调整不能为 0。');
            if (!row) return failBiz(res, '用户不存在。');
            if (row.experience + delta < 0) return failBiz(res, '经验值不足。');
            row.experience += delta;
            row.growthLevel = Math.max(1, Math.trunc(row.experience / 100) + 1);
            return send(res, 200, null);
        }

        // ===== Blog 管理端：keyword 命中 Title/Summary；评论与标签是裸数组（服务端无分页）=====
        if (path === '/admin/blog/posts' && req.method === 'GET') {
            const status = shortOrNull(query.status);
            const list = blogPosts
                .filter((x) => (!query.keyword || x.title.includes(query.keyword) ||
                    (x.summary || '').includes(query.keyword)) &&
                    (!query.authorId || x.authorId === query.authorId) &&
                    (status === null || x.status === status))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            return send(res, 200, page(list, query));
        }
        if (/^\/admin\/blog\/posts\/[^/]+\/status$/.test(path) && req.method === 'PUT') {
            const body = await readBody(req), status = Number(body.status),
                row = blogPosts.find((x) => x.id === path.split('/')[4]);

            if ([0, 1, 2].indexOf(status) === -1) return failBiz(res, '无效的博客状态。');
            if (!row) return failBiz(res, '博客不存在。');
            // Core 首次发布时补 PublishedAt
            if (status === 1 && !row.publishedAt) row.publishedAt = new Date().toISOString();
            row.status = status;
            // Core 这个 action 返回 Task（200 空 body），与删除的 204 不同
            return send(res, 200, null);
        }
        if (path.startsWith('/admin/blog/posts/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            // Core 级联删评论/点赞/收藏/标签关联，且不校验博客是否存在
            removeBy(blogPosts, 'id', id);
            removeBy(blogComments, 'postId', id);
            removeBy(blogPostTags, 'postId', id);
            return send(res, 204, null);
        }
        if (path === '/admin/blog/comments' && req.method === 'GET') {
            return send(res, 200, blogComments.filter((x) => !query.postId || x.postId === query.postId)
                .slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        }
        if (path.startsWith('/admin/blog/comments/') && req.method === 'DELETE') {
            const id = path.split('/').pop(), target = blogComments.find((x) => x.id === id);
            // Core 找不到目标直接 return，仍然 204；删完要回算 CommentCount
            if (target) {
                dropCommentSubtree(blogComments, id);
                const post = blogPosts.find((x) => x.id === target.postId);
                if (post) post.commentCount = blogComments.filter((x) => x.postId === post.id).length;
            }
            return send(res, 204, null);
        }
        if (path === '/admin/blog/tags' && req.method === 'GET') {
            return send(res, 200, blogTags.slice().sort((a, b) => a.sort - b.sort));
        }
        if (path === '/admin/blog/tags/save' && req.method === 'POST') {
            const body = await readBody(req), name = String(body.name || '').trim();
            // Core 用 UserFriendlyException 抛业务校验，ABP 默认映射 403，不是 400
            if (!name) return failBiz(res, '标签名称不能为空。');
            if (blogTags.some((x) => x.name === name && x.id !== body.id)) return failBiz(res, '标签名称已存在。');

            // Core 的口径是 id = input.Id ?? New()，给了不存在的 id 也会按该 id 落一行
            const id = body.id || guid();
            const found = blogTags.find((x) => x.id === id);
            if (found) {
                Object.assign(found, { name, sort: Number(body.sort || 0), enabled: body.enabled !== false });
                return send(res, 200, found.id);
            }
            blogTags.push({ id, name, sort: Number(body.sort || 0), enabled: body.enabled !== false });
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/blog/tags/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            // Core 不校验标签是否存在，只有被引用这一条会失败
            if (blogPostTags.some((x) => x.tagId === id)) return failBiz(res, '标签仍被博客使用，不能删除。');
            removeBy(blogTags, 'id', id);
            return send(res, 204, null);
        }

        // ===== Forum 管理端：一个 PUT 同时承载状态/置顶/加精；主题状态只有 1/2/3 =====
        if (path === '/admin/forum/boards' && req.method === 'GET') {
            return send(res, 200, forumBoards.slice().sort((a, b) => a.sort - b.sort));
        }
        if (path === '/admin/forum/boards/save' && req.method === 'POST') {
            const body = await readBody(req),
                code = String(body.code || '').trim(), name = String(body.name || '').trim();
            if (!code || !name) return failBiz(res, '版块编码和名称不能为空。');
            if (body.id && body.parentId === body.id) return failBiz(res, '不能选择自己作为父版块。');
            if (forumBoards.some((x) => x.code === code && x.id !== body.id)) return failBiz(res, '版块编码已存在。');
            if (body.parentId && !forumBoards.some((x) => x.id === body.parentId)) return failBiz(res, '父版块不存在。');
            if (body.id && body.parentId && isBoardDescendant(body.parentId, body.id)) {
                return failBiz(res, '不能把版块移动到自己的子级下面。');
            }

            const patch = {
                code, name, parentId: body.parentId || null, description: body.description ?? null,
                icon: body.icon ?? null, sort: Number(body.sort || 0), enabled: body.enabled !== false
            };
            // Core 更新走 Updateable，给了不存在的 id 只影响 0 行并把该 id 原样返回，不会新建
            if (body.id) {
                const found = forumBoards.find((x) => x.id === body.id);
                if (found) Object.assign(found, patch);
                return send(res, 200, body.id);
            }
            const row = Object.assign({ id: guid() }, patch);
            forumBoards.push(row);
            return send(res, 200, row.id);
        }
        if (path.startsWith('/admin/forum/boards/') && req.method === 'DELETE' && !path.includes('managers')) {
            const id = path.split('/').pop();
            if (forumBoards.some((x) => x.parentId === id)) return failBiz(res, '请先删除子版块。');
            if (forumTopics.some((x) => x.boardId === id)) return failBiz(res, '版块下已有主题，不能删除。');
            removeBy(forumBoards, 'id', id);
            // Core 删版块时同事务清掉该版块的版主
            removeBy(forumBoardManagers, 'boardId', id);
            return send(res, 204, null);
        }
        if (path === '/admin/forum/board-managers' && req.method === 'GET') {
            return send(res, 200, forumBoardManagers.filter((x) => !query.boardId || x.boardId === query.boardId)
                .slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        }
        if (path === '/admin/forum/board-managers' && req.method === 'POST') {
            const body = await readBody(req);
            if (!forumBoards.some((x) => x.id === body.boardId)) return failBiz(res, '版块不存在。');
            const user = users.find((u) => u.id === body.userId);
            if (!user || user.state !== 1) return failBiz(res, '用户不存在或已禁用。');
            // Core 对已存在的绑定直接 return，重复添加不报错
            if (!forumBoardManagers.some((x) => x.boardId === body.boardId && x.userId === body.userId)) {
                forumBoardManagers.push({
                    boardId: body.boardId, userId: user.id, account: user.account, nickname: user.name,
                    createdAt: new Date().toISOString()
                });
            }
            return send(res, 200, null);
        }
        if (path.startsWith('/admin/forum/board-managers/') && req.method === 'DELETE') {
            const parts = path.split('/'), boardId = parts[4], userId = parts[5];
            const index = forumBoardManagers.findIndex((x) => x.boardId === boardId && x.userId === userId);
            if (index >= 0) forumBoardManagers.splice(index, 1);
            return send(res, 204, null);
        }
        if (path === '/admin/forum/topics' && req.method === 'GET') {
            const status = shortOrNull(query.status);
            const list = forumTopics
                .filter((x) => (!query.boardId || x.boardId === query.boardId) &&
                    (!query.authorId || x.authorId === query.authorId) &&
                    (!query.keyword || x.title.includes(query.keyword)) &&
                    (status === null || x.status === status))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            return send(res, 200, page(list, query));
        }
        if (/^\/admin\/forum\/topics\/[^/]+$/.test(path) && req.method === 'PUT') {
            const body = await readBody(req), row = forumTopics.find((x) => x.id === path.split('/')[4]);

            if ([1, 2, 3].indexOf(Number(body.status)) === -1) return failBiz(res, '主题状态无效。');
            if (row) {
                row.status = Number(body.status);
                row.isTop = body.isTop === true;
                row.isEssence = body.isEssence === true;
            }
            // Core 不校验主题是否存在，Updateable 影响 0 行也返回成功
            // 与 blog 改状态一样是 Task（200 空 body），不是删除的 204
            return send(res, 200, null);
        }
        if (path.startsWith('/admin/forum/topics/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            removeBy(forumTopics, 'id', id);
            removeBy(forumReplies, 'topicId', id);
            return send(res, 204, null);
        }
        if (path === '/admin/forum/replies' && req.method === 'GET') {
            return send(res, 200, forumReplies.filter((x) => !query.topicId || x.topicId === query.topicId)
                .slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        }
        if (path.startsWith('/admin/forum/replies/') && req.method === 'DELETE') {
            const id = path.split('/').pop(), root = forumReplies.find((x) => x.id === id);
            if (root) {
                dropCommentSubtree(forumReplies, id);
                const own = forumReplies.filter((x) => x.topicId === root.topicId)
                    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
                const topic = forumTopics.find((x) => x.id === root.topicId);
                if (topic) {
                    topic.replyCount = own.length;
                    topic.lastReplyAt = own.length ? own[own.length - 1].createdAt : null;
                }
            }
            return send(res, 204, null);
        }

        // ===== 视频治理：Core VideoAdminController，13 个端点；状态是 draft/published/offline 字符串 =====
        if (path === '/admin/video/categories' && req.method === 'GET') {
            // Core 的排序是 Sort 再 Name
            return send(res, 200, videoCategories.slice()
                .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, 'zh-CN')));
        }
        if (path === '/admin/video/categories/save' && req.method === 'POST') {
            const body = await readBody(req), name = String(body.name || '').trim();

            if (!name) return failBiz(res, '视频分类名称不能为空。');
            if (name.length > 80) return failBiz(res, '视频分类名称不能超过 80 个字符。');
            if (videoCategories.some((x) => x.name === name && x.id !== body.id)) return failBiz(res, '视频分类名称已存在。');

            // 更新路径要复现 Core 的 affected==0 → "视频分类不存在。"，所以只在确实命中时才更新
            if (body.id) {
                const row = videoCategories.find((x) => x.id === body.id);
                if (!row) return failBiz(res, '视频分类不存在。');
                Object.assign(row, { name, sort: Number(body.sort || 0), enabled: body.enabled !== false });
                return send(res, 200, row.id);
            }
            const id = guid();
            videoCategories.push({ id, name, sort: Number(body.sort || 0), enabled: body.enabled !== false });
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/video/categories/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            if (videos.some((x) => x.categoryId === id)) return failBiz(res, '视频分类正在使用，不能删除。');
            removeBy(videoCategories, 'id', id);
            return send(res, 204, null);
        }
        if (path === '/admin/video/videos' && req.method === 'GET') {
            const keyword = (query.keyword || '').trim(),
                status = ['draft', 'published', 'offline'].indexOf(String(query.status).toLowerCase()) >= 0
                    ? String(query.status).toLowerCase() : null;
            const list = videos
                .filter((x) => (status === null || x.status === status) &&
                    (!query.categoryId || x.categoryId === query.categoryId) &&
                    (!keyword || x.title.includes(keyword) || userAccountOf(x.authorId).includes(keyword) ||
                        (x.authorName || '').includes(keyword)))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                // CommentCount 在 Core 是子查询，取当前值而不是落库字段
                .map((x) => Object.assign({}, x, {
                    commentCount: videoComments.filter((c) => c.videoId === x.id).length
                }));
            return send(res, 200, page(list, query));
        }
        if (/^\/admin\/video\/videos\/[^/]+\/status$/.test(path) && req.method === 'PUT') {
            const body = await readBody(req),
                status = String(body.status || '').trim().toLowerCase(),
                row = videos.find((x) => x.id === path.split('/')[4]);

            if (['draft', 'published', 'offline'].indexOf(status) === -1) return failBiz(res, '视频状态无效。');
            // Core 走 Updateable 的 affected 行数判断，改不到就是"视频不存在。"，与 blogs 的不校验存在性不同
            if (!row) return failBiz(res, '视频不存在。');
            if (status === 'published' && !row.publishedAt) row.publishedAt = new Date().toISOString();
            row.status = status;
            return send(res, 204, null);
        }
        if (path.startsWith('/admin/video/videos/') && req.method === 'DELETE') {
            const id = path.split('/').pop(), row = videos.find((x) => x.id === id);
            // Core 先判存在再级联删评论/弹幕/点赞/收藏/进度/推荐位；不存在直接 return，仍然 204
            if (row) {
                removeBy(videos, 'id', id);
                videoComments.filter((c) => c.videoId === id).forEach((c) => dropCommentSubtree(videoComments, c.id));
                removeBy(videoDanmaku, 'videoId', id);
            }
            return send(res, 204, null);
        }
        if (path === '/admin/video/comments' && req.method === 'GET') {
            const keyword = (query.keyword || '').trim(),
                hidden = query.status ? (String(query.status).toLowerCase() === 'hidden') : null;
            const list = videoComments
                .filter((x) => (!query.videoId || x.videoId === query.videoId) &&
                    (query.status ? x.hidden === hidden : true) &&
                    (query.onlyTop !== 'true' || x.isTop) &&
                    (!keyword || x.content.includes(keyword) || userAccountOf(x.userId).includes(keyword) ||
                        (userNameOf(x.userId) || '').includes(keyword)))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .map((x) => {
                    const video = videos.find((v) => v.id === x.videoId);
                    return {
                        id: x.id, videoId: x.videoId, videoTitle: video ? video.title : '',
                        authorId: x.userId, authorName: userNameOf(x.userId),
                        authorAvatar: null, content: x.content, likeCount: x.likeCount,
                        replyCount: videoComments.filter((c) => c.parentId === x.id).length,
                        isTop: x.isTop, status: x.hidden ? 'hidden' : 'normal', createdAt: x.createdAt
                    };
                });
            return send(res, 200, page(list, query));
        }
        if (/^\/admin\/video\/comments\/[^/]+\/top$/.test(path) && req.method === 'PUT') {
            const body = await readBody(req), row = videoComments.find((x) => x.id === path.split('/')[4]);
            if (!row) return failBiz(res, '评论不存在。');
            row.isTop = body.isTop === true;
            return send(res, 204, null);
        }
        if (/^\/admin\/video\/comments\/[^/]+\/status$/.test(path) && req.method === 'POST') {
            const body = await readBody(req),
                status = String(body.status || '').trim().toLowerCase(),
                row = videoComments.find((x) => x.id === path.split('/')[4]);

            if (['normal', 'hidden'].indexOf(status) === -1) return failBiz(res, '评论状态无效。');
            if (!row) return failBiz(res, '评论不存在。');
            row.hidden = status === 'hidden';
            return send(res, 204, null);
        }
        if (path.startsWith('/admin/video/comments/') && req.method === 'DELETE') {
            // Core 连子回复一起删（Id==id || ParentId==id），找不到也是 204
            dropCommentSubtree(videoComments, path.split('/').pop());
            return send(res, 204, null);
        }
        if (path === '/admin/video/danmaku' && req.method === 'GET') {
            const keyword = (query.keyword || '').trim(),
                mode = { scroll: 0, top: 1, bottom: 2 }[String(query.mode || '').toLowerCase()],
                enabled = query.enabled === undefined || query.enabled === '' ? null : query.enabled === 'true';
            const list = videoDanmaku
                .filter((x) => (!query.videoId || x.videoId === query.videoId) &&
                    (enabled === null || x.enabled === enabled) &&
                    (mode === undefined || x.mode === mode) &&
                    (!keyword || x.content.includes(keyword) || userAccountOf(x.userId).includes(keyword) ||
                        (userNameOf(x.userId) || '').includes(keyword)))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .map((x) => {
                    const video = videos.find((v) => v.id === x.videoId);
                    return {
                        id: x.id, videoId: x.videoId, videoTitle: video ? video.title : '',
                        authorId: x.userId, authorName: userNameOf(x.userId), content: x.content,
                        time: x.timeSec, color: x.color, mode: ['scroll', 'top', 'bottom'][x.mode],
                        enabled: x.enabled, createdAt: x.createdAt
                    };
                });
            return send(res, 200, page(list, query));
        }
        if (/^\/admin\/video\/danmaku\/[^/]+\/enabled$/.test(path) && req.method === 'PUT') {
            const body = await readBody(req), row = videoDanmaku.find((x) => x.id === path.split('/')[4]);
            if (!row) return failBiz(res, '弹幕不存在。');
            row.enabled = body.enabled === true;
            return send(res, 204, null);
        }
        if (path.startsWith('/admin/video/danmaku/') && req.method === 'DELETE') {
            const id = path.split('/').pop(), row = videoDanmaku.find((x) => x.id === id);
            if (row) {
                removeBy(videoDanmaku, 'id', id);
                const video = videos.find((v) => v.id === row.videoId);
                // Core 用条件更新回退 DanmakuCount（>0 才减），不是重算子查询
                if (video && video.danmakuCount > 0) video.danmakuCount -= 1;
            }
            return send(res, 204, null);
        }

        // ===== 播客治理：Core PodcastAdminController，6 个端点；PlayCount 是分集求和 =====
        if (path === '/admin/podcast/categories' && req.method === 'GET') {
            return send(res, 200, podcastCategories.slice()
                .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, 'zh-CN')));
        }
        if (path === '/admin/podcast/categories/save' && req.method === 'POST') {
            const body = await readBody(req), name = String(body.name || '').trim();

            if (!name) return failBiz(res, '播客分类名称不能为空。');
            if (name.length > 80) return failBiz(res, '播客分类名称不能超过 80 个字符。');
            if (podcastCategories.some((x) => x.name === name && x.id !== body.id)) return failBiz(res, '播客分类名称已存在。');

            if (body.id) {
                const row = podcastCategories.find((x) => x.id === body.id);
                if (!row) return failBiz(res, '播客分类不存在。');
                Object.assign(row, { name, sort: Number(body.sort || 0), enabled: body.enabled !== false });
                return send(res, 200, row.id);
            }
            const id = guid();
            podcastCategories.push({ id, name, sort: Number(body.sort || 0), enabled: body.enabled !== false });
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/podcast/categories/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            if (podcasts.some((x) => x.categoryId === id)) return failBiz(res, '播客分类正在使用，不能删除。');
            removeBy(podcastCategories, 'id', id);
            return send(res, 204, null);
        }
        if (path === '/admin/podcast/podcasts' && req.method === 'GET') {
            const keyword = (query.keyword || '').trim(),
                status = ['draft', 'published', 'offline'].indexOf(String(query.status).toLowerCase()) >= 0
                    ? String(query.status).toLowerCase() : null;
            const list = podcasts
                .filter((x) => (status === null || x.status === status) &&
                    (!query.categoryId || x.categoryId === query.categoryId) &&
                    (!keyword || x.title.includes(keyword) || (x.description || '').includes(keyword) ||
                        userAccountOf(x.authorId).includes(keyword) || (x.authorName || '').includes(keyword)))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .map((x) => Object.assign({}, x, {
                    playCount: podcastEpisodes.filter((e) => e.podcastId === x.id)
                        .reduce((sum, e) => sum + e.playCount, 0)
                }));
            return send(res, 200, page(list, query));
        }
        if (/^\/admin\/podcast\/podcasts\/[^/]+\/status$/.test(path) && req.method === 'PUT') {
            const body = await readBody(req),
                status = String(body.status || '').trim().toLowerCase(),
                row = podcasts.find((x) => x.id === path.split('/')[4]);

            if (['draft', 'published', 'offline'].indexOf(status) === -1) return failBiz(res, '播客状态无效。');
            if (!row) return failBiz(res, '播客不存在。');
            if (status === 'published' && !row.publishedAt) row.publishedAt = new Date().toISOString();
            row.status = status;
            return send(res, 204, null);
        }
        if (path.startsWith('/admin/podcast/podcasts/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            if (podcasts.some((x) => x.id === id)) {
                removeBy(podcasts, 'id', id);
                removeBy(podcastEpisodes, 'podcastId', id);
            }
            return send(res, 204, null);
        }

        // ===== Space 管理端：只有删除，没有状态端点；keyword 命中 Content =====
        if (path === '/admin/space/posts' && req.method === 'GET') {
            const visibility = shortOrNull(query.visibility);
            const list = spacePosts
                .filter((x) => (!query.userId || x.userId === query.userId) &&
                    (!query.keyword || x.content.includes(query.keyword)) &&
                    (visibility === null || x.visibility === visibility))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            return send(res, 200, page(list, query));
        }
        if (path.startsWith('/admin/space/posts/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            // Core 不校验动态是否存在，删不存在的 id 同样 204
            removeBy(spacePosts, 'id', id);
            removeBy(spaceComments, 'postId', id);
            return send(res, 204, null);
        }
        if (path === '/admin/space/comments' && req.method === 'GET') {
            return send(res, 200, spaceComments.filter((x) => !query.postId || x.postId === query.postId)
                .slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        }
        if (path.startsWith('/admin/space/comments/') && req.method === 'DELETE') {
            const id = path.split('/').pop(), target = spaceComments.find((x) => x.id === id);
            if (target) {
                dropCommentSubtree(spaceComments, id);
                const post = spacePosts.find((x) => x.id === target.postId);
                if (post) post.commentCount = spaceComments.filter((x) => x.postId === post.id).length;
            }
            return send(res, 204, null);
        }

        // ===== Social 管理端：两张分页列表都带服务端解析好的姓名，写操作只有解除好友 =====
        if (path === '/admin/social/friends' && req.method === 'GET') {
            return send(res, 200, page(socialFriends
                .filter((x) => !query.userId || x.userId === query.userId)
                .slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)), query));
        }
        if (path === '/admin/social/requests' && req.method === 'GET') {
            const status = shortOrNull(query.status);
            return send(res, 200, page(socialRequests
                .filter((x) => (status === null || x.status === status) &&
                    (!query.userId || x.fromUserId === query.userId || x.toUserId === query.userId))
                .slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)), query));
        }
        if (path === '/admin/social/friends' && req.method === 'DELETE') {
            const { userId, friendId } = query;
            const kept = socialFriends.filter((x) =>
                !((x.userId === userId && x.friendId === friendId) || (x.userId === friendId && x.friendId === userId)));
            socialFriends.splice(0, socialFriends.length, ...kept);
            return send(res, 204, null);
        }

        // ===== Chat 管理端：Core ChatAdminController 四个端点；keyword 只命中 Name，不含 Description
        if (path === '/admin/chat/sessions' && req.method === 'GET') {
            const list = chatSessions
                .filter((x) => (!query.type || x.type === query.type) &&
                    (!query.keyword || (x.name || '').includes(query.keyword)))
                .slice()
                .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt) ||
                    b.createdAt.localeCompare(a.createdAt));
            return send(res, 200, page(list, query));
        }
        // 删消息不回算 MessageCount：Core 的 DeleteMessageAsync 只有一条 Deleteable
        if (path === '/admin/chat/messages' && req.method === 'GET') {
            const list = chatMessages
                .filter((x) => (!query.sessionId || x.sessionId === query.sessionId) &&
                    (!query.senderId || x.senderId === query.senderId))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            return send(res, 200, page(list, query));
        }
        if (path.startsWith('/admin/chat/messages/') && req.method === 'DELETE') {
            removeBy(chatMessages, 'id', path.split('/').pop());
            return send(res, 204, null);
        }
        if (path.startsWith('/admin/chat/sessions/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            // Core 在一个工作单元里级联删消息与成员
            removeBy(chatMessages, 'sessionId', id);
            removeBy(chatMembers, 'sessionId', id);
            removeBy(chatSessions, 'id', id);
            return send(res, 204, null);
        }

        // ===== Storage 管理端：Core StorageAdminController；关联只能按 bizType+bizId 正查，没有按文件反查的端点
        if (path === '/admin/storage/files' && req.method === 'GET') {
            const list = storageFiles
                .filter((x) => (!query.ftpServerCode || x.ftpServerCode === query.ftpServerCode) &&
                    (!query.keyword || x.originalName.includes(query.keyword) || x.storedName.includes(query.keyword)))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            return send(res, 200, page(list, query));
        }
        if (path === '/admin/storage/files/register' && req.method === 'POST') {
            const body = await readBody(req);
            const required = ['originalName', 'storedName', 'ftpServerCode', 'ftpPath'];
            if (required.some((key) => !(body[key] || '').trim())) {
                return failBiz(res, '物理文件信息不完整。');
            }
            const id = guid();
            storageFiles.push({
                id,
                originalName: body.originalName.trim(),
                storedName: body.storedName.trim(),
                extension: (body.extension || '').trim() || null,
                contentType: (body.contentType || '').trim() || null,
                fileSize: Number(body.fileSize) || 0,
                fileHash: (body.fileHash || '').trim() || null,
                ftpServerCode: body.ftpServerCode.trim(),
                ftpPath: body.ftpPath.trim(),
                isPublic: !!body.isPublic,
                // ToDto 的 ContentUrl 是拼出来的，不是库里的列
                contentUrl: `/api/v1/storage/files/${id}/content`,
                createdAt: new Date().toISOString()
            });
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/storage/files/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            // Core 先查 FileRelation 再删，关联存在时是 403；删不存在的 id 同样 204
            if (storageRelations.some((x) => x.fileId === id)) {
                return failBiz(res, '文件仍有关联业务，不能删除物理记录。');
            }
            removeBy(storageFiles, 'id', id);
            return send(res, 204, null);
        }
        if (path === '/admin/storage/relations' && req.method === 'GET') {
            const bizType = (query.bizType || '').trim().toLowerCase();
            const list = storageRelations
                .filter((x) => x.bizType === bizType && x.bizId === query.bizId &&
                    (!query.bizSubId || x.bizSubId === query.bizSubId))
                .sort((a, b) => a.sort - b.sort)
                // File 是 Core 的 join 结果，桩里现拼
                .map((x) => ({ ...x, file: storageFiles.find((f) => f.id === x.fileId) || null }));
            return send(res, 200, list);
        }
        if (path === '/admin/storage/relations/attach' && req.method === 'POST') {
            const body = await readBody(req);
            if (!storageFiles.some((x) => x.id === body.fileId)) {
                return failBiz(res, '物理文件记录不存在。');
            }
            const bizType = (body.bizType || '').trim().toLowerCase();
            if (!bizType) {
                return failBiz(res, 'bizType 不能为空。');
            }
            const existing = storageRelations.find((x) => x.fileId === body.fileId && x.bizType === bizType &&
                x.bizId === body.bizId && (x.bizSubId || null) === (body.bizSubId || null));
            // 幂等：同文件同业务已关联时直接回原关联 id，不产生第二条
            if (existing) return send(res, 200, existing.id);

            const id = guid();
            storageRelations.push({
                id,
                fileId: body.fileId,
                bizType,
                bizId: body.bizId,
                bizSubId: (body.bizSubId || '').trim() || null,
                displayName: (body.displayName || '').trim() || null,
                sort: Number(body.sort) || 0
            });
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/storage/relations/') && req.method === 'DELETE') {
            removeBy(storageRelations, 'id', path.split('/').pop());
            return send(res, 204, null);
        }

        // ===== ERP 基础资料：源码 ErpMasterAdminController + ErpMasterAdminService / ErpCatalogAdminService =====
        // 项目/供应商/客户/分类/物料按 Token 的 OrgId 隔离；单位与币种是全局表。
        // 校验顺序逐条跟着 Core 走，包括"物料和币种没有删除端点、单位没有启停端点"这类不对称。
        const erpOrgId = internalUser(req).orgId;

        if (path === '/admin/erp/projects' && req.method === 'GET') {
            return send(res, 200, page(erpFilter(erpProjects.filter((x) => x.orgId === erpOrgId),
                query, ['projectNo', 'name'], 'projectNo'), query));
        }
        if (path.startsWith('/admin/erp/projects/') && req.method === 'GET') {
            const row = erpProjects.find((x) => x.orgId === erpOrgId && x.id === path.split('/').pop());
            // Core 的 SuccessOrNotFound 走 MVC NotFound()，被 UseStatusCodePages 包成固定文案的 404 包络，
            // 不是 Service 抛的"项目不存在。"（那是写操作时的 403 业务异常）
            if (!row) return fail(res, 404, '资源不存在。');
            return send(res, 200, row);
        }
        if (path === '/admin/erp/projects/save' && req.method === 'POST') {
            const body = await readBody(req);
            const projectNo = erpRequired(body, ['projectNo', 'name']) ? erpText(body.projectNo) : null;
            const id = body.id || guid();
            const current = body.id ? erpProjects.find((x) => x.orgId === erpOrgId && x.id === id) : null;

            if (!projectNo) return fail(res, 400, '项目编号与项目名称为必填项');
            if (body.endDate && body.startDate && new Date(body.endDate) < new Date(body.startDate)) {
                return failBiz(res, '项目结束日期不能早于开始日期。');
            }
            if (body.managerUserId && !employees.some((e) => e.orgId === erpOrgId && e.userId === body.managerUserId && e.state === 1)) {
                return failBiz(res, '项目负责人不在当前组织或已离职。');
            }
            if (erpProjects.some((x) => x.orgId === erpOrgId && x.id !== id && x.projectNo === projectNo)) {
                return failBiz(res, '当前组织下项目编号已存在。');
            }
            if (body.id && !current) return failBiz(res, '项目不存在。');

            const fields = {
                projectNo,
                name: erpText(body.name),
                managerUserId: body.managerUserId || null,
                startDate: body.startDate || null,
                endDate: body.endDate || null,
                enabled: !!body.enabled,
                description: erpText(body.description) || null
            };
            if (current) Object.assign(current, fields);
            else erpProjects.push({ id, orgId: erpOrgId, ...fields });
            return send(res, 200, id);
        }
        if (/^\/admin\/erp\/projects\/[^/]+\/(enable|disable)$/.test(path) && req.method === 'POST') {
            const row = erpProjects.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!row) return failBiz(res, '项目不存在。');
            row.enabled = path.endsWith('/enable');
            return send(res, 200, null);
        }
        if (path.startsWith('/admin/erp/projects/') && req.method === 'DELETE') {
            const id = path.split('/').pop();

            if (erpReferencedProjectIds.has(id)) return failBiz(res, '项目已被采购单据引用，请停用。');
            removeBy(erpProjects, 'id', id);
            return send(res, 204, null);
        }

        if (path === '/admin/erp/suppliers' && req.method === 'GET') {
            return send(res, 200, page(erpFilter(erpSuppliers.filter((x) => x.orgId === erpOrgId),
                query, ['code', 'name'], 'code'), query));
        }
        if (path.startsWith('/admin/erp/suppliers/') && req.method === 'GET') {
            const row = erpSuppliers.find((x) => x.orgId === erpOrgId && x.id === path.split('/').pop());

            if (!row) return fail(res, 404, '资源不存在。');
            return send(res, 200, row);
        }
        if (path === '/admin/erp/suppliers/save' && req.method === 'POST') {
            const body = await readBody(req);
            const code = erpRequired(body, ['code', 'name']) ? erpText(body.code) : null;
            const id = body.id || guid();
            const current = body.id ? erpSuppliers.find((x) => x.orgId === erpOrgId && x.id === id) : null;

            if (!code) return fail(res, 400, '供应商编码与名称为必填项');
            if (erpSuppliers.some((x) => x.orgId === erpOrgId && x.id !== id && x.code === code)) {
                return failBiz(res, '当前组织下供应商编码已存在。');
            }
            if (body.id && !current) return failBiz(res, '供应商不存在。');

            const fields = {
                code,
                name: erpText(body.name),
                shortName: erpText(body.shortName) || null,
                contactName: erpText(body.contactName) || null,
                phone: erpText(body.phone) || null,
                email: erpText(body.email) || null,
                address: erpText(body.address) || null,
                taxNo: erpText(body.taxNo) || null,
                paymentTerms: erpText(body.paymentTerms) || null,
                enabled: !!body.enabled
            };
            if (current) Object.assign(current, fields);
            else erpSuppliers.push({ id, orgId: erpOrgId, ...fields });
            return send(res, 200, id);
        }
        if (/^\/admin\/erp\/suppliers\/[^/]+\/(enable|disable)$/.test(path) && req.method === 'POST') {
            const row = erpSuppliers.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!row) return failBiz(res, '供应商不存在。');
            row.enabled = path.endsWith('/enable');
            return send(res, 200, null);
        }
        if (path.startsWith('/admin/erp/suppliers/') && req.method === 'DELETE') {
            const id = path.split('/').pop();

            if (erpReferencedSupplierIds.has(id)) return failBiz(res, '供应商已被采购单据引用，请停用。');
            removeBy(erpSuppliers, 'id', id);
            return send(res, 204, null);
        }

        if (path === '/admin/erp/customers' && req.method === 'GET') {
            return send(res, 200, page(erpFilter(erpCustomers.filter((x) => x.orgId === erpOrgId),
                query, ['code', 'name'], 'code'), query));
        }
        if (path.startsWith('/admin/erp/customers/') && req.method === 'GET') {
            const row = erpCustomers.find((x) => x.orgId === erpOrgId && x.id === path.split('/').pop());

            if (!row) return fail(res, 404, '资源不存在。');
            return send(res, 200, row);
        }
        if (path === '/admin/erp/customers/save' && req.method === 'POST') {
            const body = await readBody(req);
            const code = erpRequired(body, ['code', 'name']) ? erpText(body.code) : null;
            const id = body.id || guid();
            const current = body.id ? erpCustomers.find((x) => x.orgId === erpOrgId && x.id === id) : null;

            if (!code) return fail(res, 400, '客户编码与名称为必填项');
            if (erpCustomers.some((x) => x.orgId === erpOrgId && x.id !== id && x.code === code)) {
                return failBiz(res, '当前组织下客户编码已存在。');
            }
            if (body.id && !current) return failBiz(res, '客户不存在。');

            const fields = {
                code,
                name: erpText(body.name),
                contactName: erpText(body.contactName) || null,
                phone: erpText(body.phone) || null,
                email: erpText(body.email) || null,
                address: erpText(body.address) || null,
                enabled: !!body.enabled
            };
            if (current) Object.assign(current, fields);
            else erpCustomers.push({ id, orgId: erpOrgId, ...fields });
            return send(res, 200, id);
        }
        if (/^\/admin\/erp\/customers\/[^/]+\/(enable|disable)$/.test(path) && req.method === 'POST') {
            const row = erpCustomers.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!row) return failBiz(res, '客户不存在。');
            row.enabled = path.endsWith('/enable');
            return send(res, 200, null);
        }
        if (path.startsWith('/admin/erp/customers/') && req.method === 'DELETE') {
            // Core 的 DeleteCustomerAsync 没有前置检查，直接删
            removeBy(erpCustomers, 'id', path.split('/').pop());
            return send(res, 204, null);
        }

        if (path === '/admin/erp/uoms' && req.method === 'GET') {
            const enabled = query.enabled === undefined || query.enabled === ''
                ? null : (query.enabled === 'true' || query.enabled === '1');

            return send(res, 200, erpUoms.filter((x) => enabled === null || x.enabled === enabled)
                .sort((a, b) => a.code.localeCompare(b.code, 'en')));
        }
        if (path === '/admin/erp/uoms/save' && req.method === 'POST') {
            const body = await readBody(req);
            // Core 的单位编码入库前 ToUpperInvariant
            const code = erpRequired(body, ['code', 'name']) ? erpText(body.code).toUpperCase() : null;
            const id = body.id || guid();
            const current = body.id ? erpUoms.find((x) => x.id === id) : null;

            if (!code) return fail(res, 400, '单位编码与名称为必填项');
            // PrecisionDigits 是 [Range(0,4)]，越界在 MVC 绑定阶段就 400，不会进服务；缺省才用 DTO 的 4。
            // Ext 表单把数字字段提交成字符串，MVC 用的是 JsonSerializerDefaults.Web（AllowReadingFromString），
            // 所以这里必须先 Number 再判范围，否则桩会比 Core 更严
            const precisionDigits = Number(body.precisionDigits ?? 4);
            if (!Number.isInteger(precisionDigits) || precisionDigits < 0 || precisionDigits > 4) {
                return fail(res, 400, `PrecisionDigits 越界：${body.precisionDigits}`);
            }
            if (erpUoms.some((x) => x.id !== id && x.code === code)) return failBiz(res, '单位编码已存在。');
            if (body.id && !current) return failBiz(res, '单位不存在。');

            const fields = {
                code,
                name: erpText(body.name),
                precisionDigits,
                enabled: !!body.enabled
            };
            if (current) Object.assign(current, fields);
            else erpUoms.push({ id, ...fields });
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/erp/uoms/') && req.method === 'DELETE') {
            const id = path.split('/').pop();

            if (erpMaterials.some((x) => x.baseUomId === id)) {
                return failBiz(res, '单位已被物料或采购单据引用，请停用。');
            }
            removeBy(erpUoms, 'id', id);
            return send(res, 204, null);
        }

        if (path === '/admin/erp/currencies' && req.method === 'GET') {
            const enabled = query.enabled === undefined || query.enabled === ''
                ? null : (query.enabled === 'true' || query.enabled === '1');

            return send(res, 200, erpCurrencies.filter((x) => enabled === null || x.enabled === enabled)
                .sort((a, b) => a.code.localeCompare(b.code, 'en')));
        }
        if (path === '/admin/erp/currencies/save' && req.method === 'POST') {
            const body = await readBody(req);
            const code = erpRequired(body, ['code', 'name']) ? erpText(body.code).toUpperCase() : null;
            const id = body.id || guid();
            const current = body.id ? erpCurrencies.find((x) => x.id === id) : null;

            if (!code) return fail(res, 400, '币种编码与名称为必填项');
            // Code 上是 [StringLength(3, MinimumLength = 3)]，长度不对先撞 MVC 400；
            // 服务里的重查只兜住"长度够但含非字母"（Core: code.Any(c => c is < 'A' or > 'Z')）
            if (code.length !== 3) return fail(res, 400, `币种编码长度不是 3：${body.code}`);
            if (!/^[A-Z]{3}$/.test(code)) return failBiz(res, '币种编码必须是三个英文字母。');
            if (erpCurrencies.some((x) => x.id !== id && x.code === code)) return failBiz(res, '币种编码已存在。');
            if (body.id && !current) return failBiz(res, '币种不存在。');

            // DecimalDigits 同样是 [Range(0,4)]，字符串数字按 MVC 口径先转再判
            const decimalDigits = Number(body.decimalDigits ?? 2);
            if (!Number.isInteger(decimalDigits) || decimalDigits < 0 || decimalDigits > 4) {
                return fail(res, 400, `DecimalDigits 越界：${body.decimalDigits}`);
            }

            const fields = {
                code,
                name: erpText(body.name),
                decimalDigits,
                enabled: !!body.enabled
            };
            if (current) Object.assign(current, fields);
            else erpCurrencies.push({ id, ...fields });
            return send(res, 200, id);
        }

        if (path === '/admin/erp/material-categories/tree' && req.method === 'GET') {
            const enabled = query.enabled === undefined || query.enabled === ''
                ? null : (query.enabled === 'true' || query.enabled === '1');

            // 路由叫 tree，Core 实际返回带 parentId 的扁平清单，树在前端拼
            return send(res, 200, erpMaterialCategories
                .filter((x) => x.orgId === erpOrgId && (enabled === null || x.enabled === enabled))
                .sort((a, b) => a.sort - b.sort || a.code.localeCompare(b.code, 'en')));
        }
        if (path === '/admin/erp/material-categories/save' && req.method === 'POST') {
            const body = await readBody(req);
            const code = erpRequired(body, ['code', 'name']) ? erpText(body.code) : null;
            const id = body.id || guid();
            const orgRows = erpMaterialCategories.filter((x) => x.orgId === erpOrgId);
            const current = body.id ? orgRows.find((x) => x.id === id) : null;

            if (!code) return fail(res, 400, '物料分类编码与名称为必填项');
            if (body.parentId === id) return failBiz(res, '分类上级不能是自己。');
            if (orgRows.some((x) => x.id !== id && x.code === code)) return failBiz(res, '当前组织下物料分类编码已存在。');
            if (body.id && !current) return failBiz(res, '物料分类不存在。');

            // Core 沿 parentId 往上爬，成环或爬到组织外都拒绝
            let cursor = body.parentId || null;
            while (cursor) {
                if (cursor === id) return failBiz(res, '分类上级不能形成循环。');
                const parent = orgRows.find((x) => x.id === cursor);
                if (!parent) return failBiz(res, '上级分类不在当前组织中。');
                cursor = parent.parentId;
            }

            const fields = {
                code,
                name: erpText(body.name),
                parentId: body.parentId || null,
                sort: Number(body.sort) || 0,
                enabled: !!body.enabled
            };
            if (current) Object.assign(current, fields);
            else erpMaterialCategories.push({ id, orgId: erpOrgId, ...fields });
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/erp/material-categories/') && req.method === 'DELETE') {
            const id = path.split('/').pop();

            if (erpMaterialCategories.some((x) => x.orgId === erpOrgId && x.parentId === id) ||
                erpMaterials.some((x) => x.orgId === erpOrgId && x.categoryId === id)) {
                return failBiz(res, '分类已有子分类或物料，请停用。');
            }
            removeBy(erpMaterialCategories, 'id', id);
            return send(res, 204, null);
        }

        if (path === '/admin/erp/materials' && req.method === 'GET') {
            const categoryId = query.categoryId || '';
            const rows = erpMaterials.filter((x) => x.orgId === erpOrgId &&
                (!categoryId || x.categoryId === categoryId));

            return send(res, 200, page(erpFilter(rows, query, ['code', 'name'], 'code'), query));
        }
        if (path.startsWith('/admin/erp/materials/') && req.method === 'GET') {
            const row = erpMaterials.find((x) => x.orgId === erpOrgId && x.id === path.split('/').pop());

            if (!row) return fail(res, 404, '资源不存在。');
            return send(res, 200, row);
        }
        if (path === '/admin/erp/materials/save' && req.method === 'POST') {
            const body = await readBody(req);
            const code = erpRequired(body, ['code', 'name']) ? erpText(body.code) : null;
            const id = body.id || guid();
            const current = body.id ? erpMaterials.find((x) => x.orgId === erpOrgId && x.id === id) : null;
            const safetyStock = Number(body.safetyStock || 0);

            if (!code) return fail(res, 400, '物料编码与名称为必填项');
            if (safetyStock < 0) return failBiz(res, '安全库存不能为负数。');
            if (!erpUoms.some((x) => x.id === body.baseUomId && x.enabled)) {
                return failBiz(res, '基础单位不存在或已停用。');
            }
            if (body.categoryId && !erpMaterialCategories.some((x) => x.orgId === erpOrgId && x.id === body.categoryId && x.enabled)) {
                return failBiz(res, '物料分类不在当前组织或已停用。');
            }
            if (erpMaterials.some((x) => x.orgId === erpOrgId && x.id !== id && x.code === code)) {
                return failBiz(res, '当前组织下物料编码已存在。');
            }
            if (body.id && !current) return failBiz(res, '物料不存在。');
            if (current && current.baseUomId !== body.baseUomId && erpReferencedMaterialIds.has(id)) {
                return failBiz(res, '物料已有采购单据，不能更改基础单位。');
            }

            const fields = {
                code,
                name: erpText(body.name),
                specification: erpText(body.specification) || null,
                model: erpText(body.model) || null,
                categoryId: body.categoryId || null,
                baseUomId: body.baseUomId,
                stockManaged: !!body.stockManaged,
                safetyStock,
                enabled: !!body.enabled
            };
            if (current) Object.assign(current, fields);
            else erpMaterials.push({ id, orgId: erpOrgId, ...fields });
            return send(res, 200, id);
        }
        if (/^\/admin\/erp\/materials\/[^/]+\/(enable|disable)$/.test(path) && req.method === 'POST') {
            const row = erpMaterials.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!row) return failBiz(res, '物料不存在。');
            row.enabled = path.endsWith('/enable');
            return send(res, 200, null);
        }

        if (path === '/admin/erp/warehouses' && req.method === 'GET') {
            return send(res, 200,
                page(erpFilter(erpWarehouses.filter((x) => x.orgId === erpOrgId), query, ['code', 'name'], 'code'), query));
        }
        if (path.startsWith('/admin/erp/warehouses/') && req.method === 'GET') {
            const row = erpWarehouses.find((x) => x.orgId === erpOrgId && x.id === path.split('/').pop());

            // 详情走 SuccessOrNotFound，未命中是 404 包络「资源不存在。」
            if (!row) return fail(res, 404, '资源不存在。');
            return send(res, 200, row);
        }
        if (path === '/admin/erp/warehouses/save' && req.method === 'POST') {
            const body = await readBody(req);
            const code = erpRequired(body, ['code', 'name']) ? erpText(body.code) : null;
            const id = body.id || guid();
            const current = body.id ? erpWarehouses.find((x) => x.orgId === erpOrgId && x.id === id) : null;

            if (!code) return fail(res, 400, '仓库编码与名称为必填项');
            // Core 顺序：负责人在职且属本组织 → 本组织编码唯一 → 待改记录存在
            if (body.managerUserId && !employees.some((e) => e.orgId === erpOrgId &&
                    e.userId === body.managerUserId && e.state === 1)) {
                return failBiz(res, '仓库负责人不在当前组织或已离职。');
            }
            if (erpWarehouses.some((x) => x.orgId === erpOrgId && x.id !== id && x.code === code)) {
                return failBiz(res, '当前组织下仓库编码已存在。');
            }
            if (body.id && !current) return failBiz(res, '仓库不存在。');

            const fields = {
                code,
                name: erpText(body.name),
                managerUserId: body.managerUserId || null,
                address: erpText(body.address) || null,
                enabled: !!body.enabled
            };
            if (current) Object.assign(current, fields);
            else erpWarehouses.push({ id, orgId: erpOrgId, ...fields });
            return send(res, 200, id);
        }
        // Core 的 DeleteWarehouseAsync 没有任何引用检查，直接删
        if (path.startsWith('/admin/erp/warehouses/') && req.method === 'DELETE') {
            removeBy(erpWarehouses, 'id', path.split('/').pop());
            return send(res, 204, null);
        }

        // ===== ERP 采购四单：源码 ErpProcurementAdminController + 四个 AdminService + ErpSourceCandidateService =====
        // 校验顺序与 Core 逐行对齐：先 MVC 的 [Required]/[Range]/[MaxLength]（400「请求参数错误。」），
        // 再 service 自身的业务校验顺序（403 + failBiz），最后才是事务里的"记录存在/乐观锁"。
        // 详情未命中走 SuccessOrNotFound 的 404 包络；source-candidates 必须先于详情路由判定（Core 是 {id:guid} 约束）。
        const erpUserId = internalUser(req).userId;

        if (path === '/admin/erp/purchase-requests/source-candidates' && req.method === 'GET') {
            return send(res, 200, page(erpRequestSourceCandidates(erpOrgId, query.materialId), query));
        }
        if (path === '/admin/erp/quotations/source-candidates' && req.method === 'GET') {
            return send(res, 200, page(erpQuotationSourceCandidates(erpOrgId, query.materialId, query.supplierId), query));
        }

        if (path === '/admin/erp/purchase-requests' && req.method === 'GET') {
            return send(res, 200, page(erpDocListRows(erpPurchaseRequests, erpOrgId, query, 'requestNo'), query));
        }
        if (/^\/admin\/erp\/purchase-requests\/[^/]+$/.test(path) && req.method === 'GET') {
            const header = erpPurchaseRequests.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!header) return fail(res, 404, '资源不存在。');
            const items = erpPurchaseRequestItems.filter((x) => x.requestId === header.id)
                .sort((a, b) => a.lineNo - b.lineNo)
                .map((x) => ({
                    id: x.id, lineNo: x.lineNo, materialId: x.materialId, materialName: x.materialName,
                    specification: x.specification, uomId: x.uomId, quantity: x.quantity,
                    requiredDate: x.requiredDate, remark: x.remark
                }));
            return send(res, 200, {
                id: header.id, requestNo: header.requestNo, projectId: header.projectId,
                applicantUserId: header.applicantUserId, departmentId: header.departmentId,
                requestDate: header.requestDate, reason: header.reason, status: header.status,
                revision: header.revision, items
            });
        }
        if (path === '/admin/erp/purchase-requests/save' && req.method === 'POST') {
            const body = await readBody(req), items = Array.isArray(body.items) ? body.items : [];
            const reason = erpText(body.reason);

            if (!reason || reason.length > 1000) return fail(res, 400, '请购原因必填且不超过 1000 字');
            if (items.length === 0) return fail(res, 400, '请购明细不能为空');
            if (items.some((x) => !erpInRange(x.quantity, 0.0001, 99999999999999.9999))) return fail(res, 400, '请购数量越界');
            if (items.some((x) => erpText(x.remark).length > 500)) return fail(res, 400, '请购行备注过长');

            if (items.some((x) => !x.requiredDate)) return failBiz(res, '请购明细必须填写物料、正数数量和需求日期。');
            if (body.projectId && !erpProjects.some((x) => x.orgId === erpOrgId && x.id === body.projectId && x.enabled)) {
                return failBiz(res, '项目不在当前组织或已停用。');
            }
            if (body.departmentId && !departments.some((x) => x.orgId === erpOrgId && x.id === body.departmentId && x.enabled)) {
                return failBiz(res, '部门不在当前组织或已停用。');
            }
            const materialIds = [...new Set(items.map((x) => x.materialId))];
            const materials = erpMaterials.filter((x) => x.orgId === erpOrgId && x.enabled && materialIds.includes(x.id));

            if (materials.length !== materialIds.length) return failBiz(res, '请购物料不在当前组织或已停用。');

            const id = body.id || guid();
            const now = Date.now();

            if (body.id) {
                if (body.revision === undefined || body.revision === null || body.revision === '') {
                    return failBiz(res, '修改请购单需要 revision。');
                }
                const current = erpPurchaseRequests.find((x) => x.orgId === erpOrgId && x.id === id &&
                    x.status === 'DRAFT' && x.revision === Number(body.revision));

                if (!current) return failBiz(res, '请购单不存在、已提交或已被其他人修改。');
                const oldItemIds = erpPurchaseRequestItems.filter((x) => x.requestId === id).map((x) => x.id);
                if (erpInquiryItems.some((x) => x.sourceRequestItemId && oldItemIds.includes(x.sourceRequestItemId)) ||
                    erpInquiryItemLinks.some((x) => oldItemIds.includes(x.sourceRequestItemId)) ||
                    erpOrderItems.some((x) => x.sourceRequestItemId && oldItemIds.includes(x.sourceRequestItemId)) ||
                    erpOrderItemLinks.some((x) => oldItemIds.includes(x.sourceRequestItemId))) {
                    return failBiz(res, '请购单已有下游来源分配，不能改写明细。');
                }
                Object.assign(current, {
                    projectId: body.projectId || null, departmentId: body.departmentId || null,
                    reason, revision: current.revision + 1
                });
                removeBy(erpPurchaseRequestItems, 'requestId', id);
            } else {
                erpPurchaseRequests.push({
                    id, orgId: erpOrgId, requestNo: erpDocNo('PR'), projectId: body.projectId || null,
                    applicantUserId: erpUserId, departmentId: body.departmentId || null,
                    requestDate: erpIsoDate(now), reason, status: 'DRAFT', revision: 0, createdAt: erpIsoTime(now)
                });
            }
            items.forEach((item, index) => {
                const material = materials.find((x) => x.id === item.materialId);

                erpPurchaseRequestItems.push({
                    id: guid(), requestId: id, lineNo: index + 1, materialId: material.id,
                    materialName: material.name, specification: material.specification, uomId: material.baseUomId,
                    quantity: Number(item.quantity), requiredDate: erpIsoDate(new Date(item.requiredDate).getTime()),
                    orderedQty: 0, remark: erpText(item.remark) || null
                });
            });
            return send(res, 200, id);
        }

        if (path === '/admin/erp/inquiries' && req.method === 'GET') {
            return send(res, 200, page(erpDocListRows(erpInquiries, erpOrgId, query, 'inquiryNo', ['title']), query));
        }
        // 报价列表只按询价挂载、只过滤单号，Core 不看 Status（ErpQuotationAdminService.GetListAsync）
        if (/^\/admin\/erp\/inquiries\/[^/]+\/quotations$/.test(path) && req.method === 'GET') {
            const rows = erpQuotations.filter((x) => x.orgId === erpOrgId && x.inquiryId === path.split('/')[4]);
            // 报价表只有 supplier_id，按主键联 erp_supplier 取 name 回填（Core 用 LeftJoin）
            const supplierNameOf = (x) => (erpSuppliers.find((s) => s.orgId === x.orgId && s.id === x.supplierId) || {}).name || null;

            return send(res, 200, page(erpDocListRows(rows, erpOrgId, { keyword: query.keyword }, 'quotationNo', null,
                (x) => ({ supplierId: x.supplierId || null, supplierName: supplierNameOf(x) })), query));
        }
        if (/^\/admin\/erp\/inquiries\/[^/]+$/.test(path) && req.method === 'GET') {
            const header = erpInquiries.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!header) return fail(res, 404, '资源不存在。');
            const items = erpInquiryItems.filter((x) => x.inquiryId === header.id)
                .sort((a, b) => a.lineNo - b.lineNo)
                .map((x) => ({
                    id: x.id, lineNo: x.lineNo, materialId: x.materialId, uomId: x.uomId, quantity: x.quantity,
                    requiredDate: x.requiredDate, remark: x.remark,
                    requestAllocations: x.sourceRequestItemId
                        ? [{ requestItemId: x.sourceRequestItemId, quantity: x.quantity }]
                        : erpInquiryItemLinks.filter((link) => link.targetItemId === x.id)
                            .map((link) => ({ requestItemId: link.sourceRequestItemId, quantity: link.relatedQty }))
                }));
            return send(res, 200, {
                id: header.id, inquiryNo: header.inquiryNo, projectId: header.projectId, title: header.title,
                quoteDeadlineAt: header.quoteDeadlineAt, status: header.status, items
            });
        }
        if (path === '/admin/erp/inquiries/save' && req.method === 'POST') {
            const body = await readBody(req), items = Array.isArray(body.items) ? body.items : [];
            const title = erpText(body.title);
            const allocsOf = (x) => (Array.isArray(x.requestAllocations) ? x.requestAllocations : []);

            if (!title || title.length > 200) return fail(res, 400, '询价标题必填且不超过 200 字');
            if (items.length === 0) return fail(res, 400, '询价明细不能为空');
            if (items.some((x) => !erpInRange(x.quantity, 0.0001, 99999999999999.9999))) return fail(res, 400, '询价数量越界');
            if (items.some((x) => erpText(x.remark).length > 500)) return fail(res, 400, '询价行备注过长');
            if (items.some((x) => allocsOf(x).some((a) => !erpInRange(a.quantity, 0.0001, 99999999999999.9999)))) {
                return fail(res, 400, '询价来源数量越界');
            }

            if (body.projectId && !erpProjects.some((x) => x.orgId === erpOrgId && x.id === body.projectId && x.enabled)) {
                return failBiz(res, '项目不在当前组织或已停用。');
            }
            const badAlloc = items.some((x) => {
                const allocs = allocsOf(x);

                return allocs.length > 0 && (allocs.some((a) => !a.requestItemId) ||
                    allocs.reduce((sum, a) => sum + Number(a.quantity), 0) !== Number(x.quantity) ||
                    new Set(allocs.map((a) => a.requestItemId)).size !== allocs.length);
            });

            if (badAlloc) return failBiz(res, '询价来源数量必须等于该行数量，且来源不能重复。');
            const materialIds = [...new Set(items.map((x) => x.materialId))];
            const materials = erpMaterials.filter((x) => x.orgId === erpOrgId && x.enabled && materialIds.includes(x.id));

            if (materials.length !== materialIds.length) return failBiz(res, '询价物料不在当前组织或已停用。');
            const materialMap = {};

            materials.forEach((x) => { materialMap[x.id] = x; });
            const sourceIds = [...new Set(items.flatMap((x) => allocsOf(x).map((a) => a.requestItemId)))];
            const sourceItems = erpPurchaseRequestItems.filter((x) => sourceIds.includes(x.id));

            if (sourceItems.length !== sourceIds.length) return failBiz(res, '请购来源明细不存在。');
            const requestIds = [...new Set(sourceItems.map((x) => x.requestId))];
            const requests = erpPurchaseRequests.filter((x) => x.orgId === erpOrgId &&
                x.status === 'APPROVED' && requestIds.includes(x.id));

            if (requests.length !== requestIds.length) return failBiz(res, '请购来源不在当前组织或已失效。');
            const sourceMap = {}, requestMap = {};

            sourceItems.forEach((x) => { sourceMap[x.id] = x; });
            requests.forEach((x) => { requestMap[x.id] = x; });
            for (const item of items) {
                for (const allocation of allocsOf(item)) {
                    const source = sourceMap[allocation.requestItemId];

                    if (source.materialId !== item.materialId || source.uomId !== materialMap[item.materialId].baseUomId) {
                        return failBiz(res, '询价来源物料或单位不一致。');
                    }
                }
            }

            const id = body.id || guid();
            const now = Date.now();
            let inquiryNo = erpDocNo('IQ');

            if (body.id) {
                const header = erpInquiries.find((x) => x.orgId === erpOrgId && x.id === id && x.status === 'DRAFT');

                if (!header) return failBiz(res, '询价单不存在或已发布。');
                const oldItemIds = erpInquiryItems.filter((x) => x.inquiryId === id).map((x) => x.id);
                if (erpQuotationItems.some((x) => oldItemIds.includes(x.inquiryItemId))) {
                    return failBiz(res, '询价单已有下游报价来源，不能改写明细。');
                }
                inquiryNo = header.inquiryNo;
                Object.assign(header, {
                    projectId: body.projectId || null, title,
                    quoteDeadlineAt: body.quoteDeadlineAt || null
                });
                for (let i = erpInquiryItemLinks.length - 1; i >= 0; i--)
                    if (oldItemIds.includes(erpInquiryItemLinks[i].targetItemId)) erpInquiryItemLinks.splice(i, 1);
                removeBy(erpInquiryItems, 'inquiryId', id);
            } else {
                erpInquiries.push({
                    id, orgId: erpOrgId, inquiryNo, projectId: body.projectId || null, title,
                    quoteDeadlineAt: body.quoteDeadlineAt || null, status: 'DRAFT', createdAt: erpIsoTime(now)
                });
            }
            const created = items.map((item, index) => {
                const material = materialMap[item.materialId];
                const allocations = allocsOf(item);
                const row = {
                    id: guid(), inquiryId: id, lineNo: index + 1, materialId: material.id,
                    uomId: material.baseUomId, quantity: Number(item.quantity),
                    sourceRequestItemId: allocations.length === 1 ? allocations[0].requestItemId : null,
                    requiredDate: item.requiredDate ? erpIsoDate(new Date(item.requiredDate).getTime()) : null,
                    remark: erpText(item.remark) || null
                };

                erpInquiryItems.push(row);
                return row;
            });

            created.forEach((row, index) => {
                const allocations = allocsOf(items[index]);
                if (allocations.length <= 1) return;
                allocations.forEach((allocation) => erpInquiryItemLinks.push({
                    targetItemId: row.id,
                    sourceRequestItemId: allocation.requestItemId,
                    relatedQty: Number(allocation.quantity)
                }));
            });
            return send(res, 200, id);
        }
        if (/^\/admin\/erp\/inquiries\/[^/]+\/publish$/.test(path) && req.method === 'POST') {
            const id = path.split('/')[4];
            const inquiry = erpInquiries.find((x) => x.orgId === erpOrgId && x.id === id && x.status === 'DRAFT');

            if (!inquiry) return failBiz(res, '询价单不存在或已发布。');
            const now = Date.now();

            if (inquiry.quoteDeadlineAt && new Date(inquiry.quoteDeadlineAt).getTime() <= now) {
                return failBiz(res, '报价截止时间必须晚于当前时间。');
            }
            const inquiryItems = erpInquiryItems.filter((x) => x.inquiryId === id);
            if (!inquiryItems.length) return failBiz(res, '询价单缺少明细。');
            const itemIds = inquiryItems.map((x) => x.id);
            const requestItemIds = [...new Set(inquiryItems.filter((x) => x.sourceRequestItemId)
                .map((x) => x.sourceRequestItemId)
                .concat(erpInquiryItemLinks.filter((x) => itemIds.includes(x.targetItemId))
                    .map((x) => x.sourceRequestItemId)))];
            const requestIds = [...new Set(erpPurchaseRequestItems.filter((x) => requestItemIds.includes(x.id))
                .map((x) => x.requestId))];

            if (requestIds.length > 0) {
                const approved = erpPurchaseRequests.filter((x) => x.orgId === erpOrgId &&
                    x.status === 'APPROVED' && requestIds.includes(x.id));

                if (approved.length !== requestIds.length) return failBiz(res, '询价来源请购单必须全部已批准。');
            }
            inquiry.status = 'PUBLISHED';
            inquiry.publishedAt = erpIsoTime(now);
            return send(res, 200, null);
        }

        if (/^\/admin\/erp\/quotations\/[^/]+$/.test(path) && req.method === 'GET') {
            const header = erpQuotations.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!header) return fail(res, 404, '资源不存在。');
            const items = erpQuotationItems.filter((x) => x.quotationId === header.id)
                .sort((a, b) => String(a.inquiryItemId).localeCompare(String(b.inquiryItemId)))
                .map((x) => ({
                    id: x.id, inquiryItemId: x.inquiryItemId, quantity: x.quantity, unitPrice: x.unitPrice,
                    taxRate: x.taxRate, deliveryDate: x.deliveryDate, remark: x.remark
                }));
            return send(res, 200, {
                id: header.id, quotationNo: header.quotationNo, inquiryId: header.inquiryId,
                supplierId: header.supplierId, currencyId: header.currencyId, validUntil: header.validUntil,
                status: header.status, items
            });
        }
        if (path === '/admin/erp/quotations/save' && req.method === 'POST') {
            const body = await readBody(req), items = Array.isArray(body.items) ? body.items : [];

            if (items.length === 0) return fail(res, 400, '报价明细不能为空');
            if (items.some((x) => !erpInRange(x.quantity, 0.0001, 99999999999999.9999))) return fail(res, 400, '报价数量越界');
            if (items.some((x) => !erpInRange(x.unitPrice, 0, 9999999999999999.9999))) return fail(res, 400, '报价单价越界');
            if (items.some((x) => !erpInRange(x.taxRate, 0, 1))) return fail(res, 400, '报价税率越界');
            if (items.some((x) => erpText(x.remark).length > 500)) return fail(res, 400, '报价行备注过长');

            // Range 之后 service 只剩"询价行重复"这条可达，其余（数量/价格/税率）在 MVC 就拦下了
            if (new Set(items.map((x) => x.inquiryItemId)).size !== items.length) {
                return failBiz(res, '报价明细数量、价格、税率或询价行重复不合法。');
            }
            const inquiry = erpInquiries.find((x) => x.orgId === erpOrgId && x.id === body.inquiryId &&
                (x.status === 'DRAFT' || x.status === 'PUBLISHED'));

            if (!inquiry) return failBiz(res, '询价单不存在或已关闭。');
            if (!erpSuppliers.some((x) => x.orgId === erpOrgId && x.id === body.supplierId && x.enabled)) {
                return failBiz(res, '供应商不在当前组织或已停用。');
            }
            if (!erpCurrencies.some((x) => x.id === body.currencyId && x.enabled)) {
                return failBiz(res, '币种不存在或已停用。');
            }
            const inquiryItems = erpInquiryItems.filter((x) => x.inquiryId === inquiry.id &&
                items.some((y) => y.inquiryItemId === x.id));

            if (inquiryItems.length !== items.length) return failBiz(res, '报价引用的询价明细不存在。');
            const inquiryItemMap = {};

            inquiryItems.forEach((x) => { inquiryItemMap[x.id] = x; });
            if (items.some((x) => Number(x.quantity) > Number(inquiryItemMap[x.inquiryItemId].quantity))) {
                return failBiz(res, '报价数量不能超过询价数量。');
            }

            const id = body.id || guid();
            const now = Date.now();
            const validUntil = body.validUntil ? erpIsoDate(new Date(body.validUntil).getTime()) : null;
            let quotationNo = erpDocNo('QT');

            if (body.id) {
                const header = erpQuotations.find((x) => x.orgId === erpOrgId && x.id === id && x.status === 'DRAFT');

                if (!header) return failBiz(res, '报价单不存在或已提交。');
                if (header.inquiryId !== body.inquiryId || header.supplierId !== body.supplierId) {
                    return failBiz(res, '报价单不能更换询价单或供应商。');
                }
                const oldItemIds = erpQuotationItems.filter((x) => x.quotationId === id).map((x) => x.id);
                if (erpOrderItems.some((x) => x.quotationItemId && oldItemIds.includes(x.quotationItemId))) {
                    return failBiz(res, '报价已被订单引用，不能改写明细。');
                }
                quotationNo = header.quotationNo;
                Object.assign(header, { currencyId: body.currencyId, validUntil });
                removeBy(erpQuotationItems, 'quotationId', id);
            } else {
                if (erpQuotations.some((x) => x.orgId === erpOrgId &&
                        x.inquiryId === body.inquiryId && x.supplierId === body.supplierId)) {
                    return failBiz(res, '该供应商对当前询价已有报价单。');
                }
                erpQuotations.push({
                    id, orgId: erpOrgId, quotationNo, inquiryId: body.inquiryId, supplierId: body.supplierId,
                    currencyId: body.currencyId, validUntil, status: 'DRAFT', createdAt: erpIsoTime(now)
                });
            }
            const created = items.map((x) => {
                const row = {
                    id: guid(), quotationId: id, inquiryItemId: x.inquiryItemId, quantity: Number(x.quantity),
                    unitPrice: Number(x.unitPrice), taxRate: Number(x.taxRate),
                    orderedQty: 0,
                    deliveryDate: x.deliveryDate ? erpIsoDate(new Date(x.deliveryDate).getTime()) : null,
                    remark: erpText(x.remark) || null
                };

                erpQuotationItems.push(row);
                return row;
            });
            return send(res, 200, id);
        }
        if (/^\/admin\/erp\/quotations\/[^/]+\/submit$/.test(path) && req.method === 'POST') {
            const id = path.split('/')[4];
            const quotation = erpQuotations.find((x) => x.orgId === erpOrgId && x.id === id && x.status === 'DRAFT');

            if (!quotation) return failBiz(res, '报价单不存在或已提交。');
            const now = Date.now();

            if (quotation.validUntil && String(quotation.validUntil) < erpIsoDate(now)) {
                return failBiz(res, '报价有效期已过。');
            }
            const published = erpInquiries.some((x) => x.orgId === erpOrgId && x.id === quotation.inquiryId &&
                x.status === 'PUBLISHED' && (!x.quoteDeadlineAt || new Date(x.quoteDeadlineAt).getTime() >= now));

            if (!published) return failBiz(res, '询价单尚未发布或已关闭。');
            if (!erpQuotationItems.some((x) => x.quotationId === id)) return failBiz(res, '报价单缺少明细。');
            quotation.status = 'SUBMITTED';
            quotation.submittedAt = erpIsoTime(now);
            return send(res, 200, null);
        }

        if (path === '/admin/erp/sales-orders' && req.method === 'GET') {
            const customerId = query.customerId || '';
            const status = erpText(query.status).toUpperCase();
            const rows = erpSalesOrders
                .filter((x) => x.orgId === erpOrgId)
                .filter((x) => !customerId || x.customerId === customerId)
                .filter((x) => !status || x.status === status)
                .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
                .map((x) => ({ id: x.id, orderNo: x.orderNo, customerId: x.customerId, projectId: x.projectId,
                    orderDate: x.orderDate, status: x.status, revision: x.revision, createdAt: x.createdAt }));
            return send(res, 200, page(rows, query));
        }
        if (/^\/admin\/erp\/sales-orders\/[^/]+$/.test(path) && req.method === 'GET') {
            const header = erpSalesOrders.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!header) return fail(res, 404, '资源不存在。');
            const items = erpSalesOrderItems.filter((x) => x.orderId === header.id)
                .sort((a, b) => a.lineNo - b.lineNo)
                .map((x) => ({ id: x.id, lineNo: x.lineNo, materialId: x.materialId, uomId: x.uomId,
                    quantity: x.quantity, deliveredQty: x.deliveredQty, unitPrice: x.unitPrice }));
            return send(res, 200, { id: header.id, orderNo: header.orderNo, customerId: header.customerId,
                projectId: header.projectId, orderDate: header.orderDate, status: header.status,
                revision: header.revision, createdAt: header.createdAt, items });
        }
        // Core 的销售订单只有创建：Items 的 [MinLength(1)]/MaxLength(500) 走 MVC → 400，其余全在服务层 UserFriendlyException → 403
        if (path === '/admin/erp/sales-orders/save' && req.method === 'POST') {
            const body = await readBody(req), items = Array.isArray(body.items) ? body.items : [];

            if (items.length === 0 || items.length > 500) return fail(res, 400, '请求参数错误。');

            const isFourDecimals = (value) => {
                const n = Number(value);

                return Number.isFinite(n) && Math.abs(n - Number(n.toFixed(4))) < 1e-9;
            };
            const orderDate = erpText(body.orderDate);
            if (!orderDate || items.some((x) => !(Number(x.quantity) > 0) || Number(x.unitPrice) < 0 ||
                    !isFourDecimals(x.quantity) || !isFourDecimals(x.unitPrice))) {
                return failBiz(res, '销售订单日期、数量或价格不合法，数量与价格最多四位小数。');
            }
            if (!erpCustomers.some((x) => x.orgId === erpOrgId && x.id === body.customerId && x.enabled)) {
                return failBiz(res, '客户不在当前组织或已停用。');
            }
            if (body.projectId && !erpProjects.some((x) => x.orgId === erpOrgId && x.id === body.projectId && x.enabled)) {
                return failBiz(res, '项目不在当前组织或已停用。');
            }
            const materialIds = items.map((x) => x.materialId);
            if (new Set(materialIds).size !== materialIds.length ||
                !materialIds.every((id) => erpMaterials.some((x) => x.orgId === erpOrgId && x.enabled && x.id === id))) {
                return failBiz(res, '销售物料不在当前组织或已停用。');
            }
            if (items.some((x) => erpMaterials.find((m) => m.id === x.materialId).baseUomId !== x.uomId)) {
                return failBiz(res, '销售订单当前仅支持物料基础计量单位。');
            }

            const id = guid(), now = Date.now();
            erpSalesOrders.push({
                id, orgId: erpOrgId, orderNo: `SO${erpIsoDate(now).replace(/-/g, '')}${id.replace(/-/g, '').slice(16)}`,
                customerId: body.customerId, projectId: body.projectId || null, orderDate: orderDate.slice(0, 10),
                status: 'OPEN', revision: 0, createdAt: erpIsoTime(now)
            });
            items.forEach((line, index) => erpSalesOrderItems.push({
                id: guid(), orderId: id, lineNo: index + 1, materialId: line.materialId,
                uomId: line.uomId, quantity: Number(line.quantity), deliveredQty: 0, unitPrice: Number(line.unitPrice)
            }));
            return send(res, 200, id);
        }

        if (path === '/admin/erp/stock-receipts' && req.method === 'GET') {
            const warehouseId = query.warehouseId || '';
            const status = erpText(query.status).toUpperCase();
            const rows = erpStockReceipts
                .filter((x) => x.orgId === erpOrgId)
                .filter((x) => !warehouseId || x.warehouseId === warehouseId)
                .filter((x) => !status || x.status === status)
                .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
                .map((x) => ({ id: x.id, documentNo: x.receiptNo, sourceId: x.goodsReceiptId,
                    warehouseId: x.warehouseId, status: x.status, revision: x.revision, createdAt: x.createdAt }));
            return send(res, 200, page(rows, query));
        }
        if (/^\/admin\/erp\/stock-receipts\/[^/]+$/.test(path) && req.method === 'GET') {
            const header = erpStockReceipts.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!header) return fail(res, 404, '资源不存在。');
            const items = erpStockReceiptItems.filter((x) => x.receiptId === header.id)
                .sort((a, b) => a.lineNo - b.lineNo)
                .map((x) => ({ id: x.id, lineNo: x.lineNo, sourceItemId: x.sourceItemId, materialId: x.materialId,
                    arrivedQty: 0, acceptedQty: 0, rejectedQty: 0, stockedQty: 0, quantity: x.quantity,
                    unitCost: x.unitCost, amount: x.amount }));
            return send(res, 200, { id: header.id, documentNo: header.receiptNo, sourceId: header.goodsReceiptId,
                warehouseId: header.warehouseId, status: header.status, revision: header.revision,
                createdAt: header.createdAt, items });
        }
        // 入库只有 create + post：Items [MinLength1 MaxLength500]→400，其余 CreateStockReceiptAsync 全服务层 403 逐字
        if (path === '/admin/erp/stock-receipts/save' && req.method === 'POST') {
            const body = await readBody(req), items = Array.isArray(body.items) ? body.items : [];

            if (items.length === 0 || items.length > 500) return fail(res, 400, '请求参数错误。');

            const isFour = (v) => { const n = Number(v); return !isNaN(n) && Math.abs(n - Number(n.toFixed(4))) < 1e-9; };
            const sourceIds = items.map((x) => x.sourceItemId);
            if (new Set(sourceIds).size !== sourceIds.length ||
                items.some((x) => !(Number(x.quantity) > 0) || !isFour(x.quantity))) {
                return failBiz(res, '入库来源不能重复，数量必须大于零且最多四位小数。');
            }
            const gr = erpGoodsReceipts.find((x) => x.orgId === erpOrgId && x.id === body.goodsReceiptId && x.status === 'CONFIRMED');
            if (!gr) return failBiz(res, '收货单不在当前组织或尚未确认。');
            const grItems = erpGoodsReceiptItems.filter((x) => x.receiptId === gr.id);
            const grMap = {};
            grItems.forEach((x) => { grMap[x.id] = x; });
            if (!sourceIds.every((sid) => grMap[sid])) return failBiz(res, '入库来源行不属于该收货单。');
            const materialIds = [...new Set(sourceIds.map((sid) => grMap[sid].materialId))];
            if (!materialIds.every((mid) => erpMaterials.some((x) => x.orgId === erpOrgId && x.stockManaged && x.id === mid))) {
                return failBiz(res, '入库物料必须属于当前组织且启用库存管理。');
            }

            const id = guid(), now = Date.now();
            erpStockReceipts.push({
                id, orgId: erpOrgId,
                receiptNo: `SR${erpIsoDate(now).replace(/-/g, '')}${id.replace(/-/g, '').slice(16)}`,
                goodsReceiptId: gr.id, warehouseId: gr.warehouseId, status: 'DRAFT', revision: 0,
                createdAt: erpIsoTime(now), postedAt: null, commandId: null
            });
            items.forEach((line, index) => {
                const source = grMap[line.sourceItemId];
                const quantity = Number(line.quantity);

                erpStockReceiptItems.push({
                    id: guid(), receiptId: id, lineNo: index + 1, sourceItemId: source.id, materialId: source.materialId,
                    quantity, unitCost: source.unitCost, amount: Number((quantity * source.unitCost).toFixed(2))
                });
            });
            return send(res, 200, id);
        }
        if (/^\/admin\/erp\/stock-receipts\/[^/]+\/post$/.test(path) && req.method === 'POST') {
            const body = await readBody(req);
            const receipt = erpStockReceipts.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!erpText(body.commandId)) return failBiz(res, '过账命令ID不能为空。');
            if (!receipt) return failBiz(res, '入库单不存在、版本冲突或已过账。');
            if (receipt.status === 'POSTED') {
                return receipt.commandId === body.commandId
                    ? send(res, 200, null)
                    : failBiz(res, '入库单不存在、版本冲突或已过账。');
            }
            if (receipt.status !== 'DRAFT' || Number(body.expectedRevision) !== receipt.revision) {
                return failBiz(res, '入库单不存在、版本冲突或已过账。');
            }
            const grItems = {};
            erpGoodsReceiptItems.filter((x) => x.receiptId === receipt.goodsReceiptId).forEach((x) => { grItems[x.id] = x; });
            const items = erpStockReceiptItems.filter((x) => x.receiptId === receipt.id);
            for (const item of items) {
                const source = grItems[item.sourceItemId];
                if (!source) return failBiz(res, '入库来源行已失效。');
                if ((source.stockedQty || 0) + item.quantity > source.acceptedQty) {
                    return failBiz(res, '累计入库超过收货合格数量。');
                }
            }
            const now = Date.now();
            receipt.status = 'POSTED';
            receipt.revision += 1;
            receipt.postedAt = erpIsoTime(now);
            receipt.commandId = body.commandId;
            items.forEach((item) => { grItems[item.sourceItemId].stockedQty = (grItems[item.sourceItemId].stockedQty || 0) + item.quantity; });
            return send(res, 200, null);
        }

        if (path === '/admin/erp/goods-receipts' && req.method === 'GET') {
            const warehouseId = query.warehouseId || '';
            const status = erpText(query.status).toUpperCase();
            const rows = erpGoodsReceipts
                .filter((x) => x.orgId === erpOrgId)
                .filter((x) => !warehouseId || x.warehouseId === warehouseId)
                .filter((x) => !status || x.status === status)
                .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
                .map((x) => ({ id: x.id, documentNo: x.receiptNo, sourceId: x.purchaseOrderId,
                    warehouseId: x.warehouseId, status: x.status, revision: x.revision, createdAt: x.createdAt }));
            return send(res, 200, page(rows, query));
        }
        if (/^\/admin\/erp\/goods-receipts\/[^/]+$/.test(path) && req.method === 'GET') {
            const header = erpGoodsReceipts.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!header) return fail(res, 404, '资源不存在。');
            const items = erpGoodsReceiptItems.filter((x) => x.receiptId === header.id)
                .sort((a, b) => a.lineNo - b.lineNo)
                .map((x) => ({ id: x.id, lineNo: x.lineNo, sourceItemId: x.orderItemId, materialId: x.materialId,
                    arrivedQty: x.arrivedQty, acceptedQty: x.acceptedQty, rejectedQty: x.rejectedQty,
                    stockedQty: x.stockedQty, quantity: 0, unitCost: x.unitCost, amount: 0 }));
            return send(res, 200, { id: header.id, documentNo: header.receiptNo, sourceId: header.purchaseOrderId,
                warehouseId: header.warehouseId, status: header.status, revision: header.revision,
                createdAt: header.createdAt, items });
        }
        // 收货只有 create + confirm：Items [MinLength1 MaxLength500]→400，其余 CreateGoodsReceiptAsync 全服务层 403 逐字
        if (path === '/admin/erp/goods-receipts/save' && req.method === 'POST') {
            const body = await readBody(req), items = Array.isArray(body.items) ? body.items : [];

            if (items.length === 0 || items.length > 500) return fail(res, 400, '请求参数错误。');

            const isFour = (v) => { const n = Number(v); return !isNaN(n) && Math.abs(n - Number(n.toFixed(4))) < 1e-9; };
            const sourceIds = items.map((x) => x.orderItemId);
            const badLine = items.some((x) => !(Number(x.arrivedQty) > 0) || Number(x.acceptedQty) < 0 ||
                Number(x.rejectedQty) < 0 || Number(x.acceptedQty) + Number(x.rejectedQty) !== Number(x.arrivedQty) ||
                !isFour(x.arrivedQty) || !isFour(x.acceptedQty) || !isFour(x.rejectedQty));
            if (!erpText(body.receiptDate) || new Set(sourceIds).size !== sourceIds.length || badLine) {
                return failBiz(res, '收货数量必须合法、最多四位小数，合格与拒收之和必须等于到货量，来源行不能重复。');
            }
            const order = erpOrders.find((x) => x.orgId === erpOrgId && x.id === body.purchaseOrderId && x.status === 'OPEN');
            if (!order) return failBiz(res, '采购订单不在当前组织或尚未批准。');
            if (!erpWarehouses.some((x) => x.orgId === erpOrgId && x.id === body.warehouseId && x.enabled)) {
                return failBiz(res, '仓库不在当前组织或已停用。');
            }
            const poItems = erpOrderItems.filter((x) => x.orderId === order.id);
            const poMap = {};
            poItems.forEach((x) => { poMap[x.id] = x; });
            if (!sourceIds.every((sid) => poMap[sid])) return failBiz(res, '收货来源行不属于该采购订单。');

            const id = guid(), now = Date.now();
            erpGoodsReceipts.push({
                id, orgId: erpOrgId,
                receiptNo: `GR${erpIsoDate(now).replace(/-/g, '')}${id.replace(/-/g, '').slice(16)}`,
                purchaseOrderId: order.id, warehouseId: body.warehouseId,
                status: 'DRAFT', revision: 0, createdAt: erpIsoTime(now), commandId: null
            });
            items.forEach((line, index) => erpGoodsReceiptItems.push({
                id: guid(), receiptId: id, lineNo: index + 1, orderItemId: line.orderItemId,
                materialId: poMap[line.orderItemId].materialId, arrivedQty: Number(line.arrivedQty),
                acceptedQty: Number(line.acceptedQty), rejectedQty: Number(line.rejectedQty),
                stockedQty: 0, unitCost: poMap[line.orderItemId].unitPrice
            }));
            return send(res, 200, id);
        }
        if (/^\/admin\/erp\/goods-receipts\/[^/]+\/confirm$/.test(path) && req.method === 'POST') {
            const body = await readBody(req);
            const receipt = erpGoodsReceipts.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!erpText(body.commandId)) return failBiz(res, '确认命令ID不能为空。');
            if (!receipt) return failBiz(res, '收货单不存在、版本冲突或已确认。');
            if (receipt.status === 'CONFIRMED') {
                return receipt.commandId === body.commandId
                    ? send(res, 200, null)
                    : failBiz(res, '收货单不存在、版本冲突或已确认。');
            }
            if (receipt.status !== 'DRAFT' || Number(body.expectedRevision) !== receipt.revision) {
                return failBiz(res, '收货单不存在、版本冲突或已确认。');
            }
            const order = erpOrders.find((x) => x.id === receipt.purchaseOrderId && x.status === 'OPEN');
            if (!order) return failBiz(res, '采购订单状态已变化，不能收货。');
            const items = erpGoodsReceiptItems.filter((x) => x.receiptId === receipt.id);
            const poMap = {};
            erpOrderItems.filter((x) => x.orderId === order.id).forEach((x) => { poMap[x.id] = x; });
            for (const item of items) {
                const source = poMap[item.orderItemId];
                if (!source) return failBiz(res, '收货来源行已失效。');
                if ((source.receivedQty || 0) + item.acceptedQty > source.orderedQty) {
                    return failBiz(res, '合格收货量超过订单剩余数量。');
                }
            }
            const now = Date.now();
            receipt.status = 'CONFIRMED';
            receipt.revision += 1;
            receipt.commandId = body.commandId;
            items.forEach((item) => { poMap[item.orderItemId].receivedQty = (poMap[item.orderItemId].receivedQty || 0) + item.acceptedQty; });
            return send(res, 200, null);
        }

        if (path === '/admin/erp/inventory' && req.method === 'GET') {
            const warehouseId = query.warehouseId || '';
            const materialId = query.materialId || '';
            const rows = erpInventory
                .filter((x) => x.orgId === erpOrgId)
                .filter((x) => !warehouseId || x.warehouseId === warehouseId)
                .filter((x) => !materialId || x.materialId === materialId)
                .sort((a, b) => (a.warehouseId < b.warehouseId ? -1 : a.warehouseId > b.warehouseId ? 1
                    : a.materialId < b.materialId ? -1 : a.materialId > b.materialId ? 1 : 0))
                .map((x) => ({ warehouseId: x.warehouseId, materialId: x.materialId, onHandQty: x.onHandQty,
                    reservedQty: x.reservedQty, availableQty: x.availableQty, inventoryAmount: x.inventoryAmount,
                    revision: x.revision }));
            return send(res, 200, page(rows, query));
        }
        if (path === '/admin/erp/inventory/flows' && req.method === 'GET') {
            const warehouseId = query.warehouseId || '';
            const materialId = query.materialId || '';
            const rows = erpInventoryFlows
                .filter((x) => x.orgId === erpOrgId)
                .filter((x) => !warehouseId || x.warehouseId === warehouseId)
                .filter((x) => !materialId || x.materialId === materialId)
                .sort((a, b) => (a.postedAt < b.postedAt ? 1 : a.postedAt > b.postedAt ? -1 : 0))
                .map((x) => ({ id: x.id, warehouseId: x.warehouseId, materialId: x.materialId, flowType: x.flowType,
                    sourceId: x.sourceId, sourceItemId: x.sourceItemId, quantity: x.quantity, amount: x.amount,
                    qtyAfter: x.qtyAfter, amountAfter: x.amountAfter, postedAt: x.postedAt }));
            return send(res, 200, page(rows, query));
        }

        if (path === '/admin/erp/stock-transfers' && req.method === 'GET') {
            const fromWh = query.fromWarehouseId || '';
            const toWh = query.toWarehouseId || '';
            const status = erpText(query.status).toUpperCase();
            const rows = erpStockTransfers
                .filter((x) => x.orgId === erpOrgId)
                .filter((x) => !fromWh || x.fromWarehouseId === fromWh)
                .filter((x) => !toWh || x.toWarehouseId === toWh)
                .filter((x) => !status || x.status === status)
                .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
                .map((x) => ({ id: x.id, transferNo: x.transferNo, fromWarehouseId: x.fromWarehouseId,
                    toWarehouseId: x.toWarehouseId, status: x.status, revision: x.revision, remark: x.remark,
                    createdAt: x.createdAt, postedAt: x.postedAt }));
            return send(res, 200, page(rows, query));
        }
        if (/^\/admin\/erp\/stock-transfers\/[^/]+$/.test(path) && req.method === 'GET') {
            const header = erpStockTransfers.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!header) return fail(res, 404, '资源不存在。');
            const items = erpStockTransferItems.filter((x) => x.transferId === header.id)
                .sort((a, b) => a.lineNo - b.lineNo)
                .map((x) => ({ id: x.id, lineNo: x.lineNo, materialId: x.materialId, quantity: x.quantity }));
            return send(res, 200, { id: header.id, transferNo: header.transferNo, fromWarehouseId: header.fromWarehouseId,
                toWarehouseId: header.toWarehouseId, status: header.status, revision: header.revision, remark: header.remark,
                createdAt: header.createdAt, postedAt: header.postedAt, items });
        }
        // 调拨只有 create + cancel + post：Items [MinLength1 MaxLength500]→400，其余 ErpStockTransferAdminService 全服务层 403 逐字
        if (path === '/admin/erp/stock-transfers/save' && req.method === 'POST') {
            const body = await readBody(req), items = Array.isArray(body.items) ? body.items : [];

            if (items.length === 0 || items.length > 500) return fail(res, 400, '请求参数错误。');
            if (erpText(body.fromWarehouseId) && body.fromWarehouseId === body.toWarehouseId) {
                return failBiz(res, '调出仓库和调入仓库不能相同。');
            }
            const isFour = (v) => { const n = Number(v); return !isNaN(n) && Math.abs(n - Number(n.toFixed(4))) < 1e-9; };
            const materialIds = items.map((x) => x.materialId);
            if (new Set(materialIds).size !== materialIds.length ||
                items.some((x) => !(Number(x.quantity) > 0) || !isFour(x.quantity))) {
                return failBiz(res, '调拨物料不能重复，数量必须大于零且最多四位小数。');
            }
            const whIds = [body.fromWarehouseId, body.toWarehouseId];
            if (!whIds.every((id) => erpWarehouses.some((x) => x.orgId === erpOrgId && x.enabled && x.id === id))) {
                return failBiz(res, '调拨仓库不在当前组织或已停用。');
            }
            if (!materialIds.every((mid) => erpMaterials.some((x) => x.orgId === erpOrgId && x.enabled &&
                    x.stockManaged && x.id === mid))) {
                return failBiz(res, '调拨物料必须属于当前组织且启用库存管理。');
            }

            const id = guid(), now = Date.now();
            erpStockTransfers.push({
                id, orgId: erpOrgId,
                transferNo: `TR${erpIsoDate(now).replace(/-/g, '')}${id.replace(/-/g, '').slice(16)}`,
                fromWarehouseId: body.fromWarehouseId, toWarehouseId: body.toWarehouseId,
                status: 'DRAFT', revision: 0, remark: erpText(body.remark) || null,
                createdAt: erpIsoTime(now), postedAt: null, commandId: null
            });
            items.forEach((line, index) => erpStockTransferItems.push({
                id: guid(), transferId: id, lineNo: index + 1, materialId: line.materialId, quantity: Number(line.quantity)
            }));
            return send(res, 200, id);
        }
        if (/^\/admin\/erp\/stock-transfers\/[^/]+\/cancel$/.test(path) && req.method === 'POST') {
            const body = await readBody(req);
            const transfer = erpStockTransfers.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);
            const changed = transfer && transfer.status === 'DRAFT' && Number(body.expectedRevision) === transfer.revision;

            if (!changed) return failBiz(res, '调拨单不存在、版本冲突或当前状态不能取消。');
            transfer.status = 'CANCELED';
            transfer.revision += 1;
            return send(res, 200, null);
        }
        if (/^\/admin\/erp\/stock-transfers\/[^/]+\/post$/.test(path) && req.method === 'POST') {
            const body = await readBody(req);
            const transfer = erpStockTransfers.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!erpText(body.commandId)) return failBiz(res, '过账命令ID不能为空。');
            if (!transfer) return failBiz(res, '调拨单不存在、版本冲突或已过账。');
            if (transfer.status === 'POSTED') {
                return transfer.commandId === body.commandId
                    ? send(res, 200, null)
                    : failBiz(res, '调拨单不存在、版本冲突或已过账。');
            }
            if (transfer.status !== 'DRAFT' || Number(body.expectedRevision) !== transfer.revision) {
                return failBiz(res, '调拨单不存在、版本冲突或已过账。');
            }
            const now = Date.now();
            transfer.status = 'POSTED';
            transfer.revision += 1;
            transfer.postedAt = erpIsoTime(now);
            transfer.commandId = body.commandId;
            return send(res, 200, null);
        }

        if (path === '/admin/erp/deliveries' && req.method === 'GET') {
            const warehouseId = query.warehouseId || '';
            const status = erpText(query.status).toUpperCase();
            const rows = erpDeliveries
                .filter((x) => x.orgId === erpOrgId)
                .filter((x) => !warehouseId || x.warehouseId === warehouseId)
                .filter((x) => !status || x.status === status)
                .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
                .map((x) => ({ id: x.id, deliveryNo: x.deliveryNo, salesOrderId: x.salesOrderId,
                    warehouseId: x.warehouseId, status: x.status, revision: x.revision,
                    createdAt: x.createdAt, postedAt: x.postedAt }));
            return send(res, 200, page(rows, query));
        }
        if (/^\/admin\/erp\/deliveries\/[^/]+$/.test(path) && req.method === 'GET') {
            const header = erpDeliveries.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!header) return fail(res, 404, '资源不存在。');
            const items = erpDeliveryItems.filter((x) => x.deliveryId === header.id)
                .sort((a, b) => a.lineNo - b.lineNo)
                .map((x) => ({ id: x.id, lineNo: x.lineNo, salesOrderItemId: x.salesOrderItemId,
                    materialId: x.materialId, quantity: x.quantity }));
            return send(res, 200, { id: header.id, deliveryNo: header.deliveryNo, salesOrderId: header.salesOrderId,
                warehouseId: header.warehouseId, status: header.status, revision: header.revision,
                createdAt: header.createdAt, postedAt: header.postedAt, items });
        }
        // 发货也只有创建端点：Items [MinLength1 MaxLength500]→400，其余 CreateDeliveryAsync 全服务层 403 逐字
        if (path === '/admin/erp/deliveries/save' && req.method === 'POST') {
            const body = await readBody(req), items = Array.isArray(body.items) ? body.items : [];

            if (items.length === 0 || items.length > 500) return fail(res, 400, '请求参数错误。');

            const isFour = (v) => { const n = Number(v); return !isNaN(n) && Math.abs(n - Number(n.toFixed(4))) < 1e-9; };
            const sourceIds = items.map((x) => x.salesOrderItemId);
            if (new Set(sourceIds).size !== sourceIds.length ||
                items.some((x) => !(Number(x.quantity) > 0) || !isFour(x.quantity))) {
                return failBiz(res, '发货来源行不能重复，数量必须大于零且最多四位小数。');
            }
            const order = erpSalesOrders.find((x) => x.orgId === erpOrgId && x.id === body.salesOrderId &&
                (x.status === 'OPEN' || x.status === 'DELIVERING'));
            if (!order) return failBiz(res, '销售订单不存在或当前状态不能发货。');
            if (!erpWarehouses.some((x) => x.orgId === erpOrgId && x.id === body.warehouseId && x.enabled)) {
                return failBiz(res, '仓库不在当前组织或已停用。');
            }
            const orderItems = erpSalesOrderItems.filter((x) => x.orderId === order.id);
            const orderItemMap = {};
            orderItems.forEach((x) => { orderItemMap[x.id] = x; });
            if (!sourceIds.every((sid) => orderItemMap[sid])) return failBiz(res, '发货来源行不属于该销售订单。');
            if (items.some((x) => orderItemMap[x.salesOrderItemId].deliveredQty + Number(x.quantity) >
                    orderItemMap[x.salesOrderItemId].quantity)) {
                return failBiz(res, '发货数量超过订单剩余数量。');
            }
            const materialIds = [...new Set(sourceIds.map((sid) => orderItemMap[sid].materialId))];
            if (!materialIds.every((mid) => erpMaterials.some((x) => x.orgId === erpOrgId && x.enabled &&
                    x.stockManaged && x.id === mid))) {
                return failBiz(res, '发货物料必须属于当前组织且启用库存管理。');
            }

            const now = Date.now();
            const id = guid();
            erpDeliveries.push({
                id, orgId: erpOrgId, warehouseId: body.warehouseId, salesOrderId: order.id,
                deliveryNo: `DL${erpIsoDate(now).replace(/-/g, '')}${id.replace(/-/g, '').slice(16)}`,
                status: 'DRAFT', revision: 0, createdAt: erpIsoTime(now), postedAt: null, commandId: null
            });
            items.forEach((line, index) => erpDeliveryItems.push({
                id: guid(), deliveryId: id, lineNo: index + 1, salesOrderItemId: line.salesOrderItemId,
                materialId: orderItemMap[line.salesOrderItemId].materialId, quantity: Number(line.quantity)
            }));
            return send(res, 200, id);
        }
        if (/^\/admin\/erp\/deliveries\/[^/]+\/post$/.test(path) && req.method === 'POST') {
            const body = await readBody(req);
            const delivery = erpDeliveries.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!erpText(body.commandId)) return failBiz(res, '过账命令ID不能为空。');
            if (!delivery) return failBiz(res, '发货单不存在、版本冲突或已过账。');
            if (delivery.status === 'POSTED') {
                return delivery.commandId === body.commandId
                    ? send(res, 200, null)
                    : failBiz(res, '发货单不存在、版本冲突或已过账。');
            }
            if (Number(body.expectedRevision) !== delivery.revision) {
                return failBiz(res, '发货单不存在、版本冲突或已过账。');
            }
            const now = Date.now();
            delivery.status = 'POSTED';
            delivery.revision += 1;
            delivery.postedAt = erpIsoTime(now);
            delivery.commandId = body.commandId;
            erpDeliveryItems.filter((x) => x.deliveryId === delivery.id).forEach((item) => {
                const orderItem = erpSalesOrderItems.find((x) => x.id === item.salesOrderItemId);

                if (orderItem) orderItem.deliveredQty = Number(orderItem.deliveredQty) + item.quantity;
            });
            const siblings = erpSalesOrderItems.filter((x) => x.orderId === delivery.salesOrderId);
            const order = erpSalesOrders.find((x) => x.id === delivery.salesOrderId);
            if (order) order.status = siblings.every((x) => x.deliveredQty >= x.quantity) ? 'COMPLETED' : 'DELIVERING';
            return send(res, 200, null);
        }

        if (path === '/admin/erp/purchase-orders' && req.method === 'GET') {
            return send(res, 200, page(erpDocListRows(erpOrders, erpOrgId, query, 'orderNo', null,
                (x) => ({ supplierId: x.supplierId || null, supplierName: x.supplierName || null })), query));
        }
        if (/^\/admin\/erp\/purchase-orders\/[^/]+$/.test(path) && req.method === 'GET') {
            const header = erpOrders.find((x) => x.orgId === erpOrgId && x.id === path.split('/')[4]);

            if (!header) return fail(res, 404, '资源不存在。');
            const items = erpOrderItems.filter((x) => x.orderId === header.id)
                .sort((a, b) => a.lineNo - b.lineNo)
                .map((x) => ({
                        id: x.id, lineNo: x.lineNo, materialId: x.materialId, materialName: x.materialName,
                        specification: x.specification, uomId: x.uomId, orderedQty: x.orderedQty,
                        unitPrice: x.unitPrice, taxRate: x.taxRate, expectedDate: x.expectedDate, remark: x.remark,
                        quotationItemId: x.quotationItemId || null,
                        requestAllocations: x.sourceRequestItemId
                            ? [{ requestItemId: x.sourceRequestItemId, quantity: x.orderedQty }]
                            : erpOrderItemLinks.filter((link) => link.targetItemId === x.id)
                                .map((link) => ({ requestItemId: link.sourceRequestItemId, quantity: link.relatedQty }))
                    }));
            return send(res, 200, {
                id: header.id, orderNo: header.orderNo, projectId: header.projectId, supplierId: header.supplierId,
                supplierName: header.supplierName, currencyId: header.currencyId, orderDate: header.orderDate,
                expectedDate: header.expectedDate, directPurchaseReason: header.directPurchaseReason,
                status: header.status, revision: header.revision, items
            });
        }
        if (path === '/admin/erp/purchase-orders/save' && req.method === 'POST') {
            const body = await readBody(req), items = Array.isArray(body.items) ? body.items : [];
            const directReason = erpText(body.directPurchaseReason);
            const allocsOf = (x) => (Array.isArray(x.requestAllocations) ? x.requestAllocations : []);

            if (items.length === 0) return fail(res, 400, '订单明细不能为空');
            if (directReason.length > 1000) return fail(res, 400, '直采原因过长');
            if (items.some((x) => !erpInRange(x.orderedQty, 0.0001, 99999999999999.9999))) return fail(res, 400, '订单数量越界');
            if (items.some((x) => !erpInRange(x.unitPrice, 0, 9999999999999999.9999))) return fail(res, 400, '订单单价越界');
            if (items.some((x) => !erpInRange(x.taxRate, 0, 1))) return fail(res, 400, '订单税率越界');
            if (items.some((x) => erpText(x.remark).length > 500)) return fail(res, 400, '订单行备注过长');
            if (items.some((x) => allocsOf(x).some((a) => !erpInRange(a.quantity, 0.0001, 99999999999999.9999)))) {
                return fail(res, 400, '订单请购来源数量越界');
            }

            const badAlloc = items.some((x) => {
                const allocs = allocsOf(x);

                return allocs.length > 0 && (allocs.some((a) => !a.requestItemId) ||
                    allocs.reduce((sum, a) => sum + Number(a.quantity), 0) !== Number(x.orderedQty) ||
                    new Set(allocs.map((a) => a.requestItemId)).size !== allocs.length);
            });

            if (badAlloc) return failBiz(res, '订单请购来源数量必须等于该行数量，且来源不能重复。');
            if (items.some((x) => allocsOf(x).length === 0) && !directReason) {
                return failBiz(res, '无请购来源的订单行必须填写直采原因。');
            }
            if (body.projectId && !erpProjects.some((x) => x.orgId === erpOrgId && x.id === body.projectId && x.enabled)) {
                return failBiz(res, '项目不在当前组织或已停用。');
            }
            const supplier = erpSuppliers.find((x) => x.orgId === erpOrgId && x.id === body.supplierId && x.enabled);

            if (!supplier) return failBiz(res, '供应商不在当前组织或已停用。');
            if (!erpCurrencies.some((x) => x.id === body.currencyId && x.enabled)) {
                return failBiz(res, '币种不存在或已停用。');
            }
            const materialIds = [...new Set(items.map((x) => x.materialId))];
            const materials = erpMaterials.filter((x) => x.orgId === erpOrgId && x.enabled && materialIds.includes(x.id));

            if (materials.length !== materialIds.length) return failBiz(res, '订单物料不在当前组织或已停用。');
            const materialMap = {};

            materials.forEach((x) => { materialMap[x.id] = x; });
            const requestItemIds = [...new Set(items.flatMap((x) => allocsOf(x).map((a) => a.requestItemId)))];
            const requestItems = erpPurchaseRequestItems.filter((x) => requestItemIds.includes(x.id));

            if (requestItems.length !== requestItemIds.length) return failBiz(res, '订单请购来源明细不存在。');
            const requestIds = [...new Set(requestItems.map((x) => x.requestId))];
            const requests = erpPurchaseRequests.filter((x) => x.orgId === erpOrgId &&
                x.status === 'APPROVED' && requestIds.includes(x.id));

            if (requests.length !== requestIds.length) return failBiz(res, '订单请购来源不在当前组织或已失效。');
            const requestItemMap = {};

            requestItems.forEach((x) => { requestItemMap[x.id] = x; });
            const quotationItemIds = [...new Set(items.filter((x) => x.quotationItemId).map((x) => x.quotationItemId))];
            const quotationItems = erpQuotationItems.filter((x) => quotationItemIds.includes(x.id));

            if (quotationItems.length !== quotationItemIds.length) return failBiz(res, '报价来源明细不存在。');
            const quotationIds = [...new Set(quotationItems.map((x) => x.quotationId))];
            const today = erpIsoDate(Date.now());
            const quotations = erpQuotations.filter((x) => x.orgId === erpOrgId && quotationIds.includes(x.id) &&
                x.supplierId === body.supplierId && x.currencyId === body.currencyId && x.status === 'SUBMITTED' &&
                (!x.validUntil || String(x.validUntil) >= today));

            if (quotations.length !== quotationIds.length) return failBiz(res, '报价来源与供应商或币种不一致。');
            const quotationMap = {}, quotationItemMap = {};

            quotations.forEach((x) => { quotationMap[x.id] = x; });
            quotationItems.forEach((x) => { quotationItemMap[x.id] = x; });
            const inquiryItemIds = [...new Set(quotationItems.map((x) => x.inquiryItemId))];
            const inquiryItems = erpInquiryItems.filter((x) => inquiryItemIds.includes(x.id));

            if (inquiryItems.length !== inquiryItemIds.length) return failBiz(res, '报价引用的询价明细不存在。');
            const inquiryItemMap = {};

            inquiryItems.forEach((x) => { inquiryItemMap[x.id] = x; });
            // 该询价行允许的请购来源来自直接来源字段或多来源 Link。
            const inquiryRequestSources = {};
            inquiryItems.forEach((x) => {
                if (x.sourceRequestItemId)
                    (inquiryRequestSources[x.id] = inquiryRequestSources[x.id] || new Set()).add(x.sourceRequestItemId);
            });
            erpInquiryItemLinks.filter((x) => inquiryItemIds.includes(x.targetItemId)).forEach((x) => {
                (inquiryRequestSources[x.targetItemId] = inquiryRequestSources[x.targetItemId] || new Set())
                    .add(x.sourceRequestItemId);
            });
            for (const line of items) {
                const material = materialMap[line.materialId];

                for (const allocation of allocsOf(line)) {
                    const requestItem = requestItemMap[allocation.requestItemId];

                    if (requestItem.materialId !== material.id || requestItem.uomId !== material.baseUomId) {
                        return failBiz(res, '订单请购来源物料或单位不一致。');
                    }
                    if (Number(requestItem.orderedQty || 0) + Number(allocation.quantity) > Number(requestItem.quantity)) {
                        return failBiz(res, '订单请购来源数量超过当前可下单数量。');
                    }
                }
                if (!line.quotationItemId) continue;
                const quotationItem = quotationItemMap[line.quotationItemId];
                const inquiryItem = inquiryItemMap[quotationItem.inquiryItemId];

                if (inquiryItem.materialId !== material.id || inquiryItem.uomId !== material.baseUomId ||
                    Number(quotationItem.orderedQty || 0) + Number(line.orderedQty) > Number(quotationItem.quantity)) {
                    return failBiz(res, '订单报价来源物料、单位或可用数量不一致。');
                }
                if (quotationMap[quotationItem.quotationId].inquiryId !== inquiryItem.inquiryId) {
                    return failBiz(res, '报价与询价来源不一致。');
                }
                const allowed = inquiryRequestSources[inquiryItem.id];

                if (allowed && (allocsOf(line).length === 0 ||
                        allocsOf(line).some((a) => !allowed.has(a.requestItemId)))) {
                    return failBiz(res, '订单请购分配必须来自该报价对应的询价来源。');
                }
            }

            const id = body.id || guid();
            const now = Date.now();
            const expectedDate = body.expectedDate ? erpIsoDate(new Date(body.expectedDate).getTime()) : null;
            let orderNo = erpDocNo('PO');

            if (body.id) {
                if (body.revision === undefined || body.revision === null || body.revision === '') {
                    return failBiz(res, '修改订单需要 revision。');
                }
                const header = erpOrders.find((x) => x.orgId === erpOrgId && x.id === id &&
                    x.status === 'DRAFT' && x.revision === Number(body.revision));

                if (!header) return failBiz(res, '订单不存在、已提交或已被其他人修改。');
                orderNo = header.orderNo;
                Object.assign(header, {
                    projectId: body.projectId || null, supplierId: supplier.id, supplierName: supplier.name,
                    currencyId: body.currencyId, expectedDate, directPurchaseReason: directReason || null,
                    revision: header.revision + 1
                });
                const oldItemIds = erpOrderItems.filter((x) => x.orderId === id).map((x) => x.id);
                for (let i = erpOrderItemLinks.length - 1; i >= 0; i--)
                    if (oldItemIds.includes(erpOrderItemLinks[i].targetItemId)) erpOrderItemLinks.splice(i, 1);
                removeBy(erpOrderItems, 'orderId', id);
            } else {
                erpOrders.push({
                    id, orgId: erpOrgId, orderNo, projectId: body.projectId || null, supplierId: supplier.id,
                    supplierName: supplier.name, currencyId: body.currencyId, orderDate: erpIsoDate(now),
                    expectedDate, directPurchaseReason: directReason || null, status: 'DRAFT',
                    revision: 0, createdAt: erpIsoTime(now)
                });
            }
            items.forEach((line, index) => {
                const material = materialMap[line.materialId];
                const allocations = allocsOf(line);
                const row = {
                    id: guid(), orderId: id, lineNo: index + 1, materialId: material.id,
                    materialName: material.name, specification: material.specification, uomId: material.baseUomId,
                    orderedQty: Number(line.orderedQty), unitPrice: Number(line.unitPrice),
                    taxRate: Number(line.taxRate),
                    quotationItemId: line.quotationItemId || null,
                    sourceRequestItemId: allocations.length === 1 ? allocations[0].requestItemId : null,
                    expectedDate: line.expectedDate ? erpIsoDate(new Date(line.expectedDate).getTime()) : null,
                    remark: erpText(line.remark) || null
                };

                erpOrderItems.push(row);
                if (allocations.length > 1)
                    allocations.forEach((allocation) => erpOrderItemLinks.push({
                        targetItemId: row.id,
                        sourceRequestItemId: allocation.requestItemId,
                        relatedQty: Number(allocation.quantity)
                    }));
            });
            return send(res, 200, id);
        }
    }

    // ===== Workflow / OA：applications + routes 管理端（V2，全局定义，非 org 作用域）=====
    // 校验全部走服务层 UserFriendlyException → 403 + code 1300001（Contracts 无 [Required]，不经 MVC 400）。
    // 文案逐字取自 WorkflowApplicationAdminService / WorkflowRouteAdminService。
    if (path === '/admin/workflow/applications' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const kw = erpText(query.keyword);
        const rows = workflowApplications.filter((a) => {
            if (query.businessSystemCode && a.businessSystemCode !== query.businessSystemCode) return false;
            if (query.applicationType && a.applicationType !== query.applicationType) return false;
            if (query.category && a.category !== query.category) return false;
            if (query.enabled && String(a.enabled) !== query.enabled) return false;
            if (kw && !(a.applicationCode.includes(kw) || a.applicationName.includes(kw))) return false;
            return true;
        }).sort((a, b) => a.applicationCode.localeCompare(b.applicationCode));
        return send(res, 200, page(rows, query));
    }
    if (/^\/admin\/workflow\/applications\/[^/]+$/.test(path) && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = workflowApplications.find((a) => a.id === path.split('/').pop());
        if (!row) return fail(res, 404, '资源不存在。');
        return send(res, 200, row);
    }
    if (path === '/admin/workflow/applications/save' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const body = await readBody(req);
        const code = erpText(body.applicationCode), name = erpText(body.applicationName);
        const bsc = erpText(body.businessSystemCode), category = erpText(body.category);
        const type = erpText(body.applicationType).toLowerCase() || 'dynamic';
        const bizType = erpText(body.bizType).toLowerCase() || null;
        if (!code) return failBiz(res, '应用编码不能为空。');
        if (!name) return failBiz(res, '应用名称不能为空。');
        if (!bsc) return failBiz(res, '业务系统不能为空。');
        if (!category) return failBiz(res, '应用分类不能为空。');
        if (!erpText(body.applicationType)) return failBiz(res, '应用类型不能为空。');
        if (type !== 'dynamic' && type !== 'business') return failBiz(res, '应用类型只支持 dynamic / business。');
        if (type === 'business' && !bizType) return failBiz(res, 'Business Bound 应用必须指定 bizType。');
        const id = body.id || guid();
        const current = body.id ? workflowApplications.find((a) => a.id === id) : null;
        if (body.id && !current) return failBiz(res, 'Workflow Application 不存在。');
        // 首次发布后 code/type/bizType 不可改（currentVersionId 非空即已发布）
        if (current && current.currentVersionId &&
            (code.toLowerCase() !== current.applicationCode || type !== current.applicationType ||
             (bizType || null) !== current.bizType)) {
            return failBiz(res, '应用发布后不能修改 applicationCode、applicationType 或 bizType，请创建新的应用定义。');
        }
        if (workflowApplications.some((a) => a.id !== id && a.applicationCode === code.toLowerCase() &&
                a.businessSystemCode === bsc.toLowerCase())) {
            return failBiz(res, 'Workflow Application 编码已存在。');
        }
        const fields = {
            applicationCode: code.toLowerCase(), applicationName: name,
            businessSystemCode: bsc.toLowerCase(), category, applicationType: type,
            bizType, description: erpText(body.description) || null, enabled: body.enabled === undefined ? true : !!body.enabled
        };
        if (current) Object.assign(current, fields, { updatedAt: new Date().toISOString() });
        else workflowApplications.push({
            id, currentVersionId: null, currentVersionNo: null,
            createdAt: new Date().toISOString(), updatedAt: null, ...fields
        });
        return send(res, 200, id);
    }

    if (path === '/admin/workflow/routes' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const rows = workflowRoutes.filter((r) => {
            if (query.bizType && r.bizType !== query.bizType.toLowerCase()) return false;
            if (query.enabled && String(r.enabled) !== query.enabled) return false;
            if (query.organizationId && String(r.organizationId || '') !== query.organizationId) return false;
            return true;
        }).map(wfRouteDto).sort((a, b) => (b.priority - a.priority) || String(a.createdAt).localeCompare(b.createdAt));
        return send(res, 200, page(rows, query));
    }
    if (path === '/admin/workflow/routes/save' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const body = await readBody(req);
        const bizType = erpText(body.bizType).toLowerCase();
        if (!bizType) return failBiz(res, 'bizType 不能为空。');
        const app = wfAppOf(body.applicationId);
        if (!app || !app.enabled) return failBiz(res, 'Workflow Application 不存在或已停用。');
        if (app.applicationType !== 'business') return failBiz(res, 'Workflow Route 只能指向 Business Bound 应用。');
        if (app.bizType !== bizType) return failBiz(res, 'Workflow Route 的 bizType 与目标应用不一致。');
        if (!app.currentVersionId) return failBiz(res, 'Workflow Route 只能指向已有发布版本的应用。');
        const organizationId = body.organizationId || null;
        if (organizationId && !loginOrgs.some((o) => o.orgId === organizationId)) {
            return failBiz(res, '组织不存在或已停用。');
        }
        if (!body.ruleSchema || typeof body.ruleSchema !== 'object' || Array.isArray(body.ruleSchema)) {
            return failBiz(res, 'Workflow Route Rule 必须是 JSON 对象。');
        }
        const isDefault = Object.keys(body.ruleSchema).length === 0;
        const id = body.id || guid();
        if (isDefault && body.enabled !== false) {
            const dupDefault = workflowRoutes.some((r) => r.id !== id && r.enabled && r.bizType === bizType &&
                String(r.organizationId || '') === String(organizationId || '') &&
                Object.keys(r.ruleSchema).length === 0);
            if (dupDefault) return failBiz(res, '同一业务类型和组织只能配置一条启用的默认流程路由。');
        }
        const fields = {
            bizType, organizationId, applicationId: body.applicationId, ruleSchema: body.ruleSchema,
            priority: Number(body.priority || 0), enabled: body.enabled === undefined ? true : !!body.enabled
        };
        const current = body.id ? workflowRoutes.find((r) => r.id === id) : null;
        if (body.id && !current) return failBiz(res, 'Workflow Route 不存在。');
        if (current) Object.assign(current, fields, { updatedAt: new Date().toISOString() });
        else workflowRoutes.push({ id, createdAt: new Date().toISOString(), updatedAt: null, ...fields });
        return send(res, 200, id);
    }
    if (/^\/admin\/workflow\/routes\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const id = path.split('/').pop();
        if (!workflowRoutes.some((r) => r.id === id)) return failBiz(res, 'Workflow Route 不存在。');
        removeBy(workflowRoutes, 'id', id);
        return send(res, 200, null);
    }
    if (path === '/admin/workflow/routes/resolve-preview' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const body = await readBody(req);
        const bizType = erpText(body.bizType).toLowerCase();
        if (!bizType) return failBiz(res, 'bizType 不能为空。');
        const orgId = body.organizationId || null;
        // 桩只做忠实骨架：默认路由（ruleSchema={}）命中，带条件的规则不在桩里复刻 ruleEvaluator，
        // 候选/优先级/同优先级冲突的判定与 Core 一致。真实规则求值待真机复测。
        const rows = workflowRoutes.filter((r) => {
            const app = wfAppOf(r.applicationId);
            if (r.bizType !== bizType || !r.enabled || !app || !app.enabled || !app.currentVersionId) return false;
            if (orgId) return !r.organizationId || r.organizationId === orgId;
            return !r.organizationId;
        }).map((r) => ({
            routeId: r.id, applicationId: r.applicationId,
            applicationCode: wfAppOf(r.applicationId).applicationCode, priority: r.priority,
            matched: Object.keys(r.ruleSchema).length === 0
        })).sort((a, b) => (b.priority - a.priority));
        const matched = rows.filter((r) => r.matched);
        const result = { selectedRouteId: null, selectedApplicationId: null, candidates: rows };
        if (matched.length) {
            const topPriority = Math.max(...matched.map((r) => r.priority));
            const top = matched.filter((r) => r.priority === topPriority);
            if (top.length > 1) return failBiz(res, 'Workflow Route 同优先级命中多条，请调整路由规则或优先级。');
            result.selectedRouteId = top[0].routeId;
            result.selectedApplicationId = top[0].applicationId;
        }
        return send(res, 200, result);
    }

    // 流程实例监控与终止均走 V2 Runtime；终止进入 terminated，不再落旧 V1 表。
    if (path === '/admin/workflow/instances' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const kw = erpText(query.keyword);
        const status = erpText(query.status).toLowerCase();
        const bizType = erpText(query.bizType).toLowerCase();
        const bsc = erpText(query.businessSystemCode);
        const rows = workflowInstances.filter((x) => {
            if (status && x.status !== status) return false;
            if (bizType && x.bizType !== bizType) return false;
            if (bsc && x.businessSystemCode !== bsc) return false;
            if (kw && !(x.instanceNo.includes(kw) || x.title.includes(kw) || x.bizId.includes(kw))) return false;
            return true;
        }).sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
        return send(res, 200, page(rows, query));
    }
    // 实例详情（V2 GET .../instances/{id} → WorkflowInstanceView）：header 取实例行、tasks 取详情种子；
    // 未命中走 Core 的 SuccessOrNotFound → 404 包络「资源不存在。」；管理员（monitor）恒可见。
    if (/^\/admin\/workflow\/instances\/[^/]+$/.test(path) && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const id = path.split('/')[4];
        const instance = workflowInstances.find((x) => x.id === id);
        if (!instance) return fail(res, 404, '资源不存在。');
        const detail = workflowInstanceDetails[id] || { starterName: null, tasks: [] };
        return send(res, 200, {
            id: instance.id, instanceNo: instance.instanceNo, title: instance.title, status: instance.status,
            bizType: instance.bizType, bizId: instance.bizId, starterName: detail.starterName,
            startedAt: instance.startedAt, completedAt: instance.completedAt, tasks: detail.tasks
        });
    }
    // 实例时间线（V2 GET .../instances/{id}/timeline → List<WorkflowTimelineItem>）：
    // Core 对缺失实例与无权限都返回 Success([])，所以本端点不 404；description 已是服务端解析后的中文。
    if (/^\/admin\/workflow\/instances\/[^/]+\/timeline$/.test(path) && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const id = path.split('/')[4];
        const detail = workflowInstanceDetails[id];
        return send(res, 200, detail ? detail.events : []);
    }
    if (/^\/admin\/workflow\/instances\/[^/]+\/terminate$/.test(path) && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const id = path.split('/')[4];
        const instance = workflowInstances.find((x) => x.id === id);
        if (!instance || instance.status !== 'running') return failBiz(res, '流程实例不存在或已结束。');
        const body = await readBody(req);
        const now = new Date().toISOString();
        const comment = erpText(body.comment) || '管理员终止流程';
        instance.status = 'terminated';
        instance.completedAt = now;
        instance.terminateComment = comment;
        const detail = workflowInstanceDetails[id];
        if (detail) {
            detail.tasks.forEach((task) => {
                if (task.status === 'pending') {
                    task.status = 'cancelled';
                    task.completedAt = now;
                }
            });
            detail.events.push({
                sequence: detail.events.length + 1,
                eventType: 'instance_terminated',
                nodeKey: null,
                operatorUserId: user.id,
                operatorName: user.account,
                description: '流程已终止',
                comment,
                occurredAt: now
            });
        }
        return send(res, 200, null);
    }

    // ===== Game 目录（community 域，Admin GET/GET{id}/save/sync-steam）=====
    // 校验分层照 Core：SaveGameAdminInput.Name 有 [Required] → 缺失走 MVC 400；服务层 UserFriendlyException → 403。
    // 排序 UpdatedAt desc, CreatedAt desc；无 delete 端点（启停随 save.enabled）。文案逐字取 GameAdminService。
    if (path === '/admin/games' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const kw = erpText(query.keyword).toLowerCase();
        const platform = erpText(query.platform).toLowerCase();
        const enabledRaw = erpText(query.enabled);
        const rows = games.filter((x) => {
            if (enabledRaw === 'true' && !x.enabled) return false;
            if (enabledRaw === 'false' && x.enabled) return false;
            if (platform && !x.platforms.some((p) => p.platform === platform)) return false;
            if (kw && !(`${x.name}${x.nameEn || ''}${x.developer || ''}`.toLowerCase().includes(kw))) return false;
            return true;
        }).sort((a, b) => (String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))) ||
            String(b.createdAt).localeCompare(String(a.createdAt)));
        return send(res, 200, page(rows.map(gameListDto), query));
    }
    if (path === '/admin/games/save' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // [Required] Name：null/空串先被 MVC 挡成 400（不进服务）
        if (body.name === null || body.name === undefined || body.name === '') {
            return fail(res, 400, 'The Name field is required.');
        }
        const name = String(body.name).trim();
        if (!name) return failBiz(res, '游戏名称不能为空。');
        if (Number(body.score) < 0) return failBiz(res, '游戏评分不能小于 0。');
        const now = new Date().toISOString();
        const gameNow2 = Date.now();
        let game = null;
        if (body.id) {
            game = games.find((x) => x.id === body.id) || null;
            if (!game) return failBiz(res, '游戏不存在。');
        } else {
            game = { id: 'g-' + gameNow2.toString(36), platforms: [], followCount: 0, community: null,
                createdAt: now, updatedAt: null };
        }
        // BuildPlatformsAsync：仅在 Platforms!=null 时重建；空/重复/外部编号被他游占用，全部 403
        let newPlatforms = null;
        if (body.platforms !== null && body.platforms !== undefined) {
            const list = Array.isArray(body.platforms) ? body.platforms : [];
            const norm = list.map((p) => ({
                platform: String(p.platform == null ? '' : p.platform).trim().toLowerCase(),
                externalId: String(p.externalId == null ? '' : p.externalId).trim(),
                url: erpText(p.url) || null
            }));
            if (norm.some((p) => !p.platform || !p.externalId)) return failBiz(res, '游戏平台与外部编号不能为空。');
            const seen = new Set();
            for (const p of norm) {
                const key = p.platform + '\n' + p.externalId;
                if (seen.has(key)) return failBiz(res, '游戏平台映射存在重复项。');
                seen.add(key);
            }
            const clash = games.some((g) => g.id !== game.id && g.platforms.some((gp) =>
                norm.some((p) => p.platform === gp.platform && p.externalId === gp.externalId)));
            if (clash) return failBiz(res, '游戏平台外部编号已关联其他游戏。');
            const oldByKey = new Map(game.platforms.map((p) => [p.platform + '\n' + p.externalId, p]));
            newPlatforms = norm.map((p) => {
                const old = oldByKey.get(p.platform + '\n' + p.externalId);
                return { platform: p.platform, externalId: p.externalId, url: p.url,
                    externalUpdatedAt: old ? old.externalUpdatedAt : null,
                    priceChangeNumber: old ? old.priceChangeNumber : null, syncedAt: old ? old.syncedAt : null };
            });
        }
        const boardId = body.forumBoardId || null;
        const sessionId = body.chatSessionId || null;
        Object.assign(game, {
            name, nameEn: erpText(body.nameEn) || null, cover: erpText(body.cover) || null,
            banner: erpText(body.banner) || null, description: erpText(body.description) || null,
            developer: erpText(body.developer) || null, publisher: erpText(body.publisher) || null,
            releaseDate: erpText(body.releaseDate) ? String(body.releaseDate).slice(0, 10) : null,
            officialUrl: erpText(body.officialUrl) || null, score: Number(body.score) || 0,
            enabled: body.enabled === undefined ? true : !!body.enabled,
            community: boardId || sessionId ? { forumBoardId: boardId, chatSessionId: sessionId } : null,
            updatedAt: now
        });
        if (newPlatforms !== null) game.platforms = newPlatforms;
        if (!games.some((x) => x.id === game.id)) games.push(game);
        return send(res, 200, game.id);
    }
    // sync-steam 是外部 Steam 目录同步（真机由 Core/外部执行）；桩只回成功占位，不改数据、不臆造同步结果。
    if (path === '/admin/games/sync-steam' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        return send(res, 200, null);
    }
    if (/^\/admin\/games\/[^/]+$/.test(path) && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const id = path.split('/')[3];
        const game = games.find((x) => x.id === id);
        if (!game) return fail(res, 404, '资源不存在。');
        const detail = gameListDto(game);
        detail.description = game.description;
        detail.officialUrl = game.officialUrl;
        detail.community = game.community;
        return send(res, 200, detail);
    }

    // ===== OA 公告（admin/oa/notices，business_system=oa，与 workflow 平级）=====
    // 分层：SaveOaNoticeInput 的 Title/Content/NoticeType [Required]、Targets [MinLength1] → 缺失/空 400；
    // 服务级 UserFriendlyException → 403/1300001，文案逐字取 OaAdminService。新建强制草稿，发布/下线/删除有状态约束。
    if (path === '/admin/oa/notices' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const kw = erpText(query.keyword);
        const statusRaw = erpText(query.status);
        const ntype = erpText(query.noticeType).toUpperCase();
        const rows = oaNotices.filter((x) => {
            if (statusRaw !== '' && x.status !== Number(statusRaw)) return false;
            if (ntype && x.noticeType !== ntype) return false;
            if (kw && !x.title.includes(kw)) return false;
            return true;
        }).sort((a, b) => (Number(b.isTop) - Number(a.isTop)) ||
            String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')) ||
            String(b.createdAt).localeCompare(String(a.createdAt)));
        return send(res, 200, page(rows.map(oaNoticeListDto), query));
    }
    if (path === '/admin/oa/notices/save' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.title === null || body.title === undefined || body.title === '') return fail(res, 400, 'The Title field is required.');
        if (body.content === null || body.content === undefined || body.content === '') return fail(res, 400, 'The Content field is required.');
        if (body.noticeType === null || body.noticeType === undefined || body.noticeType === '') return fail(res, 400, 'The NoticeType field is required.');
        if (!Array.isArray(body.targets) || body.targets.length === 0) return fail(res, 400, 'The Targets field is required.');
        const title = String(body.title).trim();
        const content = String(body.content).trim();
        const noticeType = String(body.noticeType).trim().toUpperCase();
        const existing = body.id ? oaNotices.find((x) => x.id === body.id) : null;
        if (body.id && !existing) return failBiz(res, '公告不存在。');
        // NormalizeTargets：按 (type,targetId) 去重；含 ALL 折叠为单一 ALL；否则必须 DEPT/USER 且带 targetId
        const uniq = [];
        const keyset = new Set();
        (body.targets || []).forEach((t) => {
            const type = String(t && t.targetType || '').trim().toUpperCase();
            const targetId = t && t.targetId ? String(t.targetId) : null;
            const key = type + '|' + (targetId || '');
            if (keyset.has(key)) return;
            keyset.add(key);
            uniq.push({ type, targetId });
        });
        let targets;
        if (uniq.some((t) => t.type === 'ALL')) {
            targets = [{ targetType: 'ALL', targetId: null }];
        } else {
            if (uniq.length === 0) return failBiz(res, '公告必须设置可见范围。');
            for (const t of uniq) {
                if (t.type !== 'DEPARTMENT' && t.type !== 'USER') return failBiz(res, '公告可见范围类型不正确。');
                if (!t.targetId) return failBiz(res, '部门或人员可见范围必须指定目标。');
            }
            targets = uniq.map((t) => ({ targetType: t.type, targetId: t.targetId }));
        }
        const now = new Date().toISOString();
        const expireAt = body.expireAt ? String(body.expireAt) : null;
        if (existing) {
            // 更新保留 status（save 不改状态），重建 targets
            Object.assign(existing, { title, content, noticeType, isTop: !!body.isTop, expireAt, targets, updatedAt: now });
            return send(res, 200, existing.id);
        }
        const created = {
            id: 'oa-n-' + Date.now().toString(36), title, content, noticeType, status: 0, isTop: !!body.isTop,
            publishAt: null, expireAt, readCount: 0, targets, createdAt: now, updatedAt: now
        };
        oaNotices.push(created);
        return send(res, 200, created.id);
    }
    // 发布：不存在→403 公告不存在。；已发布 no-op；否则置已发布并盖 publishAt（桩不铺开通知派发）
    if (/^\/admin\/oa\/notices\/[^/]+\/publish$/.test(path) && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const notice = oaNotices.find((x) => x.id === path.split('/')[4]);
        if (!notice) return failBiz(res, '公告不存在。');
        if (notice.status !== 1) {
            notice.status = 1;
            notice.publishAt = new Date().toISOString();
            notice.updatedAt = notice.publishAt;
        }
        return send(res, 200, null);
    }
    // 下线：仅对已发布生效；其它状态 Core 的 Updateable where status==Published 影响 0 行仍返回成功
    if (/^\/admin\/oa\/notices\/[^/]+\/offline$/.test(path) && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const notice = oaNotices.find((x) => x.id === path.split('/')[4]);
        if (notice && notice.status === 1) {
            notice.status = 2;
            notice.updatedAt = new Date().toISOString();
        }
        return send(res, 200, null);
    }
    if (/^\/admin\/oa\/notices\/[^/]+$/.test(path) && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const notice = oaNotices.find((x) => x.id === path.split('/')[4]);
        if (!notice) return fail(res, 404, '资源不存在。');
        const detail = oaNoticeListDto(notice);
        detail.content = notice.content;
        detail.targets = notice.targets.map((t) => ({ targetType: t.targetType, targetId: t.targetId }));
        return send(res, 200, detail);
    }
    // 删除：不存在→成功 no-op（Core 直接 return）；已发布→403 需先下线；否则级联删 read/target
    if (/^\/admin\/oa\/notices\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const idx = oaNotices.findIndex((x) => x.id === path.split('/')[4]);
        if (idx < 0) return send(res, 200, null);
        if (oaNotices[idx].status === 1) return failBiz(res, '已发布公告请先下线再删除。');
        oaNotices.splice(idx, 1);
        return send(res, 200, null);
    }

    // ===== OA 申请只读列表 + 会议室维护（admin/oa）=====
    // 申请排序 CreatedAt desc，query keyword/applicantUserId/status(short)/from/to(createdAt 区间)；投影带 applicantName。
    if (/^\/admin\/oa\/(leaves|trips|expenses)$/.test(path) && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const kind = path.split('/')[3];
        const source = kind === 'leaves' ? oaLeaves : kind === 'trips' ? oaTrips : oaExpenses;
        const kw = erpText(query.keyword);
        const applicant = erpText(query.applicantUserId);
        const statusRaw = erpText(query.status);
        const from = erpText(query.from);
        const to = erpText(query.to);
        const rows = source.filter((x) => {
            if (statusRaw !== '' && x.status !== Number(statusRaw)) return false;
            if (applicant && x.applicantUserId !== applicant) return false;
            if (from && x.createdAt < from) return false;
            if (to && x.createdAt > (to.length === 10 ? to + 'T23:59:59.999Z' : to)) return false;
            if (kw) {
                const hay = `${x.requestNo}${x.reason}${x.applicantName}${x.destination || ''}`;
                if (!hay.includes(kw)) return false;
            }
            return true;
        }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return send(res, 200, page(rows, query));
    }
    // 会议室：list 返回全量 List（Core 不分页），save 走 [Required]/[Range] 与 not-found 403，delete 有未结束会议 403
    if (path === '/admin/oa/meeting-rooms' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const rows = oaRooms.slice().sort((a, b) => (a.sort - b.sort) || String(a.name).localeCompare(String(b.name)));
        return send(res, 200, rows.map((x) => ({ id: x.id, name: x.name, location: x.location, capacity: x.capacity, equipment: x.equipment, description: x.description, enabled: x.enabled, sort: x.sort })));
    }
    if (path === '/admin/oa/meeting-rooms/save' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (body.location === null || body.location === undefined || body.location === '') return fail(res, 400, 'The Location field is required.');
        if (!erpInRange(body.capacity, 1, 10000)) return fail(res, 400, 'The field Capacity must be between 1 and 10000.');
        const now = new Date().toISOString();
        if (body.id) {
            const room = oaRooms.find((x) => x.id === body.id);
            if (!room) return failBiz(res, '会议室不存在。');
            Object.assign(room, { name: String(body.name).trim(), location: String(body.location).trim(),
                capacity: Number(body.capacity), equipment: erpText(body.equipment) || null,
                description: erpText(body.description) || null, enabled: !!body.enabled, sort: Number(body.sort) || 0 });
            return send(res, 200, room.id);
        }
        const created = { id: 'oa-room-' + Date.now().toString(36), name: String(body.name).trim(),
            location: String(body.location).trim(), capacity: Number(body.capacity),
            equipment: erpText(body.equipment) || null, description: erpText(body.description) || null,
            enabled: body.enabled === undefined ? true : !!body.enabled, sort: Number(body.sort) || 0, activeScheduledMeeting: false };
        oaRooms.push(created);
        return send(res, 200, created.id);
    }
    if (/^\/admin\/oa\/meeting-rooms\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const idx = oaRooms.findIndex((x) => x.id === path.split('/')[4]);
        if (idx < 0) return send(res, 200, null);
        if (oaRooms[idx].activeScheduledMeeting) return failBiz(res, '会议室存在未结束会议，不能删除。');
        oaRooms.splice(idx, 1);
        return send(res, 200, null);
    }

    // OA 会议（OaMeetingAdminController）：list/detail(404)/cancel/actions。管理端只读+取消，无 create/edit。
    if (path === '/admin/oa/meetings' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (query.from && query.to && new Date(query.to) <= new Date(query.from)) return failBiz(res, '查询结束时间必须晚于开始时间。');
        const keyword = (query.keyword || '').trim();
        const status = shortOrNull(query.status);
        const rows = oaMeetings.filter((x) => {
            if (query.roomId && x.roomId !== query.roomId) return false;
            if (query.organizerUserId && x.organizerUserId !== query.organizerUserId) return false;
            if (status !== null && x.status !== status) return false;
            if (query.from && !(new Date(x.endAt) > new Date(query.from))) return false;
            if (query.to && !(new Date(x.startAt) < new Date(query.to))) return false;
            if (keyword && !String(x.title).includes(keyword)) return false;
            return true;
        }).sort((a, b) => String(b.startAt).localeCompare(String(a.startAt)) || String(a.id).localeCompare(String(b.id)));
        return send(res, 200, page(rows.map((x) => ({ id: x.id, title: x.title, organizerUserId: x.organizerUserId,
            roomId: x.roomId, startAt: x.startAt, endAt: x.endAt, status: x.status, revision: x.revision })), query));
    }
    if (/^\/admin\/oa\/meetings\/[^/]+$/.test(path) && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const meeting = oaMeetings.find((x) => x.id === path.split('/')[4]);
        if (!meeting) return fail(res, 404, '资源不存在。');
        return send(res, 200, { id: meeting.id, title: meeting.title, organizerUserId: meeting.organizerUserId,
            roomId: meeting.roomId, startAt: meeting.startAt, endAt: meeting.endAt, status: meeting.status,
            revision: meeting.revision, description: meeting.description, minutes: meeting.minutes,
            memberIds: oaMeetingMembers.filter((m) => m.meetingId === meeting.id).map((m) => m.userId) });
    }
    if (/^\/admin\/oa\/meetings\/[^/]+\/cancel$/.test(path) && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const id = path.split('/')[4];
        const body = await readBody(req);
        // [Required, StringLength(500)] → MVC 400；命令ID/空白原因在进服务后 403
        if (body.reason === null || body.reason === undefined || body.reason === '') return fail(res, 400, 'The Reason field is required.');
        if (String(body.reason).length > 500) return fail(res, 400, 'The field Reason must be a string with a maximum length of 500.');
        const commandId = (body.commandId || '').trim();
        const reason = String(body.reason).trim();
        if (!commandId || !reason) return failBiz(res, '处置命令ID与原因不能为空。');
        const meeting = oaMeetings.find((x) => x.id === id);
        const changed = (meeting && meeting.status === 0 && meeting.revision === Number(body.expectedRevision)) ? 1 : 0;
        const previous = oaMeetingActions.find((a) => a.commandId === commandId);
        if (changed === 0) {
            if (previous && previous.meetingId === id && previous.operatorUserId === user.id && previous.reason === reason) return send(res, 200, null);
            return failBiz(res, '会议不存在、版本冲突或当前状态不能取消。');
        }
        if (previous) return failBiz(res, '命令ID已用于其他处置。');
        meeting.status = 1;
        meeting.revision += 1;
        oaMeetingActions.push({ id: guid(), meetingId: id, commandId, operatorUserId: user.id, reason, occurredAt: new Date().toISOString() });
        return send(res, 200, null);
    }
    if (/^\/admin\/oa\/meetings\/[^/]+\/actions$/.test(path) && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const id = path.split('/')[4];
        if (!oaMeetings.find((x) => x.id === id)) return failBiz(res, '会议不存在。');
        return send(res, 200, oaMeetingActions.filter((a) => a.meetingId === id).sort((a, b) => String(a.occurredAt).localeCompare(String(b.occurredAt)))
            .map((a) => ({ operatorUserId: a.operatorUserId, reason: a.reason, occurredAt: a.occurredAt })));
    }

    // School 学校组织 schools 段（SchoolOrgAdminController）：list / save / delete（Core 无单条 GET，编辑靠行数据回填）。无 org 作用域。
    if (path === '/admin/school/org/schools' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const rows = erpFilter(schoolInfos.slice(), query, ['code', 'name', 'shortName'], 'code');
        return send(res, 200, page(rows.map(schoolDtoOf), query));
    }
    if (path === '/admin/school/org/schools/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // [Required]/[StringLength] → MVC 400
        if (body.code === null || body.code === undefined || body.code === '') return fail(res, 400, 'The Code field is required.');
        if (String(body.code).length > 40) return fail(res, 400, 'The field Code must be a string with a maximum length of 40.');
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (String(body.name).length > 150) return fail(res, 400, 'The field Name must be a string with a maximum length of 150.');
        if (body.shortName && String(body.shortName).length > 100) return fail(res, 400, 'The field ShortName must be a string with a maximum length of 100.');
        // 服务级：NormalizeCode(code).ToUpper → Require(name) → not-found → 编码唯一
        const code = String(body.code).trim().toUpperCase();
        const name = String(body.name).trim();
        if (!code) return failBiz(res, '编码不能为空。');
        if (!name) return failBiz(res, '学校名称不能为空。');
        const id = body.id || guid();
        if (body.id && !schoolInfos.find((x) => x.id === id)) return failBiz(res, '学校不存在。');
        if (schoolInfos.some((x) => x.id !== id && x.code === code)) return failBiz(res, '学校编码已存在。');
        const now = new Date().toISOString();
        const existing = schoolInfos.find((x) => x.id === id);
        if (existing) {
            Object.assign(existing, { code, name, shortName: erpText(body.shortName) || null,
                enabled: !!body.enabled, updatedAt: now });
        } else {
            schoolInfos.push({ id, code, name, shortName: erpText(body.shortName) || null,
                enabled: body.enabled === undefined ? true : !!body.enabled, createdAt: now, updatedAt: null, hasBusinessData: false });
        }
        return send(res, 200, id);
    }
    if (/^\/admin\/school\/org\/schools\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const id = path.split('/').pop();
        const row = schoolInfos.find((x) => x.id === id);
        if (!row) return send(res, 200, null);
        if (row.hasBusinessData) return failBiz(res, '学校已有下级业务数据，不能删除，可改为停用。');
        schoolInfos.splice(schoolInfos.indexOf(row), 1);
        return send(res, 200, null);
    }

    // School 学校组织 campuses 段：list(schoolId?/keyword/enabled, SchoolId→Code asc) / save / delete。无单条 GET。
    if (path === '/admin/school/org/campuses' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const keyword = (query.keyword || '').trim();
        const enabled = query.enabled === undefined || query.enabled === '' ? null : (query.enabled === 'true' || query.enabled === '1');
        const rows = schoolCampuses.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (keyword && !(String(x.code).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => String(a.schoolId).localeCompare(String(b.schoolId)) || String(a.code).localeCompare(String(b.code), 'en'));
        return send(res, 200, page(rows.map(campusDtoOf), query));
    }
    if (path === '/admin/school/org/campuses/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.code === null || body.code === undefined || body.code === '') return fail(res, 400, 'The Code field is required.');
        if (String(body.code).length > 40) return fail(res, 400, 'The field Code must be a string with a maximum length of 40.');
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (String(body.name).length > 150) return fail(res, 400, 'The field Name must be a string with a maximum length of 150.');
        if (body.address && String(body.address).length > 300) return fail(res, 400, 'The field Address must be a string with a maximum length of 300.');
        // 服务顺序：EnsureSchool → NormalizeCode → Require name → not-found → dup(本校)
        if (!schoolInfos.find((x) => x.id === body.schoolId)) return failBiz(res, '学校不存在。');
        const code = String(body.code).trim().toUpperCase();
        const name = String(body.name).trim();
        if (!code) return failBiz(res, '编码不能为空。');
        if (!name) return failBiz(res, '校区名称不能为空。');
        const id = body.id || guid();
        if (body.id && !schoolCampuses.find((x) => x.id === id)) return failBiz(res, '校区不存在。');
        if (schoolCampuses.some((x) => x.id !== id && x.schoolId === body.schoolId && x.code === code)) return failBiz(res, '当前学校下已存在相同校区编码。');
        const now = new Date().toISOString();
        const existing = schoolCampuses.find((x) => x.id === id);
        if (existing) {
            Object.assign(existing, { schoolId: body.schoolId, code, name, address: erpText(body.address) || null,
                enabled: !!body.enabled, updatedAt: now });
        } else {
            schoolCampuses.push({ id, schoolId: body.schoolId, code, name, address: erpText(body.address) || null,
                enabled: body.enabled === undefined ? true : !!body.enabled, createdAt: now, updatedAt: null, hasClassroom: false });
        }
        return send(res, 200, id);
    }
    if (/^\/admin\/school\/org\/campuses\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolCampuses.find((x) => x.id === path.split('/').pop());
        if (row && row.hasClassroom) return failBiz(res, '校区已有教室，不能删除，可改为停用。');
        if (row) schoolCampuses.splice(schoolCampuses.indexOf(row), 1);
        return send(res, 200, null);
    }

    // School 学院/系部 departments 段：list(schoolId?/parentId?/departmentType?/keyword/enabled, Sort→Code asc) / save / delete。无单条 GET。
    if (path === '/admin/school/org/departments' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const keyword = (query.keyword || '').trim();
        const deptType = (query.departmentType || '').trim().toUpperCase();
        const enabled = query.enabled === undefined || query.enabled === '' ? null : (query.enabled === 'true' || query.enabled === '1');
        const rows = schoolDepartments.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.parentId && x.parentId !== query.parentId) return false;
            if (deptType && x.departmentType !== deptType) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (keyword && !(String(x.code).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => (a.sort - b.sort) || String(a.code).localeCompare(String(b.code), 'en'));
        return send(res, 200, page(rows.map(departmentDtoOf), query));
    }
    if (path === '/admin/school/org/departments/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.code === null || body.code === undefined || body.code === '') return fail(res, 400, 'The Code field is required.');
        if (String(body.code).length > 40) return fail(res, 400, 'The field Code must be a string with a maximum length of 40.');
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (String(body.name).length > 150) return fail(res, 400, 'The field Name must be a string with a maximum length of 150.');
        if (body.departmentType === null || body.departmentType === undefined || body.departmentType === '') return fail(res, 400, 'The DepartmentType field is required.');
        if (String(body.departmentType).length > 20) return fail(res, 400, 'The field DepartmentType must be a string with a maximum length of 20.');
        if (!schoolInfos.find((x) => x.id === body.schoolId)) return failBiz(res, '学校不存在。');
        const code = String(body.code).trim().toUpperCase();
        const name = String(body.name).trim();
        const deptType = String(body.departmentType).trim().toUpperCase();
        if (!code) return failBiz(res, '编码不能为空。');
        if (!name) return failBiz(res, '学院/系部名称不能为空。');
        const id = body.id || guid();
        if (body.id && !schoolDepartments.find((x) => x.id === id)) return failBiz(res, '学院/系部不存在。');
        if (schoolDepartments.some((x) => x.id !== id && x.schoolId === body.schoolId && x.code === code)) return failBiz(res, '当前学校下已存在相同学院/系部编码。');
        if (body.parentId) {
            if (!schoolDepartments.find((x) => x.id === body.parentId && x.schoolId === body.schoolId)) return failBiz(res, '上级学院/系部不存在或不属于当前学校。');
            if (body.id) {
                const parentMap = {};
                schoolDepartments.filter((x) => x.schoolId === body.schoolId).forEach((x) => { parentMap[x.id] = x.parentId; });
                parentMap[id] = body.parentId;
                let current = body.parentId;
                while (current) {
                    if (current === id) return failBiz(res, '学院/系部上级不能形成循环。');
                    current = parentMap[current];
                }
            }
        }
        const now = new Date().toISOString();
        const existing = schoolDepartments.find((x) => x.id === id);
        const fields = { schoolId: body.schoolId, parentId: body.parentId || null, code, name, departmentType: deptType,
            sort: Number(body.sort) || 0, enabled: !!body.enabled };
        if (existing) Object.assign(existing, fields, { updatedAt: now });
        else schoolDepartments.push({ id, ...fields, createdAt: now, updatedAt: null, hasBusinessData: false });
        return send(res, 200, id);
    }
    if (/^\/admin\/school\/org\/departments\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const id = path.split('/').pop();
        const row = schoolDepartments.find((x) => x.id === id);
        const inUse = !!row && (row.hasBusinessData || schoolDepartments.some((x) => x.parentId === id));
        if (inUse) return failBiz(res, '学院/系部已有下级或业务数据，不能删除，可改为停用。');
        if (row) schoolDepartments.splice(schoolDepartments.indexOf(row), 1);
        return send(res, 200, null);
    }

    // School 年级 grades 段（SchoolAcademicAdminController）：list(schoolId?/keyword/enabled, EntryYear desc) / save / delete。无单条 GET。
    if (path === '/admin/school/academic/grades' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const keyword = (query.keyword || '').trim();
        const enabled = query.enabled === undefined || query.enabled === '' ? null : (query.enabled === 'true' || query.enabled === '1');
        const rows = schoolGrades.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (keyword && !(String(x.code).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => b.entryYear - a.entryYear || String(a.code).localeCompare(String(b.code), 'en'));
        return send(res, 200, page(rows.map(gradeDtoOf), query));
    }
    if (path === '/admin/school/academic/grades/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.code === null || body.code === undefined || body.code === '') return fail(res, 400, 'The Code field is required.');
        if (String(body.code).length > 40) return fail(res, 400, 'The field Code must be a string with a maximum length of 40.');
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (String(body.name).length > 100) return fail(res, 400, 'The field Name must be a string with a maximum length of 100.');
        if (!erpInRange(body.entryYear, 1900, 3000)) return fail(res, 400, 'The field EntryYear must be between 1900 and 3000.');
        if (body.graduationYear !== null && body.graduationYear !== undefined && body.graduationYear !== '' && !erpInRange(body.graduationYear, 1900, 3000)) return fail(res, 400, 'The field GraduationYear must be between 1900 and 3000.');
        if (!schoolInfos.find((x) => x.id === body.schoolId)) return failBiz(res, '学校不存在。');
        const entryYear = Number(body.entryYear);
        const graduationYear = (body.graduationYear === null || body.graduationYear === undefined || body.graduationYear === '') ? null : Number(body.graduationYear);
        if (graduationYear !== null && graduationYear < entryYear) return failBiz(res, '毕业年份不能早于入学年份。');
        const id = body.id || guid();
        if (body.id && !schoolGrades.find((x) => x.id === id)) return failBiz(res, '年级不存在。');
        const code = String(body.code).trim().toUpperCase();
        const name = String(body.name).trim();
        if (schoolGrades.some((x) => x.id !== id && x.schoolId === body.schoolId && x.code === code)) return failBiz(res, '当前学校下年级编码已存在。');
        if (!name) return failBiz(res, '年级名称不能为空。');
        const now = new Date().toISOString();
        const existing = schoolGrades.find((x) => x.id === id);
        const fields = { schoolId: body.schoolId, code, name, entryYear, graduationYear, enabled: !!body.enabled };
        if (existing) Object.assign(existing, fields, { updatedAt: now });
        else schoolGrades.push({ id, ...fields, createdAt: now, updatedAt: null, hasClassOrStudent: false });
        return send(res, 200, id);
    }
    if (/^\/admin\/school\/academic\/grades\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolGrades.find((x) => x.id === path.split('/').pop());
        if (row && row.hasClassOrStudent) return failBiz(res, '年级已有班级或学生，不能删除，可改为停用。');
        if (row) schoolGrades.splice(schoolGrades.indexOf(row), 1);
        return send(res, 200, null);
    }

    // 学期（SchoolAcademicAdminController.terms 段）：投影与校验口径见上方 schoolTerms 注释。
    if (path === '/admin/school/academic/terms' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const keyword = (query.keyword || '').trim();
        const enabled = query.enabled === undefined || query.enabled === '' ? null : (query.enabled === 'true' || query.enabled === '1');
        const isCurrent = query.isCurrent === undefined || query.isCurrent === '' ? null : (query.isCurrent === 'true' || query.isCurrent === '1');
        const rows = schoolTerms.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (isCurrent !== null && x.isCurrent !== isCurrent) return false;
            if (keyword && !(String(x.academicYear).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => String(b.startDate).localeCompare(String(a.startDate)));
        return send(res, 200, page(rows.map(termDtoOf), query));
    }
    if (path === '/admin/school/academic/terms/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.academicYear === null || body.academicYear === undefined || body.academicYear === '') return fail(res, 400, 'The AcademicYear field is required.');
        if (String(body.academicYear).length > 20) return fail(res, 400, 'The field AcademicYear must be a string with a maximum length of 20.');
        if (!erpInRange(body.semester, 1, 4)) return fail(res, 400, 'The field Semester must be between 1 and 4.');
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (String(body.name).length > 100) return fail(res, 400, 'The field Name must be a string with a maximum length of 100.');
        // DateOnly 走 yyyy-MM-dd；缺字段绑成 default(DateOnly)，格式不合法是模型绑定失败
        const startDate = dateOnlyOr400(res, body.startDate, 'StartDate');
        if (!startDate) return undefined;
        const endDate = dateOnlyOr400(res, body.endDate, 'EndDate');
        if (!endDate) return undefined;
        if (!schoolInfos.find((x) => x.id === body.schoolId)) return failBiz(res, '学校不存在。');
        if (endDate < startDate) return failBiz(res, '学期结束日期不能早于开始日期。');
        const academicYear = String(body.academicYear).trim();
        if (!academicYear) return failBiz(res, '学年不能为空。');
        const id = body.id || guid();
        if (body.id && !schoolTerms.find((x) => x.id === id)) return failBiz(res, '学期不存在。');
        const semester = Number(body.semester);
        if (schoolTerms.some((x) => x.id !== id && x.schoolId === body.schoolId && x.academicYear === academicYear && x.semester === semester))
            return failBiz(res, '当前学校下相同学年学期已存在。');
        const name = String(body.name).trim();
        if (!name) return failBiz(res, '学期名称不能为空。');
        const now = new Date().toISOString();
        const existing = schoolTerms.find((x) => x.id === id);
        const fields = { schoolId: body.schoolId, academicYear, semester, name, startDate, endDate,
            isCurrent: !!body.isCurrent, enabled: !!body.enabled };
        // Core 的 IsCurrent 保存先在同一事务里清掉本校其他当前学期
        if (body.isCurrent) {
            schoolTerms.forEach((x) => {
                if (x.schoolId === body.schoolId && x.id !== id && x.isCurrent) Object.assign(x, { isCurrent: false, updatedAt: now });
            });
        }
        if (existing) Object.assign(existing, fields, { updatedAt: now });
        else schoolTerms.push({ id, ...fields, createdAt: now, updatedAt: null, hasAidProgram: false });
        return send(res, 200, id);
    }
    if (/^\/admin\/school\/academic\/terms\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolTerms.find((x) => x.id === path.split('/').pop());
        // Core 的 DeleteTermAsync 未命中直接提交空操作，只有资助项目引用才 403
        if (row && row.hasAidProgram) return failBiz(res, '学期已有资助项目，不能删除，可改为停用。');
        if (row) schoolTerms.splice(schoolTerms.indexOf(row), 1);
        return send(res, 200, null);
    }
    // 设为当前学期（Core 025500 §三新增高风险端点，权限 school.academic.term.set-current）。
    // SetCurrentTermAsync 无入参、无并发凭证：两条 403 后在事务里清掉本校其他当前学期，返回 data:null。
    const setCurrentTerm = path.match(/^\/admin\/school\/academic\/terms\/([^/]+)\/current$/);
    if (setCurrentTerm && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolTerms.find((x) => x.id === setCurrentTerm[1]);
        if (!row) return failBiz(res, '学期不存在。');
        if (!row.enabled) return failBiz(res, '停用学期不能设为当前学期。');
        const now = new Date().toISOString();
        schoolTerms.forEach((x) => {
            if (x.schoolId === row.schoolId && x.id !== row.id && x.isCurrent) Object.assign(x, { isCurrent: false, updatedAt: now });
        });
        Object.assign(row, { isCurrent: true, updatedAt: now });
        return send(res, 200, null);
    }

    // 专业（SchoolAcademicAdminController.majors 段）：校验顺序与文案逐字照 SchoolAcademicAdminService。
    if (path === '/admin/school/academic/majors' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const keyword = (query.keyword || '').trim();
        const enabled = query.enabled === undefined || query.enabled === '' ? null : (query.enabled === 'true' || query.enabled === '1');
        const rows = schoolMajors.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.departmentId && x.departmentId !== query.departmentId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (keyword && !(String(x.code).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => String(a.code).localeCompare(String(b.code), 'en'));
        return send(res, 200, page(rows.map(majorDtoOf), query));
    }
    if (path === '/admin/school/academic/majors/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.code === null || body.code === undefined || body.code === '') return fail(res, 400, 'The Code field is required.');
        if (String(body.code).length > 40) return fail(res, 400, 'The field Code must be a string with a maximum length of 40.');
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (String(body.name).length > 150) return fail(res, 400, 'The field Name must be a string with a maximum length of 150.');
        if (body.educationLevel === null || body.educationLevel === undefined || body.educationLevel === '') return fail(res, 400, 'The EducationLevel field is required.');
        if (String(body.educationLevel).length > 30) return fail(res, 400, 'The field EducationLevel must be a string with a maximum length of 30.');
        if (!erpInRange(body.durationYears, 1, 10)) return fail(res, 400, 'The field DurationYears must be between 1 and 10.');
        // Core 首行 EnsureDepartmentAsync：学校错/院系错都归这一条，没有单独的「学校不存在。」
        const department = schoolDepartments.find((x) => x.id === body.departmentId && x.schoolId === body.schoolId);
        if (!department) return failBiz(res, '学院/系部不存在或不属于当前学校。');
        const code = String(body.code).trim().toUpperCase();
        if (!code) return failBiz(res, '编码不能为空。');
        const id = body.id || guid();
        const existing = schoolMajors.find((x) => x.id === id);
        if (body.id && !existing) return failBiz(res, '专业不存在。');
        if (schoolMajors.some((x) => x.id !== id && x.schoolId === body.schoolId && x.code === code)) return failBiz(res, '当前学校下专业编码已存在。');
        const name = String(body.name).trim();
        if (!name) return failBiz(res, '专业名称不能为空。');
        const educationLevel = String(body.educationLevel).trim().toUpperCase();
        if (!educationLevel) return failBiz(res, '编码不能为空。');
        const now = new Date().toISOString();
        const fields = { schoolId: body.schoolId, departmentId: body.departmentId, code, name, educationLevel,
            durationYears: Number(body.durationYears), enabled: !!body.enabled };
        if (existing) Object.assign(existing, fields, { updatedAt: now });
        else schoolMajors.push({ id, ...fields, createdAt: now, updatedAt: null, hasClassOrStudent: false });
        return send(res, 200, id);
    }
    if (/^\/admin\/school\/academic\/majors\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolMajors.find((x) => x.id === path.split('/').pop());
        if (row && row.hasClassOrStudent) return failBiz(res, '专业已有班级或学生，不能删除，可改为停用。');
        if (row) schoolMajors.splice(schoolMajors.indexOf(row), 1);
        return send(res, 200, null);
    }

    // 课程（SchoolAcademicAdminController.courses 段）：校验顺序与文案逐字照 SchoolAcademicAdminService。
    if (path === '/admin/school/academic/courses' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const keyword = (query.keyword || '').trim();
        const enabled = query.enabled === undefined || query.enabled === '' ? null : (query.enabled === 'true' || query.enabled === '1');
        const rows = schoolCourses.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.departmentId && x.departmentId !== query.departmentId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (keyword && !(String(x.code).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => String(a.code).localeCompare(String(b.code), 'en'));
        return send(res, 200, page(rows.map(courseDtoOf), query));
    }
    if (path === '/admin/school/academic/courses/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.code === null || body.code === undefined || body.code === '') return fail(res, 400, 'The Code field is required.');
        if (String(body.code).length > 40) return fail(res, 400, 'The field Code must be a string with a maximum length of 40.');
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (String(body.name).length > 150) return fail(res, 400, 'The field Name must be a string with a maximum length of 150.');
        if (!erpInRange(body.credits ?? 0, 0, 99)) return fail(res, 400, 'The field Credits must be between 0 and 99.');
        if (!erpInRange(body.totalHours ?? 0, 0, 1000)) return fail(res, 400, 'The field TotalHours must be between 0 and 1000.');
        if (body.courseType === null || body.courseType === undefined || body.courseType === '') return fail(res, 400, 'The CourseType field is required.');
        if (String(body.courseType).length > 30) return fail(res, 400, 'The field CourseType must be a string with a maximum length of 30.');
        if (body.assessmentMethod === null || body.assessmentMethod === undefined || body.assessmentMethod === '') return fail(res, 400, 'The AssessmentMethod field is required.');
        if (String(body.assessmentMethod).length > 30) return fail(res, 400, 'The field AssessmentMethod must be a string with a maximum length of 30.');
        // 与专业页不同：课程先 EnsureSchool，院系只在填了的时候校验
        if (!schoolInfos.find((x) => x.id === body.schoolId)) return failBiz(res, '学校不存在。');
        if (body.departmentId && !schoolDepartments.find((x) => x.id === body.departmentId && x.schoolId === body.schoolId))
            return failBiz(res, '学院/系部不存在或不属于当前学校。');
        const code = String(body.code).trim().toUpperCase();
        if (!code) return failBiz(res, '编码不能为空。');
        const id = body.id || guid();
        const existing = schoolCourses.find((x) => x.id === id);
        if (body.id && !existing) return failBiz(res, '课程不存在。');
        if (schoolCourses.some((x) => x.id !== id && x.schoolId === body.schoolId && x.code === code)) return failBiz(res, '当前学校下课程编码已存在。');
        const name = String(body.name).trim();
        if (!name) return failBiz(res, '课程名称不能为空。');
        const courseType = String(body.courseType).trim().toUpperCase();
        if (!courseType) return failBiz(res, '编码不能为空。');
        const assessmentMethod = String(body.assessmentMethod).trim().toUpperCase();
        if (!assessmentMethod) return failBiz(res, '编码不能为空。');
        const now = new Date().toISOString();
        const fields = { schoolId: body.schoolId, departmentId: body.departmentId || null, code, name,
            credits: Number(body.credits ?? 0), totalHours: Number(body.totalHours ?? 0), courseType,
            assessmentMethod, enabled: !!body.enabled };
        if (existing) Object.assign(existing, fields, { updatedAt: now });
        else schoolCourses.push({ id, ...fields, createdAt: now, updatedAt: null });
        return send(res, 200, id);
    }
    if (/^\/admin\/school\/academic\/courses\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolCourses.find((x) => x.id === path.split('/').pop());
        // Core 的 DeleteCourseAsync 就是 DELETE FROM，未命中与有引用都回 200
        if (row) schoolCourses.splice(schoolCourses.indexOf(row), 1);
        return send(res, 200, null);
    }

    // 教室（SchoolAcademicAdminController.classrooms 段）
    if (path === '/admin/school/academic/classrooms' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const keyword = (query.keyword || '').trim();
        const enabled = query.enabled === undefined || query.enabled === '' ? null : (query.enabled === 'true' || query.enabled === '1');
        const rows = schoolClassrooms.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.campusId && x.campusId !== query.campusId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (keyword && !(String(x.buildingName).includes(keyword) || String(x.roomNo).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => String(a.buildingName).localeCompare(String(b.buildingName)) ||
            String(a.roomNo).localeCompare(String(b.roomNo)));
        return send(res, 200, page(rows.map(classroomDtoOf), query));
    }
    if (path === '/admin/school/academic/classrooms/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.buildingName === null || body.buildingName === undefined || body.buildingName === '') return fail(res, 400, 'The BuildingName field is required.');
        if (String(body.buildingName).length > 100) return fail(res, 400, 'The field BuildingName must be a string with a maximum length of 100.');
        if (body.roomNo === null || body.roomNo === undefined || body.roomNo === '') return fail(res, 400, 'The RoomNo field is required.');
        if (String(body.roomNo).length > 50) return fail(res, 400, 'The field RoomNo must be a string with a maximum length of 50.');
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (String(body.name).length > 150) return fail(res, 400, 'The field Name must be a string with a maximum length of 150.');
        if (!erpInRange(body.capacity ?? 0, 0, 10000)) return fail(res, 400, 'The field Capacity must be between 0 and 10000.');
        if (body.classroomType && String(body.classroomType).length > 30) return fail(res, 400, 'The field ClassroomType must be a string with a maximum length of 30.');
        if (!schoolInfos.find((x) => x.id === body.schoolId)) return failBiz(res, '学校不存在。');
        if (!schoolCampuses.find((x) => x.id === body.campusId && x.schoolId === body.schoolId)) return failBiz(res, '校区不存在或不属于当前学校。');
        const building = String(body.buildingName).trim();
        if (!building) return failBiz(res, '教学楼不能为空。');
        const roomNo = String(body.roomNo).trim();
        if (!roomNo) return failBiz(res, '教室号不能为空。');
        const id = body.id || guid();
        const existing = schoolClassrooms.find((x) => x.id === id);
        if (body.id && !existing) return failBiz(res, '教室不存在。');
        // 重复判定在「校区 + 教学楼 + 教室号」这一层，不是学校维度
        if (schoolClassrooms.some((x) => x.id !== id && x.campusId === body.campusId && x.buildingName === building && x.roomNo === roomNo))
            return failBiz(res, '当前校区教学楼下已存在相同教室号。');
        const name = String(body.name).trim();
        if (!name) return failBiz(res, '教室名称不能为空。');
        const now = new Date().toISOString();
        const fields = { schoolId: body.schoolId, campusId: body.campusId, buildingName: building, roomNo, name,
            capacity: Number(body.capacity ?? 0), classroomType: body.classroomType ? String(body.classroomType).trim() : null,
            enabled: !!body.enabled };
        if (existing) Object.assign(existing, fields, { updatedAt: now });
        else schoolClassrooms.push({ id, ...fields, createdAt: now, updatedAt: null });
        return send(res, 200, id);
    }
    if (/^\/admin\/school\/academic\/classrooms\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolClassrooms.find((x) => x.id === path.split('/').pop());
        if (row) schoolClassrooms.splice(schoolClassrooms.indexOf(row), 1);
        return send(res, 200, null);
    }

    // 教师（SchoolPeopleAdminController.teachers 段）：校验顺序与文案逐字照 SchoolPeopleAdminService。
    if (path === '/admin/school/people/teachers' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const keyword = (query.keyword || '').trim();
        const status = (query.status || '').trim().toUpperCase();
        const enabled = query.enabled === undefined || query.enabled === '' ? null : (query.enabled === 'true' || query.enabled === '1');
        const rows = schoolTeachers.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.departmentId && x.departmentId !== query.departmentId) return false;
            if (status && x.status !== status) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (keyword && !(String(x.employeeNo).includes(keyword) || String(x.name).includes(keyword) || String(x.phone || '').includes(keyword))) return false;
            return true;
        }).sort((a, b) => String(a.employeeNo).localeCompare(String(b.employeeNo), 'en'));
        return send(res, 200, page(rows.map(teacherDtoOf), query));
    }
    if (path === '/admin/school/people/teachers/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.employeeNo === null || body.employeeNo === undefined || body.employeeNo === '') return fail(res, 400, 'The EmployeeNo field is required.');
        if (String(body.employeeNo).length > 40) return fail(res, 400, 'The field EmployeeNo must be a string with a maximum length of 40.');
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (String(body.name).length > 100) return fail(res, 400, 'The field Name must be a string with a maximum length of 100.');
        if (body.gender && String(body.gender).length > 16) return fail(res, 400, 'The field Gender must be a string with a maximum length of 16.');
        if (body.title && String(body.title).length > 100) return fail(res, 400, 'The field Title must be a string with a maximum length of 100.');
        if (body.phone && String(body.phone).length > 40) return fail(res, 400, 'The field Phone must be a string with a maximum length of 40.');
        if (body.email && String(body.email).length > 150) return fail(res, 400, 'The field Email must be a string with a maximum length of 150.');
        if (body.status === null || body.status === undefined || body.status === '') return fail(res, 400, 'The Status field is required.');
        if (String(body.status).length > 20) return fail(res, 400, 'The field Status must be a string with a maximum length of 20.');
        // 与专业页同形：首行就 EnsureDepartmentAsync，学校错也归院系这条
        if (!schoolDepartments.find((x) => x.id === body.departmentId && x.schoolId === body.schoolId))
            return failBiz(res, '学院/系部不存在或不属于当前学校。');
        const employeeNo = String(body.employeeNo).trim().toUpperCase();
        if (!employeeNo) return failBiz(res, '编码不能为空。');
        const id = body.id || guid();
        const existing = schoolTeachers.find((x) => x.id === id);
        if (body.id && !existing) return failBiz(res, '教师不存在。');
        if (schoolTeachers.some((x) => x.id !== id && x.schoolId === body.schoolId && x.employeeNo === employeeNo))
            return failBiz(res, '当前学校下教师工号已存在。');
        const name = String(body.name).trim();
        if (!name) return failBiz(res, '教师姓名不能为空。');
        const status = String(body.status).trim().toUpperCase();
        if (!status) return failBiz(res, '编码不能为空。');
        const now = new Date().toISOString();
        const fields = { schoolId: body.schoolId, departmentId: body.departmentId, employeeNo, name,
            gender: erpText(body.gender) || null, title: erpText(body.title) || null,
            phone: erpText(body.phone) || null, email: erpText(body.email) || null,
            status, enabled: !!body.enabled };
        if (existing) Object.assign(existing, fields, { updatedAt: now });
        else schoolTeachers.push({ id, ...fields, createdAt: now, updatedAt: null, inUse: false });
        return send(res, 200, id);
    }
    if (/^\/admin\/school\/people\/teachers\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolTeachers.find((x) => x.id === path.split('/').pop());
        if (row && row.inUse) return failBiz(res, '教师已有班级、教学、审批或账号绑定记录，不能删除，可改为停用。');
        if (row) schoolTeachers.splice(schoolTeachers.indexOf(row), 1);
        return send(res, 200, null);
    }

    // 行政班（SchoolAcademicAdminController.classes 段）：四级外键校验顺序与文案逐字照 SchoolAcademicAdminService。
    if (path === '/admin/school/academic/classes' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const keyword = (query.keyword || '').trim();
        const enabled = query.enabled === undefined || query.enabled === '' ? null : (query.enabled === 'true' || query.enabled === '1');
        const rows = schoolClasses.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.departmentId && x.departmentId !== query.departmentId) return false;
            if (query.majorId && x.majorId !== query.majorId) return false;
            if (query.gradeId && x.gradeId !== query.gradeId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (keyword && !(String(x.code).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => String(a.code).localeCompare(String(b.code), 'en'));
        return send(res, 200, page(rows.map(classDtoOf), query));
    }
    if (path === '/admin/school/academic/classes/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.code === null || body.code === undefined || body.code === '') return fail(res, 400, 'The Code field is required.');
        if (String(body.code).length > 40) return fail(res, 400, 'The field Code must be a string with a maximum length of 40.');
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (String(body.name).length > 150) return fail(res, 400, 'The field Name must be a string with a maximum length of 150.');
        if (!schoolDepartments.find((x) => x.id === body.departmentId && x.schoolId === body.schoolId))
            return failBiz(res, '学院/系部不存在或不属于当前学校。');
        // 专业不只是同校，还必须挂在所选院系下
        if (!schoolMajors.find((x) => x.id === body.majorId && x.schoolId === body.schoolId && x.departmentId === body.departmentId))
            return failBiz(res, '专业不存在或不属于当前院系。');
        if (!schoolGrades.find((x) => x.id === body.gradeId && x.schoolId === body.schoolId))
            return failBiz(res, '年级不存在或不属于当前学校。');
        if (body.advisorTeacherId && !schoolTeachers.find((x) => x.id === body.advisorTeacherId && x.schoolId === body.schoolId))
            return failBiz(res, '班主任/辅导员教师不存在或不属于当前学校。');
        const code = String(body.code).trim().toUpperCase();
        if (!code) return failBiz(res, '编码不能为空。');
        const id = body.id || guid();
        const existing = schoolClasses.find((x) => x.id === id);
        if (body.id && !existing) return failBiz(res, '行政班不存在。');
        if (schoolClasses.some((x) => x.id !== id && x.schoolId === body.schoolId && x.code === code))
            return failBiz(res, '当前学校下行政班编码已存在。');
        const name = String(body.name).trim();
        if (!name) return failBiz(res, '行政班名称不能为空。');
        const now = new Date().toISOString();
        const fields = { schoolId: body.schoolId, departmentId: body.departmentId, majorId: body.majorId,
            gradeId: body.gradeId, advisorTeacherId: body.advisorTeacherId || null, code, name, enabled: !!body.enabled };
        if (existing) Object.assign(existing, fields, { updatedAt: now });
        else schoolClasses.push({ id, ...fields, createdAt: now, updatedAt: null, hasStudent: false });
        return send(res, 200, id);
    }
    if (/^\/admin\/school\/academic\/classes\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolClasses.find((x) => x.id === path.split('/').pop());
        if (row && row.hasStudent) return failBiz(res, '行政班已有学生，不能删除，可改为停用。');
        if (row) schoolClasses.splice(schoolClasses.indexOf(row), 1);
        return send(res, 200, null);
    }

    // 学生（SchoolPeopleAdminController.students 段）：五级外键 + 编辑锁定的顺序与文案逐字照 SchoolPeopleAdminService。
    if (path === '/admin/school/people/students' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const keyword = (query.keyword || '').trim();
        const status = (query.status || '').trim().toUpperCase();
        const enabled = query.enabled === undefined || query.enabled === '' ? null : (query.enabled === 'true' || query.enabled === '1');
        const rows = schoolStudents.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.departmentId && x.departmentId !== query.departmentId) return false;
            if (query.majorId && x.majorId !== query.majorId) return false;
            if (query.gradeId && x.gradeId !== query.gradeId) return false;
            if (query.classId && x.classId !== query.classId) return false;
            if (status && x.status !== status) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (keyword && !(String(x.studentNo).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => String(a.studentNo).localeCompare(String(b.studentNo), 'en'));
        return send(res, 200, page(rows.map(studentDtoOf), query));
    }
    if (path === '/admin/school/people/students/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.studentNo === null || body.studentNo === undefined || body.studentNo === '') return fail(res, 400, 'The StudentNo field is required.');
        if (String(body.studentNo).length > 40) return fail(res, 400, 'The field StudentNo must be a string with a maximum length of 40.');
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (String(body.name).length > 100) return fail(res, 400, 'The field Name must be a string with a maximum length of 100.');
        if (body.gender && String(body.gender).length > 16) return fail(res, 400, 'The field Gender must be a string with a maximum length of 16.');
        if (!erpInRange(body.enrollmentYear, 1900, 3000)) return fail(res, 400, 'The field EnrollmentYear must be between 1900 and 3000.');
        // 可空 DateOnly：没填就是 null，填了才按 yyyy-MM-dd 校验
        let enrollmentDate = null;
        if (body.enrollmentDate) {
            enrollmentDate = dateOnlyOr400(res, body.enrollmentDate, 'EnrollmentDate');
            if (enrollmentDate === null) return;
        }
        let graduationDate = null;
        if (body.graduationDate) {
            graduationDate = dateOnlyOr400(res, body.graduationDate, 'GraduationDate');
            if (graduationDate === null) return;
        }
        if (body.status === null || body.status === undefined || body.status === '') return fail(res, 400, 'The Status field is required.');
        if (String(body.status).length > 20) return fail(res, 400, 'The field Status must be a string with a maximum length of 20.');
        if (!schoolDepartments.find((x) => x.id === body.departmentId && x.schoolId === body.schoolId))
            return failBiz(res, '学院/系部不存在或不属于当前学校。');
        if (!schoolMajors.find((x) => x.id === body.majorId && x.schoolId === body.schoolId && x.departmentId === body.departmentId))
            return failBiz(res, '专业不存在或不属于当前院系。');
        if (!schoolGrades.find((x) => x.id === body.gradeId && x.schoolId === body.schoolId))
            return failBiz(res, '年级不存在或不属于当前学校。');
        // 行政班要同时匹配院系+专业+年级，比行政班页自身的校验更严
        if (!schoolClasses.find((x) => x.id === body.classId && x.schoolId === body.schoolId && x.departmentId === body.departmentId &&
            x.majorId === body.majorId && x.gradeId === body.gradeId))
            return failBiz(res, '行政班与当前院系、专业或年级不匹配。');
        if (graduationDate && enrollmentDate && graduationDate < enrollmentDate) return failBiz(res, '毕业日期不能早于入学日期。');
        const studentNo = String(body.studentNo).trim().toUpperCase();
        if (!studentNo) return failBiz(res, '编码不能为空。');
        const id = body.id || guid();
        const current = schoolStudents.find((x) => x.id === id);
        if (body.id && !current) return failBiz(res, '学生不存在。');
        const status = String(body.status).trim().toUpperCase();
        if (!status) return failBiz(res, '编码不能为空。');
        // 编辑只放行学号/姓名/性别/入学年份/两个日期/启用，六个归属与状态字段一律锁死
        if (current && (current.schoolId !== body.schoolId || current.status !== status || current.classId !== body.classId ||
            current.departmentId !== body.departmentId || current.majorId !== body.majorId || current.gradeId !== body.gradeId))
            return failBiz(res, '学校归属不能修改，学籍状态和行政班变更请使用学籍异动接口。');
        if (!current && status !== 'ACTIVE') return failBiz(res, '新建学生的学籍状态必须为ACTIVE。');
        if (schoolStudents.some((x) => x.id !== id && x.schoolId === body.schoolId && x.studentNo === studentNo))
            return failBiz(res, '当前学校下学号已存在。');
        const name = String(body.name).trim();
        if (!name) return failBiz(res, '学生姓名不能为空。');
        const now = new Date().toISOString();
        const fields = { schoolId: body.schoolId, departmentId: body.departmentId, majorId: body.majorId,
            gradeId: body.gradeId, classId: body.classId, studentNo, name, gender: erpText(body.gender) || null,
            enrollmentYear: Number(body.enrollmentYear), enrollmentDate, graduationDate, status, enabled: !!body.enabled };
        if (current) Object.assign(current, fields, { updatedAt: now });
        else schoolStudents.push({ id, ...fields, createdAt: now, updatedAt: null, inUse: false });
        return send(res, 200, id);
    }
    if (/^\/admin\/school\/people\/students\/[^/]+$/.test(path) && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolStudents.find((x) => x.id === path.split('/').pop());
        // Core 先锁行：学生不存在时直接提交并返回 200
        if (!row) return send(res, 200, null);
        if (row.inUse) return failBiz(res, '学生已有奖惩、资助、学籍、选课、考勤、请假、成绩、宿舍或账号绑定记录，不能删除，可改为停用。');
        schoolStudents.splice(schoolStudents.indexOf(row), 1);
        return send(res, 200, null);
    }

    // ── 学籍异动（SchoolAcademicChangeAdminController：GET 列表 / GET {id} / POST 申请 / POST {id}/review / POST {id}/cancel）
    if (path === '/admin/school/student/academic-changes' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        // 与其余 schoolScoped 页不同：这里的 SchoolId 是非空 Guid 且服务首行就判空，学校是查询的硬前置
        if (!query.schoolId) return failBiz(res, '学校ID不能为空。');
        const changeStatus = (query.status || '').trim().toUpperCase();
        const rows = schoolAcademicChanges.filter((x) => x.schoolId === query.schoolId &&
            (!query.studentId || x.studentId === query.studentId) &&
            (!changeStatus || x.status === changeStatus))
            .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || String(a.id).localeCompare(String(b.id)));
        return send(res, 200, page(rows.map(academicChangeDtoOf), query));
    }
    if (path === '/admin/school/student/academic-changes' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.changeType === null || body.changeType === undefined || body.changeType === '') return fail(res, 400, 'The ChangeType field is required.');
        if (String(body.changeType).length > 20) return fail(res, 400, 'The field ChangeType must be a string with a maximum length of 20.');
        if (body.reason === null || body.reason === undefined || body.reason === '') return fail(res, 400, 'The Reason field is required.');
        if (String(body.reason).length > 1000) return fail(res, 400, 'The field Reason must be a string with a maximum length of 1000.');
        const changeKind = String(body.changeType).trim().toUpperCase();
        const changeReason = String(body.reason).trim();
        if (!changeReason) return failBiz(res, '异动原因不能为空。');
        const applyStudent = schoolStudents.find((x) => x.id === body.studentId && x.schoolId === body.schoolId && x.enabled);
        if (!applyStudent) return failBiz(res, '学生不存在、不属于当前学校或已停用。');
        const nextStatus = academicNextStatus(changeKind, applyStudent.status);
        if (!nextStatus) return failBiz(res, '异动类型或当前学籍状态不支持该操作。');
        if (changeKind === 'TRANSFER') {
            if (!body.newClassId || body.newClassId === applyStudent.classId) return failBiz(res, '转班/转专业必须指定不同的目标行政班。');
            const target = academicTargetClass(body.schoolId, body.newClassId);
            if (target.error) return failBiz(res, target.error);
        } else if (body.newClassId) return failBiz(res, '只有转班/转专业可以指定目标行政班。');
        // 事务内 Core 先对学生行做 AcademicRevision+1 的条件更新（防申请与档案修改穿插），桩内单请求顺序执行
        // 不可能失配，故「学生档案已变化，请刷新后重试。」不模拟；PENDING 唯一性与快照值照 Core 落。
        if (schoolAcademicChanges.some((x) => x.studentId === applyStudent.id && x.status === 'PENDING')) {
            return failBiz(res, '该学生已有待审核学籍异动。');
        }
        const changeId = guid();
        applyStudent.academicRevision += 1;
        schoolAcademicChanges.push({ id: changeId, schoolId: body.schoolId, studentId: applyStudent.id,
            changeType: changeKind, oldStatus: applyStudent.status, newStatus: nextStatus,
            oldClassId: applyStudent.classId, newClassId: changeKind === 'TRANSFER' ? body.newClassId : null,
            studentRevision: applyStudent.academicRevision, reason: changeReason, status: 'PENDING', revision: 0,
            createdBy: user.userId, createdAt: new Date().toISOString(), reviewCommandId: null, reviewedBy: null,
            reviewedAt: null, reviewComment: null });
        return send(res, 200, changeId);
    }
    const changeDetail = path.match(/^\/admin\/school\/student\/academic-changes\/([^/]+)$/);
    if (changeDetail && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolAcademicChanges.find((x) => x.id === changeDetail[1] && x.schoolId === (query.schoolId || ''));
        if (!row) return fail(res, 404, '资源不存在。');
        return send(res, 200, academicChangeDtoOf(row));
    }
    const changeReview = path.match(/^\/admin\/school\/student\/academic-changes\/([^/]+)\/review$/);
    if (changeReview && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.decision === null || body.decision === undefined || body.decision === '') return fail(res, 400, 'The Decision field is required.');
        if (String(body.decision).length > 20) return fail(res, 400, 'The field Decision must be a string with a maximum length of 20.');
        if (body.comment && String(body.comment).length > 1000) return fail(res, 400, 'The field Comment must be a string with a maximum length of 1000.');
        const decision = String(body.decision).trim().toUpperCase();
        const reviewComment = body.comment && String(body.comment).trim() ? String(body.comment).trim() : null;
        if (!body.commandId || body.commandId === '00000000-0000-0000-0000-000000000000' ||
            (decision !== 'APPROVE' && decision !== 'REJECT') || (decision === 'REJECT' && reviewComment === null)) {
            return failBiz(res, '审核命令ID和决定必须合法，驳回须填写理由。');
        }
        const decidedStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
        const change = schoolAcademicChanges.find((x) => x.id === changeReview[1] && x.schoolId === body.schoolId);
        if (!change || change.status !== 'PENDING' || change.revision !== Number(body.expectedRevision)) {
            // 同 commandId+同操作人+同决定+同意见 = 幂等重放，Core 直接提交返回 200
            if (change && change.reviewCommandId === body.commandId && change.reviewedBy === user.userId &&
                change.status === decidedStatus && (change.reviewComment || null) === reviewComment) {
                return send(res, 200, null);
            }
            return failBiz(res, '异动不存在、版本冲突或已处理。');
        }
        // Core 先落审核再改学籍，学籍快照失配整笔回滚；桩把顺序倒过来写，观察结果与回滚等价。
        if (decidedStatus === 'APPROVED') {
            const applyStudent = schoolStudents.find((x) => x.id === change.studentId && x.schoolId === body.schoolId);
            if (!applyStudent) return failBiz(res, '学生档案已失效。');
            let targetClassRow = null;
            if (change.newClassId) {
                const target = academicTargetClass(body.schoolId, change.newClassId);
                if (target.error) return failBiz(res, target.error);
                targetClassRow = target.target;
            }
            if (!applyStudent.enabled || applyStudent.status !== change.oldStatus ||
                applyStudent.classId !== change.oldClassId || applyStudent.academicRevision !== change.studentRevision) {
                return failBiz(res, '学籍已变化，不能按旧快照批准。');
            }
            const reviewedAt = new Date().toISOString();
            applyStudent.status = change.newStatus;
            applyStudent.academicRevision += 1;
            applyStudent.updatedAt = reviewedAt;
            if (targetClassRow) {
                applyStudent.classId = targetClassRow.id;
                applyStudent.departmentId = targetClassRow.departmentId;
                applyStudent.majorId = targetClassRow.majorId;
                applyStudent.gradeId = targetClassRow.gradeId;
            }
        }
        Object.assign(change, { status: decidedStatus, revision: change.revision + 1, reviewCommandId: body.commandId,
            reviewedBy: user.userId, reviewedAt: new Date().toISOString(), reviewComment });
        return send(res, 200, null);
    }
    const changeCancel = path.match(/^\/admin\/school\/student\/academic-changes\/([^/]+)\/cancel$/);
    if (changeCancel && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const body = await readBody(req);
        const change = schoolAcademicChanges.find((x) => x.id === changeCancel[1] && x.schoolId === body.schoolId &&
            x.createdBy === user.userId && x.status === 'PENDING' && x.revision === Number(body.expectedRevision));
        // Core 的条件更新没命中就一条文案兜全部原因（不存在·非本人·版本冲突·已处理），没有 not-found 分支
        if (!change) return failBiz(res, '异动不存在、非本人申请、版本冲突或已处理。');
        change.status = 'CANCELLED';
        change.revision += 1;
        return send(res, 200, null);
    }

    // 开课计划（SchoolTeachingAdminController + SchoolTeachingAdminService）：过滤、排序与校验顺序逐字镜像服务源码。
    if (path === '/admin/school/teaching/offerings' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const keyword = (query.keyword || '').trim();
        const status = (query.status || '').trim().toUpperCase();
        const rows = schoolOfferings.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.termId && x.termId !== query.termId) return false;
            if (query.departmentId && x.departmentId !== query.departmentId) return false;
            if (query.courseId && x.courseId !== query.courseId) return false;
            if (status && x.status !== status) return false;
            if (keyword && !(String(x.code).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return send(res, 200, page(rows.map(offeringDtoOf), query));
    }
    if (path === '/admin/school/teaching/offerings/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // [Required]/[StringLength]/[Range] 一律 400；StartWeek/EndWeek/Status 有 C# 默认值，缺字段不报缺
        if (body.code === null || body.code === undefined || body.code === '') return fail(res, 400, 'The Code field is required.');
        if (String(body.code).length > 50) return fail(res, 400, 'The field Code must be a string with a maximum length of 50.');
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (String(body.name).length > 150) return fail(res, 400, 'The field Name must be a string with a maximum length of 150.');
        if (!erpInRange(body.capacity ?? 0, 0, 10000)) return fail(res, 400, 'The field Capacity must be between 0 and 10000.');
        if (!erpInRange(body.startWeek ?? 1, 1, 60)) return fail(res, 400, 'The field StartWeek must be between 1 and 60.');
        if (!erpInRange(body.endWeek ?? 18, 1, 60)) return fail(res, 400, 'The field EndWeek must be between 1 and 60.');
        if (body.status === null || body.status === '') return fail(res, 400, 'The Status field is required.');
        if (body.status !== undefined && String(body.status).length > 20) return fail(res, 400, 'The field Status must be a string with a maximum length of 20.');
        // 服务层顺序：周次 → 学校 → 学期 → 院系 → 课程 → 编码 → not-found → 同学期 dup → 名称 → 状态
        const startWeek = Number(body.startWeek ?? 1);
        const endWeek = Number(body.endWeek ?? 18);
        if (endWeek < startWeek) return failBiz(res, '结束周不能早于开始周。');
        if (!schoolInfos.some((x) => x.id === body.schoolId)) return failBiz(res, '学校不存在。');
        if (!schoolTerms.some((x) => x.id === body.termId && x.schoolId === body.schoolId)) return failBiz(res, '学期不存在或不属于当前学校。');
        if (!schoolDepartments.some((x) => x.id === body.departmentId && x.schoolId === body.schoolId)) return failBiz(res, '学院/系部不存在或不属于当前学校。');
        if (!schoolCourses.some((x) => x.id === body.courseId && x.schoolId === body.schoolId)) return failBiz(res, '课程不存在或不属于当前学校。');
        const code = String(body.code).trim();
        if (!code) return failBiz(res, '编码不能为空。');
        const id = body.id || guid();
        if (body.id && !schoolOfferings.find((x) => x.id === id)) return failBiz(res, '开课计划不存在。');
        if (schoolOfferings.some((x) => x.id !== id && x.schoolId === body.schoolId && x.termId === body.termId &&
            x.code === code.toUpperCase())) return failBiz(res, '当前学期下开课编码已存在。');
        const name = String(body.name).trim();
        if (!name) return failBiz(res, '开课名称不能为空。');
        const statusText = String(body.status ?? 'DRAFT').trim();
        // NormalizeCode 复用了「编码不能为空。」这条文案：纯空白的状态字段会撞它，而不是"状态不能为空"
        if (!statusText) return failBiz(res, '编码不能为空。');
        const now = new Date().toISOString();
        const fields = { schoolId: body.schoolId, termId: body.termId, departmentId: body.departmentId,
            courseId: body.courseId, code: code.toUpperCase(), name, capacity: Number(body.capacity ?? 0),
            startWeek, endWeek, enrollmentEnabled: !!body.enrollmentEnabled, status: statusText.toUpperCase() };
        const existing = schoolOfferings.find((x) => x.id === id);
        if (existing) Object.assign(existing, fields, { updatedAt: now });
        else schoolOfferings.push({ id, ...fields, hasTeachingClass: false, createdAt: now, updatedAt: null });
        return send(res, 200, id);
    }
    const deleteOffering = path.match(/^\/admin\/school\/teaching\/offerings\/([^/]+)$/);
    if (deleteOffering && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolOfferings.find((x) => x.id === deleteOffering[1]);
        // Core 的删除只查教学班引用，没有 not-found 分支，未命中也是 200 空操作
        if (row && row.hasTeachingClass) return failBiz(res, '开课计划已有教学班，不能删除。');
        if (row) schoolOfferings.splice(schoolOfferings.indexOf(row), 1);
        return send(res, 200, null);
    }

    // 教学班（SchoolTeachingAdminController + SchoolTeachingAdminService）：过滤、排序与校验顺序逐字镜像服务源码。
    if (path === '/admin/school/teaching/classes' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const keyword = (query.keyword || '').trim();
        const status = (query.status || '').trim().toUpperCase();
        const rows = schoolTeachingClasses.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.termId && x.termId !== query.termId) return false;
            if (query.offeringId && x.offeringId !== query.offeringId) return false;
            if (query.teacherId && x.teacherId !== query.teacherId) return false;
            if (status && x.status !== status) return false;
            if (keyword && !(String(x.code).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return send(res, 200, page(rows.map(teachingClassDtoOf), query));
    }
    if (path === '/admin/school/teaching/classes/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // [Required]/[StringLength]/[Range] 一律 400；Capacity 无默认值缺字段绑 0、Status 有 C# 默认值 ACTIVE
        if (body.code === null || body.code === undefined || body.code === '') return fail(res, 400, 'The Code field is required.');
        if (String(body.code).length > 50) return fail(res, 400, 'The field Code must be a string with a maximum length of 50.');
        if (body.name === null || body.name === undefined || body.name === '') return fail(res, 400, 'The Name field is required.');
        if (String(body.name).length > 150) return fail(res, 400, 'The field Name must be a string with a maximum length of 150.');
        if (!erpInRange(body.capacity ?? 0, 0, 10000)) return fail(res, 400, 'The field Capacity must be between 0 and 10000.');
        if (body.status === null || body.status === '') return fail(res, 400, 'The Status field is required.');
        if (body.status !== undefined && String(body.status).length > 20) return fail(res, 400, 'The field Status must be a string with a maximum length of 20.');
        // 服务层顺序：开课计划（同校同学期）→ 任课教师（同校且启用）→ 容量 → 编码 → not-found → 同学期 dup → 名称 → 状态。
        // SaveClassAsync 首行不校验学校是否存在，学校 ID 错只会命中开课计划那条。
        const offering = schoolOfferings.find((x) => x.id === body.offeringId);
        if (!offering || offering.schoolId !== body.schoolId || offering.termId !== body.termId) {
            return failBiz(res, '开课计划不存在或与学校、学期不一致。');
        }
        if (!schoolTeachers.some((x) => x.id === body.teacherId && x.schoolId === body.schoolId && x.enabled)) {
            return failBiz(res, '任课教师不存在、已停用或不属于当前学校。');
        }
        const capacity = Number(body.capacity ?? 0);
        if (offering.capacity > 0 && capacity > offering.capacity) {
            return failBiz(res, '教学班容量不能大于开课计划容量。');
        }
        const code = String(body.code).trim();
        if (!code) return failBiz(res, '编码不能为空。');
        const id = body.id || guid();
        if (body.id && !schoolTeachingClasses.find((x) => x.id === id)) return failBiz(res, '教学班不存在。');
        if (schoolTeachingClasses.some((x) => x.id !== id && x.schoolId === body.schoolId && x.termId === body.termId &&
            x.code === code.toUpperCase())) return failBiz(res, '当前学期下教学班编码已存在。');
        const name = String(body.name).trim();
        if (!name) return failBiz(res, '教学班名称不能为空。');
        const statusText = String(body.status ?? 'ACTIVE').trim();
        // NormalizeCode 复用了「编码不能为空。」这条文案：纯空白的教学班状态会撞它
        if (!statusText) return failBiz(res, '编码不能为空。');
        const now = new Date().toISOString();
        const fields = { schoolId: body.schoolId, termId: body.termId, offeringId: body.offeringId,
            teacherId: body.teacherId, code: code.toUpperCase(), name, capacity, status: statusText.toUpperCase() };
        const existing = schoolTeachingClasses.find((x) => x.id === id);
        if (existing) Object.assign(existing, fields, { updatedAt: now });
        else schoolTeachingClasses.push({ id, ...fields, hasSchedule: false, hasEnrollment: false,
            createdAt: now, updatedAt: null });
        return send(res, 200, id);
    }
    const deleteTeachingClass = path.match(/^\/admin\/school\/teaching\/classes\/([^/]+)$/);
    if (deleteTeachingClass && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolTeachingClasses.find((x) => x.id === deleteTeachingClass[1]);
        // Core 查课表与选课两张表，没有 not-found 分支，未命中也是 200 空操作
        if (row && (row.hasSchedule || row.hasEnrollment)) return failBiz(res, '教学班已有课表或选课记录，不能删除。');
        if (row) schoolTeachingClasses.splice(schoolTeachingClasses.indexOf(row), 1);
        return send(res, 200, null);
    }

    // 排课（SchoolTeachingAdminController + SchoolTeachingAdminService）：过滤、排序与校验顺序逐字镜像服务源码。
    if (path === '/admin/school/teaching/schedules' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const dayOfWeek = query.dayOfWeek ? Number(query.dayOfWeek) : null;
        const rows = schoolSchedules.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.termId && x.termId !== query.termId) return false;
            if (query.teachingClassId && x.teachingClassId !== query.teachingClassId) return false;
            if (query.teacherId && x.teacherId !== query.teacherId) return false;
            if (query.classroomId && x.classroomId !== query.classroomId) return false;
            if (dayOfWeek && x.dayOfWeek !== dayOfWeek) return false;
            return true;
        }).sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startSection - b.startSection);
        return send(res, 200, page(rows.map(scheduleDtoOf), query));
    }
    if (path === '/admin/school/teaching/schedules/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // 五个数值列都带 [Range]，缺字段绑 0 即越界，所以实际都必填；校验按属性声明顺序出第一条
        if (!erpInRange(body.dayOfWeek ?? 0, 1, 7)) return fail(res, 400, 'The field DayOfWeek must be between 1 and 7.');
        if (!erpInRange(body.startSection ?? 0, 1, 30)) return fail(res, 400, 'The field StartSection must be between 1 and 30.');
        if (!erpInRange(body.endSection ?? 0, 1, 30)) return fail(res, 400, 'The field EndSection must be between 1 and 30.');
        if (!erpInRange(body.startWeek ?? 0, 1, 60)) return fail(res, 400, 'The field StartWeek must be between 1 and 60.');
        if (!erpInRange(body.endWeek ?? 0, 1, 60)) return fail(res, 400, 'The field EndWeek must be between 1 and 60.');
        // 服务层顺序：节次先后 → 周次先后 → 教学班（同校同学期）→ 教师须与教学班任课教师一致 → 教室（同校且启用）→
        // 时段冲突三条 → not-found。冲突判定排在 not-found 之前，改一条不存在的课表若撞时段，回的是冲突文案。
        const dayOfWeek = Number(body.dayOfWeek);
        const startSection = Number(body.startSection);
        const endSection = Number(body.endSection);
        const startWeek = Number(body.startWeek);
        const endWeek = Number(body.endWeek);
        if (endSection < startSection) return failBiz(res, '结束节次不能早于开始节次。');
        if (endWeek < startWeek) return failBiz(res, '结束周不能早于开始周。');
        const teachingClass = schoolTeachingClasses.find((x) => x.id === body.teachingClassId);
        if (!teachingClass || teachingClass.schoolId !== body.schoolId || teachingClass.termId !== body.termId) {
            return failBiz(res, '教学班不存在或与学校、学期不一致。');
        }
        if (teachingClass.teacherId !== body.teacherId) return failBiz(res, '排课教师必须与教学班任课教师一致。');
        if (!schoolClassrooms.some((x) => x.id === body.classroomId && x.schoolId === body.schoolId && x.enabled)) {
            return failBiz(res, '教室不存在、已停用或不属于当前学校。');
        }
        const id = body.id || guid();
        const overlaps = schoolSchedules.filter((x) => x.id !== id && x.termId === body.termId &&
            x.dayOfWeek === dayOfWeek &&
            x.startWeek <= endWeek && x.endWeek >= startWeek &&
            x.startSection <= endSection && x.endSection >= startSection);
        if (overlaps.some((x) => x.teacherId === body.teacherId)) return failBiz(res, '任课教师在该时间段已有课程。');
        if (overlaps.some((x) => x.classroomId === body.classroomId)) return failBiz(res, '教室在该时间段已被占用。');
        if (overlaps.some((x) => x.teachingClassId === body.teachingClassId)) return failBiz(res, '教学班在该时间段已有课程。');
        if (body.id && !schoolSchedules.find((x) => x.id === id)) return failBiz(res, '课表记录不存在。');
        const now = new Date().toISOString();
        const fields = { schoolId: body.schoolId, termId: body.termId, teachingClassId: body.teachingClassId,
            teacherId: body.teacherId, classroomId: body.classroomId, dayOfWeek, startSection, endSection,
            startWeek, endWeek };
        const existing = schoolSchedules.find((x) => x.id === id);
        if (existing) Object.assign(existing, fields, { updatedAt: now });
        else schoolSchedules.push({ id, ...fields, createdAt: now, updatedAt: null });
        return send(res, 200, id);
    }
    const deleteSchedule = path.match(/^\/admin\/school\/teaching\/schedules\/([^/]+)$/);
    if (deleteSchedule && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolSchedules.find((x) => x.id === deleteSchedule[1]);
        // Core 是裸 Deleteable：不查课表下游的课次/考勤引用，也没有 not-found 分支，未命中回 200
        if (row) schoolSchedules.splice(schoolSchedules.indexOf(row), 1);
        return send(res, 200, null);
    }

    // 选课（SchoolTeachingAdminController.enrollments 段 + EnrollAsync/DropEnrollmentAsync）：顺序逐字镜像。
    if (path === '/admin/school/teaching/enrollments' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const status = (query.status || '').trim().toUpperCase();
        const rows = schoolEnrollments.filter((x) => {
            if (query.teachingClassId && x.teachingClassId !== query.teachingClassId) return false;
            if (query.studentId && x.studentId !== query.studentId) return false;
            if (status && x.status !== status) return false;
            return true;
        }).sort((a, b) => String(b.enrolledAt).localeCompare(String(a.enrolledAt)));
        return send(res, 200, page(rows.map(enrollmentDtoOf), query));
    }
    if (path === '/admin/school/teaching/enrollments' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // 两个 Guid 都没有 [Required]：缺字段绑 Guid.Empty，一路走到第一条服务校验就是"教学班不存在"
        const teachingClass = schoolTeachingClasses.find((x) => x.id === body.teachingClassId);
        if (!teachingClass) return failBiz(res, '教学班不存在。');
        const offering = schoolOfferings.find((x) => x.id === teachingClass.offeringId);
        if (!offering || !offering.enrollmentEnabled) return failBiz(res, '当前开课计划未开放选课。');
        if (!schoolStudents.some((x) => x.id === body.studentId && x.schoolId === teachingClass.schoolId && x.enabled)) {
            return failBiz(res, '学生不存在、已停用或不属于当前学校。');
        }
        const existing = schoolEnrollments.find((x) => x.teachingClassId === body.teachingClassId &&
            x.studentId === body.studentId);
        if (existing && existing.status === 'ACTIVE') return failBiz(res, '学生已在该教学班中。');
        if (teachingClass.capacity > 0) {
            const activeCount = schoolEnrollments.filter((x) => x.teachingClassId === body.teachingClassId &&
                x.status === 'ACTIVE').length;
            if (activeCount >= teachingClass.capacity) return failBiz(res, '教学班人数已满。');
        }
        const now = new Date().toISOString();
        // 退课过的学生复用原记录翻回 ACTIVE，不产生第二行（数据库有 (班,学生) 唯一约束）
        if (existing) {
            existing.status = 'ACTIVE';
            existing.enrolledAt = now;
            existing.droppedAt = null;
            return send(res, 200, existing.id);
        }
        const id = guid();
        schoolEnrollments.push({ id, teachingClassId: body.teachingClassId, studentId: body.studentId,
            status: 'ACTIVE', enrolledAt: now, droppedAt: null });
        return send(res, 200, id);
    }
    const dropEnrollment = path.match(/^\/admin\/school\/teaching\/enrollments\/([^/]+)\/drop$/);
    if (dropEnrollment && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolEnrollments.find((x) => x.id === dropEnrollment[1]);
        if (!row) return failBiz(res, '选课记录不存在。');
        // 已退课是直接 return，不更新时间、也不报错
        if (row.status === 'DROPPED') return send(res, 200, null);
        row.status = 'DROPPED';
        row.droppedAt = new Date().toISOString();
        return send(res, 200, null);
    }

    // 实际课次（SchoolTeachingOperationAdminController + SchoolTeachingOperationAdminService）：逐字镜像 sessions 段。
    if (path === '/admin/school/teaching-operation/sessions' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const date = query.date ? String(query.date).slice(0, 10) : '';
        const status = (query.status || '').trim().toUpperCase();
        const rows = schoolClassSessions.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.termId && x.termId !== query.termId) return false;
            if (query.teachingClassId && x.teachingClassId !== query.teachingClassId) return false;
            if (date && x.sessionDate !== date) return false;
            if (status && x.status !== status) return false;
            return true;
        }).sort((a, b) => String(b.sessionDate).localeCompare(String(a.sessionDate)) ||
            a.startSection - b.startSection);
        return send(res, 200, page(rows.map(sessionDtoOf), query));
    }
    if (path === '/admin/school/teaching-operation/sessions/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // DateOnly 先绑（缺字段绑 0001-01-01，格式不合法才是模型错误），再按属性声明顺序判 [Range]/[Required]
        const sessionDate = dateOnlyOr400(res, body.sessionDate, 'SessionDate');
        if (sessionDate === null) return undefined;
        if (!erpInRange(body.startSection ?? 0, 1, 30)) return fail(res, 400, 'The field StartSection must be between 1 and 30.');
        if (!erpInRange(body.endSection ?? 0, 1, 30)) return fail(res, 400, 'The field EndSection must be between 1 and 30.');
        if (body.status === null || body.status === '') return fail(res, 400, 'The Status field is required.');
        if (body.status !== undefined && String(body.status).length > 20) return fail(res, 400, 'The field Status must be a string with a maximum length of 20.');
        if (body.sourceType === null || body.sourceType === '') return fail(res, 400, 'The SourceType field is required.');
        if (body.sourceType !== undefined && String(body.sourceType).length > 20) return fail(res, 400, 'The field SourceType must be a string with a maximum length of 20.');
        if (body.topic !== null && body.topic !== undefined && String(body.topic).length > 200) return fail(res, 400, 'The field Topic must be a string with a maximum length of 200.');
        // 服务层顺序：节次先后 → 教学班 → 教师（不看启用）→ 教室（不看启用）→ 来源课表 → 同日冲突三条 → not-found
        const startSection = Number(body.startSection);
        const endSection = Number(body.endSection);
        if (endSection < startSection) return failBiz(res, '结束节次不能早于开始节次。');
        const teachingClass = schoolTeachingClasses.find((x) => x.id === body.teachingClassId);
        if (!teachingClass || teachingClass.schoolId !== body.schoolId || teachingClass.termId !== body.termId) {
            return failBiz(res, '教学班不存在或学校、学期不一致。');
        }
        if (!schoolTeachers.some((x) => x.id === body.teacherId && x.schoolId === body.schoolId)) {
            return failBiz(res, '教师不存在或不属于当前学校。');
        }
        if (!schoolClassrooms.some((x) => x.id === body.classroomId && x.schoolId === body.schoolId)) {
            return failBiz(res, '教室不存在或不属于当前学校。');
        }
        const scheduleId = body.scheduleId || null;
        if (scheduleId && !schoolSchedules.some((x) => x.id === scheduleId && x.teachingClassId === body.teachingClassId)) {
            return failBiz(res, '来源课表不存在或不属于当前教学班。');
        }
        const id = body.id || guid();
        // 冲突只判 status != CANCELLED，取消掉的课次不占资源
        const overlap = schoolClassSessions.filter((x) => x.id !== id && x.termId === body.termId &&
            x.sessionDate === sessionDate && x.status !== 'CANCELLED' &&
            x.startSection <= endSection && x.endSection >= startSection);
        if (overlap.some((x) => x.teacherId === body.teacherId)) return failBiz(res, '教师在该课次时间已有安排。');
        if (overlap.some((x) => x.classroomId === body.classroomId)) return failBiz(res, '教室在该课次时间已被占用。');
        if (overlap.some((x) => x.teachingClassId === body.teachingClassId)) return failBiz(res, '教学班在该课次时间已有安排。');
        if (body.id && !schoolClassSessions.find((x) => x.id === id)) return failBiz(res, '实际课次不存在。');
        const statusText = String(body.status ?? 'SCHEDULED').trim();
        const sourceText = String(body.sourceType ?? 'MANUAL').trim();
        // Normalize 复用「值不能为空。」：纯空白的状态或来源都撞这条
        if (!statusText) return failBiz(res, '值不能为空。');
        if (!sourceText) return failBiz(res, '值不能为空。');
        const topic = body.topic === null || body.topic === undefined || String(body.topic).trim() === ''
            ? null : String(body.topic).trim();
        const now = new Date().toISOString();
        const fields = { schoolId: body.schoolId, termId: body.termId, teachingClassId: body.teachingClassId,
            scheduleId, sessionDate, teacherId: body.teacherId, classroomId: body.classroomId,
            startSection, endSection, status: statusText.toUpperCase(), sourceType: sourceText.toUpperCase(),
            topic };
        const existing = schoolClassSessions.find((x) => x.id === id);
        if (existing) Object.assign(existing, fields, { updatedAt: now });
        else schoolClassSessions.push({ id, ...fields, createdAt: now });
        return send(res, 200, id);
    }
    if (path === '/admin/school/teaching-operation/sessions/generate' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        const term = schoolTerms.find((x) => x.id === body.termId && x.schoolId === body.schoolId);
        if (!term) return failBiz(res, '学期不存在或不属于当前学校。');
        const schedules = schoolSchedules.filter((x) => x.schoolId === body.schoolId && x.termId === body.termId &&
            (!body.teachingClassId || x.teachingClassId === body.teachingClassId));
        // 没有课表不是错误，直接回 0 行
        if (schedules.length === 0) return send(res, 200, 0);
        const existingKeys = new Set(schoolClassSessions
            .filter((x) => x.schoolId === body.schoolId && x.termId === body.termId && x.scheduleId &&
                (!body.teachingClassId || x.teachingClassId === body.teachingClassId))
            .map((x) => `${x.scheduleId}|${x.sessionDate.replace(/-/g, '')}|${x.startSection}|${x.endSection}`));
        const anchor = termWeekAnchor(term);
        const created = [];
        const now = new Date().toISOString();
        for (const sc of schedules) {
            for (let week = sc.startWeek; week <= sc.endWeek; week++) {
                const ms = anchor.firstMonday + ((week - 1) * 7 + sc.dayOfWeek - 1) * 864e5;
                if (ms < anchor.start || ms > anchor.end) continue;
                const key = `${sc.id}|${new Date(ms).toISOString().slice(0, 10).replace(/-/g, '')}|${sc.startSection}|${sc.endSection}`;
                if (existingKeys.has(key)) continue;
                existingKeys.add(key);
                created.push({ id: guid(), schoolId: body.schoolId, termId: body.termId,
                    teachingClassId: sc.teachingClassId, scheduleId: sc.id,
                    sessionDate: new Date(ms).toISOString().slice(0, 10), teacherId: sc.teacherId,
                    classroomId: sc.classroomId, startSection: sc.startSection, endSection: sc.endSection,
                    status: 'SCHEDULED', sourceType: 'SCHEDULE', topic: null,
                    createdAt: now });
            }
        }
        schoolClassSessions.push(...created);
        return send(res, 200, created.length);
    }
    const deleteSession = path.match(/^\/admin\/school\/teaching-operation\/sessions\/([^/]+)$/);
    if (deleteSession && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const row = schoolClassSessions.find((x) => x.id === deleteSession[1]);
        // 只有考勤记录会拦住删除，没有 not-found 分支，未命中回 200 空操作
        if (schoolAttendanceRecords.some((x) => x.sessionId === deleteSession[1])) {
            return failBiz(res, '课次已有考勤记录，不能删除，可改为取消状态。');
        }
        if (row) schoolClassSessions.splice(schoolClassSessions.indexOf(row), 1);
        return send(res, 200, null);
    }

    // 考勤（SchoolTeachingOperationAdminController + SchoolTeachingOperationAdminService）：逐字镜像 attendance 段。
    if (path === '/admin/school/teaching-operation/attendance' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const status = (query.status || '').trim().toUpperCase();
        const rows = schoolAttendanceRecords.filter((x) => {
            if (query.sessionId && x.sessionId !== query.sessionId) return false;
            if (query.studentId && x.studentId !== query.studentId) return false;
            if (status && x.status !== status) return false;
            return true;
        }).sort((a, b) => String(b.recordedAt).localeCompare(String(a.recordedAt)));
        return send(res, 200, page(rows.map(attendanceDtoOf), query));
    }
    if (path === '/admin/school/teaching-operation/attendance/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // SessionId/StudentId/RecordedByTeacherId 都没有验证特性：缺 sessionId 绑 Guid.Empty，第一条服务校验就撞「实际课次不存在。」
        // 桩与既有页同口径把 '' 与 null 一样落 null（真服务端 '' 绑 Guid? 是模型错误 400，前端已统一转 null）
        if (body.status === null || body.status === '') return fail(res, 400, 'The Status field is required.');
        if (body.status !== undefined && String(body.status).length > 20) return fail(res, 400, 'The field Status must be a string with a maximum length of 20.');
        if (body.remark !== null && body.remark !== undefined && String(body.remark).length > 300) return fail(res, 400, 'The field Remark must be a string with a maximum length of 300.');
        // 服务顺序：课次存在 → 学生在该课次教学班 ACTIVE 在选 → Normalize → 白名单
        const session = schoolClassSessions.find((x) => x.id === body.sessionId);
        if (!session) return failBiz(res, '实际课次不存在。');
        if (!schoolEnrollments.some((x) => x.teachingClassId === session.teachingClassId &&
                x.studentId === body.studentId && x.status === 'ACTIVE')) {
            return failBiz(res, '学生不在当前教学班。');
        }
        const statusText = String(body.status ?? 'NORMAL').trim();
        if (!statusText) return failBiz(res, '值不能为空。');
        const attendanceStatus = statusText.toUpperCase();
        if (!['NORMAL', 'LATE', 'EARLY', 'ABSENT', 'LEAVE'].includes(attendanceStatus)) {
            return failBiz(res, '考勤状态无效。');
        }
        const remark = body.remark === null || body.remark === undefined || String(body.remark).trim() === ''
            ? null : String(body.remark).trim();
        const recordedByTeacherId = body.recordedByTeacherId || null;
        const now = new Date().toISOString();
        const existing = schoolAttendanceRecords.find((x) => x.sessionId === body.sessionId && x.studentId === body.studentId);
        if (existing) {
            // 更新只覆盖这四列，SchoolId 保持插入时按课次落下的值
            existing.status = attendanceStatus;
            existing.remark = remark;
            existing.recordedByTeacherId = recordedByTeacherId;
            existing.recordedAt = now;
            existing.updatedAt = now;
        } else {
            schoolAttendanceRecords.push({ id: guid(), schoolId: session.schoolId, sessionId: body.sessionId,
                studentId: body.studentId, status: attendanceStatus, remark, recordedByTeacherId,
                recordedAt: now, updatedAt: null });
        }
        return send(res, 200, null);
    }

    return fail(res, 404, `契约桩未实现 ${req.method} ${url.pathname}`);
});

server.listen(port, () => console.log(`contract stub on http://localhost:${port} (origin ${origin})`));
