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
    { id: 'a7', name: '字典列表', controller: 'DictController', action: 'GetListAsync', httpMethod: 'GET', url: '/api/v1/admin/system/dicts', authType: 'Authenticated', roleCode: null, permissionCode: 'system.dict', enabled: true }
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

// ===== 系统通知（只放 Type=System 的接收记录，管理端按接收记录展示）=====
const notificationTitles = ['平台维护通知', '内容规范调整', '积分规则变更', '版本更新说明', '账号安全提醒'];
const notifications = [];
for (let i = 0; i < 40; i++) {
    const to = users[(i * 4) % users.length];
    const createdAt = new Date(Date.now() - i * 5 * 3600000);
    const isRead = i % 3 !== 0;

    notifications.push({
        id: `nt-${String(i + 1).padStart(3, '0')}`,
        userId: to.id,
        userName: userNameOf(to.id),
        title: `${notificationTitles[i % notificationTitles.length]} · ${i + 1}`,
        content: i % 7 === 0 ? null : `第 ${i + 1} 条系统通知正文，用于验证列表列宽与换行表现。`,
        isRead,
        readAt: isRead ? new Date(createdAt.getTime() + 36e5).toISOString() : null,
        createdAt: createdAt.toISOString()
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

// 058_business_system_context.sql 的域定义。homeMenuCode 指向的叶子在 extjs 菜单里还没有，
// 正好用来验前端"该域没有首页叶子就退回第一个可用页"的兜底路径
const businessSystems = [
    { code: 'platform', name: '平台管理', icon: 'x-fa fa-cog', description: '账号、组织、权限、配置与平台治理。', homeMenuCode: 'platform.home', sort: 10 },
    { code: 'community', name: '社区运营', icon: 'x-fa fa-comments', description: '内容、社交、媒体、游戏与会员运营。', homeMenuCode: 'community.home', sort: 20 },
    { code: 'mall', name: '会员购', icon: 'x-fa fa-cart', description: '商品、订单、预售、履约与售后。', homeMenuCode: 'mall.home', sort: 30 },
    { code: 'oa', name: 'OA办公', icon: 'x-fa fa-briefcase', description: '公告、日程、会议与办公审批。', homeMenuCode: 'oa.home', sort: 40 },
    { code: 'erp', name: 'ERP', icon: 'x-fa fa-th-large', description: '企业资源、采购、库存、销售、合同与预算。', homeMenuCode: 'erp.home', sort: 50 },
    { code: 'mes', name: 'MES', icon: 'x-fa fa-tachometer-alt', description: '制造执行、工单、设备、质量与生产现场。', homeMenuCode: 'mes.home', sort: 60 },
    { code: 'school', name: '学校管理', icon: 'x-fa fa-graduation-cap', description: '教务、教师、学生、排课、考试与成绩。', homeMenuCode: 'school.home', sort: 70 }
];

// 058 的回填按 code 前缀判域，桩用同一套规则，避免两边判定漂移
function businessSystemCodeOf(code) {
    if (/^(mall|oa|erp|mes|school)(\.|$)/.test(code)) return code.split('.')[0];
    if (/^(content|video|podcast|social|community|member|game)(\.|$)/.test(code)) return 'community';
    return 'platform';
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
    // 210600 §2：security 只做目录，日志/黑名单是三个独立叶子，不合成一张 Tab 页
    menu('m-security', 'm-sys', 'system.security', '安全与日志', 'sys/security', null, 'x-fa fa-shield-alt', 90),
    menu('m-loginlog', 'm-security', 'system.login-log', '登录日志', 'sys/login-log', 'sys/LoginLog', 'x-fa fa-history', 10),
    menu('m-oplog', 'm-security', 'system.operation-log', '操作日志', 'sys/operation-log', 'sys/OperationLog', 'x-fa fa-clipboard-list', 20),
    menu('m-blacklist', 'm-security', 'system.blacklist', '黑名单', 'sys/blacklist', 'sys/Blacklist', 'x-fa fa-ban', 30),
    menu('m-apiaction', 'm-sys', 'system.api-action', '接口权限项', 'sys/api-action', 'sys/ApiAction', 'x-fa fa-plug', 110),
    menu('m-i18n', 'm-sys', 'system.i18n', '多语言资源', 'sys/i18n', 'sys/I18n', 'x-fa fa-language', 120),
    menu('m-job', 'm-sys', 'system.job', '定时任务', 'sys/job', 'sys/Job', 'x-fa fa-clock', 140),
    menu('m-report', 'm-sys', 'system.report', '举报治理', 'sys/report', 'sys/Report', 'x-fa fa-flag', 150),
    menu('m-storage', 'm-sys', 'system.storage', '存储管理', 'sys/storage', 'sys/Storage', 'x-fa fa-hdd', 100),
    menu('m-notification', 'm-sys', 'system.notification', '系统通知', 'sys/notification', 'sys/Notification', 'x-fa fa-bell', 170),
    // 210600 §1：会员保留 member.manage 编码、指回 sys/Member，因此按 058 规则落 community 而不是 platform
    menu('m-member', null, 'member', '会员运营', 'member', null, 'x-fa fa-id-card', 25),
    menu('m-membermanage', 'm-member', 'member.manage', '会员治理', 'sys/member', 'sys/Member', 'x-fa fa-crown', 10),
    menu('m-content', null, 'content', '内容治理', 'content', null, 'x-fa fa-newspaper', 20),
    menu('m-blog', 'm-content', 'content.blog', '博客文章', 'content/blog', 'content/Blog', 'x-fa fa-pen-nib', 10),
    menu('m-blogtag', 'm-content', 'content.blog-tag', '博客标签', 'content/blog-tag', 'content/BlogTag', 'x-fa fa-tags', 15),
    menu('m-forum', 'm-content', 'content.forum', '论坛主题', 'content/forum', 'content/Forum', 'x-fa fa-comments', 20),
    menu('m-forumboard', 'm-content', 'content.forum-board', '版块与版主', 'content/forum-board', 'content/ForumBoard', 'x-fa fa-layer-group', 25),
    menu('m-space', 'm-content', 'content.space', '社区动态', 'content/space', 'content/Space', 'x-fa fa-feather', 30),
    menu('m-social', 'm-content', 'content.social', '好友关系', 'content/social', 'content/Social', 'x-fa fa-user-friends', 40),
    // 菜单身份照 Core sql/seed/006 的 extjs 行，桩不自造 route/component
    menu('m-chat', 'm-content', 'content.chat', '聊天治理', 'content/chat', 'content/Chat', 'x-fa fa-comment-dots', 45),
    menu('m-video', null, 'video', '视频治理', 'video', null, 'x-fa fa-video', 30),
    menu('m-videocat', 'm-video', 'video.category', '视频分类', 'video/category', 'video/Category', 'x-fa fa-folder-tree', 10),
    menu('m-videolist', 'm-video', 'video.list', '视频管理', 'video/video', 'video/Video', 'x-fa fa-film', 20),
    menu('m-videocmt', 'm-video', 'video.comment', '视频评论治理', 'video/comment', 'video/Comment', 'x-fa fa-comment-dots', 30),
    menu('m-podcast', null, 'podcast', '播客治理', 'podcast', null, 'x-fa fa-podcast', 40),
    menu('m-podcat', 'm-podcast', 'podcast.category', '播客分类', 'podcast/category', 'podcast/Category', 'x-fa fa-folder-tree', 10),
    menu('m-podlist', 'm-podcast', 'podcast.list', '播客管理', 'podcast/podcast', 'podcast/Podcast', 'x-fa fa-microphone', 20),
    // 照 Core 066_erp_master_data.sql 的 extjs 行原样镜像：ERP 域后端已种菜单、ExtJS 还没有任何页面，
    // 正好用来看外壳的"死入口不进树"与"整域无可用页"两条分支是不是真的走得到
    menu('m-erp-home', null, 'erp.home', 'ERP 基础资料', 'erp/home', null, 'iconfont icon-apps', 35),
    menu('m-erp-project', 'm-erp-home', 'erp.master.project', '项目', 'erp/master/project', 'erp/master/Project', 'iconfont icon-apps', 10),
    menu('m-erp-supplier', 'm-erp-home', 'erp.master.supplier', '供应商', 'erp/master/supplier', 'erp/master/Supplier', 'iconfont icon-apps', 20),
    menu('m-demo', null, 'demo', '演示', 'demo', null, 'x-fa fa-flask', 90),
    menu('m-grid', 'm-demo', 'demo.grid', 'Grid 示例', 'demo/grid', 'demo/Grid', 'x-fa fa-table', 10),
    menu('m-dyn', 'm-demo', 'demo.dyn', '动态页示例', 'demo/dyn', 'dyn:Demo', 'x-fa fa-bolt', 20)
];

function menu(id, parentId, code, name, route, component, icon, sort) {
    return {
        id, parentId, systemCode: 'extjs', code, name, route, component, icon, sort,
        businessSystemCode: businessSystemCodeOf(code),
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

// 权限码只有一层：菜单码即接口码（Core sql/seed/006 第 32 行的口径），所以桩里从角色 permCodes 取并集
function permCodesOf(user) {
    if (user.account === 'hui') return ['*'];
    return [...new Set(user.roles.flatMap((id) => (roles.find((r) => r.id === id) || { permCodes: [] }).permCodes))];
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
        // 列权限以角色为权限组：桩里给 hui 全部启用角色；user002 只给用户管理员，用来验权限反推的业务域收窄
        const memberRoles = account === 'hui' ? roles.filter((r) => r.enabled).map((r) => r.id) : ['r-user-mgr'];
        const refreshToken = guid();
        tokens.set(accessToken, { account, userId: owner ? owner.id : guid(), orgId: body.orgId, roles: memberRoles, refreshToken });
        return send(res, 200, {
            userId: 'u-1', platform: 'internal', employeeId: 'e-1', orgId: body.orgId,
            topDeptId: 'd-1', deptId: 'd-1', tokenType: 'Bearer', accessToken, expiresIn: 3600,
            refreshToken, refreshTokenExpiresAt: new Date(Date.now() + 7 * 864e5).toISOString()
        });
    }

    if (path === '/auth/refresh' && req.method === 'POST') {
        return problem(res, 401, '桩未实现刷新，请重新登录');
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
        if (!user) return problem(res, 401, '未登录');
        [...tokens.entries()].forEach(([accessToken, v]) => {
            if (v.account === user.account) tokens.delete(accessToken);
        });
        return send(res, 204, null);
    }

    // Core MenuController.my-permissions：当前用户权限码清单，'*' 表示全部
    if (path === '/admin/system/menus/my-permissions') {
        const user = internalUser(req);
        if (!user) return problem(res, 401, '未登录');
        return send(res, 200, permCodesOf(user));
    }
    // Core MenuController.business-systems：全部启用域，不做权限过滤
    if (path === '/admin/system/menus/business-systems') {
        if (!internalUser(req)) return problem(res, 401, '未登录');
        return send(res, 200, businessSystems.map((b) => Object.assign({ enabled: true }, b)));
    }
    // my-business-systems：MenuService 用「权限码命中任一菜单」反推可进入的域，'*' 放行全部
    if (path === '/admin/system/menus/my-business-systems') {
        const user = internalUser(req);
        if (!user) return problem(res, 401, '未登录');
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
        if (!user) return problem(res, 401, '未登录');
        // Core 的 WhereIF：不传 businessSystemCode 就不加过滤，两个域的菜单会混在一棵树里
        const businessSystemCode = (query.businessSystemCode || '').trim().toLowerCase();
        return send(res, 200, permittedTree(permCodesOf(user), businessSystemCode));
    }

    // 管理端：System 与 Job、内容治理（Blog/Forum/Space/Social/Chat）、会员、存储台账共用这一层鉴权
    const adminModuleRe = /^\/admin\/(blog|forum|space|social|members|video|podcast|chat|storage)(\/|$)/;
    if (path.startsWith('/admin/system/') || path.startsWith('/admin/jobs') || adminModuleRe.test(path)) {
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
            if (id === 'SELF_PARENT') return problem(res, 403, '组织不能选择自己作为父级。');
            if (id === 'MOVE_DESCENDANT') return problem(res, 403, '不能把组织移动到自己的下级组织。');
            if (id === 'DUP_CODE') return problem(res, 403, '组织编码已存在。');
            if (!id) return problem(res, 400, '组织编码与名称为必填项');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/orgs/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = orgs.findIndex((o) => o.id === id);
            // Core 还会查 sys_user_org 抛"组织下仍有关联用户"；mock 没有用户-组织关联数据，该分支留给真机
            if (orgs.some((o) => o.parentId === id)) return problem(res, 403, '请先删除子组织。');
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
            if (result === 'EMPTY') return problem(res, 403, '菜单编码和名称不能为空。');
            if (result === 'BAD_BUSINESS') return problem(res, 403, '业务系统不存在或已停用。');
            if (result === 'BAD_PARENT') return problem(res, 403, '父菜单必须属于同一客户端和业务系统。');
            if (result === 'MOVE_DESCENDANT') return problem(res, 403, '不能把菜单移动到自己的下级菜单。');
            if (result === 'DUP_CODE') return problem(res, 403, '菜单编码已存在。');
            return send(res, 200, result);
        }
        if (path.startsWith('/admin/system/menus/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = menus.findIndex((m) => m.id === id);
            if (index < 0) return problem(res, 404, '菜单不存在');
            if (menus.some((m) => m.parentId === id)) return problem(res, 403, '请先删除子菜单。');
            menus.splice(index, 1);
            return send(res, 204, null);
        }
        if (path === '/admin/system/grid-layouts/context' && req.method === 'GET') {
            const user = internalUser(req), scope = scopeOf(query);
            if (!query.menuCode) return problem(res, 400, '菜单编码不能为空。');
            if (scope.ambiguous) return problem(res, 403, AMBIGUOUS_SCOPE);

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
            if (invalid) return problem(res, 400, invalid);
            if (scope.ambiguous) return problem(res, 403, AMBIGUOUS_SCOPE);
            if (scopeType === 'P' && !isLayoutAdmin(user)) return problem(res, 403, '仅布局管理员可保存管理员方案。');
            if (scopeType === 'U' && personalLayoutCount(user, scope) >= MAX_PERSONAL_LAYOUTS) {
                return problem(res, 403, `个人布局方案最多保存 ${MAX_PERSONAL_LAYOUTS} 套，请先删除不需要的方案。`);
            }
            if (layouts.some((x) => inScope(x, scope) && x.layoutName === String(body.layoutName).trim())) {
                return problem(res, 403, '同名布局已存在，请换个名称。');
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
                if (layouts.some((x) => x !== row && inScope(x, scopeOf(row)) && x.layoutName === name)) {
                    return problem(res, 403, '同名布局已存在，请换个名称。');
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
                row.sceneKey !== (body.sceneKey || 'DEFAULT')) return problem(res, 403, '布局与当前表格不匹配。');
            if (row.scopeType === 'U' && row.ownerUserId !== user.userId) {
                return problem(res, 403, '不能使用其他用户的个人布局。');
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

            if (scope.ambiguous) return problem(res, 403, AMBIGUOUS_SCOPE);
            // 没有指向时按幂等处理，恢复系统默认不该因为"本来就没设过"而报错
            if (index >= 0) preferreds.splice(index, 1);
            return send(res, 204, null);
        }
        if (path === '/admin/system/grid-layouts/public-default' && req.method === 'POST') {
            const user = internalUser(req), body = await readBody(req),
                row = findLayout(body.layoutCode);

            if (!isLayoutAdmin(user)) return problem(res, 403, '仅布局管理员可设置全局默认布局。');
            if (!row) return problem(res, 404, '布局不存在或已被删除。');
            if (row.scopeType !== 'P') return problem(res, 403, '仅管理员方案可设为全局默认。');

            layouts.forEach((x) => {
                if (inScope(x, scopeOf(row))) x.isPublicDefault = x === row;
            });
            return send(res, 204, null);
        }
        if (path === '/admin/system/grid-layouts/public-default' && req.method === 'DELETE') {
            const user = internalUser(req), scope = scopeOf(query);

            if (!isLayoutAdmin(user)) return problem(res, 403, '仅布局管理员可设置全局默认布局。');
            if (scope.ambiguous) return problem(res, 403, AMBIGUOUS_SCOPE);
            layouts.forEach((x) => {
                if (inScope(x, scope)) x.isPublicDefault = false;
            });
            return send(res, 204, null);
        }
        // 列权限：以 Core 角色为权限组，'*' 是全局那一层；只存禁止项也能表达，但矩阵整存更简单
        if (path === '/admin/system/grid-layouts/column-perms' && req.method === 'GET') {
            const scope = scopeOf(query);
            if (!scope.menuCode || !scope.gridKey) return problem(res, 400, '菜单编码与表格键不能为空。');
            if (scope.ambiguous) return problem(res, 403, AMBIGUOUS_SCOPE);

            return send(res, 200, {
                // Core 只把启用角色交给配置弹窗，"全部"那一层固定排首位
                roles: [ALL_ROLE].concat(roles.filter((r) => r.enabled).map((r) => ({ roleId: r.id, roleName: r.name }))),
                perms: columnPerms.filter((x) => inScope(x, scope))
                    .map((x) => ({ gridKey: x.gridKey, sceneKey: x.sceneKey, roleId: x.roleId, columnId: x.columnId, canView: x.canView, canEdit: x.canEdit }))
            });
        }
        if (path === '/admin/system/grid-layouts/column-perms' && req.method === 'POST') {
            const user = internalUser(req), body = await readBody(req), scope = scopeOf(body);

            if (!isLayoutAdmin(user)) return problem(res, 403, '仅布局管理员可维护列权限。');
            if (scope.ambiguous) return problem(res, 403, AMBIGUOUS_SCOPE);
            if (!Array.isArray(body.rows) || body.rows.length === 0) return problem(res, 403, '列权限内容不能为空。');
            if (body.rows.some((row) => !row.roleId)) return problem(res, 400, '角色不能为空。');
            if (body.rows.some((row) => !row.columnId)) return problem(res, 400, '列标识不能为空。');
            // Core 只认启用角色与保留的 '*'，其余判无效
            if (body.rows.some((row) => row.roleId !== '*' && !roles.some((r) => r.id === row.roleId && r.enabled))) {
                return problem(res, 403, '列权限包含无效角色。');
            }

            const byRole = {};
            body.rows.forEach((row) => {
                (byRole[row.roleId] || (byRole[row.roleId] = [])).push(row);
            });
            const empty = Object.keys(byRole).find((roleId) => !byRole[roleId].some((row) => row.canView));
            if (empty) {
                const name = empty === '*' ? '全部' : (roles.find((r) => r.id === empty) || {}).name || empty;
                return problem(res, 403, `角色「${name}」没有可查看的列，至少需要保留一个。`);
            }
            //多角色取交集后仍要至少一列共同可见，否则挂多个角色时整表无列
            const roleIds = Object.keys(byRole);
            const common = byRole[roleIds[0]].filter((row) => row.canView).filter((row) => roleIds.every((roleId) =>
                byRole[roleId].some((candidate) => candidate.columnId === row.columnId && candidate.canView)));
            if (common.length === 0) return problem(res, 403, '各角色必须共同保留至少一个可查看的列。');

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
            if (!query.typeId) return problem(res, 400, '字典类型不能为空。');
            return send(res, 200, dictItems.filter((x) => x.typeId === query.typeId).sort((a, b) => a.sort - b.sort));
        }
        if (path === '/admin/system/dicts/type/save' && req.method === 'POST') {
            const id = upsertDictType(await readBody(req));
            if (id === 'EMPTY') return problem(res, 400, '字典编码和名称不能为空。');
            if (id === 'DUP_CODE') return problem(res, 403, '字典编码已存在。');
            if (!id) return problem(res, 404, '字典不存在。');
            return send(res, 200, id);
        }
        if (path === '/admin/system/dicts/item/save' && req.method === 'POST') {
            const id = upsertDictItem(await readBody(req));
            if (id === 'EMPTY') return problem(res, 400, '字典 Key 与值不能为空。');
            if (id === 'NO_TYPE') return problem(res, 400, '字典不存在。');
            if (id === 'DUP_KEY') return problem(res, 403, '当前字典中已存在相同 Key。');
            if (!id) return problem(res, 404, '字典项不存在。');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/dicts/type/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = dictTypes.findIndex((x) => x.id === id);
            if (index < 0) return problem(res, 404, '字典不存在。');
            if (dictItems.some((x) => x.typeId === id)) return problem(res, 403, '请先删除字典项。');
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
            if (id === 'NO_ORG') return problem(res, 403, '组织不存在或已禁用。');
            if (id === 'SELF_PARENT') return problem(res, 403, '部门不能选择自己作为父级。');
            if (id === 'BAD_PARENT') return problem(res, 403, '父部门必须属于同一组织。');
            if (id === 'CYCLE') return problem(res, 403, '不能把部门移动到自己的下级部门。');
            if (id === 'DUP_CODE') return problem(res, 403, '当前组织下部门编码已存在。');
            if (!id) return problem(res, 404, '当前部门不存在或不属于所选组织。');
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/system/departments/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            const index = departments.findIndex((x) => x.id === id);
            if (index < 0) return problem(res, 404, '当前部门不存在或不属于所选组织。');
            if (departments.some((x) => x.parentId === id)) return problem(res, 403, '请先删除子部门。');
            if (employees.some((x) => x.deptId === id)) return problem(res, 403, '部门下仍有员工，不能删除。');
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
            if (id === 'NO_USER') return problem(res, 403, '用户不存在或已禁用。');
            if (id === 'NO_ORG') return problem(res, 403, '组织不存在或已禁用。');
            if (id === 'NO_DEPT') return problem(res, 403, '当前部门不存在或不属于所选组织。');
            if (id === 'DUP_NO') return problem(res, 403, '当前组织下员工工号已存在。');
            if (id === 'DUP_USER') return problem(res, 403, '该用户在当前组织下已存在员工身份。');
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
            if (id === 'EMPTY_KEY') return problem(res, 403, '配置 Key 不能为空。');
            if (id === 'DUP_KEY') return problem(res, 403, '配置 Key 已存在。');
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

            if (!['user', 'ip', 'device'].includes(type)) return problem(res, 403, '不支持的黑名单类型。');
            if (type === 'user' && !users.some((u) => u.id === body.userId)) return problem(res, 403, '用户不存在。');
            if (type !== 'user' && !value) return problem(res, 403, '黑名单值不能为空。');
            const duplicate = blacklists.some((x) => x.id !== body.id && x.type === type
                && (type === 'user' ? x.userId === body.userId : x.value === value));
            if (duplicate) return problem(res, 403, '相同黑名单记录已存在。');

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
            if (!found) return problem(res, 403, '接口动作不存在，请重新同步接口。');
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

            if (!resourceKey || !value) return problem(res, 403, '资源 Key 和文本不能为空。');
            if (!body.systemCode) return problem(res, 403, 'systemCode 不能为空。');
            if (!body.language) return problem(res, 403, 'language 不能为空。');
            if (i18nResources.some((x) => x.id !== body.id && x.systemCode === body.systemCode
                && x.language === body.language && x.resourceKey === resourceKey)) {
                return problem(res, 403, '相同系统、语言和 Key 的资源已存在。');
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

            if (!code || !name || !jobClass) return problem(res, 403, '任务编码、名称、运行类不能为空。');
            if (!isCronValid(body.cron)) return problem(res, 403, 'Cron 表达式无效。');
            if (!jobClasses.includes(jobClass)) return problem(res, 403, '运行类不存在或未继承 ScheduledJobBase。');
            if (jobs.some((x) => x.code === code && x.id !== body.id)) return problem(res, 403, '任务编码已存在。');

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
            if (id === 'DUP_CODE') return problem(res, 403, '角色编码已存在。');
            if (!id) return problem(res, 400, '角色编码与名称为必填项');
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
            if (body.status !== 1 && body.status !== 2) return problem(res, 403, '不支持的举报处理状态。');
            if (!row || row.status !== 0) return problem(res, 403, '举报不存在或已处理。');
            row.status = body.status;
            row.result = body.result && String(body.result).trim() ? String(body.result).trim() : null;
            row.handledBy = user.userId;
            row.handledAt = new Date().toISOString();
            return send(res, 204, null);
        }

        // ===== 系统通知：管理端只有分页查询与群发，标记已读/删除只在用户端 =====
        if (path === '/admin/system/notifications' && req.method === 'GET') {
            const keyword = (query.keyword || '').trim();
            const list = notifications
                .filter((x) => (!query.userId || x.userId === query.userId) &&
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
            if (!title) return problem(res, 400, 'The Title field is required.');
            if (title.length > 200) return problem(res, 400, 'The field Title must be a string with a maximum length of 200.');
            if (content && content.length > 500) return problem(res, 400, 'The field Content must be a string with a maximum length of 500.');

            // Core 口径：指定收件人时只发那一个（且要求启用），不指定就发全部启用用户；无人可发返回 0 而不是报错
            const targets = body.userId
                ? users.filter((u) => u.id === body.userId && u.state === 1)
                : users.filter((u) => u.state === 1);
            const now = new Date().toISOString();
            targets.forEach((u) => notifications.unshift({
                id: guid(), userId: u.id, userName: userNameOf(u.id), title, content,
                isRead: false, readAt: null, createdAt: now
            }));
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
            if (!row) return problem(res, 403, '用户不存在。');
            if (body.expiresAt && new Date(body.expiresAt).getTime() <= Date.now()) {
                return problem(res, 403, '超级会员到期时间必须晚于当前时间。');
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
            if (!row) return problem(res, 403, '用户不存在。');
            if (body.assetType !== 'BALANCE' && body.assetType !== 'POINTS') return problem(res, 403, '资产类型无效。');
            if (!amount) return problem(res, 403, '调整金额不能为 0。');
            if (body.assetType === 'POINTS' && !Number.isInteger(amount)) return problem(res, 403, '积分调整必须为整数。');
            if (body.assetType === 'BALANCE') {
                if (amount < 0 && row.balance + amount < 0) return problem(res, 403, '账户余额不足。');
                row.balance = Number((row.balance + amount).toFixed(2));
            } else {
                if (amount < 0 && row.points + amount < 0) return problem(res, 403, '账户积分不足。');
                row.points += amount;
            }
            return send(res, 200, null);
        }
        if (/^\/admin\/members\/[^/]+\/growth\/adjust$/.test(path) && req.method === 'POST') {
            const body = await readBody(req), delta = Number(body.deltaExperience),
                row = members.find((m) => m.userId === path.split('/')[3]);
            // Core 先判 delta 再判用户，顺序照抄
            if (!delta) return problem(res, 403, '经验值调整不能为 0。');
            if (!row) return problem(res, 403, '用户不存在。');
            if (row.experience + delta < 0) return problem(res, 403, '经验值不足。');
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

            if ([0, 1, 2].indexOf(status) === -1) return problem(res, 403, '无效的博客状态。');
            if (!row) return problem(res, 403, '博客不存在。');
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
            if (!name) return problem(res, 403, '标签名称不能为空。');
            if (blogTags.some((x) => x.name === name && x.id !== body.id)) return problem(res, 403, '标签名称已存在。');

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
            if (blogPostTags.some((x) => x.tagId === id)) return problem(res, 403, '标签仍被博客使用，不能删除。');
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
            if (!code || !name) return problem(res, 403, '版块编码和名称不能为空。');
            if (body.id && body.parentId === body.id) return problem(res, 403, '不能选择自己作为父版块。');
            if (forumBoards.some((x) => x.code === code && x.id !== body.id)) return problem(res, 403, '版块编码已存在。');
            if (body.parentId && !forumBoards.some((x) => x.id === body.parentId)) return problem(res, 403, '父版块不存在。');
            if (body.id && body.parentId && isBoardDescendant(body.parentId, body.id)) {
                return problem(res, 403, '不能把版块移动到自己的子级下面。');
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
            if (forumBoards.some((x) => x.parentId === id)) return problem(res, 403, '请先删除子版块。');
            if (forumTopics.some((x) => x.boardId === id)) return problem(res, 403, '版块下已有主题，不能删除。');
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
            if (!forumBoards.some((x) => x.id === body.boardId)) return problem(res, 403, '版块不存在。');
            const user = users.find((u) => u.id === body.userId);
            if (!user || user.state !== 1) return problem(res, 403, '用户不存在或已禁用。');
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

            if ([1, 2, 3].indexOf(Number(body.status)) === -1) return problem(res, 403, '主题状态无效。');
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

            if (!name) return problem(res, 403, '视频分类名称不能为空。');
            if (name.length > 80) return problem(res, 403, '视频分类名称不能超过 80 个字符。');
            if (videoCategories.some((x) => x.name === name && x.id !== body.id)) return problem(res, 403, '视频分类名称已存在。');

            // 更新路径要复现 Core 的 affected==0 → "视频分类不存在。"，所以只在确实命中时才更新
            if (body.id) {
                const row = videoCategories.find((x) => x.id === body.id);
                if (!row) return problem(res, 403, '视频分类不存在。');
                Object.assign(row, { name, sort: Number(body.sort || 0), enabled: body.enabled !== false });
                return send(res, 200, row.id);
            }
            const id = guid();
            videoCategories.push({ id, name, sort: Number(body.sort || 0), enabled: body.enabled !== false });
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/video/categories/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            if (videos.some((x) => x.categoryId === id)) return problem(res, 403, '视频分类正在使用，不能删除。');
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

            if (['draft', 'published', 'offline'].indexOf(status) === -1) return problem(res, 403, '视频状态无效。');
            // Core 走 Updateable 的 affected 行数判断，改不到就是"视频不存在。"，与 blogs 的不校验存在性不同
            if (!row) return problem(res, 403, '视频不存在。');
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
            if (!row) return problem(res, 403, '评论不存在。');
            row.isTop = body.isTop === true;
            return send(res, 204, null);
        }
        if (/^\/admin\/video\/comments\/[^/]+\/status$/.test(path) && req.method === 'POST') {
            const body = await readBody(req),
                status = String(body.status || '').trim().toLowerCase(),
                row = videoComments.find((x) => x.id === path.split('/')[4]);

            if (['normal', 'hidden'].indexOf(status) === -1) return problem(res, 403, '评论状态无效。');
            if (!row) return problem(res, 403, '评论不存在。');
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
            if (!row) return problem(res, 403, '弹幕不存在。');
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

            if (!name) return problem(res, 403, '播客分类名称不能为空。');
            if (name.length > 80) return problem(res, 403, '播客分类名称不能超过 80 个字符。');
            if (podcastCategories.some((x) => x.name === name && x.id !== body.id)) return problem(res, 403, '播客分类名称已存在。');

            if (body.id) {
                const row = podcastCategories.find((x) => x.id === body.id);
                if (!row) return problem(res, 403, '播客分类不存在。');
                Object.assign(row, { name, sort: Number(body.sort || 0), enabled: body.enabled !== false });
                return send(res, 200, row.id);
            }
            const id = guid();
            podcastCategories.push({ id, name, sort: Number(body.sort || 0), enabled: body.enabled !== false });
            return send(res, 200, id);
        }
        if (path.startsWith('/admin/podcast/categories/') && req.method === 'DELETE') {
            const id = path.split('/').pop();
            if (podcasts.some((x) => x.categoryId === id)) return problem(res, 403, '播客分类正在使用，不能删除。');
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

            if (['draft', 'published', 'offline'].indexOf(status) === -1) return problem(res, 403, '播客状态无效。');
            if (!row) return problem(res, 403, '播客不存在。');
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
                return problem(res, 403, '物理文件信息不完整。');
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
                return problem(res, 403, '文件仍有关联业务，不能删除物理记录。');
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
                return problem(res, 403, '物理文件记录不存在。');
            }
            const bizType = (body.bizType || '').trim().toLowerCase();
            if (!bizType) {
                return problem(res, 403, 'bizType 不能为空。');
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
    }

    return problem(res, 404, `契约桩未实现 ${req.method} ${url.pathname}`);
});

server.listen(port, () => console.log(`contract stub on http://localhost:${port} (origin ${origin})`));
