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

const menus = [
    menu('m-sys', null, 'system', '系统管理', 'sys', null, 'x-fa fa-cog', 10),
    menu('m-user', 'm-sys', 'system.user', '用户管理', 'sys/user', 'sys/User', 'x-fa fa-user', 10),
    menu('m-role', 'm-sys', 'system.role', '角色管理', 'sys/role', 'sys/Role', 'x-fa fa-user-shield', 20),
    menu('m-menu', 'm-sys', 'system.menu', '菜单管理', 'sys/menu', 'dyn:SysMenu', 'x-fa fa-bars', 30),
    menu('m-org', 'm-sys', 'system.org', '组织管理', 'sys/org', 'sys/Org', 'x-fa fa-sitemap', 40),
    menu('m-dept', 'm-sys', 'system.department', '部门管理', 'sys/department', 'sys/Department', 'x-fa fa-building', 50),
    menu('m-emp', 'm-sys', 'system.employee', '员工管理', 'sys/employee', 'sys/Employee', 'x-fa fa-id-badge', 60),
    menu('m-dict', 'm-sys', 'system.dict', '字典管理', 'sys/dict', 'sys/Dict', 'x-fa fa-book', 70),
    menu('m-cfg', 'm-sys', 'system.config', '系统配置', 'sys/config', 'sys/Config', 'x-fa fa-sliders-h', 80),
    menu('m-loginlog', 'm-sys', 'system.loginlog', '登录日志', 'sys/login-log', 'sys/LoginLog', 'x-fa fa-history', 90),
    menu('m-oplog', 'm-sys', 'system.operationlog', '操作日志', 'sys/operation-log', 'sys/OperationLog', 'x-fa fa-clipboard-list', 100),
    menu('m-blacklist', 'm-sys', 'system.blacklist', '黑名单', 'sys/blacklist', 'sys/Blacklist', 'x-fa fa-ban', 110),
    menu('m-apiaction', 'm-sys', 'system.apiaction', '接口权限项', 'sys/api-action', 'sys/ApiAction', 'x-fa fa-plug', 120),
    menu('m-i18n', 'm-sys', 'system.i18n', '多语言资源', 'sys/i18n', 'sys/I18n', 'x-fa fa-language', 130),
    menu('m-job', 'm-sys', 'system.job', '定时任务', 'sys/job', 'sys/Job', 'x-fa fa-clock', 140),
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
    return row.ownerUserId === user.userId ? null : '只能修改自己的个人布局。';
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

    if (req.method === 'OPTIONS') return send(res, 204, null);

    if (path === '/internal/auth/prepare' && req.method === 'POST') {
        const body = await readBody(req);
        // hui 是布局管理员；user002 无角色、非管理员，用来验跨用户的布局可见性与越权分支
        const loginAccounts = ['hui', 'user002'];
        if (!loginAccounts.includes(body.account) || body.password !== '123456') return problem(res, 401, '账号或密码不正确');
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

    // Job 模块的管理端点在 admin/jobs 下（不在 admin/system），与 System 共用这一层鉴权
    if (path.startsWith('/admin/system/') || path.startsWith('/admin/jobs')) {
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

            // 与 Core 同口径：只回本人的个人方案与全部管理员方案，最近改动的排在前
            const mine = layouts.filter((x) => x.menuCode === query.menuCode &&
                (x.ownerUserId === user.userId || x.scopeType === 'P'))
                .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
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
                    .map((x) => ({ gridKey: x.gridKey, sceneKey: x.sceneKey, roleId: x.roleId, columnId: x.columnId, canView: x.canView, canEdit: x.canEdit }))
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
            if (row.scopeType === 'U' && row.ownerUserId !== user.userId) {
                return problem(res, 403, '不能使用其他用户的个人布局。');
            }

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
                // Core 只把启用角色交给配置弹窗，"全部"那一层固定排首位
                roles: [ALL_ROLE].concat(roles.filter((r) => r.enabled).map((r) => ({ roleId: r.id, roleName: r.name }))),
                perms: columnPerms.filter((x) => x.menuCode === scope.menuCode &&
                    x.gridKey === scope.gridKey && x.sceneKey === scope.sceneKey)
                    .map((x) => ({ gridKey: x.gridKey, sceneKey: x.sceneKey, roleId: x.roleId, columnId: x.columnId, canView: x.canView, canEdit: x.canEdit }))
            });
        }
        if (path === '/admin/system/grid-layouts/column-perms' && req.method === 'POST') {
            const user = internalUser(req), body = await readBody(req), scope = scopeOf(body);

            if (!isLayoutAdmin(user)) return problem(res, 403, '仅布局管理员可维护列权限。');
            if (!Array.isArray(body.rows) || body.rows.length === 0) return problem(res, 400, '列权限内容不能为空。');
            if (body.rows.some((row) => !row.roleId)) return problem(res, 400, '角色不能为空。');
            if (body.rows.some((row) => !row.columnId)) return problem(res, 400, '列标识不能为空。');
            // Core 只认启用角色与保留的 '*'，其余判无效
            if (body.rows.some((row) => row.roleId !== '*' && !roles.some((r) => r.id === row.roleId && r.enabled))) {
                return problem(res, 400, '列权限包含无效角色。');
            }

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
        // ===== 字典：Core DictController（types 与 items 分别保存，删除类型要先清空明细）=====
        if (path === '/admin/system/dicts/types' && req.method === 'GET') {
            return send(res, 200, dictTypes.slice().sort((a, b) => a.sort - b.sort));
        }
        if (path === '/admin/system/dicts/items' && req.method === 'GET') {
            if (!query.typeId) return problem(res, 400, '字典类型不能为空。');
            return send(res, 200, dictItems.filter((x) => x.typeId === query.typeId).sort((a, b) => a.sort - b.sort));
        }
        if (path === '/admin/system/dicts/type/save' && req.method === 'POST') {
            const id = upsertDictType(await readBody(req));
            if (id === 'EMPTY') return problem(res, 400, '字典编码和名称不能为空。');
            if (id === 'DUP_CODE') return problem(res, 400, '字典编码已存在。');
            if (!id) return problem(res, 404, '字典不存在。');
            return send(res, 200, id);
        }
        if (path === '/admin/system/dicts/item/save' && req.method === 'POST') {
            const id = upsertDictItem(await readBody(req));
            if (id === 'EMPTY') return problem(res, 400, '字典 Key 与值不能为空。');
            if (id === 'NO_TYPE') return problem(res, 400, '字典不存在。');
            if (id === 'DUP_KEY') return problem(res, 400, '当前字典中已存在相同 Key。');
            if (!id) return problem(res, 404, '字典项不存在。');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/dicts/type/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = dictTypes.findIndex((x) => x.id === id);
            if (index < 0) return problem(res, 404, '字典不存在。');
            if (dictItems.some((x) => x.typeId === id)) return problem(res, 400, '请先删除字典项。');
            dictTypes.splice(index, 1);
            return send(res, 204, null);
        }
        if (path.startsWith('/admin/system/dicts/item/') && req.method === 'DELETE') {
            const index = dictItems.findIndex((x) => x.id === path.split('/').pop());
            if (index < 0) return problem(res, 404, '字典项不存在。');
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
            if (id === 'EMPTY') return problem(res, 400, '部门编码和名称不能为空。');
            if (id === 'NO_ORG') return problem(res, 400, '组织不存在或已禁用。');
            if (id === 'SELF_PARENT') return problem(res, 400, '部门不能选择自己作为父级。');
            if (id === 'BAD_PARENT') return problem(res, 400, '父部门必须属于同一组织。');
            if (id === 'CYCLE') return problem(res, 400, '不能把部门移动到自己的下级部门。');
            if (id === 'DUP_CODE') return problem(res, 400, '当前组织下部门编码已存在。');
            if (!id) return problem(res, 404, '当前部门不存在或不属于所选组织。');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/departments/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = departments.findIndex((x) => x.id === id);
            if (index < 0) return problem(res, 404, '当前部门不存在或不属于所选组织。');
            if (departments.some((x) => x.parentId === id)) return problem(res, 400, '请先删除子部门。');
            if (employees.some((x) => x.deptId === id)) return problem(res, 400, '部门下仍有员工，不能删除。');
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
            if (id === 'EMPTY') return problem(res, 400, '员工工号与姓名不能为空。');
            if (id === 'NO_USER') return problem(res, 400, '用户不存在或已禁用。');
            if (id === 'NO_ORG') return problem(res, 400, '组织不存在或已禁用。');
            if (id === 'NO_DEPT') return problem(res, 400, '当前部门不存在或不属于所选组织。');
            if (id === 'DUP_NO') return problem(res, 400, '当前组织下员工工号已存在。');
            if (id === 'DUP_USER') return problem(res, 400, '该用户在当前组织下已存在员工身份。');
            if (!id) return problem(res, 404, '员工不存在。');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/employees/') && req.method === 'DELETE') {
            const index = employees.findIndex((x) => x.id === path.split('/').pop());
            if (index < 0) return problem(res, 404, '员工不存在。');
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
            if (id === 'EMPTY_KEY') return problem(res, 400, '配置 Key 不能为空。');
            if (id === 'DUP_KEY') return problem(res, 400, '配置 Key 已存在。');
            if (!id) return problem(res, 404, '配置不存在。');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/configs/') && req.method === 'DELETE') {
            const index = configs.findIndex((x) => x.id === path.split('/').pop());
            if (index < 0) return problem(res, 404, '配置不存在。');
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

            if (!['user', 'ip', 'device'].includes(type)) return problem(res, 400, '不支持的黑名单类型。');
            if (type === 'user' && !users.some((u) => u.id === body.userId)) return problem(res, 400, '用户不存在。');
            if (type !== 'user' && !value) return problem(res, 400, '黑名单值不能为空。');
            const duplicate = blacklists.some((x) => x.id !== body.id && x.type === type
                && (type === 'user' ? x.userId === body.userId : x.value === value));
            if (duplicate) return problem(res, 400, '相同黑名单记录已存在。');

            if (body.id) {
                const found = blacklists.find((x) => x.id === body.id);
                if (!found) return problem(res, 404, '黑名单记录不存在。');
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
            if (index < 0) return problem(res, 404, '黑名单记录不存在。');
            blacklists.splice(index, 1);
            return send(res, 204, null);
        }

        // ===== 接口权限项：Core ApiActionController，结构只读，只能改标注 =====
        if (path === '/admin/system/api-actions/save' && req.method === 'POST') {
            const body = await readBody(req),
                found = apiActions.find((x) => x.id === body.id);
            if (!found) return problem(res, 400, '接口动作不存在，请重新同步接口。');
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

            if (!resourceKey || !value) return problem(res, 400, '资源 Key 和文本不能为空。');
            if (!body.systemCode) return problem(res, 400, 'systemCode 不能为空。');
            if (!body.language) return problem(res, 400, 'language 不能为空。');
            if (i18nResources.some((x) => x.id !== body.id && x.systemCode === body.systemCode
                && x.language === body.language && x.resourceKey === resourceKey)) {
                return problem(res, 400, '相同系统、语言和 Key 的资源已存在。');
            }
            if (body.id) {
                const found = i18nResources.find((x) => x.id === body.id);
                if (!found) return problem(res, 404, '资源不存在。');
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
            if (index < 0) return problem(res, 404, '资源不存在。');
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

            if (!code || !name || !jobClass) return problem(res, 400, '任务编码、名称、运行类不能为空。');
            if (!isCronValid(body.cron)) return problem(res, 400, 'Cron 表达式无效。');
            if (!jobClasses.includes(jobClass)) return problem(res, 400, '运行类不存在或未继承 ScheduledJobBase。');
            if (jobs.some((x) => x.code === code && x.id !== body.id)) return problem(res, 400, '任务编码已存在。');

            if (body.id) {
                const found = jobs.find((x) => x.id === body.id);
                if (!found) return problem(res, 404, '任务不存在。');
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
            if (!job) return problem(res, 404, '任务不存在。');
            if (!job.enabled) return problem(res, 400, '任务已停用，不能立即执行。');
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
            if (index < 0) return problem(res, 404, '任务不存在。');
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
