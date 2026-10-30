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
// 公文的版次校验和走摘要，桩里的全局 crypto 是 WebCrypto、没有 createHash，一次请求就能打死整个进程
import crypto from 'node:crypto';

const port = Number(process.argv[2] || 5001);
const origin = 'http://localhost:1841';

const users = [];
for (let i = 1; i <= 58; i++) {
    users.push({
        id: `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`,
        account: i === 1 ? 'hui' : `user${String(i).padStart(3, '0')}`,
        loginName: i === 1 ? 'hui' : `user${String(i).padStart(3, '0')}`,
        name: i === 1 ? '系统管理员' : `员工${i}`,
        // Core 的 UserDto 有 Nickname（UserDtos.cs:30），管理端链条里它是姓名为空白时的第二级。
        // 员工3 姓名与昵称都有（管理端应出姓名、用户端应出昵称），员工5 姓名整串空白 + 有昵称（两链分叉点）。
        nickname: i === 3 ? '阿三' : i === 5 ? '三哥' : null,
        // 三态照 Core UserStates（Domain.Shared/Users/UserStates.cs）：0 停用 / 1 启用 / 2 已注销。
        // 只种 0/1 的话批量启用的"注销混入整批拒绝"和列表的已注销文案都无从验证。
        state: i % 13 === 0 ? 2 : i % 7 === 0 ? 0 : 1,
        lastLoginAt: i % 5 === 0 ? null : new Date(Date.now() - i * 36e5).toISOString(),
        // 照 Core 现状：头像只有社区人物账号有（025_character_avatars.sql 种的是 /api/v1/seed-assets/... 相对路径），
        // 内部管理员 hui 没有。user002 给一条，用来验顶栏 <img> 分支与 hui 的默认图标分支都能走到。
        avatar: i === 2 ? '/api/v1/seed-assets/characters/portrait/user002.webp' : null,
        remark: i % 3 === 0 ? '批量建账号' : null
    });
}

// Core 允许 sys_user_info.name 整串空白并退到 sys_user.login_name（OaMeetingAdminService.cs:113），
// 种一条空白姓名覆盖该分支：员工5 的会议名称回显应变为 user005。
// 员工6 的姓名带 &，用来验名称列只转义一次（显示成字面 &，不是 &amp;amp;）。
users[4].name = '   ';
users[5].name = '张三 & 李四（共用账号）';
// 员工7 姓名带前后空格：管理端链返回 Trim 值（UserDisplayNames.First），留痕链返回原值 —— 两条链都会原样带出这格差异。
users[6].name = '  员工7  ';
// 员工10 姓名与昵称都空：管理端链退到登录名，而登录名与账号相同，页面标签不能再拼成 user010（user010）。
users[9].name = '';

// 管理端展示名镜像 Core 的 UserDisplayNames.ForAdmin（Domain.Shared/UserDisplayNames.cs）：
// 姓名→昵称→登录名→账号，逐级 IsNullOrWhiteSpace 判空、返回 Trim 值，全空白给空串；查不到用户行给 null，不按 state 过滤。
// 消费域：Blog / Forum / Space / Social / Video / Podcast 与 Chat / OA 会议 / School 异动·资助·奖惩的留痕
// （Core 20261014-212830、213200、221300 已把这些展示名统一到 ForAdmin）。
const userNameOf = (id) => {
    const user = users.find((u) => u.id === id);

    if (!user) return null;
    return [user.name, user.nickname, user.loginName, user.account]
        .map((value) => String(value || '').trim())
        .find((value) => value) || '';
};

// 通知列表仍是用户端口径 Nickname ?? Name ?? Account（NotificationService.cs:32），?? 不判空白，
// 与管理端链条不同，Core 明确本轮未收口，所以这里单独镜像，不跟着 userNameOf 走。
const notifyUserNameOf = (id) => {
    const user = users.find((u) => u.id === id);

    return user ? (user.nickname || user.name || user.account) : null;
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
    // 三条固定角色里，ADMINISTRATOR 的 code/name/描述逐字照 Core `sql/030_admin_permission_security.sql:1-6`，
    // 因为批量删除的保护规则是按 code 判"有效管理员"（UserService.GetAdministratorIdsAsync），字面量错了就测不到那条分支。
    { id: 'fr-admin', code: 'ADMINISTRATOR', name: '系统管理员', description: '拥有管理端全部接口权限的固定角色' },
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
        // 故意把 ADMINISTRATOR 挂在一个已停用角色上：Core 的判定是 `role.Enabled && fixedRole.Code=='ADMINISTRATOR'`，
        // 只有这种数据才能跑到"带停用管理员角色、没有其他启用管理员角色 ⇒ 不算有效管理员、可以删"这一支。
        id: 'r-dict-read', code: 'dict-read', name: '字典只读', description: '只允许查看字典配置',
        enabled: false, fixedRoleIds: ['fr-admin'], permCodes: ['system.dict']
    },
    {
        id: 'r-log-read', code: 'log-read', name: '日志查看', description: '运维排障用',
        enabled: true, fixedRoleIds: [], permCodes: ['system.login-log', 'system.operation-log']
    },
    // Core seed/110 把 literature.manage 给了 SYSTEM_ADMIN/COMMUNITY_ADMIN/CONTENT_ADMIN，
    // literature.audit 只给 SYSTEM_ADMIN/CONTENT_ADMIN ⇒ 真实库里存在"能查不能处置"的角色。
    // 桩需要同一形态的账号，才能验页面门控与服务端 403 是不是同一条口径。
    {
        id: 'r-lit-mgr', code: 'lit-mgr', name: '小说治理员', description: '只读小说台账，处置要另一个角色',
        enabled: true, fixedRoleIds: [], permCodes: ['literature.manage']
    },
    // Core seed/043 把 oa.seal.manage 与 oa.seal.execute 一起给了 SYSTEM_ADMIN/PLATFORM_OPS，
    // 桩需要一个"能台账不能执行"的账号，才能验页面门控与服务端那条 403 是同一次口径
    {
        id: 'r-oa-seal', code: 'oa-seal-mgr', name: '印章管理员', description: '维护印章台账与查看用印申请，执行用印另配',
        enabled: true, fixedRoleIds: [], permCodes: ['oa.seal.manage']
    },
    // Core seed/058 把 oa.vehicle.manage 与 oa.vehicle.dispatch 一起给了 SYSTEM_ADMIN/PLATFORM_OPS，
    // 同一形态再补一个"能管台账不能派车"的角色，验两张页面的门控与服务端 403 是同一次口径
    {
        id: 'r-oa-vehicle', code: 'oa-vehicle-mgr', name: '车辆管理员', description: '维护车辆台账与查看用车申请，派车调度另配',
        enabled: true, fixedRoleIds: [], permCodes: ['oa.vehicle.manage']
    },
    // Core seed/050 把 oa.supply.manage / oa.supply.stock-in / oa.supply.issue 一起给了 SYSTEM_ADMIN/PLATFORM_OPS，
    // 同一形态再补一个"能管台账不能补库存/发放"的角色，验两张页面的门控与服务端 403 是同一次口径
    {
        id: 'r-oa-supply', code: 'oa-supply-mgr', name: '用品管理员', description: '维护办公用品台账与查看领用申请，补库存与发放另配',
        enabled: true, fixedRoleIds: [], permCodes: ['oa.supply.manage']
    }
];

// sys_user_role 的镜像：Core 的有效管理员判定走 用户→角色→固定角色，角色绑定必须按用户存，不能挂在登录 token 上
const userRoles = {
    '00000000-0000-0000-0000-000000000001': ['r-user-mgr'],   // hui：启用管理员角色，既是操作者也是受保护对象
    '00000000-0000-0000-0000-000000000002': ['r-user-mgr'],   // user002：有效管理员，批量删除应整批拒绝
    '00000000-0000-0000-0000-000000000003': ['r-menu-mgr'],   // 启用角色但非管理员固定角色，可删
    '00000000-0000-0000-0000-000000000004': ['r-dict-read']   // 只有停用管理员角色，按 Core 口径可删
};

// Core ApiActionDto 只取页面需要的字段；PermissionCode 是权限码候选清单来源
const apiActions = [
    { id: 'a1', name: '用户列表', controller: 'UserController', action: 'GetPagedAsync', httpMethod: 'GET', url: '/api/v1/admin/system/users', authType: 'Authenticated', roleCode: null, permissionCode: 'system.user', enabled: true },
    { id: 'a2', name: '保存用户', controller: 'UserController', action: 'SaveAsync', httpMethod: 'POST', url: '/api/v1/admin/system/users/save', authType: 'Authenticated', roleCode: null, permissionCode: 'system.user', enabled: true },
    { id: 'a3', name: '删除用户', controller: 'UserController', action: 'DeleteAsync', httpMethod: 'DELETE', url: '/api/v1/admin/system/users/{id}', authType: 'Authenticated', roleCode: null, permissionCode: 'system.user', enabled: true },
    // Core seed104 为两个批量入口登记了各自独立的权限码，不能用 system.user 或启用权限代替删除权限
    { id: 'a31', name: '批量启用用户', controller: 'UserController', action: 'BatchEnableAsync', httpMethod: 'POST', url: '/api/v1/admin/system/users/batch-enable', authType: 'Authenticated', roleCode: null, permissionCode: 'system.user.batch-enable', enabled: true },
    { id: 'a32', name: '批量删除用户', controller: 'UserController', action: 'BatchDeleteAsync', httpMethod: 'POST', url: '/api/v1/admin/system/users/batch-delete', authType: 'Authenticated', roleCode: null, permissionCode: 'system.user.batch-delete', enabled: true },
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
    { id: 'a13', name: '免密切换组织', controller: 'OrgController', action: 'SwitchAsync', httpMethod: 'POST', url: '/api/v1/admin/system/orgs/switch', authType: 'Authenticated', roleCode: null, permissionCode: null, enabled: true },
    // OA 用印五条端点，权限码逐字照 Core/sql/seed/043_oa_seal_permissions.sql 的两条 UPDATE：
    // seals 与 seal-requests 全部落 oa.seal.manage，只有 POST seal-requests/{id}/execute 落 oa.seal.execute
    { id: 'a14', name: '印章台账列表', controller: 'OaSealAdminController', action: 'GetListAsync', httpMethod: 'GET', url: '/api/v1/admin/oa/seals', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.seal.manage', enabled: true },
    { id: 'a15', name: '保存印章', controller: 'OaSealAdminController', action: 'SaveAsync', httpMethod: 'POST', url: '/api/v1/admin/oa/seals/save', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.seal.manage', enabled: true },
    { id: 'a16', name: '用印申请列表', controller: 'OaSealRequestAdminController', action: 'GetListAsync', httpMethod: 'GET', url: '/api/v1/admin/oa/seal-requests', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.seal.manage', enabled: true },
    { id: 'a17', name: '用印申请详情', controller: 'OaSealRequestAdminController', action: 'GetAsync', httpMethod: 'GET', url: '/api/v1/admin/oa/seal-requests/{id}', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.seal.manage', enabled: true },
    { id: 'a18', name: '执行用印', controller: 'OaSealRequestAdminController', action: 'ExecuteAsync', httpMethod: 'POST', url: '/api/v1/admin/oa/seal-requests/{id}/execute', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.seal.execute', enabled: true },
    // OA 车辆六条端点，权限码逐字照 Core/sql/seed/058_oa_vehicle_permissions.sql 的两条 UPDATE：
    // vehicles% 与 vehicle-requests% 的 GET 落 oa.vehicle.manage；
    // POST vehicle-requests/{id}/dispatch 与 vehicle-dispatches%（出车/归车）落 oa.vehicle.dispatch
    { id: 'a19', name: '车辆台账列表', controller: 'OaVehicleAdminController', action: 'GetVehiclesAsync', httpMethod: 'GET', url: '/api/v1/admin/oa/vehicles', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.vehicle.manage', enabled: true },
    { id: 'a20', name: '保存车辆', controller: 'OaVehicleAdminController', action: 'SaveVehicleAsync', httpMethod: 'POST', url: '/api/v1/admin/oa/vehicles/save', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.vehicle.manage', enabled: true },
    { id: 'a21', name: '用车申请列表', controller: 'OaVehicleAdminController', action: 'GetRequestsAsync', httpMethod: 'GET', url: '/api/v1/admin/oa/vehicle-requests', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.vehicle.manage', enabled: true },
    { id: 'a22', name: '派车', controller: 'OaVehicleAdminController', action: 'DispatchAsync', httpMethod: 'POST', url: '/api/v1/admin/oa/vehicle-requests/{id}/dispatch', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.vehicle.dispatch', enabled: true },
    { id: 'a23', name: '出车', controller: 'OaVehicleAdminController', action: 'DepartAsync', httpMethod: 'POST', url: '/api/v1/admin/oa/vehicle-dispatches/{id}/depart', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.vehicle.dispatch', enabled: true },
    { id: 'a24', name: '归车', controller: 'OaVehicleAdminController', action: 'ReturnAsync', httpMethod: 'POST', url: '/api/v1/admin/oa/vehicle-dispatches/{id}/return', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.vehicle.dispatch', enabled: true },
    // OA 资产与证照台账：056/053 各只登记一个页面码，两条 UPDATE 覆盖 seals 之外的 assets%/certificates%，
    // ApiActionSyncService.cs:220-221 也有同码专属分支（不落 oa.manage 兜底）⇒ 接口码与种子一致，无二级动作码
    { id: 'a25', name: '资产台账列表', controller: 'OaAssetAdminController', action: 'GetListAsync', httpMethod: 'GET', url: '/api/v1/admin/oa/assets', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.asset.manage', enabled: true },
    { id: 'a26', name: '保存资产', controller: 'OaAssetAdminController', action: 'SaveAsync', httpMethod: 'POST', url: '/api/v1/admin/oa/assets/save', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.asset.manage', enabled: true },
    { id: 'a27', name: '证照台账列表', controller: 'OaCertificateAdminController', action: 'GetListAsync', httpMethod: 'GET', url: '/api/v1/admin/oa/certificates', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.certificate.manage', enabled: true },
    { id: 'a28', name: '保存证照', controller: 'OaCertificateAdminController', action: 'SaveAsync', httpMethod: 'POST', url: '/api/v1/admin/oa/certificates/save', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.certificate.manage', enabled: true },
    // OA 办公用品七条端点，权限码逐字照 Core/sql/seed/050_oa_supply_permissions.sql 的三条 UPDATE：
    // supplies% / supply-requests% / supply-flows% 落 oa.supply.manage；
    // POST supplies/{id}/receive 落 oa.supply.stock-in；POST supply-requests/{id}/issue 落 oa.supply.issue
    { id: 'a29', name: '办公用品列表', controller: 'OaSupplyAdminController', action: 'GetSuppliesAsync', httpMethod: 'GET', url: '/api/v1/admin/oa/supplies', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.supply.manage', enabled: true },
    { id: 'a30', name: '保存办公用品', controller: 'OaSupplyAdminController', action: 'SaveSupplyAsync', httpMethod: 'POST', url: '/api/v1/admin/oa/supplies/save', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.supply.manage', enabled: true },
    { id: 'a34', name: '用品补库存', controller: 'OaSupplyAdminController', action: 'ReceiveAsync', httpMethod: 'POST', url: '/api/v1/admin/oa/supplies/{id}/receive', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.supply.stock-in', enabled: true },
    { id: 'a35', name: '领用申请列表', controller: 'OaSupplyAdminController', action: 'GetRequestsAsync', httpMethod: 'GET', url: '/api/v1/admin/oa/supply-requests', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.supply.manage', enabled: true },
    { id: 'a36', name: '领用申请详情', controller: 'OaSupplyAdminController', action: 'GetRequestAsync', httpMethod: 'GET', url: '/api/v1/admin/oa/supply-requests/{id}', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.supply.manage', enabled: true },
    { id: 'a37', name: '领用发放', controller: 'OaSupplyAdminController', action: 'IssueAsync', httpMethod: 'POST', url: '/api/v1/admin/oa/supply-requests/{id}/issue', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.supply.issue', enabled: true },
    { id: 'a38', name: '库存流水列表', controller: 'OaSupplyAdminController', action: 'GetFlowsAsync', httpMethod: 'GET', url: '/api/v1/admin/oa/supply-flows', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.supply.manage', enabled: true },
    // OA 访客三条端点：060 只有一条 UPDATE，按 url 前缀 /api/v1/admin/oa/visitors% 把列表与两个办理写
    // 全归到 oa.visitor.manage（ApiActionSyncService.cs:228 同一专属分支，不落 oa.manage 兜底）
    // ⇒ 读与办理同码，页面没有第二档动作码可门控，能进这一页就能办到访/离开。
    // 路由与动作名照 OaVisitorAdminController.cs:13-23；Core 的 id 带 :guid 约束，桩种子沿用可读短 id（同级 OA 块同此口径）。
    { id: 'a39', name: '访客申请列表', controller: 'OaVisitorAdminController', action: 'GetListAsync', httpMethod: 'GET', url: '/api/v1/admin/oa/visitors', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.visitor.manage', enabled: true },
    { id: 'a40', name: '办理到访', controller: 'OaVisitorAdminController', action: 'ArriveAsync', httpMethod: 'POST', url: '/api/v1/admin/oa/visitors/{id}/arrive', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.visitor.manage', enabled: true },
    { id: 'a41', name: '办理离开', controller: 'OaVisitorAdminController', action: 'LeaveAsync', httpMethod: 'POST', url: '/api/v1/admin/oa/visitors/{id}/leave', authType: 'Authenticated', roleCode: null, permissionCode: 'oa.visitor.manage', enabled: true }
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
    { code: 'school.student.academic-change.review', name: '审核学籍异动', menuCode: 'school.student.academic-change', enabled: true },
    // 动作名逐字取 024_school_grade_permissions.sql:3-4；031:47-48 把它们绑到 **admin** 客户端的成绩叶，
    // 而目录按 (业务系统, permissionCode ?? code) 归组、extjs 同码行共享同一组，所以桩挂 extjs 叶与真实结果一致
    { code: 'school.grade.publish', name: '发布课程成绩', menuCode: 'school.teaching.grade', enabled: true },
    { code: 'school.grade.correct', name: '更正已发布成绩', menuCode: 'school.teaching.grade', enabled: true },
    // 044_school_aid_permissions.sql:4-6 逐字登记的三个动作码，绑到 068 的 extjs 叶 school.student.aid
    { code: 'school.student.aid.publish', name: '发布资助项目', menuCode: 'school.student.aid', enabled: true },
    { code: 'school.student.aid.close', name: '关闭资助项目', menuCode: 'school.student.aid', enabled: true },
    { code: 'school.student.aid.review', name: '审核资助申请', menuCode: 'school.student.aid', enabled: true },
    // 049_school_graduation_permissions.sql:4-6 逐字登记：页面码之外两条独立动作，ApiActionSyncService.cs:262-269
    // 把 publish 与 POST graduation-checks 分别映射到它们，其余端点都回落到页面码
    { code: 'school.student.graduation.plan-publish', name: '发布培养方案', menuCode: 'school.student.graduation', enabled: true },
    { code: 'school.student.graduation.check', name: '执行毕业审查', menuCode: 'school.student.graduation', enabled: true },
    // 120_literature_audit_menu_button.sql：literature.audit 在 110 登记时没有 menu_id，权限目录不收无菜单归属的动作，
    // 所以角色页勾不到。120 把 menu_id 指到 extjs 的 literature.work 叶子（桩里等价写法就是 menuCode），
    // 动作名逐字取 110 的 sys_function_action.name「小说内容治理」。
    // 120 还种了三颗同码按钮（extjs work / extjs comment / admin content.literature），那是 menu_id 为空时的回落路径；
    // 桩只用 menuCode 表达归属，且两个 extjs 叶子同挂 literature.manage，目录里本来就合成同一项，不另造按钮表。
    // 110 的 literature.manage 不加进这里：它仍没有 menu_id，进目录靠的是 118/119 的菜单行本身（Core 的目录合并规则未改）。
    { code: 'literature.audit', name: '小说内容治理', menuCode: 'literature.work', enabled: true },
    // 043_oa_seal_permissions.sql 登记「执行用印」时同样没有写 menu_id（表头那句「客户端页面落地前不提前创建菜单」），
    // 而 MenuService 的目录合并只收能定位到菜单的动作 ⇒ oa.seal.execute 在角色页勾不到。
    // 桩按 Core 现状保真：menuCode 留 null，与 120 之前的 literature.audit 同一形态，已把这条回抛给 Core。
    { code: 'oa.seal.execute', name: '执行用印', menuCode: null, enabled: true },
    // 058_oa_vehicle_permissions.sql 登记 oa.vehicle.dispatch 时同样没有写 menu_id（与 043 表头同一句口径），
    // 桩按 Core 现状保真：menuCode 留 null，与 oa.seal.execute 同一形态，已把这条回抛给 Core
    { code: 'oa.vehicle.dispatch', name: '车辆调度', menuCode: null, enabled: true },
    // 050_oa_supply_permissions.sql 登记 oa.supply.stock-in 时没有 menu_id，也没有同码 sys_menu_button ⇒ 进不了目录；
    // 动作名逐字取 050 的 sys_function_action.name「用品补库存」。桩按 Core 现状保真 menuCode: null，已回抛给 Core。
    { code: 'oa.supply.stock-in', name: '用品补库存', menuCode: null, enabled: true },
    // 079_adminweb_oa_admin_resources_menu.sql 种了一颗同码按钮 oa.supply.issue「领用发放」挂在菜单 oa.supply 下，
    // 这就是 menu_id 为空时的回落路径 ⇒ 目录里能定位到 oa.supply 叶。动作名同 050 的「用品发放」（079 按钮名「领用发放」），
    // 桩按可定位写法挂 menuCode: 'oa.supply'。
    { code: 'oa.supply.issue', name: '用品发放', menuCode: 'oa.supply', enabled: true }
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
    { id: 'bl-5', type: 'user', userId: '00000000-0000-0000-0000-000000000044', value: null, reason: '离职未回收', expiresAt: null, enabled: false, createdAt: new Date(Date.now() - 80 * 86400000).toISOString() },
    // 三条用户记录覆盖管理端取名链的三个分支：姓名空白退昵称、姓名带前后空格、姓名昵称都空退登录名（登录名等于账号时标签不加括号）
    { id: 'bl-6', type: 'user', userId: '00000000-0000-0000-0000-000000000005', value: null, reason: '冒用他人身份', expiresAt: null, enabled: true, createdAt: new Date(Date.now() - 9 * 86400000).toISOString() },
    { id: 'bl-7', type: 'user', userId: '00000000-0000-0000-0000-000000000007', value: null, reason: '异地批量登录', expiresAt: new Date(Date.now() + 3 * 86400000).toISOString(), enabled: true, createdAt: new Date(Date.now() - 2 * 86400000).toISOString() },
    { id: 'bl-8', type: 'user', userId: '00000000-0000-0000-0000-000000000010', value: null, reason: '脚本刷接口', expiresAt: null, enabled: true, createdAt: new Date(Date.now() - 86400000).toISOString() }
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
        userName: notifyUserNameOf(to.id),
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

// ===== Literature 管理端种子：作品/章节/评论，形状照 LiteratureWork / LiteratureChapter / LiteratureComment
// 评论状态按 Core 代码镜像：1 正常、2 隐藏（用户端只列 Status == 1）。Core 完成记录 20261014-214600 的
// "0:正常, 1:隐藏违规"是文档写错，已由 20261015-211100 更正并按代码补上 LiteratureCommentStatuses 校验。
// 作品上的 totalWords/chapterCount 是落库值：Core 只在章节状态流转时按"已发布章节"重算（Service:196-212），
// 而重算不 join 卷，所以 lit-w-2 计到 2 章 79000 字，章节读端却只列得出 1 章（lit-c-5 的卷行已不在）。
const literatureWorks = [
    { id: 'lit-w-1', authorId: '00000000-0000-0000-0000-000000000003', title: '海雾港事', categoryName: '都市',
        summary: '引航员在台风夜的三次靠泊，用来验简介列的 tooltip 与关键字命中。', status: 1,
        totalWords: 64000, chapterCount: 1, viewCount: 4200, coverFileId: null,
        createdAt: '2026-09-11T02:10:00.000Z', updatedAt: '2026-10-02T09:30:00.000Z' },
    { id: 'lit-w-2', authorId: '00000000-0000-0000-0000-000000000005', title: '旧航图', categoryName: '悬疑',
        summary: null, status: 1, totalWords: 79000, chapterCount: 2, viewCount: 1850, coverFileId: null,
        createdAt: '2026-09-20T05:40:00.000Z', updatedAt: null },
    { id: 'lit-w-3', authorId: '00000000-0000-0000-0000-000000000007', title: '夜航西飞', categoryName: '都市',
        summary: '草稿态作品：用户端读不到，管理端列表仍在。', status: 0, totalWords: 0, chapterCount: 0,
        viewCount: 0, coverFileId: null, createdAt: '2026-10-08T11:05:00.000Z', updatedAt: '2026-10-08T11:05:00.000Z' },
    // 作者账号已被删除：Core 的 authorDict 取不到行时 AuthorAccount/AuthorName 都是空串，页面不能当成缺陷
    { id: 'lit-w-4', authorId: '00000000-0000-0000-0000-000000000777', title: '无主稿', categoryName: '历史',
        summary: '作者账号已注销删除，作品仍在列表里。', status: 1, totalWords: 41000, chapterCount: 0,
        viewCount: 320, coverFileId: null, createdAt: '2026-08-30T08:00:00.000Z', updatedAt: null }
];

// 卷是章节查询的 InnerJoin 条件（Service:72-74），卷行被删掉时章节在读端不可见：lit-c-5 就是这条现场
const literatureVolumes = [
    { id: 'lit-v-1', workId: 'lit-w-1', title: '第一卷 潮信', sortOrder: 1 },
    { id: 'lit-v-2', workId: 'lit-w-2', title: '单卷 & 无副题', sortOrder: 1 },
    { id: 'lit-v-3', workId: 'lit-w-1', title: '第二卷 引航', sortOrder: 2 }
];

// 章节状态覆盖 1 已发布 / 2 已下架 / 0 草稿（草稿禁止管理端处置，见 LiteratureStatuses.CanAdminTransition）
const literatureChapters = [
    { id: 'lit-c-1', workId: 'lit-w-1', volumeId: 'lit-v-1', title: '第一章 潮位', sortOrder: 1, wordCount: 64000, status: 1, publishedAt: '2026-09-12T02:00:00.000Z' },
    { id: 'lit-c-2', workId: 'lit-w-1', volumeId: 'lit-v-3', title: '第二章 引航', sortOrder: 1, wordCount: 64000, status: 2, publishedAt: '2026-09-28T10:00:00.000Z' },
    { id: 'lit-c-4', workId: 'lit-w-1', volumeId: 'lit-v-3', title: '第二章第二节 夜靠', sortOrder: 2, wordCount: 12000, status: 0, publishedAt: null },
    { id: 'lit-c-3', workId: 'lit-w-2', volumeId: 'lit-v-2', title: '唯一的一章 & 两节', sortOrder: 1, wordCount: 76000, status: 1, publishedAt: '2026-09-21T06:30:00.000Z' },
    { id: 'lit-c-5', workId: 'lit-w-2', volumeId: 'lit-v-999', title: '卷已删除的章节', sortOrder: 2, wordCount: 3000, status: 1, publishedAt: '2026-09-22T06:30:00.000Z' }
];

// chapterId 指向不存在的章节行时 Core 的 chapterMap 取不到 → chapterTitle 为 null；
// workId 指向不存在作品时评论被 InnerJoin 挡掉，列表里根本不可见（lit-w-999 就是这条现场）。
const literatureComments = [
    { id: 'lit-cm-1', workId: 'lit-w-1', chapterId: 'lit-c-1', userId: '00000000-0000-0000-0000-000000000002',
        content: '潮位那段写得实在，读得出真做过引航。', likeCount: 42, replyCount: 6, isTop: true, status: 1,
        createdAt: '2026-10-13T12:40:00.000Z' },
    { id: 'lit-cm-2', workId: 'lit-w-1', chapterId: null, userId: '00000000-0000-0000-0000-000000000005',
        content: '作者是不是把台风路径记错了？第三节的说法和气象台公报不一致。', likeCount: 3, replyCount: 1, isTop: false, status: 1,
        createdAt: '2026-10-13T09:15:00.000Z' },
    { id: 'lit-cm-3', workId: 'lit-w-1', chapterId: 'lit-c-2', userId: '00000000-0000-0000-0000-000000000007',
        content: '引流一句 & 两句，看看转义只走一遍。', likeCount: 0, replyCount: 0, isTop: false, status: 1,
        createdAt: '2026-10-12T22:05:00.000Z' },
    { id: 'lit-cm-4', workId: 'lit-w-1', chapterId: 'lit-c-2', userId: '00000000-0000-0000-0000-000000000011',
        content: '广告：加群领取全本网盘资源，链接见主页简介。', likeCount: 1, replyCount: 0, isTop: false, status: 2,
        createdAt: '2026-10-12T06:30:00.000Z' },
    { id: 'lit-cm-5', workId: 'lit-w-2', chapterId: 'lit-c-3', userId: '00000000-0000-0000-0000-000000000012',
        content: '这一章的时间线我看了三遍才理顺，值得标注。', likeCount: 17, replyCount: 4, isTop: false, status: 1,
        createdAt: '2026-10-11T15:20:00.000Z' },
    // 评论人账号已删除：Core 拿不到用户行时 UserName 回显 GUID、UserAccount 为空串
    { id: 'lit-cm-6', workId: 'lit-w-2', chapterId: null, userId: '00000000-0000-0000-0000-000000000888',
        content: '更新太慢，养肥了再看。', likeCount: 0, replyCount: 2, isTop: false, status: 1,
        createdAt: '2026-10-10T03:50:00.000Z' },
    { id: 'lit-cm-7', workId: 'lit-w-2', chapterId: 'lit-c-999', userId: '00000000-0000-0000-0000-000000000013',
        content: '章节被删过但评论还在，所以这一行的章节名是空的。', likeCount: 5, replyCount: 0, isTop: false, status: 1,
        createdAt: '2026-10-09T19:00:00.000Z' },
    { id: 'lit-cm-8', workId: 'lit-w-3', chapterId: null, userId: '00000000-0000-0000-0000-000000000014',
        content: '草稿作品也能被评论，管理端要能看见这条。', likeCount: 2, replyCount: 0, isTop: false, status: 1,
        createdAt: '2026-10-08T12:00:00.000Z' },
    { id: 'lit-cm-9', workId: 'lit-w-1', chapterId: null, userId: '00000000-0000-0000-0000-000000000015',
        content: '人身攻击，已按违规处置。', likeCount: 0, replyCount: 0, isTop: false, status: 2,
        createdAt: '2026-10-07T08:10:00.000Z' },
    // Core 加 LiteratureCommentStatuses 校验之前写入的历史脏值 0，现在写端点已拒绝，页面仍要显示原始码而不是当成"正常"
    { id: 'lit-cm-10', workId: 'lit-w-2', chapterId: 'lit-c-3', userId: '00000000-0000-0000-0000-000000000016',
        content: '状态被写成 0 的一条，用来看未知状态列与恢复入口。', likeCount: 1, replyCount: 0, isTop: false, status: 0,
        createdAt: '2026-10-06T21:35:00.000Z' },
    { id: 'lit-cm-11', workId: 'lit-w-999', chapterId: null, userId: '00000000-0000-0000-0000-000000000017',
        content: '作品行不存在，这条会被 InnerJoin 挡掉，列表里看不到。', likeCount: 0, replyCount: 0, isTop: false, status: 1,
        createdAt: '2026-10-05T10:00:00.000Z' },
    { id: 'lit-cm-12', workId: 'lit-w-1', chapterId: 'lit-c-1', userId: '00000000-0000-0000-0000-000000000018',
        content: '排版建议：靠泊三段可以各加一个小标题，手机上更好读。这一条故意写得长一些，用来验悬浮提示与列宽。',
        likeCount: 8, replyCount: 3, isTop: false, status: 1, createdAt: '2026-10-04T14:25:00.000Z' }
];

// 作品与评论的展示字段都在查询时算：AuthorName/UserName 走 userNameOf（ForAdmin），
// 与 Core 的 LiteratureAdminService.GetWorksAsync:38-40、GetCommentsAsync:271-306 同形。
const litWorkDtoOf = (x) => {
    const author = users.find((u) => u.id === x.authorId);

    return { id: x.id, authorId: x.authorId, authorAccount: author ? author.account : '',
        authorName: author ? userNameOf(author.id) : '', title: x.title, summary: x.summary,
        coverFileId: x.coverFileId, categoryName: x.categoryName, status: x.status,
        totalWords: x.totalWords, chapterCount: x.chapterCount, viewCount: x.viewCount,
        createdAt: x.createdAt, updatedAt: x.updatedAt };
};

const litCommentDtoOf = (x) => {
    const work = literatureWorks.find((w) => w.id === x.workId),
        user = users.find((u) => u.id === x.userId),
        chapter = x.chapterId ? literatureChapters.find((c) => c.id === x.chapterId) : null;

    return { id: x.id, workId: x.workId, workTitle: work ? work.title : '', chapterId: x.chapterId,
        chapterTitle: chapter ? chapter.title : null, userId: x.userId,
        userAccount: user ? user.account : '', userName: user ? userNameOf(user.id) : x.userId,
        content: x.content, likeCount: x.likeCount, replyCount: x.replyCount, isTop: x.isTop,
        status: x.status, createdAt: x.createdAt };
};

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

// Core 的 ChatAdminService 对查不到的用户给 null（ChatAdminService.cs:86-92），三种回显都要有现场：
// cs-004 群主账号已删除 ⇒ 会话列「私聊 · —」与群主列都是 —；cs-007 群主姓名整串空白 ⇒ 退登录名 user005；
// cs-001 的第二条消息发送人已删除 ⇒ 消息列表该行显示 —。
chatSessions[3].ownerId = '00000000-0000-0000-0000-000000000999';
chatSessions[6].ownerId = '00000000-0000-0000-0000-000000000005';
chatMessages[1].senderId = '00000000-0000-0000-0000-000000000999';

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
        id: 'oa-n-pub2', title: '供应商准入资料补录要求', content: '请在 10-15 前补齐营业执照与开户许可扫描件，缺项的供应商不能进入新的询价。',
        noticeType: 'GENERAL', status: 1, isTop: false, publishAt: new Date(gameNow - 5 * 864e5).toISOString(),
        expireAt: new Date(gameNow + 20 * 864e5).toISOString(), readCount: 6,
        targets: [{ targetType: 'ROLE', targetId: 'r-purchase' }],
        createdAt: new Date(gameNow - 6 * 864e5).toISOString(), updatedAt: new Date(gameNow - 5 * 864e5).toISOString()
    },
    {
        id: 'oa-n-pub3', title: '账号口令周期性整改', content: '连续 90 天未改口令的账号会被要求首次登录时强制修改。',
        noticeType: 'WARNING', status: 1, isTop: false, publishAt: new Date(gameNow - 9 * 864e5).toISOString(),
        expireAt: null, readCount: 21,
        targets: [{ targetType: 'ALL', targetId: null }],
        createdAt: new Date(gameNow - 10 * 864e5).toISOString(), updatedAt: new Date(gameNow - 9 * 864e5).toISOString()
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

// ===== OA 公文（admin/oa/official-documents）桩种子，business_system=oa =====
// status: DRAFT / ISSUED；archive_status: NONE / ARCHIVED。revision 随「新增版次/签发/归档」递增。
// 种子覆盖四种现场：草稿无版次、草稿多版次、已签发未归档、已签发已归档，正好对应页面四种操作门控。
// 组织作用域照 Core GetListAsync 的 x.OrgId == orgId，登录默认落 o-root。
const oaDocBase = Date.parse('2026-10-08T02:00:00Z');
const oaOfficialDocuments = [
    {
        id: 'oa-doc-draft-empty', orgId: 'o-root', direction: 'OUTGOING', title: '关于试点线上审批的通知',
        documentNo: null, currentRevisionId: null, issuedRevisionId: null, status: 'DRAFT', archiveStatus: 'NONE',
        revision: 0, issueCommandId: null, archiveCommandId: null, issuedAt: null, archivedAt: null,
        createdAt: new Date(oaDocBase - 6 * 864e5).toISOString(), updatedAt: null
    },
    {
        id: 'oa-doc-draft', orgId: 'o-root', direction: 'OUTGOING', title: '关于调整采购比价流程的通知',
        documentNo: null, currentRevisionId: 'oa-rev-a2', issuedRevisionId: null, status: 'DRAFT', archiveStatus: 'NONE',
        revision: 2, issueCommandId: null, archiveCommandId: null, issuedAt: null, archivedAt: null,
        createdAt: new Date(oaDocBase - 5 * 864e5).toISOString(), updatedAt: new Date(oaDocBase - 4 * 864e5).toISOString()
    },
    {
        id: 'oa-doc-issued', orgId: 'o-root', direction: 'INCOMING', title: '关于加强仓储消防管理的通知',
        documentNo: 'Hui办发〔2026〕12号', currentRevisionId: 'oa-rev-b3', issuedRevisionId: 'oa-rev-b3',
        status: 'ISSUED', archiveStatus: 'NONE', revision: 4, issueCommandId: 'oa-cmd-b3', archiveCommandId: null,
        issuedAt: new Date(oaDocBase - 2 * 864e5).toISOString(), archivedAt: null,
        createdAt: new Date(oaDocBase - 3 * 864e5).toISOString(), updatedAt: new Date(oaDocBase - 2 * 864e5).toISOString()
    },
    {
        id: 'oa-doc-archived', orgId: 'o-root', direction: 'OUTGOING', title: '2026 年上半年值班安排',
        documentNo: 'Hui办发〔2026〕08号', currentRevisionId: 'oa-rev-c2', issuedRevisionId: 'oa-rev-c2',
        status: 'ISSUED', archiveStatus: 'ARCHIVED', revision: 5, issueCommandId: 'oa-cmd-c2', archiveCommandId: 'oa-cmd-c-arch',
        issuedAt: new Date(oaDocBase - 9 * 864e5).toISOString(), archivedAt: new Date(oaDocBase - 1 * 864e5).toISOString(),
        createdAt: new Date(oaDocBase - 12 * 864e5).toISOString(), updatedAt: new Date(oaDocBase - 1 * 864e5).toISOString()
    }
];

const oaAdminUserId = '00000000-0000-0000-0000-000000000001';
const oaOfficialRevisions = [
    { id: 'oa-rev-a1', documentId: 'oa-doc-draft', versionNo: 1, content: '初稿：比价流程维持现状。',
        checksum: '3f1a9c0d2e4b6789abcdef0123456789abcdef0123456789abcdef0123456789', createdBy: oaAdminUserId, createdAt: new Date(oaDocBase - 5 * 864e5).toISOString() },
    { id: 'oa-rev-a2', documentId: 'oa-doc-draft', versionNo: 2, content: '修订：三家以上报价须留存比价记录，并写明定标理由。',
        checksum: '7c2b8e4a1d9f0356fedcba9876543210fedcba9876543210fedcba9876543210', createdBy: oaAdminUserId, createdAt: new Date(oaDocBase - 4 * 864e5).toISOString() },
    { id: 'oa-rev-b1', documentId: 'oa-doc-issued', versionNo: 1, content: '初稿：明确消防通道禁止堆放。',
        checksum: '1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f809', createdBy: oaAdminUserId, createdAt: new Date(oaDocBase - 3 * 864e5).toISOString() },
    { id: 'oa-rev-b2', documentId: 'oa-doc-issued', versionNo: 2, content: '修订：补充灭火器巡检频次。',
        checksum: '2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a', createdBy: oaAdminUserId, createdAt: new Date(oaDocBase - 2.5 * 864e5).toISOString() },
    { id: 'oa-rev-b3', documentId: 'oa-doc-issued', versionNo: 3, content: '定稿：灭火器每月巡检一次，由仓储部值班主管签字确认。',
        checksum: '3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b', createdBy: oaAdminUserId, createdAt: new Date(oaDocBase - 2 * 864e5).toISOString() },
    { id: 'oa-rev-c1', documentId: 'oa-doc-archived', versionNo: 1, content: '初稿：上半年值班安排草案。',
        checksum: '4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c', createdBy: oaAdminUserId, createdAt: new Date(oaDocBase - 12 * 864e5).toISOString() },
    { id: 'oa-rev-c2', documentId: 'oa-doc-archived', versionNo: 2, content: '定稿：按周轮值，节假日单独安排，附值班表。',
        checksum: '5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d', createdBy: oaAdminUserId, createdAt: new Date(oaDocBase - 9 * 864e5).toISOString() }
];

// 传阅只落库、不铺开通知派发；与 Core 一样要求冻结版次且接收人是当前组织有效员工。
const oaCirculations = [];

function oaDocListDto(x) {
    return {
        id: x.id, direction: x.direction, title: x.title, documentNo: x.documentNo,
        currentRevisionId: x.currentRevisionId, issuedRevisionId: x.issuedRevisionId,
        status: x.status, archiveStatus: x.archiveStatus, revision: x.revision,
        issuedAt: x.issuedAt, archivedAt: x.archivedAt, createdAt: x.createdAt
    };
}

function oaRevisionDto(x) {
    return {
        id: x.id, documentId: x.documentId, versionNo: x.versionNo, content: x.content,
        checksum: x.checksum, createdBy: x.createdBy, createdAt: x.createdAt
    };
}

// ===== OA 印章台账与用印申请执行（admin/oa/seals + admin/oa/seal-requests）桩种子 =====
// 印章没有状态机，只有 enabled 布尔；申请 status 用 OaRequestStatuses（0草稿/1待审/2通过/3驳回/4撤销），
// executionStatus 只有 PENDING / EXECUTED —— Core 的驳回与撤销都不写它（OaSealAdminService.ExecuteAsync 是唯一写点），
// 所以页面必须"status==2 且 PENDING"两个条件一起看，只看一个都会出错误入口。
// 单号形状照 OaSealRequestService.BuildRequestNo：OASEAL + yyyyMMdd + 序号，整串大写并截断到 24 位。
const oaSealAt = (days) => new Date(Date.parse('2026-10-10T01:00:00Z') - days * 864e5).toISOString();
const oaSealUser = (i) => employees[i].userId;
const oaSealDept = (i) => employees[i].deptId;

const oaSeals = [
    { id: 'oa-seal-1', orgId: 'o-root', code: 'HUI-ZS-001', name: '宁波港东南物流集团公章', keeperEmployeeId: 'emp-002', enabled: true, revision: 1, createdAt: oaSealAt(30), updatedAt: oaSealAt(6) },
    { id: 'oa-seal-2', orgId: 'o-root', code: 'HUI-HT-002', name: '合同专用章', keeperEmployeeId: 'emp-003', enabled: true, revision: 0, createdAt: oaSealAt(24), updatedAt: null },
    { id: 'oa-seal-3', orgId: 'o-root', code: 'HUI-CW-003', name: '财务专用章', keeperEmployeeId: 'emp-006', enabled: false, revision: 2, createdAt: oaSealAt(20), updatedAt: oaSealAt(2) },
    // 保管人那行员工记录已经不在了：Core 是 LeftJoin 且没有兜底，DTO 里 keeperName 直接给 null 而不是空串
    { id: 'oa-seal-4', orgId: 'o-root', code: 'HUI-ZS-999', name: '已注销分公司公章', keeperEmployeeId: 'emp-888', enabled: false, revision: 3, createdAt: oaSealAt(60), updatedAt: oaSealAt(40) },
    // 名称含 HTML 尖括号，长文本列必须走 qtip 转义；这条同时是 o-zs 组织的，用来验列表的组织作用域
    { id: 'oa-seal-5', orgId: 'o-zs', code: 'HUI-ZG-002', name: '舟山作业部公章（<内部>）', keeperEmployeeId: 'emp-001', enabled: true, revision: 0, createdAt: oaSealAt(12), updatedAt: null }
];

const oaSealRequests = [
    {
        id: 'oa-seal-req-1', orgId: 'o-root', requestNo: 'OASEAL20261009000001',
        applicantUserId: oaSealUser(1), employeeId: 'emp-002', departmentId: oaSealDept(1), sealId: 'oa-seal-1',
        documentTitle: '关于调整采购比价流程的通知', copies: 3, purpose: '对外发送比价结果确认函，需加盖集团公章三份。',
        status: 2, executionStatus: 'PENDING', workflowInstanceId: null, submittedAt: oaSealAt(5), approvedAt: oaSealAt(4),
        canceledAt: null, usedAt: null, usedBy: null, actualCopies: null, executeCommandId: null, revision: 2, createdAt: oaSealAt(6)
    },
    {
        id: 'oa-seal-req-2', orgId: 'o-root', requestNo: 'OASEAL20261008000002',
        applicantUserId: oaSealUser(2), employeeId: 'emp-003', departmentId: oaSealDept(2), sealId: 'oa-seal-1',
        documentTitle: '2026 年度仓储服务合同', copies: 5, purpose: '合同签订用章，双方各执两份、备案一份。',
        status: 2, executionStatus: 'EXECUTED', workflowInstanceId: null, submittedAt: oaSealAt(8), approvedAt: oaSealAt(7),
        canceledAt: null, usedAt: oaSealAt(3), usedBy: oaSealUser(0), actualCopies: 5,
        executeCommandId: 'oa-seal-cmd-exec-1', revision: 4, createdAt: oaSealAt(9)
    },
    {
        id: 'oa-seal-req-3', orgId: 'o-root', requestNo: 'OASEAL20261007000003',
        applicantUserId: oaSealUser(6), employeeId: 'emp-007', departmentId: oaSealDept(6), sealId: 'oa-seal-2',
        documentTitle: '关于新增供应商的备案申请', copies: 2, purpose: '审批中，先登记待用印。',
        status: 1, executionStatus: 'PENDING', workflowInstanceId: null, submittedAt: oaSealAt(2), approvedAt: null,
        canceledAt: null, usedAt: null, usedBy: null, actualCopies: null, executeCommandId: null, revision: 1, createdAt: oaSealAt(3)
    },
    {
        id: 'oa-seal-req-4', orgId: 'o-root', requestNo: 'OASEAL20261006000004',
        applicantUserId: oaSealUser(7), employeeId: 'emp-008', departmentId: oaSealDept(7), sealId: 'oa-seal-2',
        documentTitle: '关于报废闲置设备的申请', copies: 1, purpose: '已被驳回，执行状态仍是 PENDING，页面不能只按执行状态开门。',
        status: 3, executionStatus: 'PENDING', workflowInstanceId: null, submittedAt: oaSealAt(4), approvedAt: null,
        canceledAt: null, usedAt: null, usedBy: null, actualCopies: null, executeCommandId: null, revision: 2, createdAt: oaSealAt(5)
    },
    {
        id: 'oa-seal-req-5', orgId: 'o-root', requestNo: 'OASEAL20261005000005',
        applicantUserId: oaSealUser(8), employeeId: 'emp-009', departmentId: oaSealDept(8), sealId: 'oa-seal-1',
        documentTitle: '关于借用展示样机的申请', copies: 2, purpose: '申请人自行撤销，执行状态同样没被改写。',
        status: 4, executionStatus: 'PENDING', workflowInstanceId: null, submittedAt: oaSealAt(6), approvedAt: null,
        canceledAt: oaSealAt(5), usedAt: null, usedBy: null, actualCopies: null, executeCommandId: null, revision: 2, createdAt: oaSealAt(7)
    },
    {
        id: 'oa-seal-req-6', orgId: 'o-root', requestNo: 'OASEAL20261004000006',
        applicantUserId: oaSealUser(9), employeeId: 'emp-010', departmentId: oaSealDept(9), sealId: 'oa-seal-2',
        documentTitle: '关于参加行业展会的介绍材料', copies: 4, purpose: '还没提交审批。',
        status: 0, executionStatus: 'PENDING', workflowInstanceId: null, submittedAt: null, approvedAt: null,
        canceledAt: null, usedAt: null, usedBy: null, actualCopies: null, executeCommandId: null, revision: 0, createdAt: oaSealAt(6)
    },
    {
        id: 'oa-seal-req-7', orgId: 'o-root', requestNo: 'OASEAL20261003000007',
        applicantUserId: oaSealUser(11), employeeId: 'emp-012', departmentId: oaSealDept(11), sealId: 'oa-seal-3',
        documentTitle: '关于开具银行资信证明的申请', copies: 1, purpose: '审批通过了，但财务专用章已停用，执行要撞印章那条守卫。',
        status: 2, executionStatus: 'PENDING', workflowInstanceId: null, submittedAt: oaSealAt(3), approvedAt: oaSealAt(2),
        canceledAt: null, usedAt: null, usedBy: null, actualCopies: null, executeCommandId: null, revision: 2, createdAt: oaSealAt(4)
    },
    {
        // 员工行缺失：Core 的申请查询对 OaSeal 和 SEmployee 都是 Inner join，孤儿申请在列表和详情里都不存在
        id: 'oa-seal-req-8', orgId: 'o-root', requestNo: 'OASEAL20261002000008',
        applicantUserId: oaSealUser(12), employeeId: 'emp-999', departmentId: 'd-it-ops', sealId: 'oa-seal-1',
        documentTitle: '历史遗留：申请人员工记录已删除', copies: 2, purpose: '用来验证 Inner join 把孤儿挡在门外。',
        status: 2, executionStatus: 'PENDING', workflowInstanceId: null, submittedAt: oaSealAt(10), approvedAt: oaSealAt(9),
        canceledAt: null, usedAt: null, usedBy: null, actualCopies: null, executeCommandId: null, revision: 2, createdAt: oaSealAt(11)
    },
    {
        // 下面两条是给写探针留的可执行现场：份数 1 与 8，覆盖"上限拦截"和"版本冲突"两种收尾
        id: 'oa-seal-req-9', orgId: 'o-root', requestNo: 'OASEAL20261001000009',
        applicantUserId: oaSealUser(3), employeeId: 'emp-004', departmentId: oaSealDept(3), sealId: 'oa-seal-2',
        documentTitle: '关于签订冷链运输服务合同', copies: 1, purpose: '一份原件交付承运方。',
        status: 2, executionStatus: 'PENDING', workflowInstanceId: null, submittedAt: oaSealAt(2), approvedAt: oaSealAt(1),
        canceledAt: null, usedAt: null, usedBy: null, actualCopies: null, executeCommandId: null, revision: 2, createdAt: oaSealAt(2)
    },
    {
        id: 'oa-seal-req-10', orgId: 'o-root', requestNo: 'OASEAL20260930000010',
        applicantUserId: oaSealUser(4), employeeId: 'emp-005', departmentId: oaSealDept(4), sealId: 'oa-seal-1',
        documentTitle: '关于集团年度审计资料报送', copies: 8, purpose: '审计资料一套八份，需公章与法人章。',
        status: 2, executionStatus: 'PENDING', workflowInstanceId: null, submittedAt: oaSealAt(3), approvedAt: oaSealAt(2),
        canceledAt: null, usedAt: null, usedBy: null, actualCopies: null, executeCommandId: null, revision: 2, createdAt: oaSealAt(3)
    },
    {
        id: 'oa-seal-req-11', orgId: 'o-zs', requestNo: 'OASEAL20260929000011',
        applicantUserId: oaSealUser(0), employeeId: 'emp-001', departmentId: oaSealDept(0), sealId: 'oa-seal-5',
        documentTitle: '舟山作业部安全整改回复', copies: 2, purpose: '只在 o-zs 组织的登录态下可见。',
        status: 2, executionStatus: 'PENDING', workflowInstanceId: null, submittedAt: oaSealAt(4), approvedAt: oaSealAt(3),
        canceledAt: null, usedAt: null, usedBy: null, actualCopies: null, executeCommandId: null, revision: 2, createdAt: oaSealAt(4)
    }
];

// 保管人取名与 Core 一致：不过滤 enabled，员工行没了就是 null
const oaSealKeeper = (id) => employees.find((e) => e.id === id) || null;

const oaSealDtoOf = (seal) => {
    const keeper = oaSealKeeper(seal.keeperEmployeeId);

    return {
        id: seal.id, code: seal.code, name: seal.name, keeperEmployeeId: seal.keeperEmployeeId,
        keeperName: keeper ? keeper.name : null, enabled: seal.enabled, revision: seal.revision,
        createdAt: seal.createdAt, updatedAt: seal.updatedAt
    };
};

const oaSealRequestDtoOf = (row) => {
    const seal = oaSeals.find((s) => s.id === row.sealId);
    const employee = employees.find((e) => e.id === row.employeeId);

    return {
        id: row.id, requestNo: row.requestNo,
        applicantUserId: row.applicantUserId, employeeId: row.employeeId,
        applicantName: employee ? employee.name : null, departmentId: row.departmentId,
        sealId: row.sealId, sealCode: seal ? seal.code : null, sealName: seal ? seal.name : null,
        documentTitle: row.documentTitle, copies: row.copies, purpose: row.purpose,
        status: row.status, executionStatus: row.executionStatus, workflowInstanceId: row.workflowInstanceId,
        submittedAt: row.submittedAt, approvedAt: row.approvedAt, canceledAt: row.canceledAt,
        usedAt: row.usedAt, usedBy: row.usedBy, actualCopies: row.actualCopies,
        revision: row.revision, createdAt: row.createdAt
    };
};

// ===== OA 车辆台账与派车执行（admin/oa/vehicles + admin/oa/vehicle-requests）桩种子 =====
// 车辆没有状态机，只有 enabled 布尔；车牌号组织内唯一，保存时 Trim+ToUpperInvariant（OaVehicleAdminService.cs:40）。
// 申请 status 用 OaRequestStatuses（0草稿/1待审/2通过/3驳回/4撤销）；派车单 status 用 OaVehicleDispatchStatuses
// （ASSIGNED/DEPARTED/RETURNED）；派车写一条 HELD 的 OaResourceBooking，归车再置 RELEASED（同文件 196-209/322-325）。
// 单号形状照 OaVehicleRequestService.BuildRequestNo：OAVEH + yyyyMMdd + id，截断到 24 位并大写。
const oaVhAt = (year, month, day, hour) => new Date(Date.UTC(year, month - 1, day, hour || 1)).toISOString();
const oaVehicleNo = (day, seq) => ('OAVEH' + day + String(seq).padStart(11, '0')).slice(0, 24);
const oaVehicleUser = (i) => employees[i].userId;

const oaVehicles = [
    { id: 'oa-veh-1', orgId: 'o-root', plateNo: '浙B12345', name: '别克 GL8 商务车', capacity: 7, enabled: true, revision: 2, createdAt: oaVhAt(2026, 7, 12), updatedAt: oaVhAt(2026, 10, 5) },
    { id: 'oa-veh-2', orgId: 'o-root', plateNo: '浙B67890', name: '丰田考斯特中巴', capacity: 23, enabled: true, revision: 0, createdAt: oaVhAt(2026, 7, 22), updatedAt: null },
    { id: 'oa-veh-3', orgId: 'o-root', plateNo: '浙B24680', name: '五菱面包车', capacity: 5, enabled: false, revision: 3, createdAt: oaVhAt(2026, 8, 1), updatedAt: oaVhAt(2026, 10, 1) },
    // 名称含 HTML 尖括号：长文本列必须走 qtip 转义，不能把服务端回显当 HTML 执行
    { id: 'oa-veh-4', orgId: 'o-root', plateNo: '浙B13579', name: '奥迪 A6 & <公务用车>', capacity: 5, enabled: true, revision: 1, createdAt: oaVhAt(2026, 8, 10), updatedAt: oaVhAt(2026, 9, 28) },
    // 这条是 o-zs 组织的，用来验列表的组织作用域（orgId 不匹配就不出现）
    { id: 'oa-veh-5', orgId: 'o-zs', plateNo: '浙L88888', name: '舟山作业部皮卡', capacity: 5, enabled: true, revision: 0, createdAt: oaVhAt(2026, 9, 1), updatedAt: null }
];

// request.vehicleId 是"申请上预选的车辆"（派车时会写成实际派给的车辆），派车单车辆另由 FillDispatchAsync 补出
const oaVehicleRequests = [
    { id: 'oa-veh-req-1', orgId: 'o-root', requestNo: oaVehicleNo('20261015', 1), applicantUserId: oaVehicleUser(1), employeeId: 'emp-002',
        vehicleId: null, startAt: oaVhAt(2026, 10, 15, 8), endAt: oaVhAt(2026, 10, 16, 18), destination: '宁波到杭州客户现场',
        passengerCount: 4, purpose: '比价结果现场确认，随车携样品两箱。', bookingId: null, status: 2, workflowInstanceId: null,
        submittedAt: oaVhAt(2026, 10, 13, 9), approvedAt: oaVhAt(2026, 10, 14, 10), canceledAt: null, revision: 2, createdAt: oaVhAt(2026, 10, 13, 8) },
    { id: 'oa-veh-req-2', orgId: 'o-root', requestNo: oaVehicleNo('20261010', 2), applicantUserId: oaVehicleUser(1), employeeId: 'emp-002',
        vehicleId: 'oa-veh-1', startAt: oaVhAt(2026, 10, 11, 8), endAt: oaVhAt(2026, 10, 12, 18), destination: '北仑港区作业现场',
        passengerCount: 3, purpose: '现场安全巡检。', bookingId: 'oa-veh-bk-2', status: 2, workflowInstanceId: null,
        submittedAt: oaVhAt(2026, 10, 9, 9), approvedAt: oaVhAt(2026, 10, 10, 9), canceledAt: null, revision: 3, createdAt: oaVhAt(2026, 10, 9, 8) },
    { id: 'oa-veh-req-3', orgId: 'o-root', requestNo: oaVehicleNo('20261007', 3), applicantUserId: oaVehicleUser(2), employeeId: 'emp-003',
        vehicleId: 'oa-veh-2', startAt: oaVhAt(2026, 10, 8, 7), endAt: oaVhAt(2026, 10, 9, 20), destination: '上海供应商厂区',
        passengerCount: 20, purpose: '供应商现场审核，往返两天。', bookingId: 'oa-veh-bk-3', status: 2, workflowInstanceId: null,
        submittedAt: oaVhAt(2026, 10, 6, 9), approvedAt: oaVhAt(2026, 10, 7, 9), canceledAt: null, revision: 3, createdAt: oaVhAt(2026, 10, 6, 8) },
    { id: 'oa-veh-req-4', orgId: 'o-root', requestNo: oaVehicleNo('20261005', 4), applicantUserId: oaVehicleUser(3), employeeId: 'emp-004',
        vehicleId: 'oa-veh-2', startAt: oaVhAt(2026, 10, 6, 8), endAt: oaVhAt(2026, 10, 7, 18), destination: '舟山码头短途',
        passengerCount: 12, purpose: '码头交接班通勤。', bookingId: 'oa-veh-bk-4', status: 2, workflowInstanceId: null,
        submittedAt: oaVhAt(2026, 10, 4, 9), approvedAt: oaVhAt(2026, 10, 5, 9), canceledAt: null, revision: 4, createdAt: oaVhAt(2026, 10, 4, 8) },
    { id: 'oa-veh-req-5', orgId: 'o-root', requestNo: oaVehicleNo('20261016', 5), applicantUserId: oaVehicleUser(6), employeeId: 'emp-007',
        vehicleId: null, startAt: oaVhAt(2026, 10, 18, 8), endAt: oaVhAt(2026, 10, 19, 18), destination: '慈溪客户回访',
        passengerCount: 2, purpose: '审批中的申请，还不能派车。', bookingId: null, status: 1, workflowInstanceId: null,
        submittedAt: oaVhAt(2026, 10, 16, 9), approvedAt: null, canceledAt: null, revision: 1, createdAt: oaVhAt(2026, 10, 16, 8) },
    { id: 'oa-veh-req-6', orgId: 'o-root', requestNo: oaVehicleNo('20261016', 6), applicantUserId: oaVehicleUser(7), employeeId: 'emp-008',
        vehicleId: null, startAt: oaVhAt(2026, 10, 20, 8), endAt: oaVhAt(2026, 10, 21, 18), destination: '余姚仓库对账',
        passengerCount: 1, purpose: '还没提交审批的草稿。', bookingId: null, status: 0, workflowInstanceId: null,
        submittedAt: null, approvedAt: null, canceledAt: null, revision: 0, createdAt: oaVhAt(2026, 10, 16, 7) },
    { id: 'oa-veh-req-7', orgId: 'o-root', requestNo: oaVehicleNo('20261001', 7), applicantUserId: oaVehicleUser(8), employeeId: 'emp-009',
        vehicleId: null, startAt: oaVhAt(2026, 10, 2, 8), endAt: oaVhAt(2026, 10, 3, 18), destination: '临时外出',
        passengerCount: 2, purpose: '已被驳回。', bookingId: null, status: 3, workflowInstanceId: null,
        submittedAt: oaVhAt(2026, 10, 1, 9), approvedAt: null, canceledAt: null, revision: 2, createdAt: oaVhAt(2026, 10, 1, 8) },
    // 申请人是停用员工（state=0）：Core 的 Inner join 只看 EmployeeId 命中，不按 state 过滤，所以这条照样出现在列表里
    { id: 'oa-veh-req-8', orgId: 'o-root', requestNo: oaVehicleNo('20260930', 8), applicantUserId: oaVehicleUser(9), employeeId: 'emp-010',
        vehicleId: null, startAt: oaVhAt(2026, 9, 30, 8), endAt: oaVhAt(2026, 10, 1, 18), destination: '已自行撤销',
        passengerCount: 2, purpose: '申请人撤销，单据状态为撤销。', bookingId: null, status: 4, workflowInstanceId: null,
        submittedAt: oaVhAt(2026, 9, 29, 9), approvedAt: null, canceledAt: oaVhAt(2026, 9, 30, 9), revision: 2, createdAt: oaVhAt(2026, 9, 29, 8) },
    // 派车单指向已不存在的车辆：Core 的 FillDispatch 用 GetValueOrDefault 给 null，所以 AssignedPlateNo 是 null 而不是报错
    { id: 'oa-veh-req-9', orgId: 'o-root', requestNo: oaVehicleNo('20261013', 9), applicantUserId: oaVehicleUser(4), employeeId: 'emp-005',
        vehicleId: 'oa-veh-999', startAt: oaVhAt(2026, 10, 13, 8), endAt: oaVhAt(2026, 10, 14, 18), destination: '镇海炼化周边',
        passengerCount: 2, purpose: '已派车，但车辆行已删除。', bookingId: 'oa-veh-bk-9', status: 2, workflowInstanceId: null,
        submittedAt: oaVhAt(2026, 10, 12, 9), approvedAt: oaVhAt(2026, 10, 12, 15), canceledAt: null, revision: 3, createdAt: oaVhAt(2026, 10, 12, 8) },
    // 申请人员工行已不存在：Core 的 Inner join on EmployeeId 会让这条在列表与查询里一起消失
    { id: 'oa-veh-req-10', orgId: 'o-root', requestNo: oaVehicleNo('20261011', 10), applicantUserId: oaVehicleUser(5), employeeId: 'emp-999',
        vehicleId: null, startAt: oaVhAt(2026, 10, 11, 8), endAt: oaVhAt(2026, 10, 12, 18), destination: '孤儿申请',
        passengerCount: 2, purpose: '申请人员工行被删，列表看不见。', bookingId: null, status: 2, workflowInstanceId: null,
        submittedAt: oaVhAt(2026, 10, 10, 9), approvedAt: oaVhAt(2026, 10, 11, 9), canceledAt: null, revision: 2, createdAt: oaVhAt(2026, 10, 10, 8) },
    // o-zs 组织的申请：orgId 隔离验证
    { id: 'oa-veh-req-11', orgId: 'o-zs', requestNo: oaVehicleNo('20261014', 11), applicantUserId: oaVehicleUser(0), employeeId: 'emp-001',
        vehicleId: null, startAt: oaVhAt(2026, 10, 14, 8), endAt: oaVhAt(2026, 10, 15, 18), destination: '舟山本岛巡查',
        passengerCount: 4, purpose: '舟山组织的用车申请，不应混入 o-root 列表。', bookingId: null, status: 2, workflowInstanceId: null,
        submittedAt: oaVhAt(2026, 10, 13, 9), approvedAt: oaVhAt(2026, 10, 14, 9), canceledAt: null, revision: 2, createdAt: oaVhAt(2026, 10, 13, 8) },
    // 派车单司机行已不存在：DriverName 为 null，派车单本身仍在（出车/归车照样可用）
    { id: 'oa-veh-req-12', orgId: 'o-root', requestNo: oaVehicleNo('20261016', 12), applicantUserId: oaVehicleUser(0), employeeId: 'emp-002',
        vehicleId: 'oa-veh-1', startAt: oaVhAt(2026, 10, 16, 8), endAt: oaVhAt(2026, 10, 17, 18), destination: '杭州湾新区',
        passengerCount: 3, purpose: '已派车，但司机员工行已删除。', bookingId: 'oa-veh-bk-12', status: 2, workflowInstanceId: null,
        submittedAt: oaVhAt(2026, 10, 15, 9), approvedAt: oaVhAt(2026, 10, 15, 15), canceledAt: null, revision: 3, createdAt: oaVhAt(2026, 10, 15, 8) }
];

const oaVehicleDispatches = [
    { id: 'oa-veh-dsp-2', orgId: 'o-root', requestId: 'oa-veh-req-2', vehicleId: 'oa-veh-1', driverEmployeeId: 'emp-002', bookingId: 'oa-veh-bk-2',
        status: 'ASSIGNED', assignCommandId: 'oa-veh-cmd-assign-2', departCommandId: null, returnCommandId: null,
        departedAt: null, returnedAt: null, startKm: null, endKm: null, revision: 0, createdBy: oaVehicleUser(0), createdAt: oaVhAt(2026, 10, 10, 9), updatedAt: null },
    { id: 'oa-veh-dsp-3', orgId: 'o-root', requestId: 'oa-veh-req-3', vehicleId: 'oa-veh-2', driverEmployeeId: 'emp-003', bookingId: 'oa-veh-bk-3',
        status: 'DEPARTED', assignCommandId: 'oa-veh-cmd-assign-3', departCommandId: 'oa-veh-cmd-depart-3', returnCommandId: null,
        departedAt: oaVhAt(2026, 10, 8, 7), returnedAt: null, startKm: 1200, endKm: null, revision: 1, createdBy: oaVehicleUser(0), createdAt: oaVhAt(2026, 10, 7, 9), updatedAt: oaVhAt(2026, 10, 8, 7) },
    { id: 'oa-veh-dsp-4', orgId: 'o-root', requestId: 'oa-veh-req-4', vehicleId: 'oa-veh-2', driverEmployeeId: 'emp-004', bookingId: 'oa-veh-bk-4',
        status: 'RETURNED', assignCommandId: 'oa-veh-cmd-assign-4', departCommandId: 'oa-veh-cmd-depart-4', returnCommandId: 'oa-veh-cmd-return-4',
        departedAt: oaVhAt(2026, 10, 6, 8), returnedAt: oaVhAt(2026, 10, 7, 18), startKm: 800, endKm: 860, revision: 2, createdBy: oaVehicleUser(0), createdAt: oaVhAt(2026, 10, 5, 9), updatedAt: oaVhAt(2026, 10, 7, 18) },
    { id: 'oa-veh-dsp-9', orgId: 'o-root', requestId: 'oa-veh-req-9', vehicleId: 'oa-veh-999', driverEmployeeId: 'emp-005', bookingId: 'oa-veh-bk-9',
        status: 'ASSIGNED', assignCommandId: 'oa-veh-cmd-assign-9', departCommandId: null, returnCommandId: null,
        departedAt: null, returnedAt: null, startKm: null, endKm: null, revision: 0, createdBy: oaVehicleUser(0), createdAt: oaVhAt(2026, 10, 12, 15), updatedAt: null },
    { id: 'oa-veh-dsp-12', orgId: 'o-root', requestId: 'oa-veh-req-12', vehicleId: 'oa-veh-1', driverEmployeeId: 'emp-888', bookingId: 'oa-veh-bk-12',
        status: 'ASSIGNED', assignCommandId: 'oa-veh-cmd-assign-12', departCommandId: null, returnCommandId: null,
        departedAt: null, returnedAt: null, startKm: null, endKm: null, revision: 0, createdBy: oaVehicleUser(0), createdAt: oaVhAt(2026, 10, 15, 15), updatedAt: null }
];

// 派车建 HELD 预约、归车置 RELEASED（OaVehicleAdminService.cs:196-209/322-325）。save 的"车辆存在未结束派车"
// 与 dispatch 的"车辆在申请时间段内已被占用"两条守卫都读它
const oaVehicleBookings = [
    { id: 'oa-veh-bk-2', orgId: 'o-root', resourceType: 'vehicle', resourceId: 'oa-veh-1', bizType: 'oa.vehicle', bizId: 'oa-veh-req-2',
        startAt: oaVhAt(2026, 10, 11, 8), endAt: oaVhAt(2026, 10, 12, 18), status: 'HELD', createdBy: oaVehicleUser(0), createdAt: oaVhAt(2026, 10, 10, 9) },
    { id: 'oa-veh-bk-3', orgId: 'o-root', resourceType: 'vehicle', resourceId: 'oa-veh-2', bizType: 'oa.vehicle', bizId: 'oa-veh-req-3',
        startAt: oaVhAt(2026, 10, 8, 7), endAt: oaVhAt(2026, 10, 9, 20), status: 'HELD', createdBy: oaVehicleUser(0), createdAt: oaVhAt(2026, 10, 7, 9) },
    { id: 'oa-veh-bk-4', orgId: 'o-root', resourceType: 'vehicle', resourceId: 'oa-veh-2', bizType: 'oa.vehicle', bizId: 'oa-veh-req-4',
        startAt: oaVhAt(2026, 10, 6, 8), endAt: oaVhAt(2026, 10, 7, 18), status: 'RELEASED', createdBy: oaVehicleUser(0), createdAt: oaVhAt(2026, 10, 5, 9) },
    { id: 'oa-veh-bk-9', orgId: 'o-root', resourceType: 'vehicle', resourceId: 'oa-veh-999', bizType: 'oa.vehicle', bizId: 'oa-veh-req-9',
        startAt: oaVhAt(2026, 10, 13, 8), endAt: oaVhAt(2026, 10, 14, 18), status: 'HELD', createdBy: oaVehicleUser(0), createdAt: oaVhAt(2026, 10, 12, 15) },
    { id: 'oa-veh-bk-12', orgId: 'o-root', resourceType: 'vehicle', resourceId: 'oa-veh-1', bizType: 'oa.vehicle', bizId: 'oa-veh-req-12',
        startAt: oaVhAt(2026, 10, 16, 8), endAt: oaVhAt(2026, 10, 17, 18), status: 'HELD', createdBy: oaVehicleUser(0), createdAt: oaVhAt(2026, 10, 15, 15) }
];

const oaVehicleDtoOf = (vehicle) => ({
    id: vehicle.id, plateNo: vehicle.plateNo, name: vehicle.name, capacity: vehicle.capacity,
    enabled: vehicle.enabled, revision: vehicle.revision, createdAt: vehicle.createdAt
});

const oaVehicleRequestDtoOf = (row) => {
    const applicant = employees.find((e) => e.id === row.employeeId);
    const vehicle = oaVehicles.find((v) => v.id === row.vehicleId);
    const dispatch = oaVehicleDispatches.find((d) => d.requestId === row.id);
    const dispatchVehicle = dispatch ? oaVehicles.find((v) => v.id === dispatch.vehicleId) : null;
    const driver = dispatch ? employees.find((e) => e.id === dispatch.driverEmployeeId) : null;

    return {
        id: row.id, requestNo: row.requestNo,
        applicantUserId: row.applicantUserId, applicantName: applicant ? applicant.name : null,
        vehicleId: row.vehicleId, vehiclePlateNo: vehicle ? vehicle.plateNo : null,
        vehicleName: vehicle ? vehicle.name : null,
        startAt: row.startAt, endAt: row.endAt, destination: row.destination,
        passengerCount: row.passengerCount, purpose: row.purpose,
        bookingId: row.bookingId, status: row.status, workflowInstanceId: row.workflowInstanceId,
        submittedAt: row.submittedAt, approvedAt: row.approvedAt, canceledAt: row.canceledAt,
        revision: row.revision, createdAt: row.createdAt,
        dispatchId: dispatch ? dispatch.id : null,
        assignedVehicleId: dispatch ? dispatch.vehicleId : null,
        assignedPlateNo: dispatchVehicle ? dispatchVehicle.plateNo : null,
        driverEmployeeId: dispatch ? dispatch.driverEmployeeId : null,
        driverName: driver ? driver.name : null,
        dispatchStatus: dispatch ? dispatch.status : null,
        departedAt: dispatch ? dispatch.departedAt : null,
        returnedAt: dispatch ? dispatch.returnedAt : null,
        startKm: dispatch ? dispatch.startKm : null,
        endKm: dispatch ? dispatch.endKm : null,
        dispatchRevision: dispatch ? dispatch.revision : null
    };
};

// ===== OA 资产台账与证照台账（admin/oa/assets + admin/oa/certificates）桩种子 =====
// 两域同形态：Core 管理端只给「列表 + save」，没有删除、没有状态机端点；借出/归还是用户端链路（保管员身份校验），
// 管理端不参与，所以两个页面都是纯台账。
// 与印章不同处的关键点：列表查询对保管人是 **Inner join**（OaAssetAdminService.cs:20、OaCertificateAdminService.cs:20），
// 保管人员工行被删的资产/证照在管理端根本读不到，不是"读得到但名字空"；印章那条是 LeftJoin 给 null。
// DTO 只带 CreatedAt、不带 UpdatedAt ⇒ 页面没有"更新时间"列。
const oaLedgerAt = (days) => new Date(Date.parse('2026-10-12T01:00:00Z') - days * 864e5).toISOString();

const oaAssets = [
    { id: 'oa-asset-1', orgId: 'o-root', assetNo: 'ZC-DZ-0001', name: '联想 ThinkPad P16 移动工作站', specification: 'i9-13950HX / 64G 内存 / 2×2TB', custodianEmployeeId: 'emp-002', enabled: true, revision: 1, createdAt: oaLedgerAt(60) },
    { id: 'oa-asset-2', orgId: 'o-root', assetNo: 'ZC-DY-0002', name: '佳能 C3520 彩色复印机', specification: null, custodianEmployeeId: 'emp-003', enabled: true, revision: 0, createdAt: oaLedgerAt(48) },
    // 借出中：编辑时停用或换保管人会撞「资产借出期间不能停用或更换保管人。」，改名称与规格则放行
    { id: 'oa-asset-3', orgId: 'o-root', assetNo: 'ZC-BG-0003', name: '会议室桌椅套装', specification: '12 人位', custodianEmployeeId: 'emp-004', enabled: true, revision: 2, createdAt: oaLedgerAt(36) },
    { id: 'oa-asset-4', orgId: 'o-root', assetNo: 'ZC-KB-0004', name: '服务器机柜 42U', specification: '600×1000×2000', custodianEmployeeId: 'emp-006', enabled: false, revision: 3, createdAt: oaLedgerAt(30) },
    // 保管人行已删除：Inner join 把这一条整个挡在管理端之外（列表与后续读取都看不到），仍留着做证据
    { id: 'oa-asset-5', orgId: 'o-root', assetNo: 'ZC-YL-0005', name: '备用巡检仪', specification: '', custodianEmployeeId: 'emp-888', enabled: true, revision: 0, createdAt: oaLedgerAt(20) },
    // 名称带 HTML 尖括号：长文本列必须走 qtip 转义
    { id: 'oa-asset-6', orgId: 'o-root', assetNo: 'ZC-JK-0006', name: '监控主机（<核心机房>）', specification: '32 路', custodianEmployeeId: 'emp-007', enabled: true, revision: 0, createdAt: oaLedgerAt(12) },
    { id: 'oa-asset-7', orgId: 'o-zs', assetNo: 'ZC-ZS-0001', name: '舟山作业部巡检车', specification: '电动', custodianEmployeeId: 'emp-001', enabled: true, revision: 0, createdAt: oaLedgerAt(9) }
];

// 只镜像管理端守卫要用到的执行状态：BORROWED 会锁住"停用/换保管人"
const oaAssetLoans = [
    { id: 'oa-asset-loan-1', assetId: 'oa-asset-3', executionStatus: 'BORROWED' },
    { id: 'oa-asset-loan-2', assetId: 'oa-asset-2', executionStatus: 'RETURNED' }
];

const oaCertificates = [
    { id: 'oa-cert-1', orgId: 'o-root', code: 'ZZ-YYZZ-001', name: '营业执照（正本）', keeperEmployeeId: 'emp-002', expiresOn: '2029-06-30T00:00:00.000Z', enabled: true, revision: 0, createdAt: oaLedgerAt(90) },
    // 已过期：ExpiresOn 在过去，页面按日期如实回显（Core 没有到期状态字段，也不给提醒端点）
    { id: 'oa-cert-2', orgId: 'o-root', code: 'ZZ-XKZ-002', name: '道路运输经营许可证', keeperEmployeeId: 'emp-003', expiresOn: '2026-03-31T00:00:00.000Z', enabled: true, revision: 1, createdAt: oaLedgerAt(80) },
    // ExpiresOn 可空：Core 是 DateTime?，页面无到期日就显示 —，不能当成"永久有效"自己编一个
    { id: 'oa-cert-3', orgId: 'o-root', code: 'ZZ-JN-003', name: '内部资质备案', keeperEmployeeId: 'emp-004', expiresOn: null, enabled: false, revision: 2, createdAt: oaLedgerAt(50) },
    { id: 'oa-cert-4', orgId: 'o-root', code: 'ZZ-ZZDJ-999', name: '已注销登记证照', keeperEmployeeId: 'emp-888', expiresOn: null, enabled: false, revision: 0, createdAt: oaLedgerAt(40) },
    { id: 'oa-cert-5', orgId: 'o-zs', code: 'ZZ-AQ-001', name: '港口危险货物作业附证', keeperEmployeeId: 'emp-001', expiresOn: '2027-01-15T00:00:00.000Z', enabled: true, revision: 0, createdAt: oaLedgerAt(30) }
];

const oaCertificateLoans = [{ id: 'oa-cert-loan-1', certificateId: 'oa-cert-1', executionStatus: 'BORROWED' }];

const oaEmployeeName = (id) => {
    const employee = employees.find((e) => e.id === id);

    return employee ? employee.name : null;
};

// 借出事实回填列表字段，镜像 OaAssetAdminService.cs:49 / OaCertificateAdminService.cs:49 的 IsOnLoan 投影
const oaAssetOnLoan = (asset) => oaAssetLoans.some((l) => l.assetId === asset.id && l.executionStatus === 'BORROWED');
const oaCertificateOnLoan = (cert) => oaCertificateLoans.some((l) => l.certificateId === cert.id && l.executionStatus === 'BORROWED');

const oaAssetDtoOf = (asset) => ({
    id: asset.id, assetNo: asset.assetNo, name: asset.name, specification: asset.specification,
    custodianEmployeeId: asset.custodianEmployeeId, custodianName: oaEmployeeName(asset.custodianEmployeeId),
    isOnLoan: oaAssetOnLoan(asset), enabled: asset.enabled, revision: asset.revision, createdAt: asset.createdAt
});

const oaCertificateDtoOf = (cert) => ({
    id: cert.id, code: cert.code, name: cert.name,
    keeperEmployeeId: cert.keeperEmployeeId, keeperName: oaEmployeeName(cert.keeperEmployeeId),
    expiresOn: cert.expiresOn, isOnLoan: oaCertificateOnLoan(cert), enabled: cert.enabled, revision: cert.revision, createdAt: cert.createdAt
});

// ===== OA 访客到访办理（admin/oa/visitors）桩种子 =====
// 单据状态用 OaRequestStatuses（0草稿/1待审/2通过/3驳回/4撤销），到访状态用 OaVisitorExecutionStatuses
// （PENDING/ARRIVED/LEFT，Hui.Core.OA.Domain.Shared/OaConstants.cs:90-95）。两维各自独立：驳回与撤销都不改写
// execution_status（全库唯一写点是 OaVisitorAdminService.TransitAsync），所以"能不能办"必须两个字段一起看。
// 与印章/用车的区别：这里是三段链，只有 ARRIVED 能办离开、LEFT 是终态，两个入口互斥。
// 单号形状照 OaVisitorRequestService.cs:199-200 的 BuildRequestNo：OAVIS + yyyyMMdd + id，整串大写截断到 24 位。
// 列表对接待人是 **Inner join**（OaVisitorAdminService.cs:20-21）：接待人员工行被删的申请整条读不到，
// 但办理走原表取数（:68-71），所以看不见的孤儿申请仍能被 API 办掉 —— 与印章同一口径，页面无法预知。
const oaVisitorTs = (days, hour) => new Date(Date.UTC(2026, 9, 13 - days, hour, 0, 0)).toISOString();

const oaVisitorRequests = [
    {
        id: 'oa-visit-1', orgId: 'o-root', requestNo: 'OAVIS20261013A1B2C3D4E5F',
        applicantUserId: employees[1].userId, employeeId: 'emp-002', departmentId: employees[1].deptId,
        visitorName: '陈立群', contact: '13800001234', hostEmployeeId: 'emp-002',
        startAt: oaVisitorTs(2, 9), endAt: oaVisitorTs(2, 12), purpose: '季度对账现场核对，需进入三层档案室调阅 2026 年 1—9 月运输结算单据。',
        status: 2, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaVisitorTs(4, 2), approvedAt: oaVisitorTs(3, 6), canceledAt: null,
        arrivedAt: null, arrivedByUserId: null, arriveCommandId: null,
        leftAt: null, leftByUserId: null, leaveCommandId: null, revision: 2, createdAt: oaVisitorTs(4, 1), updatedAt: null
    },
    {
        // 在访中：只有这一档能办离开，办到访会撞「当前访客申请不能办理到访。」
        id: 'oa-visit-2', orgId: 'o-root', requestNo: 'OAVIS20261012B2C3D4E5F60',
        applicantUserId: employees[2].userId, employeeId: 'emp-003', departmentId: employees[2].deptId,
        visitorName: '李慧敏', contact: null, hostEmployeeId: 'emp-003',
        startAt: oaVisitorTs(1, 14), endAt: oaVisitorTs(1, 18), purpose: '设备厂商到场做年度巡检，需在机房间随同作业，全天不单独离场。',
        status: 2, executionStatus: 'ARRIVED', workflowInstanceId: null,
        submittedAt: oaVisitorTs(3, 1), approvedAt: oaVisitorTs(2, 3), canceledAt: null,
        arrivedAt: oaVisitorTs(1, 5), arrivedByUserId: employees[0].userId, arriveCommandId: 'oa-visit-cmd-arrive-2',
        leftAt: null, leftByUserId: null, leaveCommandId: null, revision: 3, createdAt: oaVisitorTs(3, 0), updatedAt: oaVisitorTs(1, 5)
    },
    {
        // 终态：到访与离开两个入口都不出，再点服务端分别报"不能办理到访"与"只有已到访记录才能办理离开"
        id: 'oa-visit-3', orgId: 'o-root', requestNo: 'OAVIS20261011C3D4E5F6071',
        applicantUserId: employees[3].userId, employeeId: 'emp-004', departmentId: employees[3].deptId,
        visitorName: '王海涛', contact: '0574-8812', hostEmployeeId: 'emp-004',
        startAt: oaVisitorTs(6, 9), endAt: oaVisitorTs(6, 11), purpose: '银行面签资料送件，取件后即离开。',
        status: 2, executionStatus: 'LEFT', workflowInstanceId: null,
        submittedAt: oaVisitorTs(8, 2), approvedAt: oaVisitorTs(7, 4), canceledAt: null,
        arrivedAt: oaVisitorTs(6, 5), arrivedByUserId: employees[0].userId, arriveCommandId: 'oa-visit-cmd-arrive-3',
        leftAt: oaVisitorTs(6, 7), leftByUserId: employees[0].userId, leaveCommandId: 'oa-visit-cmd-leave-3',
        revision: 4, createdAt: oaVisitorTs(8, 1), updatedAt: oaVisitorTs(6, 7)
    },
    {
        id: 'oa-visit-4', orgId: 'o-root', requestNo: 'OAVIS20261014D4E5F607182',
        applicantUserId: employees[6].userId, employeeId: 'emp-007', departmentId: employees[6].deptId,
        visitorName: '赵敏', contact: '13900002345', hostEmployeeId: 'emp-007',
        startAt: oaVisitorTs(0, 10), endAt: oaVisitorTs(0, 16), purpose: '面试候选人到访，审批流还在人事经理节点。',
        status: 1, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaVisitorTs(1, 2), approvedAt: null, canceledAt: null,
        arrivedAt: null, arrivedByUserId: null, arriveCommandId: null,
        leftAt: null, leftByUserId: null, leaveCommandId: null, revision: 1, createdAt: oaVisitorTs(1, 1), updatedAt: null
    },
    {
        // 接待人 emp-010 在库里是 state=0（离职）：Core 的 join 不过滤 State，这一条照样出现在列表里，
        // 与资产/证照同一口径 —— 离职的人仍挂着历史接待
        id: 'oa-visit-5', orgId: 'o-root', requestNo: 'OAVIS20261010E5F60718293',
        applicantUserId: employees[9].userId, employeeId: 'emp-010', departmentId: employees[9].deptId,
        visitorName: '孙志强', contact: null, hostEmployeeId: 'emp-010',
        startAt: oaVisitorTs(3, 9), endAt: oaVisitorTs(3, 10), purpose: '原部门交接期最后一次到场办理工作移交。',
        status: 3, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaVisitorTs(5, 2), approvedAt: null, canceledAt: null,
        arrivedAt: null, arrivedByUserId: null, arriveCommandId: null,
        leftAt: null, leftByUserId: null, leaveCommandId: null, revision: 2, createdAt: oaVisitorTs(5, 1), updatedAt: null
    },
    {
        id: 'oa-visit-6', orgId: 'o-root', requestNo: 'OAVIS20261009F6071829304',
        applicantUserId: employees[7].userId, employeeId: 'emp-008', departmentId: employees[7].deptId,
        visitorName: '周雅', contact: '13700003456', hostEmployeeId: 'emp-008',
        startAt: oaVisitorTs(4, 15), endAt: oaVisitorTs(4, 17), purpose: '供应商来访改期，申请人自行撤销，执行状态仍是 PENDING。',
        status: 4, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaVisitorTs(6, 1), approvedAt: null, canceledAt: oaVisitorTs(5, 3),
        arrivedAt: null, arrivedByUserId: null, arriveCommandId: null,
        leftAt: null, leftByUserId: null, leaveCommandId: null, revision: 2, createdAt: oaVisitorTs(6, 0), updatedAt: null
    },
    {
        id: 'oa-visit-7', orgId: 'o-root', requestNo: 'OAVIS2026101507182930415',
        applicantUserId: employees[8].userId, employeeId: 'emp-009', departmentId: employees[8].deptId,
        visitorName: '吴一鸣', contact: null, hostEmployeeId: 'emp-009',
        startAt: oaVisitorTs(-1, 9), endAt: oaVisitorTs(-1, 11), purpose: '还没提交审批的草稿单，管理端只读得到、办不了。',
        status: 0, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: null, approvedAt: null, canceledAt: null,
        arrivedAt: null, arrivedByUserId: null, arriveCommandId: null,
        leftAt: null, leftByUserId: null, leaveCommandId: null, revision: 0, createdAt: oaVisitorTs(0, 1), updatedAt: null
    },
    {
        // 接待人行已删除：列表 Inner join 挡在门外，但 TransitAsync 读原表 ⇒ 这一条仍可被 API 办掉，探针留着做证据
        id: 'oa-visit-8', orgId: 'o-root', requestNo: 'OAVIS2026100818293041526',
        applicantUserId: employees[12].userId, employeeId: 'emp-013', departmentId: employees[12].deptId,
        visitorName: '历史遗留访客', contact: null, hostEmployeeId: 'emp-999',
        startAt: oaVisitorTs(20, 9), endAt: oaVisitorTs(20, 10), purpose: '验证 Inner join 把孤儿挡在列表之外。',
        status: 2, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaVisitorTs(22, 2), approvedAt: oaVisitorTs(21, 4), canceledAt: null,
        arrivedAt: null, arrivedByUserId: null, arriveCommandId: null,
        leftAt: null, leftByUserId: null, leaveCommandId: null, revision: 2, createdAt: oaVisitorTs(22, 1), updatedAt: null
    },
    {
        // 访客名含 HTML 尖括号 + 长事由：短列要转义、长列走 qtip
        id: 'oa-visit-9', orgId: 'o-root', requestNo: 'OAVIS2026101629304152637',
        applicantUserId: employees[4].userId, employeeId: 'emp-005', departmentId: employees[4].deptId,
        visitorName: '外部审计（<德勤>）', contact: '13600004567', hostEmployeeId: 'emp-005',
        startAt: oaVisitorTs(1, 9), endAt: oaVisitorTs(1, 17), purpose: '年度财务报表现场审计，需要连续三天在会议室取证，涉及合同台账、运输结算与关联方往来三类原始凭证，进出均需陪同并登记。',
        status: 2, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaVisitorTs(2, 1), approvedAt: oaVisitorTs(1, 6), canceledAt: null,
        arrivedAt: null, arrivedByUserId: null, arriveCommandId: null,
        leftAt: null, leftByUserId: null, leaveCommandId: null, revision: 2, createdAt: oaVisitorTs(2, 0), updatedAt: null
    },
    {
        // 在访中的第二条，给"办理离开"真页写操作留现场（离开后版本 +1、状态转 LEFT）
        id: 'oa-visit-10', orgId: 'o-root', requestNo: 'OAVIS2026101641526374859',
        applicantUserId: employees[11].userId, employeeId: 'emp-012', departmentId: employees[11].deptId,
        visitorName: '郑文斌', contact: '13500005678', hostEmployeeId: 'emp-012',
        startAt: oaVisitorTs(0, 8), endAt: oaVisitorTs(0, 12), purpose: '冷链车队司机换班交接，到场签到后在港区待半天。',
        status: 2, executionStatus: 'ARRIVED', workflowInstanceId: null,
        submittedAt: oaVisitorTs(2, 3), approvedAt: oaVisitorTs(1, 5), canceledAt: null,
        arrivedAt: oaVisitorTs(0, 3), arrivedByUserId: employees[0].userId, arriveCommandId: 'oa-visit-cmd-arrive-10',
        leftAt: null, leftByUserId: null, leaveCommandId: null, revision: 3, createdAt: oaVisitorTs(2, 2), updatedAt: oaVisitorTs(0, 3)
    },
    {
        id: 'oa-visit-11', orgId: 'o-zs', requestNo: 'OAVIS2026101530415263748',
        applicantUserId: employees[5].userId, employeeId: 'emp-006', departmentId: employees[5].deptId,
        visitorName: '何家俊', contact: null, hostEmployeeId: 'emp-001',
        startAt: oaVisitorTs(1, 13), endAt: oaVisitorTs(1, 15), purpose: '舟山作业部安全检查组到访，只在 o-zs 登录态下可见。',
        status: 2, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaVisitorTs(3, 2), approvedAt: oaVisitorTs(2, 4), canceledAt: null,
        arrivedAt: null, arrivedByUserId: null, arriveCommandId: null,
        leftAt: null, leftByUserId: null, leaveCommandId: null, revision: 2, createdAt: oaVisitorTs(3, 1), updatedAt: null
    }
];

const oaVisitorDtoOf = (row) => {
    const host = employees.find((e) => e.id === row.hostEmployeeId);

    return {
        id: row.id, requestNo: row.requestNo, visitorName: row.visitorName, contact: row.contact,
        hostEmployeeId: row.hostEmployeeId, hostEmployeeName: host ? host.name : null,
        startAt: row.startAt, endAt: row.endAt, purpose: row.purpose,
        status: row.status, executionStatus: row.executionStatus, workflowInstanceId: row.workflowInstanceId,
        submittedAt: row.submittedAt, approvedAt: row.approvedAt, canceledAt: row.canceledAt,
        arrivedAt: row.arrivedAt, leftAt: row.leftAt, revision: row.revision, createdAt: row.createdAt,
        applicantUserId: row.applicantUserId, employeeId: row.employeeId, departmentId: row.departmentId
    };
};

// ===== OA 办公用品台账与领用发放（admin/oa/supplies + admin/oa/supply-requests + admin/oa/supply-flows）桩种子 =====
// 用品只有 enabled 布尔；编码组织内唯一，保存时 Trim+ToUpperInvariant，名称与单位 Trim（OaSupplyAdminService.cs:40-42）。
// 领用申请 status 用 OaRequestStatuses（0草稿/1待审/2通过/3驳回/4撤销）；执行状态只有 PENDING/ISSUED
// （OaSupplyEntities.cs:33 默认 PENDING，OaSupplyAdminService.cs:283 发放后置 ISSUED）。
// 单号形状照 OaSupplyRequestService.BuildRequestNo：OASUP + yyyyMMdd + id，截断到 24 位并大写。
// 库存流水 Direction IN/OUT，带 balance_after（ReceiveAsync / IssueAsync 各写一条）。
const oaSupplyAt = (year, month, day, hour) => new Date(Date.UTC(year, month - 1, day, hour || 1)).toISOString();
const oaSupplyNo = (day, seq) => ('OASUP' + day + String(seq).padStart(11, '0')).slice(0, 24);
const oaSupplyUser = (i) => employees[i].userId;

const oaSupplies = [
    { id: 'oa-sup-1', orgId: 'o-root', code: 'A4-70G', name: 'A4 复印纸 70g', unit: '包', balanceQty: 120, enabled: true, revision: 2, createdAt: oaSupplyAt(2026, 7, 12), updatedAt: oaSupplyAt(2026, 10, 6) },
    { id: 'oa-sup-2', orgId: 'o-root', code: 'BP-001', name: '圆珠笔 0.5mm 蓝', unit: '支', balanceQty: 300, enabled: true, revision: 0, createdAt: oaSupplyAt(2026, 7, 22), updatedAt: null },
    // 名称含 HTML 尖括号与 &：长文本列必须走 qtip 转义，不能把服务端回显当 HTML 执行
    { id: 'oa-sup-3', orgId: 'o-root', code: 'TK-001', name: '硒鼓 <通用型 & 大容量>', unit: '个', balanceQty: 8, enabled: true, revision: 1, createdAt: oaSupplyAt(2026, 8, 5), updatedAt: oaSupplyAt(2026, 9, 28) },
    // 停用 + 零库存：补库存按钮按 enabled 不摆出来；发放遇到它落"已停用用品"守卫
    { id: 'oa-sup-4', orgId: 'o-root', code: 'GLV-001', name: '一次性丁腈手套', unit: '盒', balanceQty: 0, enabled: false, revision: 3, createdAt: oaSupplyAt(2026, 8, 1), updatedAt: oaSupplyAt(2026, 10, 1) },
    // o-zs 组织的用品，验列表组织作用域；编码与 oa-sup-1 同名（唯一性只在组织内成立，跨组织可重）
    { id: 'oa-sup-5', orgId: 'o-zs', code: 'A4-70G', name: '舟山 A4 复印纸', unit: '包', balanceQty: 50, enabled: true, revision: 0, createdAt: oaSupplyAt(2026, 9, 1), updatedAt: null }
];

const oaSupplyRequests = [
    // 审批通过、待发放：可发放对象，两条明细都有足够库存
    { id: 'oa-sup-req-1', orgId: 'o-root', requestNo: oaSupplyNo('20261015', 1), applicantUserId: oaSupplyUser(1), employeeId: 'emp-002', departmentId: 'd-it-ops',
        purpose: '研发组季度办公用品补充。', status: 2, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaSupplyAt(2026, 10, 13, 9), approvedAt: oaSupplyAt(2026, 10, 14, 10), canceledAt: null, issuedBy: null, issuedAt: null, revision: 2, createdAt: oaSupplyAt(2026, 10, 13, 8) },
    // 审批通过、待发放：明细指向 oa-sup-3（库存只有 8），按原数量 20 发放会落"库存不足"，减量发放才可成
    { id: 'oa-sup-req-2', orgId: 'o-root', requestNo: oaSupplyNo('20261012', 2), applicantUserId: oaSupplyUser(2), employeeId: 'emp-003', departmentId: 'd-it-dev',
        purpose: '打印室硒鼓更换。', status: 2, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaSupplyAt(2026, 10, 11, 9), approvedAt: oaSupplyAt(2026, 10, 12, 9), canceledAt: null, issuedBy: null, issuedAt: null, revision: 1, createdAt: oaSupplyAt(2026, 10, 11, 8) },
    // 审批通过、已发放：详情执行状态 ISSUED 与发放时间，明细带 issuedQuantity
    { id: 'oa-sup-req-3', orgId: 'o-root', requestNo: oaSupplyNo('20261005', 3), applicantUserId: oaSupplyUser(3), employeeId: 'emp-004', departmentId: 'd-scm-pur',
        purpose: '采购部打印纸补货。', status: 2, executionStatus: 'ISSUED', workflowInstanceId: null,
        submittedAt: oaSupplyAt(2026, 10, 4, 9), approvedAt: oaSupplyAt(2026, 10, 4, 15), canceledAt: null, issuedBy: oaSupplyUser(0), issuedAt: oaSupplyAt(2026, 10, 5, 10), revision: 3, createdAt: oaSupplyAt(2026, 10, 4, 8) },
    // 各状态覆盖：待审 / 草稿 / 驳回 / 撤销
    { id: 'oa-sup-req-4', orgId: 'o-root', requestNo: oaSupplyNo('20261016', 4), applicantUserId: oaSupplyUser(6), employeeId: 'emp-007', departmentId: 'd-it-ops',
        purpose: '待审批的领用申请。', status: 1, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaSupplyAt(2026, 10, 16, 9), approvedAt: null, canceledAt: null, issuedBy: null, issuedAt: null, revision: 1, createdAt: oaSupplyAt(2026, 10, 16, 8) },
    { id: 'oa-sup-req-5', orgId: 'o-root', requestNo: oaSupplyNo('20261016', 5), applicantUserId: oaSupplyUser(7), employeeId: 'emp-008', departmentId: 'd-it-dev',
        purpose: '还没提交审批的草稿。', status: 0, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: null, approvedAt: null, canceledAt: null, issuedBy: null, issuedAt: null, revision: 0, createdAt: oaSupplyAt(2026, 10, 16, 7) },
    { id: 'oa-sup-req-6', orgId: 'o-root', requestNo: oaSupplyNo('20261001', 6), applicantUserId: oaSupplyUser(8), employeeId: 'emp-009', departmentId: 'd-board',
        purpose: '已被驳回。', status: 3, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaSupplyAt(2026, 10, 1, 9), approvedAt: null, canceledAt: null, issuedBy: null, issuedAt: null, revision: 2, createdAt: oaSupplyAt(2026, 10, 1, 8) },
    { id: 'oa-sup-req-7', orgId: 'o-root', requestNo: oaSupplyNo('20260930', 7), applicantUserId: oaSupplyUser(9), employeeId: 'emp-010', departmentId: 'd-scm-pur',
        purpose: '申请人撤销，单据状态为撤销。', status: 4, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaSupplyAt(2026, 9, 29, 9), approvedAt: null, canceledAt: oaSupplyAt(2026, 9, 30, 9), issuedBy: null, issuedAt: null, revision: 2, createdAt: oaSupplyAt(2026, 9, 29, 8) },
    // 申请人员工行已不存在：Core 的 Inner join on EmployeeId 让这条在列表与详情一起消失
    { id: 'oa-sup-req-8', orgId: 'o-root', requestNo: oaSupplyNo('20261011', 8), applicantUserId: oaSupplyUser(5), employeeId: 'emp-999', departmentId: 'd-it-ops',
        purpose: '申请人员工行被删，列表看不见。', status: 2, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaSupplyAt(2026, 10, 10, 9), approvedAt: oaSupplyAt(2026, 10, 11, 9), canceledAt: null, issuedBy: null, issuedAt: null, revision: 2, createdAt: oaSupplyAt(2026, 10, 10, 8) },
    // o-zs 组织的申请：orgId 隔离验证
    { id: 'oa-sup-req-9', orgId: 'o-zs', requestNo: oaSupplyNo('20261014', 9), applicantUserId: oaSupplyUser(0), employeeId: 'emp-001', departmentId: 'd-zs-ops',
        purpose: '舟山组织的领用申请，不应混入 o-root 列表。', status: 2, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaSupplyAt(2026, 10, 13, 9), approvedAt: oaSupplyAt(2026, 10, 14, 9), canceledAt: null, issuedBy: null, issuedAt: null, revision: 2, createdAt: oaSupplyAt(2026, 10, 13, 8) },
    // 申请人是停用员工（state=0）：Core 的 Inner join 只看 EmployeeId 命中，不按 state 过滤，这条照样出现在列表
    { id: 'oa-sup-req-10', orgId: 'o-root', requestNo: oaSupplyNo('20261008', 10), applicantUserId: oaSupplyUser(0), employeeId: 'emp-001', departmentId: 'd-zs-ops',
        purpose: '申请人已停用，仍进列表。', status: 2, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaSupplyAt(2026, 10, 7, 9), approvedAt: oaSupplyAt(2026, 10, 8, 9), canceledAt: null, issuedBy: null, issuedAt: null, revision: 1, createdAt: oaSupplyAt(2026, 10, 7, 8) },
    // 含一条已停用用品明细：发放会落"包含不存在或已停用的办公用品。"
    { id: 'oa-sup-req-11', orgId: 'o-root', requestNo: oaSupplyNo('20261013', 11), applicantUserId: oaSupplyUser(4), employeeId: 'emp-005', departmentId: 'd-it-ops',
        purpose: '含已停用用品的申请。', status: 2, executionStatus: 'PENDING', workflowInstanceId: null,
        submittedAt: oaSupplyAt(2026, 10, 12, 9), approvedAt: oaSupplyAt(2026, 10, 13, 9), canceledAt: null, issuedBy: null, issuedAt: null, revision: 1, createdAt: oaSupplyAt(2026, 10, 12, 8) }
];

// 明细 lineNo 从 1 起；未发放时 issuedQuantity 为 0，发放后等于实际发放数量（只对明细做与 Core 同形状的投影）
const oaSupplyRequestItems = [
    { id: 'oa-sup-item-1a', requestId: 'oa-sup-req-1', lineNo: 1, supplyId: 'oa-sup-1', quantity: 10, issuedQuantity: 0 },
    { id: 'oa-sup-item-1b', requestId: 'oa-sup-req-1', lineNo: 2, supplyId: 'oa-sup-2', quantity: 20, issuedQuantity: 0 },
    { id: 'oa-sup-item-2a', requestId: 'oa-sup-req-2', lineNo: 1, supplyId: 'oa-sup-3', quantity: 20, issuedQuantity: 0 },
    { id: 'oa-sup-item-3a', requestId: 'oa-sup-req-3', lineNo: 1, supplyId: 'oa-sup-1', quantity: 5, issuedQuantity: 5 },
    { id: 'oa-sup-item-4a', requestId: 'oa-sup-req-4', lineNo: 1, supplyId: 'oa-sup-2', quantity: 10, issuedQuantity: 0 },
    { id: 'oa-sup-item-5a', requestId: 'oa-sup-req-5', lineNo: 1, supplyId: 'oa-sup-1', quantity: 3, issuedQuantity: 0 },
    { id: 'oa-sup-item-6a', requestId: 'oa-sup-req-6', lineNo: 1, supplyId: 'oa-sup-2', quantity: 5, issuedQuantity: 0 },
    { id: 'oa-sup-item-7a', requestId: 'oa-sup-req-7', lineNo: 1, supplyId: 'oa-sup-3', quantity: 2, issuedQuantity: 0 },
    { id: 'oa-sup-item-8a', requestId: 'oa-sup-req-8', lineNo: 1, supplyId: 'oa-sup-1', quantity: 4, issuedQuantity: 0 },
    { id: 'oa-sup-item-9a', requestId: 'oa-sup-req-9', lineNo: 1, supplyId: 'oa-sup-5', quantity: 6, issuedQuantity: 0 },
    { id: 'oa-sup-item-10a', requestId: 'oa-sup-req-10', lineNo: 1, supplyId: 'oa-sup-2', quantity: 8, issuedQuantity: 0 },
    { id: 'oa-sup-item-11a', requestId: 'oa-sup-req-11', lineNo: 1, supplyId: 'oa-sup-4', quantity: 5, issuedQuantity: 0 }
];

// 库存流水：IN 由补库存写、OUT 由发放写，balance_after 记操作后结存（OaSupplyAdminService.cs:112-123/260-272）
const oaSupplyFlows = [
    { id: 'oa-sup-flow-1', orgId: 'o-root', supplyId: 'oa-sup-1', requestItemId: null, direction: 'IN', quantity: 125, balanceAfter: 125, commandId: 'oa-sup-cmd-in-1', operatorUserId: oaSupplyUser(0), occurredAt: oaSupplyAt(2026, 7, 12, 10) },
    { id: 'oa-sup-flow-2', orgId: 'o-root', supplyId: 'oa-sup-1', requestItemId: 'oa-sup-item-3a', direction: 'OUT', quantity: 5, balanceAfter: 120, commandId: 'oa-sup-cmd-out-3', operatorUserId: oaSupplyUser(0), occurredAt: oaSupplyAt(2026, 10, 5, 10) },
    { id: 'oa-sup-flow-3', orgId: 'o-root', supplyId: 'oa-sup-2', requestItemId: null, direction: 'IN', quantity: 300, balanceAfter: 300, commandId: 'oa-sup-cmd-in-2', operatorUserId: oaSupplyUser(0), occurredAt: oaSupplyAt(2026, 7, 22, 10) },
    { id: 'oa-sup-flow-4', orgId: 'o-root', supplyId: 'oa-sup-3', requestItemId: null, direction: 'IN', quantity: 8, balanceAfter: 8, commandId: 'oa-sup-cmd-in-3', operatorUserId: oaSupplyUser(0), occurredAt: oaSupplyAt(2026, 8, 5, 10) },
    { id: 'oa-sup-flow-5', orgId: 'o-zs', supplyId: 'oa-sup-5', requestItemId: null, direction: 'IN', quantity: 50, balanceAfter: 50, commandId: 'oa-sup-cmd-in-5', operatorUserId: oaSupplyUser(0), occurredAt: oaSupplyAt(2026, 9, 1, 10) }
];

const oaSupplyDtoOf = (supply) => ({
    id: supply.id, code: supply.code, name: supply.name, unit: supply.unit, balanceQty: supply.balanceQty,
    enabled: supply.enabled, revision: supply.revision, createdAt: supply.createdAt, updatedAt: supply.updatedAt
});

// LoadItemsAsync 的 Inner join(OaSupply)：用品行缺失即该明细不出（详情窗口的明细会少）
const oaSupplyRequestItemDtoOf = (item) => {
    const supply = oaSupplies.find((s) => s.id === item.supplyId);

    return {
        id: item.id, lineNo: item.lineNo, supplyId: item.supplyId,
        supplyCode: supply ? supply.code : null, supplyName: supply ? supply.name : null, unit: supply ? supply.unit : null,
        quantity: item.quantity, issuedQuantity: item.issuedQuantity
    };
};

// GetRequestsAsync / GetRequestAsync 的 Inner join(SEmployee)：申请人员工行缺失即整行不出
const oaSupplyRequestDtoOf = (row) => {
    const applicant = employees.find((e) => e.id === row.employeeId);

    return {
        id: row.id, requestNo: row.requestNo,
        applicantUserId: row.applicantUserId, employeeId: row.employeeId,
        applicantName: applicant ? applicant.name : null, departmentId: row.departmentId,
        purpose: row.purpose, status: row.status, executionStatus: row.executionStatus,
        workflowInstanceId: row.workflowInstanceId, submittedAt: row.submittedAt, approvedAt: row.approvedAt,
        canceledAt: row.canceledAt, issuedAt: row.issuedAt, issuedBy: row.issuedBy,
        revision: row.revision, createdAt: row.createdAt
    };
};

const oaSupplyFlowDtoOf = (flow) => {
    const supply = oaSupplies.find((s) => s.id === flow.supplyId);

    return {
        id: flow.id, supplyId: flow.supplyId,
        supplyCode: supply ? supply.code : null, supplyName: supply ? supply.name : null,
        requestItemId: flow.requestItemId, direction: flow.direction, quantity: flow.quantity,
        balanceAfter: flow.balanceAfter, operatorUserId: flow.operatorUserId, occurredAt: flow.occurredAt
    };
};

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
    { id: 'oa-room-3', name: '洽谈室', location: '1F 大厅旁', capacity: 6, equipment: null, description: null, enabled: false, sort: 30, activeScheduledMeeting: false },
    // 名称里带 & 与标签字符：服务端回显的自由文本必须原样显示成文本，不能被单元格 renderer 当 HTML 执行。
    { id: 'oa-room-4', name: '研发&<b>测试</b>室', location: 'B2 层', capacity: 8, equipment: null, description: null, enabled: true, sort: 40, activeScheduledMeeting: false }
];
// OA 会议（名称由服务端回显：OaMeetingAdminService.FillNamesAsync/GetUserNamesAsync，前端不再拉候选拼名字）。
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
        status: 1, revision: 1, description: '与业务方临时沟通。', minutes: null },
    // 组织者与会议室关联都已不在库里：Core 口径是名称列给 null，前端显示空态而不是伪造值。
    { id: 'oa-mtg-5', title: '历史遗留专项沟通', roomId: 'oa-room-gone', organizerUserId: oaMeetingUserId(999),
        startAt: new Date(oaMeetingNow - 9 * 864e5).toISOString(), endAt: new Date(oaMeetingNow - 9 * 864e5 + 54e5).toISOString(),
        status: 2, revision: 3, description: '成员里混有停用、已注销与姓名空白的账号。', minutes: '无纪要。' },
    // 组织者姓名带 &，会议室名带标签字符：两条名称列都要按文本显示。
    { id: 'oa-mtg-6', title: '双账号共用主体澄清', roomId: 'oa-room-4', organizerUserId: oaMeetingUserId(6),
        startAt: new Date(oaMeetingNow + 1 * 864e5).toISOString(), endAt: new Date(oaMeetingNow + 1 * 864e5 + 36e5).toISOString(),
        status: 0, revision: 0, description: '验证名称列的转义口径。', minutes: null }
];
const oaMeetingMembers = [
    { meetingId: 'oa-mtg-1', userId: oaMeetingUserId(1) }, { meetingId: 'oa-mtg-1', userId: oaMeetingUserId(2) }, { meetingId: 'oa-mtg-1', userId: oaMeetingUserId(3) },
    { meetingId: 'oa-mtg-2', userId: oaMeetingUserId(2) }, { meetingId: 'oa-mtg-2', userId: oaMeetingUserId(4) },
    { meetingId: 'oa-mtg-3', userId: oaMeetingUserId(1) }, { meetingId: 'oa-mtg-3', userId: oaMeetingUserId(5) },
    { meetingId: 'oa-mtg-4', userId: oaMeetingUserId(3) }, { meetingId: 'oa-mtg-4', userId: oaMeetingUserId(2) },
    // 顺序即 memberIds 顺序：已删除（null）、停用（仍回显）、已注销（仍回显）各占一位。
    { meetingId: 'oa-mtg-5', userId: oaMeetingUserId(999) }, { meetingId: 'oa-mtg-5', userId: oaMeetingUserId(7) }, { meetingId: 'oa-mtg-5', userId: oaMeetingUserId(13) }
];
const oaMeetingActions = [
    { id: 'oa-mtg-act-1', meetingId: 'oa-mtg-4', commandId: 'c0000000-0000-4000-8000-000000000001', operatorUserId: oaMeetingUserId(1),
        reason: '业务方临时改期，先取消本场。', occurredAt: new Date(oaMeetingNow - 3 * 864e5).toISOString() },
    { id: 'oa-mtg-act-2', meetingId: 'oa-mtg-5', commandId: 'c0000000-0000-4000-8000-000000000002', operatorUserId: oaMeetingUserId(999),
        reason: '专项已结束，操作人账号后续被注销删除。', occurredAt: new Date(oaMeetingNow - 8 * 864e5).toISOString() }
];

// 会议室只取 name（Core 的投影不带 location），且同样不过滤 enabled；已删除会议室给 null。
const oaMeetingRoomName = (id) => {
    const room = id ? oaRooms.find((r) => r.id === id) : null;

    return room ? room.name : null;
};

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
// delete 拦六张表引用（班导师/教学班/课次/监考/请假审批/账号绑定），除账号绑定已改成真查 065 表外其余用 inUse 标志代；无 not-found 早退。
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
        // 申请人姓名整串空白 ⇒ 退登录名 user005
        createdBy: academicChangeUser(5), createdAt: new Date(schoolNow - 30 * 36e5).toISOString(),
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
        reviewCommandId: 'c0000000-0000-4000-8000-000000000002', reviewedBy: academicChangeUser(999),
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
    // Core `FillNamesAsync`（Service:45-77）把 CreatedBy 与 ReviewedBy 合成一次批量 LeftJoin，两列同口径
    createdName: userNameOf(x.createdBy),
    createdAt: x.createdAt, reviewedBy: x.reviewedBy,
    reviewedName: x.reviewedBy ? userNameOf(x.reviewedBy) : null,
    reviewedAt: x.reviewedAt, reviewComment: x.reviewComment });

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
        hasSchedule: true, hasEnrollment: true,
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
// sch-enr-5 是本轮成绩页补的夹具：tc-3 有在读学生但没有成绩行，够到 grades/save 的"新增"分支
// （新增行的 schoolId/termId 由教学班带出，入参里根本没有这两列）。sch-tc-3 的 hasEnrollment 同步改成 true。
const schoolEnrollments = [
    { id: 'sch-enr-1', teachingClassId: 'sch-tc-1', studentId: 'sch-stu-1', status: 'ACTIVE',
        enrolledAt: new Date(schoolNow - 5 * 864e5).toISOString(), droppedAt: null },
    { id: 'sch-enr-2', teachingClassId: 'sch-tc-1', studentId: 'sch-stu-2', status: 'ACTIVE',
        enrolledAt: new Date(schoolNow - 3 * 864e5).toISOString(), droppedAt: null },
    { id: 'sch-enr-3', teachingClassId: 'sch-tc-2', studentId: 'sch-stu-3', status: 'DROPPED',
        enrolledAt: new Date(schoolNow - 20 * 864e5).toISOString(),
        droppedAt: new Date(schoolNow - 10 * 864e5).toISOString() },
    { id: 'sch-enr-4', teachingClassId: 'sch-tc-5', studentId: 'sch-stu-4', status: 'ACTIVE',
        enrolledAt: new Date(schoolNow - 8 * 864e5).toISOString(), droppedAt: null },
    { id: 'sch-enr-5', teachingClassId: 'sch-tc-3', studentId: 'sch-stu-1', status: 'ACTIVE',
        enrolledAt: new Date(schoolNow - 2 * 864e5).toISOString(), droppedAt: null },
    // 学生1 再挂一门教学班：让"缺勤 3 次 + 不及格 2 门"落在同一个学生身上，两个原因同框
    { id: 'sch-enr-6', teachingClassId: 'sch-tc-2', studentId: 'sch-stu-1', status: 'ACTIVE',
        enrolledAt: new Date(schoolNow - 5 * 864e5).toISOString(), droppedAt: null }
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
// Core 20261003-171500 §2 修复后，generate 与 save 共用 GetSessionConflictMessage：教师/教室/教学班三段冲突
// 只在同学期内按日期取日桶判定（含手工课次、本批次已生成候选），CANCELLED 不占资源，冲突候选直接跳过不报错，
// 因此"生成成功数量"会小于周次跨度数。课表遍历顺序 TeachingClassId → DayOfWeek → StartSection → Id。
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
        createdAt: new Date(schoolNow - 1 * 864e5).toISOString() },
    // 三条 sch-1 本课期的补充：ses-6 给"已完成课次"与今日课次两个计数（Core 按 Status == "COMPLETED" 计已完成，
    // SchoolDashboardAdminService.cs:162），ses-7/ses-8 供缺勤累计到默认阈值 3 次。
    { id: 'sch-ses-6', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-1', scheduleId: null,
        sessionDate: new Date().toISOString().slice(0, 10), teacherId: 'sch-tch-1', classroomId: 'sch-crm-1',
        startSection: 1, endSection: 2, status: 'COMPLETED', sourceType: 'MANUAL', topic: '补录已完成课次',
        createdAt: new Date(schoolNow - 6 * 864e5).toISOString() },
    { id: 'sch-ses-7', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-1', scheduleId: null,
        sessionDate: '2025-09-15', teacherId: 'sch-tch-1', classroomId: 'sch-crm-1', startSection: 3, endSection: 4,
        status: 'SCHEDULED', sourceType: 'MANUAL', topic: null,
        createdAt: new Date(schoolNow - 5 * 864e5).toISOString() },
    { id: 'sch-ses-8', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-2', scheduleId: null,
        sessionDate: new Date().toISOString().slice(0, 10), teacherId: 'sch-tch-2', classroomId: 'sch-crm-3',
        startSection: 5, endSection: 6, status: 'SCHEDULED', sourceType: 'MANUAL', topic: null,
        createdAt: new Date(schoolNow - 4 * 864e5).toISOString() }
];
const sessionDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, termId: x.termId, teachingClassId: x.teachingClassId,
    scheduleId: x.scheduleId, sessionDate: x.sessionDate, teacherId: x.teacherId, classroomId: x.classroomId,
    startSection: x.startSection, endSection: x.endSection, status: x.status, sourceType: x.sourceType,
    topic: x.topic });

// 考勤（SchoolTeachingOperationAdminService.attendance 段）。SchoolAttendanceQuery 继承 SchoolAdminQuery：
// 只有 sessionId? + studentId? + status?，**表不带学校与学期过滤**（基类 keyword/enabled 服务端同样不用）；排序 RecordedAt desc。
// save 入参没有 Id，按（课次, 学生）覆盖写入且不留流水。已有记录的更正与撤销走 correct / revoke，撤销会删当前行并保留流水。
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
        recordedAt: new Date(schoolNow - 1 * 864e5).toISOString(), updatedAt: null },
    // 学生1 三门不同教学班各缺勤一次，累计到默认阈值 3；学生2 只缺勤一次，用来验阈值调到 1 时名单会多一行。
    { id: 'sch-atd-5', schoolId: 'sch-1', sessionId: 'sch-ses-4', studentId: 'sch-stu-1', status: 'ABSENT',
        remark: null, recordedByTeacherId: 'sch-tch-1',
        recordedAt: new Date(schoolNow - 2 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-atd-6', schoolId: 'sch-1', sessionId: 'sch-ses-7', studentId: 'sch-stu-1', status: 'ABSENT',
        remark: null, recordedByTeacherId: 'sch-tch-1',
        recordedAt: new Date(schoolNow - 1 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-atd-7', schoolId: 'sch-1', sessionId: 'sch-ses-8', studentId: 'sch-stu-1', status: 'ABSENT',
        remark: null, recordedByTeacherId: 'sch-tch-2',
        recordedAt: new Date(schoolNow - 4 * 36e5).toISOString(), updatedAt: null },
    { id: 'sch-atd-8', schoolId: 'sch-1', sessionId: 'sch-ses-6', studentId: 'sch-stu-2', status: 'ABSENT',
        remark: null, recordedByTeacherId: 'sch-tch-1',
        recordedAt: new Date(schoolNow - 36e5).toISOString(), updatedAt: null }
];
const attendanceDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, sessionId: x.sessionId, studentId: x.studentId,
    status: x.status, remark: x.remark, recordedByTeacherId: x.recordedByTeacherId, recordedAt: x.recordedAt });
const schoolAttendanceChangeLogs = [];
const attendanceChangeDtoOf = (row) => {
    const student = schoolStudents.find((x) => x.id === row.studentId);
    const teacher = schoolTeachers.find((x) => x.id === row.changedByTeacherId);
    return {
        id: row.id, sessionId: row.sessionId, studentId: row.studentId,
        studentNo: student ? student.studentNo : '', studentName: student ? student.name : '',
        action: row.action, oldStatus: row.oldStatus, newStatus: row.newStatus,
        oldRemark: row.oldRemark, newRemark: row.newRemark, reason: row.reason,
        changedByTeacherId: row.changedByTeacherId, changedByTeacherName: teacher ? teacher.name : '',
        changedAt: row.changedAt
    };
};

// 考试（SchoolTeachingOperationAdminService.exams 段）。SchoolExamQuery 继承 SchoolScopedAdminQuery，但
// GetExamsAsync 只用 schoolId/termId/teachingClassId/examType/status，**基类 keyword 与 enabled 服务端完全不用**；
// 排序 StartTime desc。save 带可空 Id（有编辑），控制器**没有删除考试的端点**，也没有考试详情的单条 GET。
// 服务顺序：结束时间必须晚于开始 → 教学班（同校同学期，首行不 EnsureSchool）→ 教室（可空，有值才判同校）→
// 监考教师（可空，有值才判同校）→ not-found「考试不存在。」→ 名称 Require → ExamType/Status Normalize（空白撞「值不能为空。」）。
// MaxScore 是 [Range(1, 1000)] decimal；ExamType/Status 源码里没有值域白名单（064:79 只有 DDL 默认 'DRAFT'），
// 与 attendance 的五项白名单不同，所以桩与页面都按自由文本处理。
// sch-exm-2 的两个可空外键留 null；sch-exm-3 满分 150 用来验「成绩不能超过考试满分。」按行上的 MaxScore 而不是 100；
// sch-exm-4 在 sch-2，用来验学校隔离。成绩只有 upsert 端点、没有查询端点，所以已录分数无法回显。
const schoolExams = [
    { id: 'sch-exm-1', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-1', name: '高等数学期末考试',
        examType: 'FINAL', startTime: '2026-01-05T01:30:00.000Z', endTime: '2026-01-05T04:00:00.000Z',
        classroomId: 'sch-crm-1', invigilatorTeacherId: 'sch-tch-1', maxScore: 100, status: 'DRAFT',
        createdAt: new Date(schoolNow - 2 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-exm-2', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-1', name: '高等数学期中测验',
        examType: 'MIDTERM', startTime: '2025-11-10T02:00:00.000Z', endTime: '2025-11-10T03:30:00.000Z',
        classroomId: null, invigilatorTeacherId: null, maxScore: 100, status: 'PUBLISHED',
        createdAt: new Date(schoolNow - 20 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 8 * 864e5).toISOString() },
    { id: 'sch-exm-3', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-3', name: '大学英语补考',
        examType: 'MAKEUP', startTime: '2026-01-12T01:00:00.000Z', endTime: '2026-01-12T03:00:00.000Z',
        classroomId: 'sch-crm-3', invigilatorTeacherId: 'sch-tch-2', maxScore: 150, status: 'DRAFT',
        createdAt: new Date(schoolNow - 1 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-exm-4', schoolId: 'sch-2', termId: 'sch-trm-4', teachingClassId: 'sch-tc-5', name: '线性代数期末考试',
        examType: 'FINAL', startTime: '2026-01-08T02:00:00.000Z', endTime: '2026-01-08T04:30:00.000Z',
        classroomId: 'sch-crm-4', invigilatorTeacherId: 'sch-tch-4', maxScore: 100, status: 'DRAFT',
        createdAt: new Date(schoolNow - 3 * 864e5).toISOString(), updatedAt: null }
];
const examDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, termId: x.termId, teachingClassId: x.teachingClassId,
    name: x.name, examType: x.examType, startTime: x.startTime, endTime: x.endTime, classroomId: x.classroomId,
    invigilatorTeacherId: x.invigilatorTeacherId, maxScore: x.maxScore, status: x.status });
// SchoolExamScoreDto 只有 5 列、**没有 id 也没有考试 id**，未录分时 score/remark 交 null
const examScoreDtoOf = (student, score) => ({ studentId: student.id, studentNo: student.studentNo,
    studentName: student.name, score: score ? score.score : null, remark: score ? score.remark : null });

// 考试成绩（SaveExamScoreAsync）：入参没有 Id，按（考试, 学生）upsert，表有 uk_school_exam_score 唯一约束。
// 顺序：考试存在 → 分数 > 该行 MaxScore → 学生须在该考试的教学班 ACTIVE 在选。
// 读取端点是 GET exams/{examId}/scores（Core 22:30 恢复）：**返回非分页数组**，
// 名单 = 该考试教学班 ACTIVE 在选 InnerJoin 学生、按 StudentNo 升序，未录分的行 score/remark 为 null；
// 仍然**没有成绩删除端点**，录错只能再 upsert 覆盖或留备注。
const schoolExamScores = [
    { id: 'sch-scr-1', examId: 'sch-exm-2', studentId: 'sch-stu-1', score: 86.5, remark: '期中缺考补录',
        createdAt: new Date(schoolNow - 9 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 8 * 864e5).toISOString() },
    { id: 'sch-scr-2', examId: 'sch-exm-2', studentId: 'sch-stu-2', score: 71, remark: null,
        createdAt: new Date(schoolNow - 9 * 864e5).toISOString(), updatedAt: null }
];

// 学生请假（SchoolTeachingOperationAdminService.leaves 段）。SchoolLeaveQuery 是 schoolScoped，
// 但 GetLeavesAsync 只用 schoolId? + studentId? + status?（**没有学期也没有教学班**，基类 keyword/enabled 同样不用）；
// 排序 AppliedAt desc；投影 10 列，实体上的 created_at/updated_at 都不下发。
// 五个端点：GET leaves、POST leaves（集合根创建，管理端可替学生申报）、POST leaves/{id}/review、
// GET leaves/{id}/approvals（审批留痕分页）、POST leaves/{id}/cancel（PENDING → CANCELLED）。
// 还是**没有删除、没有编辑、没有重新审核**：status 一旦离开 PENDING 就永久定局（「当前请假申请已处理。」），
// 作废也只吃 PENDING，批准过的单不能退回待审批、批准时联动过的考勤不回滚（Core 22:30 列为未处理）。
// create 顺序：结束早于开始 → 学生存在且同校 → 该生同一区间已有 PENDING 申请（重叠判定用闭区间）→
// LeaveType Normalize / Reason Require（两个都在插入对象初始化器里，所以排在三条服务校验之后；
// 且 LeaveType 在前，两者都纯空白时报「值不能为空。」而不是原因那条）。
// ReviewSchoolLeaveInput 只有 Comment 带特性（[StringLength(500)]）：**Approved 缺失绑 false 等于驳回**，
// 驳回也不要求填意见；审批教师只判"存在且属于该单学校"，不查启用。
// 批准后的考勤联动（sch-lv-1 专门用来够到这三条）：按该生 ACTIVE 选课班 + 区间内未取消课次找课次，
// 没有考勤行的新增 LEAVE，已有考勤行的**整行状态覆盖成 LEAVE**并写固定备注，但不动 recordedByTeacherId 与 recordedAt。
// approvals 入参只有 PageRequest（**没有 schoolId 也没有 keyword**），[Range] 先跑再进服务：
// 越界 400 排在「请假申请不存在。」前面；投影 8 列，ReviewerTeacherName 取 InnerJoin 的教师行而不是前端本地映射，
// 排序 ActedAt desc。StepNo 恒为 1（一张单只能审一次），所以现实中一个 id 最多一条留痕。
// cancel 是条件更新（WHERE id AND status='PENDING'）：命中直接 200 空 body，不读请求体；
// 未命中才按"行在不在"分成「请假申请不存在。」与「只有待审批请假可以作废。」，
// 作废不写 school_leave_approval，也不回滚任何东西 → 已作废的单没有审批历史可看。
const schoolLeaveRequests = [
    { id: 'sch-lv-1', schoolId: 'sch-1', studentId: 'sch-stu-1', leaveType: 'SICK', startDate: '2025-09-01',
        endDate: '2025-09-08', reason: '发烧就医，附诊断', status: 'PENDING',
        appliedAt: new Date(schoolNow - 1 * 864e5).toISOString(), reviewedAt: null,
        createdAt: new Date(schoolNow - 1 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-lv-2', schoolId: 'sch-1', studentId: 'sch-stu-2', leaveType: 'PERSONAL', startDate: '2025-09-20',
        endDate: '2025-09-20', reason: '家中有事', status: 'APPROVED',
        appliedAt: new Date(schoolNow - 12 * 864e5).toISOString(),
        reviewedAt: new Date(schoolNow - 11 * 864e5).toISOString(),
        createdAt: new Date(schoolNow - 12 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 11 * 864e5).toISOString() },
    { id: 'sch-lv-3', schoolId: 'sch-2', studentId: 'sch-stu-4', leaveType: 'OTHER', startDate: '2025-10-10',
        endDate: '2025-10-11', reason: '证件办理', status: 'REJECTED',
        appliedAt: new Date(schoolNow - 6 * 864e5).toISOString(),
        reviewedAt: new Date(schoolNow - 5 * 864e5).toISOString(),
        createdAt: new Date(schoolNow - 6 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 5 * 864e5).toISOString() },
    // 已作废：Core 里它是 PENDING 直接翻过去的，既没有审批留痕也没有考勤联动
    { id: 'sch-lv-4', schoolId: 'sch-1', studentId: 'sch-stu-3', leaveType: 'PERSONAL', startDate: '2025-10-20',
        endDate: '2025-10-20', reason: '家里临时有事，自己撤了', status: 'CANCELLED',
        appliedAt: new Date(schoolNow - 3 * 864e5).toISOString(), reviewedAt: null,
        createdAt: new Date(schoolNow - 3 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 2 * 864e5).toISOString() }
];
// 审批留痕：StepNo 固定 1（一张单只能审一次）。lva-2 的审批人 sch-tch-4 已离职且停用，
// InnerJoin 只按主键配对、不看 enabled，所以这条留痕照样查得出来。
const schoolLeaveApprovals = [
    { id: 'sch-lva-1', leaveRequestId: 'sch-lv-2', stepNo: 1, reviewerTeacherId: 'sch-tch-1', decision: 'APPROVED',
        comment: null, actedAt: new Date(schoolNow - 11 * 864e5).toISOString() },
    { id: 'sch-lva-2', leaveRequestId: 'sch-lv-3', stepNo: 1, reviewerTeacherId: 'sch-tch-4', decision: 'REJECTED',
        comment: '缺少证明材料', actedAt: new Date(schoolNow - 5 * 864e5).toISOString() }
];
const leaveDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, studentId: x.studentId, leaveType: x.leaveType,
    startDate: x.startDate, endDate: x.endDate, reason: x.reason, status: x.status, appliedAt: x.appliedAt,
    reviewedAt: x.reviewedAt });
// ReviewerTeacherName 由调用方把配上的教师行传进来（InnerJoin 已经在调用处筛掉了孤儿留痕）
const leaveApprovalDtoOf = (x, reviewer) => ({ id: x.id, leaveRequestId: x.leaveRequestId, stepNo: x.stepNo,
    reviewerTeacherId: x.reviewerTeacherId, reviewerTeacherName: reviewer.name, decision: x.decision,
    comment: x.comment, actedAt: x.actedAt });

// 学生奖惩（080_school_award_discipline.sql + seed/041）。查询继承的是 **PageRequest**（不是 SchoolScopedAdminQuery）：
// SchoolId 非空且服务首行 RequireSchool ⇒ 与学籍异动页同属"必须先选学校"的列表；条件只有 studentId?/recordType?/status?/keyword?，
// keyword 真用（Title 或 Code 的 Contains，trim 后空串不过滤），基类 enabled 那套根本没有。
// 排序 **CreatedAt desc, Id desc**；投影 16 列，带学号姓名（InnerJoin 学生且**要求 record.SchoolId == student.SchoolId**，
// 跨校脏行不会出现），也带 Revision/CreatedBy/PublishedAt/RevokedAt —— 与 teaching-operation 各页相反，UpdatedAt 反而不下发。
// 值域三处都写在 DDL CHECK 里：record_type(AWARD/DISCIPLINE)、status(DRAFT/PUBLISHED/REVOKED/CANCELLED)、
// action_type(CREATE/EDIT/PUBLISH/REVOKE/CANCEL) ⇒ 页面出封闭下拉有据。
// 🔴 编号 code 没有唯一约束，服务端也不查重 —— 同校同编号可以重复录入，页面别自作聪明拦。
// 🔴 DDL 还有两条状态与时间的一致性约束：PUBLISHED/REVOKED ⟺ published_at 非空、REVOKED ⟺ revoked_at 非空，
//    所以 CANCELLED 的行必须既没发布也没撤销；动作行则 revision = expected_revision + 1、命令类动作必带 command_id、
//    REVOKE/CANCEL 必带非空原因，且 uk(record_id, revision) ⇒ 历史是一条线性链、不会分叉。
// 五张种子把四个状态与两个类型都铺开：awd-1 草稿（编辑过一次）、awd-2 已发布（创建+编辑+发布，rev2）、
// awd-3 已撤销（rev2，带两条命令）、awd-4 已取消（rev1）、awd-5 已发布但学生已退学（join 不看学籍状态与启用）。
// 主表 createdName（Core `20261013-221000` 下发）的两条边界落在 sch-1 可见行上：awd-3 录入人姓名整串空白 ⇒ user005，
// awd-5 录入人账号已删除 ⇒ null（页面显示 —）。学籍异动同理：sch-chg-2 申请人退登录名，sch-chg-4 审核人账号已删除。
const schoolAwardDisciplines = [
    { id: 'sch-awd-1', schoolId: 'sch-1', studentId: 'sch-stu-1', recordType: 'AWARD', code: 'AW-2025-001',
        title: '校级三好学生', reason: '2025 学年综合测评第一', effectiveDate: '2025-09-10', status: 'DRAFT',
        revision: 1, createdBy: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 5 * 864e5).toISOString(),
        updatedBy: '00000000-0000-0000-0000-000000000001',
        updatedAt: new Date(schoolNow - 4 * 864e5).toISOString(), publishedAt: null, revokedAt: null },
    { id: 'sch-awd-2', schoolId: 'sch-1', studentId: 'sch-stu-2', recordType: 'DISCIPLINE', code: 'DC-2025-007',
        title: '期中考试作弊', reason: '监考教师当场记录，该科试卷作废', effectiveDate: '2025-11-02',
        status: 'PUBLISHED', revision: 2,
        createdBy: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 20 * 864e5).toISOString(),
        updatedBy: '00000000-0000-0000-0000-000000000002',
        updatedAt: new Date(schoolNow - 18 * 864e5).toISOString(),
        publishedAt: new Date(schoolNow - 18 * 864e5).toISOString(), revokedAt: null },
    { id: 'sch-awd-3', schoolId: 'sch-1', studentId: 'sch-stu-1', recordType: 'DISCIPLINE', code: 'DC-2025-011',
        title: '晚归两次', reason: '宿舍管理员登记', effectiveDate: '2025-12-01', status: 'REVOKED', revision: 2,
        // 录入人姓名整串空白 ⇒ Core 退登录名，页面应显示 user005
        createdBy: '00000000-0000-0000-0000-000000000005',
        createdAt: new Date(schoolNow - 30 * 864e5).toISOString(),
        updatedBy: '00000000-0000-0000-0000-000000000001',
        updatedAt: new Date(schoolNow - 10 * 864e5).toISOString(),
        publishedAt: new Date(schoolNow - 25 * 864e5).toISOString(),
        revokedAt: new Date(schoolNow - 10 * 864e5).toISOString() },
    { id: 'sch-awd-4', schoolId: 'sch-2', studentId: 'sch-stu-4', recordType: 'AWARD', code: 'AW-2025-003',
        title: '技能竞赛二等奖', reason: '市级选拔赛', effectiveDate: '2025-10-15', status: 'CANCELLED', revision: 1,
        createdBy: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 15 * 864e5).toISOString(),
        updatedBy: '00000000-0000-0000-0000-000000000001',
        updatedAt: new Date(schoolNow - 12 * 864e5).toISOString(), publishedAt: null, revokedAt: null },
    { id: 'sch-awd-5', schoolId: 'sch-1', studentId: 'sch-stu-5', recordType: 'AWARD', code: 'AW-2025-009',
        title: '优秀志愿者', reason: '社区服务 40 小时', effectiveDate: '2026-01-05', status: 'PUBLISHED', revision: 1,
        // 录入人账号已删除 ⇒ Core 给 null，页面显示 —
        createdBy: '00000000-0000-0000-0000-000000000999',
        createdAt: new Date(schoolNow - 8 * 864e5).toISOString(),
        updatedBy: '00000000-0000-0000-0000-000000000002',
        updatedAt: new Date(schoolNow - 6 * 864e5).toISOString(),
        publishedAt: new Date(schoolNow - 6 * 864e5).toISOString(), revokedAt: null }
];
// 操作留痕：CREATE 的 expected_revision 固定 -1、command_id 为空；EDIT 由更新分支补写；三个命令各带自己的 command_id。
// 每张单的 revision 链必须与主表当前 revision 对齐（awd-1 到 1、awd-2 到 2、awd-3 到 2、awd-4 到 1、awd-5 到 1）。
// 操作人两条边界：sch-awa-5 的账号姓名整串空白 ⇒ 退登录名 user005；sch-awa-8 的账号已删除 ⇒ 服务端给 null、页面显示 —。
const schoolAwardDisciplineActions = [
    { id: 'sch-awa-1', schoolId: 'sch-1', recordId: 'sch-awd-1', actionType: 'CREATE', commandId: null,
        expectedRevision: -1, revision: 0, status: 'DRAFT', reason: null, operatorId: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 5 * 864e5).toISOString() },
    { id: 'sch-awa-2', schoolId: 'sch-1', recordId: 'sch-awd-1', actionType: 'EDIT', commandId: null,
        expectedRevision: 0, revision: 1, status: 'DRAFT', reason: null, operatorId: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 4 * 864e5).toISOString() },
    { id: 'sch-awa-3', schoolId: 'sch-1', recordId: 'sch-awd-2', actionType: 'CREATE', commandId: null,
        expectedRevision: -1, revision: 0, status: 'DRAFT', reason: null, operatorId: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 20 * 864e5).toISOString() },
    { id: 'sch-awa-4', schoolId: 'sch-1', recordId: 'sch-awd-2', actionType: 'EDIT', commandId: null,
        expectedRevision: 0, revision: 1, status: 'DRAFT', reason: null, operatorId: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 19 * 864e5).toISOString() },
    { id: 'sch-awa-5', schoolId: 'sch-1', recordId: 'sch-awd-2', actionType: 'PUBLISH', commandId: 'sch-cmd-2a',
        expectedRevision: 1, revision: 2, status: 'PUBLISHED', reason: '教务会议批准',
        operatorId: '00000000-0000-0000-0000-000000000005',
        createdAt: new Date(schoolNow - 18 * 864e5).toISOString() },
    { id: 'sch-awa-6', schoolId: 'sch-1', recordId: 'sch-awd-3', actionType: 'CREATE', commandId: null,
        expectedRevision: -1, revision: 0, status: 'DRAFT', reason: null, operatorId: '00000000-0000-0000-0000-000000000002',
        createdAt: new Date(schoolNow - 30 * 864e5).toISOString() },
    { id: 'sch-awa-7', schoolId: 'sch-1', recordId: 'sch-awd-3', actionType: 'PUBLISH', commandId: 'sch-cmd-3a',
        expectedRevision: 0, revision: 1, status: 'PUBLISHED', reason: null,
        operatorId: '00000000-0000-0000-0000-000000000002',
        createdAt: new Date(schoolNow - 25 * 864e5).toISOString() },
    { id: 'sch-awa-8', schoolId: 'sch-1', recordId: 'sch-awd-3', actionType: 'REVOKE', commandId: 'sch-cmd-3b',
        expectedRevision: 1, revision: 2, status: 'REVOKED', reason: '复核发现登记时间有误，撤销后重登',
        operatorId: '00000000-0000-0000-0000-000000000999',
        createdAt: new Date(schoolNow - 10 * 864e5).toISOString() },
    { id: 'sch-awa-9', schoolId: 'sch-2', recordId: 'sch-awd-4', actionType: 'CREATE', commandId: null,
        expectedRevision: -1, revision: 0, status: 'DRAFT', reason: null, operatorId: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 15 * 864e5).toISOString() },
    { id: 'sch-awa-10', schoolId: 'sch-2', recordId: 'sch-awd-4', actionType: 'CANCEL', commandId: 'sch-cmd-4',
        expectedRevision: 0, revision: 1, status: 'CANCELLED', reason: '学生本人申请撤回',
        operatorId: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 12 * 864e5).toISOString() },
    { id: 'sch-awa-11', schoolId: 'sch-1', recordId: 'sch-awd-5', actionType: 'CREATE', commandId: null,
        expectedRevision: -1, revision: 0, status: 'DRAFT', reason: null, operatorId: '00000000-0000-0000-0000-000000000002',
        createdAt: new Date(schoolNow - 8 * 864e5).toISOString() },
    { id: 'sch-awa-12', schoolId: 'sch-1', recordId: 'sch-awd-5', actionType: 'PUBLISH', commandId: 'sch-cmd-5',
        expectedRevision: 0, revision: 1, status: 'PUBLISHED', reason: null,
        operatorId: '00000000-0000-0000-0000-000000000002',
        createdAt: new Date(schoolNow - 6 * 864e5).toISOString() }
];
// 快照：Core 用 JsonSerializer.Serialize(new { record.StudentId, ... }) 且不传 options，
// 所以落库的是 **PascalCase** 键名；前端不当结构化数据用，原样显示。
const awardSnapshotOf = (x) => JSON.stringify({StudentId: x.studentId, RecordType: x.recordType, Code: x.code,
    Title: x.title, Reason: x.reason, EffectiveDate: x.effectiveDate});

const awardActionDtoOf = (x) => ({ id: x.id, actionType: x.actionType, commandId: x.commandId,
    expectedRevision: x.expectedRevision, revision: x.revision, status: x.status, reason: x.reason,
    snapshot: x.snapshot, operatorId: x.operatorId, operatorName: userNameOf(x.operatorId), createdAt: x.createdAt });
// 学生两列由 InnerJoin 带出，跨校脏行在上游就被 join 条件挡掉
const awardDisciplineDtoOf = (x, student) => ({ id: x.id, schoolId: x.schoolId, studentId: x.studentId,
    studentNo: student.studentNo, studentName: student.name, recordType: x.recordType, code: x.code,
    title: x.title, reason: x.reason, effectiveDate: x.effectiveDate, status: x.status, revision: x.revision,
    // Core `PopulateCreatedNamesAsync`（Service:225-238）：列表与单据都填，同一口径（走 userNameOf）
    createdBy: x.createdBy, createdName: userNameOf(x.createdBy), createdAt: x.createdAt,
    publishedAt: x.publishedAt, revokedAt: x.revokedAt });

// 种子快照按"当时即现在"补：这几张单的 EDIT 之后没再改过那五个字段，两者相等；
// 写入分支是逐条落快照的，不依赖这里的推导。
schoolAwardDisciplineActions.forEach((x) => {
    if (!x.snapshot) {
        x.snapshot = awardSnapshotOf(schoolAwardDisciplines.find((r) => r.id === x.recordId));
    }
});

// 三个命令共用 TransitionAsync：Core 就是同一个私有方法，参数只有 actionType 与起止状态。
// 顺序固定：RequireSchool → 命令合法性（commandId 空 / expectedRevision 负 / reason 超长）→
// 撤销与取消必填原因 → 先按 commandId 找历史判重放 → 条件更新（状态 + 版本）→ 未命中再找一次历史 →
// 还没有就报"记录不存在、状态不允许或版本冲突"。重放要求同人同动作同版本同意见，否则报另一条。
function awardTransition(res, entry, recordId, body, actionType, fromStatus, toStatus) {
    const schoolId = body.schoolId || '';
    const reason = body.reason === undefined || body.reason === null || String(body.reason).trim() === ''
        ? null : String(body.reason).trim();

    if (!schoolId) return failBiz(res, '学校ID不能为空。');
    if (!body.commandId || Number(body.expectedRevision) < 0 || (reason && reason.length > 1000)) {
        return failBiz(res, '命令ID、版本或处置原因不合法。');
    }
    if (actionType !== 'PUBLISH' && reason === null) return failBiz(res, '撤销或取消必须填写原因。');

    const priorOf = () => schoolAwardDisciplineActions.find((x) => x.schoolId === schoolId &&
        x.recordId === recordId && x.commandId === body.commandId);
    const replay = (prior) => {
        if (prior.operatorId !== entry.userId || prior.actionType !== actionType ||
            prior.expectedRevision !== Number(body.expectedRevision) || prior.reason !== reason) {
            return failBiz(res, '命令ID已用于其他操作或不同参数。');
        }
        return send(res, 200, {id: prior.recordId, revision: prior.revision, status: prior.status, replayed: true});
    };
    const prior = priorOf();

    if (prior) return replay(prior);

    const record = schoolAwardDisciplines.find((x) => x.id === recordId && x.schoolId === schoolId &&
        x.status === fromStatus && x.revision === Number(body.expectedRevision));
    if (!record) {
        const raced = priorOf();
        return raced ? replay(raced) : failBiz(res, '记录不存在、状态不允许或版本冲突，请刷新后重试。');
    }
    const now = new Date().toISOString();

    record.status = toStatus;
    record.revision += 1;
    record.updatedBy = entry.userId;
    record.updatedAt = now;
    if (actionType === 'PUBLISH') record.publishedAt = now;
    if (actionType === 'REVOKE') record.revokedAt = now;
    schoolAwardDisciplineActions.push({ id: guid(), schoolId, recordId, actionType, commandId: body.commandId,
        expectedRevision: Number(body.expectedRevision), revision: record.revision, status: record.status,
        reason, snapshot: awardSnapshotOf(record), operatorId: entry.userId, createdAt: now });
    return send(res, 200, {id: record.id, revision: record.revision, status: record.status, replayed: false});
}

// 学生资助（SchoolAidAdminController + SchoolAidAdminService，route api/v1/admin/school/aid）。
// 一张页两套对象：项目 DRAFT→OPEN→CLOSED；申请 PENDING→APPROVED/REJECTED，CANCELLED 只由学生端产生、管理端只读。
// 与奖惩同形：项目编辑与申请审定都吃 commandId + expectedRevision，全程不物理删除。
// 🔴 三条与奖惩不同、只能从源码读出来的口径：
// 1) 留痕端点返回 **List 而不是 PageResult**（Controller:37/45，Service:214/226），没有分页壳，页面不能用分页条，store 直接读 data 数组。
// 2) 留痕排序是 **Revision 升序**（Service:219/230 `OrderBy(x => x.Revision)`），奖惩是 desc ⇒ 最早一条在最上面。
// 3) **项目留痕的 Select 不带 AwardedAmount**（:230-235）
//    ⇒ 项目动作里这一列恒为 0，不是"发过钱"；只有申请留痕带金额（:219-223）。
//    操作人姓名已由 Core 批量下发（SchoolAidDtos.cs:110 `OperatorName`、SchoolAidAdminService.cs:243-253 单次
//    LeftJoin 取名；姓名整串空白退 login_name、用户已删除给 null、不按 state 过滤），前端不再走本地名单。
// 值域：两个金额都要求 **> 0 且最多两位小数**（Money，:270），0 不是合法预算；TotalBudget < AmountPerPerson 撞同一条聚合消息（:57）；
//      Quota >= 1、StartsAt < EndsAt、三个文本 trim 后非空且不超长，全部收在一条 403 文案里（:52-58）。
// 发布额外两条：EndsAt <= now 或学校停用 ⇒ 拒（:125）；关闭额外一条：仍有 PENDING 申请 ⇒ 拒（:127），且关闭必须给原因（CommandReason required=close，:108）。
// APPROVE 前置：学生在读且启用 + 学校启用（:185-188），再由一条条件更新同时卡名额与预算（:190-194 `AwardedCount < Quota` 且 `+amount <= TotalBudget`）。
// 项目列表 InnerJoin 学期是 `Id 且 SchoolId`（:245-246），**不过滤学期启用** ⇒ 停用学期的项目照常出现在列表里，但保存会被 :66 拒。
// 申请列表 InnerJoin 学生与项目都带同校条件（:257-259）⇒ 删学生或删项目都会让这张单从列表和详情一起消失，不是"显示为空"。
const schoolAidPrograms = [
    { id: 'sch-aid-1', schoolId: 'sch-1', termId: 'sch-trm-1', code: 'ZY-001', name: '国家助学金（一等）',
        description: '面向家庭经济困难且本学期无不及格课程的在校生，按学期评定发放；申请窗口内提交，系部初审后由学校终审。',
        quota: 10, awardedCount: 2, totalBudget: 50000, awardedAmount: 6000, amountPerPerson: 3000,
        startsAt: new Date(schoolNow - 10 * 864e5).toISOString(), endsAt: new Date(schoolNow + 40 * 864e5).toISOString(),
        status: 'OPEN', revision: 1, createdBy: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 12 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-aid-2', schoolId: 'sch-1', termId: 'sch-trm-1', code: 'ZY-002', name: '校内临时困难补助',
        description: '突发变故导致当月生活费用不足的在校生，单次申请、当月发放。',
        quota: 5, awardedCount: 0, totalBudget: 7500, awardedAmount: 0, amountPerPerson: 1500,
        startsAt: new Date(schoolNow + 2 * 864e5).toISOString(), endsAt: new Date(schoolNow + 60 * 864e5).toISOString(),
        status: 'DRAFT', revision: 0, createdBy: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 2 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-aid-3', schoolId: 'sch-1', termId: 'sch-trm-2', code: 'JZ-101', name: '学费减免（西部专项）',
        description: '按专项文件对符合条件的学生减免本学期学费，减免额直接冲抵应收，不发现金；本项已随学期结束关闭。',
        quota: 8, awardedCount: 3, totalBudget: 20000, awardedAmount: 7500, amountPerPerson: 2500,
        startsAt: new Date(schoolNow - 95 * 864e5).toISOString(), endsAt: new Date(schoolNow - 25 * 864e5).toISOString(),
        status: 'CLOSED', revision: 2, createdBy: '00000000-0000-0000-0000-000000000002',
        createdAt: new Date(schoolNow - 100 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 24 * 864e5).toISOString() },
    // 名额与预算都刚好用满：这张 OPEN 项目的待审申请一 APPROVE 必然撞「资助名额或预算不足。」（Service:190-194）
    { id: 'sch-aid-4', schoolId: 'sch-1', termId: 'sch-trm-1', code: 'JB-000', name: '急难补助（名额已满）',
        description: '只留 1 个名额、预算恰好等于人均金额，用来把名额与预算两条守卫同时压到边界上。',
        quota: 1, awardedCount: 1, totalBudget: 1000, awardedAmount: 1000, amountPerPerson: 1000,
        startsAt: new Date(schoolNow - 8 * 864e5).toISOString(), endsAt: new Date(schoolNow + 20 * 864e5).toISOString(),
        status: 'OPEN', revision: 1, createdBy: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 9 * 864e5).toISOString(), updatedAt: null },
    // 挂在**已停用学期**（sch-trm-5 enabled=false）上的草稿：列表照常出现（join 不过滤启用），保存必被 Service:66 拒
    { id: 'sch-aid-5', schoolId: 'sch-1', termId: 'sch-trm-5', code: 'ZS-900', name: '历史学期遗留项目',
        description: '学期已停用但项目仍是草稿，专门用来验证"停用学期的项目仍出现在列表里、却不能保存"这条不对称。',
        quota: 3, awardedCount: 0, totalBudget: 3000, awardedAmount: 0, amountPerPerson: 1000,
        startsAt: new Date(schoolNow - 200 * 864e5).toISOString(), endsAt: new Date(schoolNow + 5 * 864e5).toISOString(),
        status: 'DRAFT', revision: 0, createdBy: '00000000-0000-0000-0000-000000000002',
        createdAt: new Date(schoolNow - 210 * 864e5).toISOString(), updatedAt: null },
    // 学期行已被删（termId 指向不存在的学期）：Core 的 InnerJoin 会让这条项目从列表与候选里整行消失，
    // 详情端点同样查不到（ProgramQuery 带 join）。留在这里是为了让读取端保留这条已知危险的现场。
    { id: 'sch-aid-6', schoolId: 'sch-1', termId: 'sch-trm-gone', code: 'ZX-001', name: '学期已删除的孤儿项目',
        description: '列表读不到它，属于 Core 侧 InnerJoin 的既有行为，不是桩的过滤。',
        quota: 2, awardedCount: 0, totalBudget: 2000, awardedAmount: 0, amountPerPerson: 1000,
        startsAt: new Date(schoolNow - 30 * 864e5).toISOString(), endsAt: new Date(schoolNow + 30 * 864e5).toISOString(),
        status: 'OPEN', revision: 1, createdBy: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 31 * 864e5).toISOString(), updatedAt: null },
    // sch-2 的开放项目：唯一一名学生是停用且非在读（sch-stu-4），用来压 APPROVE 的"学生不在读、已停用"分支
    { id: 'sch-aid-7', schoolId: 'sch-2', termId: 'sch-trm-4', code: 'LS-010', name: '生活费补助（舟山港校）',
        description: '该校只有一名已停用学生，本项目专门覆盖 APPROVE 前的在读与启用校验。',
        quota: 3, awardedCount: 0, totalBudget: 3000, awardedAmount: 0, amountPerPerson: 1000,
        startsAt: new Date(schoolNow - 5 * 864e5).toISOString(), endsAt: new Date(schoolNow + 25 * 864e5).toISOString(),
        status: 'OPEN', revision: 1, createdBy: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 6 * 864e5).toISOString(), updatedAt: null }
];
const schoolAidApplications = [
    { id: 'sch-aidp-1', schoolId: 'sch-1', programId: 'sch-aid-1', studentId: 'sch-stu-1',
        reason: '父亲工伤停工，本学期起家里只有母亲一人有收入，住宿与伙食费用需要补助。',
        status: 'PENDING', revision: 0, awardedAmount: 0,
        createdBy: '00000000-0000-0000-0000-000000000003', createdAt: new Date(schoolNow - 3 * 864e5).toISOString(),
        reviewedAt: null },
    { id: 'sch-aidp-2', schoolId: 'sch-1', programId: 'sch-aid-1', studentId: 'sch-stu-2',
        reason: '家在中远距离山区，通勤与住宿开销超出家里承受能力。',
        status: 'APPROVED', revision: 1, awardedAmount: 3000,
        createdBy: '00000000-0000-0000-0000-000000000003', createdAt: new Date(schoolNow - 6 * 864e5).toISOString(),
        reviewedAt: new Date(schoolNow - 1 * 864e5).toISOString() },
    { id: 'sch-aidp-3', schoolId: 'sch-1', programId: 'sch-aid-1', studentId: 'sch-stu-3',
        reason: '家里经营小卖部，现金流尚可。',
        status: 'REJECTED', revision: 1, awardedAmount: 0,
        createdBy: '00000000-0000-0000-0000-000000000003', createdAt: new Date(schoolNow - 7 * 864e5).toISOString(),
        reviewedAt: new Date(schoolNow - 2 * 864e5).toISOString() },
    // 学生自己在用户端撤回的单据：管理端没有"取消申请"这个动作，只能读（状态机里 CANCELLED 是终态）
    { id: 'sch-aidp-4', schoolId: 'sch-1', programId: 'sch-aid-3', studentId: 'sch-stu-1',
        reason: '已按专项文件提交减免申请，后因家里提前缴清学费而撤回。',
        status: 'CANCELLED', revision: 2, awardedAmount: 0,
        createdBy: '00000000-0000-0000-0000-000000000003', createdAt: new Date(schoolNow - 90 * 864e5).toISOString(),
        reviewedAt: null },
    // 挂在名额已满项目（sch-aid-4）上的待审申请：APPROVE 必失败；同时它也让该项目的 CLOSE 分支被"先处理完待审"挡住
    { id: 'sch-aidp-5', schoolId: 'sch-1', programId: 'sch-aid-4', studentId: 'sch-stu-3',
        reason: '本月生活费缺口，申请急难补助。',
        status: 'PENDING', revision: 0, awardedAmount: 0,
        createdBy: '00000000-0000-0000-0000-000000000003', createdAt: new Date(schoolNow - 1 * 864e5).toISOString(),
        reviewedAt: null },
    // 项目 sch-aid-3 已 CLOSED：这张待审单是 Core 允许的历史遗留（关闭只挡"还有 PENDING"，而重放与审定都要求项目 OPEN），
    // 审定它会得到「当前项目不能审核。」（Service:181）
    { id: 'sch-aidp-6', schoolId: 'sch-1', programId: 'sch-aid-3', studentId: 'sch-stu-2',
        reason: '补交材料后重新受理，但项目已经关闭。',
        status: 'PENDING', revision: 0, awardedAmount: 0,
        createdBy: '00000000-0000-0000-0000-000000000003', createdAt: new Date(schoolNow - 20 * 864e5).toISOString(),
        reviewedAt: null },
    { id: 'sch-aidp-7', schoolId: 'sch-2', programId: 'sch-aid-7', studentId: 'sch-stu-4',
        reason: '休学复学后家里无收入，申请生活费补助。',
        status: 'PENDING', revision: 0, awardedAmount: 0,
        createdBy: '00000000-0000-0000-0000-000000000004', createdAt: new Date(schoolNow - 2 * 864e5).toISOString(),
        reviewedAt: null },
    // 学生行已被删除：ApplicationQuery 的 InnerJoin 会让这张单在列表与详情里同时消失（同 sch-aid-6 的口径）
    { id: 'sch-aidp-8', schoolId: 'sch-1', programId: 'sch-aid-1', studentId: 'sch-stu-gone',
        reason: '退学后档案已删，只剩这条申请。',
        status: 'PENDING', revision: 0, awardedAmount: 0,
        createdBy: '00000000-0000-0000-0000-000000000003', createdAt: new Date(schoolNow - 40 * 864e5).toISOString(),
        reviewedAt: null }
];
// 项目留痕只有 PUBLISH/CLOSE 两类（Core 的 SaveProgramAsync 不写留痕，DRAFT 阶段没有历史行）
const schoolAidProgramActions = [
    { id: 'sch-aidpa-1', schoolId: 'sch-1', programId: 'sch-aid-1',
        commandId: 'c0000000-0000-4000-8000-000000000001', actionType: 'PUBLISH', expectedRevision: 0, revision: 1,
        status: 'OPEN', reason: null, operatorId: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 9 * 864e5).toISOString() },
    { id: 'sch-aidpa-2', schoolId: 'sch-1', programId: 'sch-aid-3',
        commandId: 'c0000000-0000-4000-8000-000000000002', actionType: 'PUBLISH', expectedRevision: 0, revision: 1,
        status: 'OPEN', reason: null, operatorId: '00000000-0000-0000-0000-000000000005',
        createdAt: new Date(schoolNow - 92 * 864e5).toISOString() },
    { id: 'sch-aidpa-3', schoolId: 'sch-1', programId: 'sch-aid-3',
        commandId: 'c0000000-0000-4000-8000-000000000003', actionType: 'CLOSE', expectedRevision: 1, revision: 2,
        status: 'CLOSED', reason: '学期结束，申请窗口关闭，未审完的申请已另行处理。',
        operatorId: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 24 * 864e5).toISOString() },
    { id: 'sch-aidpa-4', schoolId: 'sch-1', programId: 'sch-aid-4',
        commandId: 'c0000000-0000-4000-8000-000000000004', actionType: 'PUBLISH', expectedRevision: 0, revision: 1,
        status: 'OPEN', reason: null, operatorId: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 7 * 864e5).toISOString() },
    { id: 'sch-aidpa-5', schoolId: 'sch-2', programId: 'sch-aid-7',
        commandId: 'c0000000-0000-4000-8000-000000000005', actionType: 'PUBLISH', expectedRevision: 0, revision: 1,
        status: 'OPEN', reason: null, operatorId: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 4 * 864e5).toISOString() }
];
const schoolAidApplicationActions = [
    { id: 'sch-aidaa-1', schoolId: 'sch-1', applicationId: 'sch-aidp-2',
        commandId: 'c0000000-0000-4000-8000-000000000006', actionType: 'APPROVE', expectedRevision: 0, revision: 1,
        status: 'APPROVED', awardedAmount: 3000, reason: null, operatorId: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 1 * 864e5).toISOString() },
    { id: 'sch-aidaa-2', schoolId: 'sch-1', applicationId: 'sch-aidp-3',
        commandId: 'c0000000-0000-4000-8000-000000000007', actionType: 'REJECT', expectedRevision: 0, revision: 1,
        status: 'REJECTED', awardedAmount: 0, reason: '家里经营小卖部，现金流尚可，未达本项目的困难认定线。',
        operatorId: '00000000-0000-0000-0000-000000000999', createdAt: new Date(schoolNow - 2 * 864e5).toISOString() }
];

// 项目 DTO 的 TermName 由 InnerJoin 带出；留痕 DTO 不带 id（SchoolAidActionDto 十字段里没有 Id）。
const aidProgramDtoOf = (x, term) => ({ id: x.id, schoolId: x.schoolId, termId: x.termId, termName: term.name,
    code: x.code, name: x.name, description: x.description, quota: x.quota, awardedCount: x.awardedCount,
    totalBudget: x.totalBudget, awardedAmount: x.awardedAmount, amountPerPerson: x.amountPerPerson,
    startsAt: x.startsAt, endsAt: x.endsAt, status: x.status, revision: x.revision });
const aidApplicationDtoOf = (x, student, program) => ({ id: x.id, programId: x.programId, schoolId: x.schoolId,
    studentId: x.studentId, studentNo: student.studentNo, studentName: student.name, programName: program.name,
    reason: x.reason, status: x.status, revision: x.revision, awardedAmount: x.awardedAmount,
    createdAt: x.createdAt, reviewedAt: x.reviewedAt });
// 项目留痕的 awardedAmount：Core 的 Select 没有这一列（Service:230-235），DTO 落到默认值 0，桩照抄而不是省略。
const aidProgramActionDtoOf = (x) => ({ actionType: x.actionType, commandId: x.commandId,
    expectedRevision: x.expectedRevision, revision: x.revision, status: x.status, awardedAmount: 0,
    reason: x.reason, operatorId: x.operatorId, operatorName: userNameOf(x.operatorId), createdAt: x.createdAt });
const aidApplicationActionDtoOf = (x) => ({ actionType: x.actionType, commandId: x.commandId,
    expectedRevision: x.expectedRevision, revision: x.revision, status: x.status, awardedAmount: x.awardedAmount,
    reason: x.reason, operatorId: x.operatorId, operatorName: userNameOf(x.operatorId), createdAt: x.createdAt });
// 学期是 InnerJoin 的必要条件，找不到学期行的项目在读端一律不可见（sch-aid-6 就是这条现场）
const aidProgramRowOf = (x) => {
    const term = schoolTerms.find((t) => t.id === x.termId && t.schoolId === x.schoolId);

    return term ? aidProgramDtoOf(x, term) : null;
};
const aidApplicationRowOf = (x) => {
    const student = schoolStudents.find((s) => s.id === x.studentId && s.schoolId === x.schoolId);
    const program = schoolAidPrograms.find((p) => p.id === x.programId && p.schoolId === x.schoolId);

    return student && program ? aidApplicationDtoOf(x, student, program) : null;
};

// 文本校验分两层：[Required]/[StringLength]/[Range] 归 MVC ⇒ 400 固定文案；trim 后空串与聚合规则归 Service ⇒ 403 原文。
// 与奖惩一样，纯空白能过 Required（ASP.NET Core 只对 null/空串判缺失），落进 IsNullOrWhiteSpace 才报错。
// SchoolId/TermId 是非空 Guid：JSON 缺键等于 Guid.Empty，走的是 Service 的 403，不是 400。
function aidSavePayloadError(body) {
    const quota = Number(body.quota),
        expectedRevision = body.expectedRevision === undefined || body.expectedRevision === null
            ? 0 : Number(body.expectedRevision),
        parsable = (value) => !!value && !isNaN(new Date(value).getTime());

    return !textValid(body.code, 50) || !textValid(body.name, 150) || !textValid(body.description, 2000) ||
        !(quota >= 1) || !(expectedRevision >= 0) || !parsable(body.startsAt) || !parsable(body.endsAt);
}
function aidMoneyValid(value) {
    const num = Number(value);

    return Number.isFinite(num) && num > 0 && Math.round(num * 100) === num * 100 && num <= 999999999999999999.99;
}
// SaveProgramAsync 的校验顺序照 Service:52-87 逐条落，文案与源码一字不差
function aidSaveProgram(res, entry, body, routeId) {
    if (aidSavePayloadError(body)) return fail(res, 400, 'SaveSchoolAidProgramInput is invalid.');
    const code = String(body.code ?? '').trim(), name = String(body.name ?? '').trim(),
        description = String(body.description ?? '').trim(),
        quota = Number(body.quota), totalBudget = Number(body.totalBudget),
        amountPerPerson = Number(body.amountPerPerson),
        startsAt = body.startsAt ? new Date(body.startsAt) : null, endsAt = body.endsAt ? new Date(body.endsAt) : null,
        expectedRevision = Number(body.expectedRevision || 0);

    if (!body.schoolId) return failBiz(res, '请选择学校。');
    if (!body.termId || !code || code.length > 50 || !name || name.length > 150 || !description ||
        description.length > 2000 || quota < 1 || !startsAt || !endsAt || startsAt >= endsAt ||
        !aidMoneyValid(amountPerPerson) || !aidMoneyValid(totalBudget) || totalBudget < amountPerPerson) {
        return failBiz(res, '项目、时间窗口、名额或金额不合法，金额最多两位小数。');
    }
    // Core 先 UPDATE 学校行的 updated_at 当串行锁：学校必须存在且启用（Service:63-65）
    const school = schoolInfos.find((x) => x.id === body.schoolId && x.enabled);

    if (!school) return failBiz(res, '学校不存在或已停用。');
    // 学期必须是同校且启用（:66）—— 注意读取端不检查 enabled，只有保存检查
    const term = schoolTerms.find((x) => x.id === body.termId && x.schoolId === body.schoolId && x.enabled);

    if (!term) return failBiz(res, '学期不存在、已停用或不属于当前学校。');
    if (schoolAidPrograms.some((x) => x.schoolId === body.schoolId && x.termId === body.termId && x.code === code &&
        x.id !== routeId)) {
        return failBiz(res, '当前学期已存在该项目编号。');
    }
    const now = new Date().toISOString();

    if (!routeId) {
        schoolAidPrograms.push({ id: guid(), schoolId: body.schoolId, termId: body.termId, code, name, description,
            quota, awardedCount: 0, totalBudget, awardedAmount: 0, amountPerPerson,
            startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), status: 'DRAFT', revision: 0,
            createdBy: entry.userId, createdAt: now, updatedAt: null });
        return send(res, 200, schoolAidPrograms[schoolAidPrograms.length - 1].id);
    }
    // 条件更新只认 DRAFT + 版本（:78-87），已发布的项目不能改名改额度
    const target = schoolAidPrograms.find((x) => x.id === routeId && x.schoolId === body.schoolId &&
        x.status === 'DRAFT' && x.revision === expectedRevision);

    if (!target) return failBiz(res, '项目不存在、已发布或版本冲突。');
    Object.assign(target, { termId: body.termId, code, name, description, quota, totalBudget, amountPerPerson,
        startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), revision: expectedRevision + 1, updatedAt: now });
    return send(res, 200, target.id);
}

// PUBLISH / CLOSE 共用 TransitionProgramAsync（Service:105-142）。与奖惩不同的两点：
// 命令合法性文案是「命令ID、版本或原因不合法。」，重放冲突是「命令ID已经用于不同操作。」，都逐字照抄。
function aidTransition(res, entry, programId, body, close) {
    const reason = body.reason === undefined || body.reason === null || String(body.reason).trim() === ''
        ? null : String(body.reason).trim();
    const actionType = close ? 'CLOSE' : 'PUBLISH';
    const expectedRevision = Number(body.expectedRevision);

    if (!body.schoolId) return failBiz(res, '请选择学校。');
    if (!body.commandId || !(expectedRevision >= 0) || (reason && reason.length > 1000) ||
        (close && reason === null)) {
        return failBiz(res, '命令ID、版本或原因不合法。');
    }
    const priorOf = () => schoolAidProgramActions.find((x) => x.programId === programId &&
        x.schoolId === body.schoolId && x.commandId === body.commandId);
    const replay = (prior) => {
        if (prior.operatorId !== entry.userId || prior.actionType !== actionType ||
            prior.expectedRevision !== expectedRevision || prior.reason !== reason) {
            return failBiz(res, '命令ID已经用于不同操作。');
        }
        return send(res, 200, {id: programId, revision: prior.revision, status: prior.status,
            awardedAmount: 0, replayed: true});
    };
    const prior = priorOf();

    if (prior) return replay(prior);
    // LockProgramAsync：项目必须存在且同校（:238-243），这一步在重放检查之后、状态判定之前
    const scoped = schoolAidPrograms.find((x) => x.id === programId && x.schoolId === body.schoolId);

    if (!scoped) return failBiz(res, '项目不存在。');
    if (scoped.revision !== expectedRevision || scoped.status !== (close ? 'OPEN' : 'DRAFT')) {
        return failBiz(res, '项目状态不允许或版本冲突。');
    }
    if (!close && (new Date(scoped.endsAt) <= new Date() ||
        !schoolInfos.some((x) => x.id === body.schoolId && x.enabled))) {
        return failBiz(res, '项目已过申请截止时间或学校已停用。');
    }
    if (close && schoolAidApplications.some((x) => x.programId === programId && x.status === 'PENDING')) {
        return failBiz(res, '请先处理完全部待审申请再关闭项目。');
    }
    const now = new Date().toISOString();

    scoped.status = close ? 'CLOSED' : 'OPEN';
    scoped.revision += 1;
    scoped.updatedAt = now;
    schoolAidProgramActions.push({ id: guid(), schoolId: body.schoolId, programId, commandId: body.commandId,
        actionType, expectedRevision, revision: scoped.revision, status: scoped.status, reason,
        operatorId: entry.userId, createdAt: now });
    return send(res, 200, {id: scoped.id, revision: scoped.revision, status: scoped.status,
        awardedAmount: 0, replayed: false});
}

// ReviewAsync（Service:161-212）：先判 Decision 白名单，再判命令三要素，然后才碰库。
// REJECT 必须给原因（required = action === 'REJECT'，:165），APPROVE 的原因可空。
function aidReview(res, entry, applicationId, body) {
    const decision = body.decision === undefined || body.decision === null || String(body.decision).trim() === ''
        ? null : String(body.decision).trim().toUpperCase();
    const expectedRevision = Number(body.expectedRevision);

    if (!body.schoolId) return failBiz(res, '请选择学校。');
    if (decision === null || (body.decision && !['APPROVE', 'REJECT'].includes(decision))) {
        return failBiz(res, '请选择审核结果。');
    }
    const reason = body.reason === undefined || body.reason === null || String(body.reason).trim() === ''
        ? null : String(body.reason).trim();

    if (!body.commandId || !(expectedRevision >= 0) || (reason && reason.length > 1000) ||
        (decision === 'REJECT' && reason === null)) {
        return failBiz(res, '命令ID、版本或原因不合法。');
    }
    const application = schoolAidApplications.find((x) => x.id === applicationId && x.schoolId === body.schoolId);

    if (!application) return failBiz(res, '申请不存在。');
    const program = schoolAidPrograms.find((x) => x.id === application.programId && x.schoolId === body.schoolId);

    if (!program) return failBiz(res, '项目不存在。');
    const priorOf = () => schoolAidApplicationActions.find((x) => x.applicationId === applicationId &&
        x.schoolId === body.schoolId && x.commandId === body.commandId);
    const replay = (prior) => {
        if (prior.operatorId !== entry.userId || prior.actionType !== decision ||
            prior.expectedRevision !== expectedRevision || prior.reason !== reason) {
            return failBiz(res, '命令ID已经用于不同操作。');
        }
        return send(res, 200, {id: applicationId, revision: prior.revision, status: prior.status,
            awardedAmount: prior.awardedAmount, replayed: true});
    };
    const prior = priorOf();

    if (prior) return replay(prior);
    if (program.status !== 'OPEN') return failBiz(res, '当前项目不能审核。');
    let amount = 0;

    if (decision === 'APPROVE') {
        // 学生在读且启用 + 学校启用（:185-188）；sch-aidp-7 就是专门撞这条的
        const student = schoolStudents.find((x) => x.id === application.studentId && x.schoolId === body.schoolId &&
            x.enabled && x.status === 'ACTIVE');

        if (!student || !schoolInfos.some((x) => x.id === body.schoolId && x.enabled)) {
            return failBiz(res, '学生不在读、已停用或学校已停用。');
        }
        amount = program.amountPerPerson;
        // 名额与预算在一条条件更新里卡（:190-194），不足时不部分发放
        if (!(program.awardedCount < program.quota && program.awardedAmount + amount <= program.totalBudget)) {
            return failBiz(res, '资助名额或预算不足。');
        }
        program.awardedCount += 1;
        program.awardedAmount += amount;
        program.revision += 1;
    }
    if (!(application.status === 'PENDING' && application.revision === expectedRevision)) {
        return failBiz(res, '申请已处理或版本冲突，请刷新后重试。');
    }
    const now = new Date().toISOString();

    application.status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    application.awardedAmount = amount;
    application.revision = expectedRevision + 1;
    application.reviewedAt = now;
    schoolAidApplicationActions.push({ id: guid(), schoolId: body.schoolId, applicationId, commandId: body.commandId,
        actionType: decision, expectedRevision, revision: expectedRevision + 1, status: application.status,
        awardedAmount: amount, reason, operatorId: entry.userId, createdAt: now });
    return send(res, 200, {id: applicationId, revision: expectedRevision + 1, status: application.status,
        awardedAmount: amount, replayed: false});
}

// ===== 培养方案与毕业资格审查（SchoolGraduationAdminController + SchoolGraduationAdminService）。
// 🔴 "能过滤什么"只能从服务方法读，不能照 DTO 字段猜：GetPlansAsync 只吃 SchoolId(必填) + MajorId? + GradeId? + Status?，
// **Id 与 Keyword 都不判**；GetPlanOptionsAsync 才吃满五项加 keyword（命中专业/年级的编码或名称）。两端点排序都是 CreatedAt desc。
// list 投影**不带 Items**，详情才按 LineNo asc 补明细。审查列表按 CheckedAt desc。
// InnerJoin 三处不对称：方案 join 专业与年级只按 Id（**不判同校、不判启用**）⇒ 专业被删这张方案从列表与详情一起消失（sch-tp-6），
// 停用专业上的方案照样列出（sch-tp-4）；明细 join 课程带 `course.SchoolId == schoolId` 但同样不判 Enabled ⇒ 停用课程仍读得到（sch-tp-4 的体育），
// 可 save 会按「培养方案包含不存在或已停用课程。」拒 —— 编辑这张单必须先去掉那行。
// 审查列表的主 join 只有学生与方案，`TrainingPlanLabel` 是**另一次** plan→major→grade 的 InnerJoin（FillPlanLabelsAsync:540-555），
// 命不中时 Core 保留整行、label 留空串（sch-gc-5 就是这条现场），与"方案被删则整行不可见"是两种结果。
// save 有真编辑（body.Id 可空）：版本号锁死、只 DRAFT 可改、条件更新同时卡 Status 与 Revision；明细**先全删再按 index+1 重插 LineNo**。
// publish 幂等只看 PublishCommandId（不看操作人、不看原因）；Core 发布**不再校验专业与年级仍启用**（只有 save 校）。
// run 每次追加一批新行（同 commandId 且同方案同学生集才回放），出参是 **List 不是 PageResult**（Controller:42）。
// 规则逐条照 Service:380-430：每门课取**最高**总分、及格线取方案 PassScore、必修未过判定用 `course.Credits < item.MinCredits`、
// 已取得学分只累计方案课程池内及格的课、结果优先级 manualReview > issues 空 > FAIL。学籍状态判定用 `!= "ACTIVE"`（大小写不敏感）。
const schoolTrainingPlans = [
    { id: 'sch-tp-1', schoolId: 'sch-1', majorId: 'sch-maj-1', gradeId: 'sch-grd-2', versionNo: 1,
        requiredCredits: 10, passScore: 60, status: 'DRAFT', revision: 0, publishCommandId: null,
        publishedBy: null, publishedAt: null, createdBy: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 30 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-tp-2', schoolId: 'sch-1', majorId: 'sch-maj-2', gradeId: 'sch-grd-1', versionNo: 1,
        requiredCredits: 5, passScore: 75, status: 'PUBLISHED', revision: 1,
        publishCommandId: 'sch-tpcmd-1', publishedBy: '00000000-0000-0000-0000-000000000001',
        publishedAt: new Date(schoolNow - 20 * 864e5).toISOString(),
        createdBy: '00000000-0000-0000-0000-000000000002',
        createdAt: new Date(schoolNow - 60 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 20 * 864e5).toISOString() },
    { id: 'sch-tp-3', schoolId: 'sch-1', majorId: 'sch-maj-1', gradeId: 'sch-grd-2', versionNo: 2,
        requiredCredits: 9, passScore: 80, status: 'PUBLISHED', revision: 1,
        publishCommandId: 'sch-tpcmd-2', publishedBy: '00000000-0000-0000-0000-000000000001',
        publishedAt: new Date(schoolNow - 12 * 864e5).toISOString(),
        createdBy: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 55 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 12 * 864e5).toISOString() },
    // 停用专业（sch-maj-3）上的草稿：列表读得到，保存必被「专业不存在或不属于当前学校。」拦住
    { id: 'sch-tp-4', schoolId: 'sch-1', majorId: 'sch-maj-3', gradeId: 'sch-grd-1', versionNo: 1,
        requiredCredits: 6, passScore: 60, status: 'DRAFT', revision: 0, publishCommandId: null,
        publishedBy: null, publishedAt: null, createdBy: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 25 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-tp-5', schoolId: 'sch-2', majorId: 'sch-maj-4', gradeId: 'sch-grd-3', versionNo: 1,
        requiredCredits: 3, passScore: 60, status: 'DRAFT', revision: 0, publishCommandId: null,
        publishedBy: null, publishedAt: null, createdBy: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 18 * 864e5).toISOString(), updatedAt: null },
    // 专业已被物理删除：方案行还在表里，但 InnerJoin 让它从列表、下拉候选与详情一起消失
    { id: 'sch-tp-6', schoolId: 'sch-1', majorId: 'sch-maj-99', gradeId: 'sch-grd-2', versionNo: 1,
        requiredCredits: 4, passScore: 60, status: 'PUBLISHED', revision: 1,
        publishCommandId: 'sch-tpcmd-3', publishedBy: '00000000-0000-0000-0000-000000000001',
        publishedAt: new Date(schoolNow - 40 * 864e5).toISOString(),
        createdBy: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date(schoolNow - 70 * 864e5).toISOString(), updatedAt: null }
];
const schoolTrainingPlanItems = [
    { id: 'sch-tpi-1', planId: 'sch-tp-1', lineNo: 1, courseId: 'sch-crs-1', required: true, minCredits: 3 },
    { id: 'sch-tpi-2', planId: 'sch-tp-1', lineNo: 2, courseId: 'sch-crs-2', required: true, minCredits: 3 },
    { id: 'sch-tpi-3', planId: 'sch-tp-1', lineNo: 3, courseId: 'sch-crs-3', required: false, minCredits: 1 },
    { id: 'sch-tpi-4', planId: 'sch-tp-2', lineNo: 1, courseId: 'sch-crs-1', required: true, minCredits: 3 },
    { id: 'sch-tpi-5', planId: 'sch-tp-3', lineNo: 1, courseId: 'sch-crs-1', required: true, minCredits: 3 },
    { id: 'sch-tpi-6', planId: 'sch-tp-3', lineNo: 2, courseId: 'sch-crs-2', required: true, minCredits: 3 },
    // 停用课程（sch-crs-4 体育）留在明细里可读，够到 save 的那条 403
    { id: 'sch-tpi-7', planId: 'sch-tp-4', lineNo: 1, courseId: 'sch-crs-1', required: true, minCredits: 2 },
    { id: 'sch-tpi-8', planId: 'sch-tp-4', lineNo: 2, courseId: 'sch-crs-4', required: false, minCredits: 1 },
    { id: 'sch-tpi-9', planId: 'sch-tp-5', lineNo: 1, courseId: 'sch-crs-5', required: true, minCredits: 2 },
    { id: 'sch-tpi-10', planId: 'sch-tp-6', lineNo: 1, courseId: 'sch-crs-1', required: true, minCredits: 4 }
];
// 结果与 issues 都由下面的引擎算法核对过：sch-gc-1 是 stu-3 在 tp-2 下唯一及格的门课（78.5 ≥ 75，5 学分 ≥ 要求 5）；
// sch-gc-2 的 stu-1 两门必修分别 45.9 / 52，全部低于 tp-3 的 80 分线；sch-gc-3 是"专业年级不一致 + 两门未过 + 学分不足"
// 叠在一起，结果仍按 manualReview 优先出 MANUAL_REVIEW；sch-gc-4 在 sch-2，学籍 SUSPENDED 且那条成绩还是 SUBMITTED（不计分）。
const schoolGraduationChecks = [
    { id: 'sch-gc-1', schoolId: 'sch-1', studentId: 'sch-stu-3', trainingPlanId: 'sch-tp-2',
        commandId: 'sch-gccmd-1', ruleVersion: 'graduation-v1', result: 'PASS', issues: [],
        checkedBy: '00000000-0000-0000-0000-000000000001',
        checkedAt: new Date(schoolNow - 2 * 864e5).toISOString() },
    { id: 'sch-gc-2', schoolId: 'sch-1', studentId: 'sch-stu-1', trainingPlanId: 'sch-tp-3',
        commandId: 'sch-gccmd-2', ruleVersion: 'graduation-v1', result: 'FAIL',
        issues: [
            { code: 'REQUIRED_COURSE_NOT_PASSED', message: '必修课程 C001 高等数学 尚未通过。', courseId: 'sch-crs-1' },
            { code: 'REQUIRED_COURSE_NOT_PASSED', message: '必修课程 C002 数据结构 尚未通过。', courseId: 'sch-crs-2' },
            { code: 'INSUFFICIENT_CREDITS', message: '已取得 0 学分，培养方案要求 9 学分。', courseId: null }
        ],
        checkedBy: '00000000-0000-0000-0000-000000000001',
        checkedAt: new Date(schoolNow - 1 * 864e5).toISOString() },
    { id: 'sch-gc-3', schoolId: 'sch-1', studentId: 'sch-stu-3', trainingPlanId: 'sch-tp-3',
        commandId: 'sch-gccmd-3', ruleVersion: 'graduation-v1', result: 'MANUAL_REVIEW',
        issues: [
            { code: 'PLAN_SCOPE_MISMATCH', message: '学生当前专业或年级与培养方案不一致，需要人工复核。', courseId: null },
            { code: 'REQUIRED_COURSE_NOT_PASSED', message: '必修课程 C001 高等数学 尚未通过。', courseId: 'sch-crs-1' },
            { code: 'REQUIRED_COURSE_NOT_PASSED', message: '必修课程 C002 数据结构 尚未通过。', courseId: 'sch-crs-2' },
            { code: 'INSUFFICIENT_CREDITS', message: '已取得 0 学分，培养方案要求 9 学分。', courseId: null }
        ],
        checkedBy: '00000000-0000-0000-0000-000000000001',
        checkedAt: new Date(schoolNow - 1 * 864e5).toISOString() },
    { id: 'sch-gc-4', schoolId: 'sch-2', studentId: 'sch-stu-4', trainingPlanId: 'sch-tp-5',
        commandId: 'sch-gccmd-4', ruleVersion: 'graduation-v1', result: 'FAIL',
        issues: [
            { code: 'STUDENT_STATUS', message: '学生当前学籍状态为 SUSPENDED，不满足毕业审查条件。', courseId: null },
            { code: 'REQUIRED_COURSE_NOT_PASSED', message: '必修课程 L101 仓储与配送 尚未通过。', courseId: 'sch-crs-5' },
            { code: 'INSUFFICIENT_CREDITS', message: '已取得 0 学分，培养方案要求 3 学分。', courseId: null }
        ],
        checkedBy: '00000000-0000-0000-0000-000000000001',
        checkedAt: new Date(schoolNow - 3 * 864e5).toISOString() },
    // 方案的专业已被删除：主 join 只看学生与方案，所以这行照样列出，只有 TrainingPlanLabel 是空串
    { id: 'sch-gc-5', schoolId: 'sch-1', studentId: 'sch-stu-2', trainingPlanId: 'sch-tp-6',
        commandId: 'sch-gccmd-5', ruleVersion: 'graduation-v1', result: 'PASS', issues: [],
        checkedBy: '00000000-0000-0000-0000-000000000002',
        checkedAt: new Date(schoolNow - 38 * 864e5).toISOString() }
];

const trainingPlanJoinOf = (plan) => {
    const major = schoolMajors.find((m) => m.id === plan.majorId),
        grade = schoolGrades.find((g) => g.id === plan.gradeId);

    // Core 的两个 InnerJoin 都不判 Enabled，所以停用专业/年级照样带得出名字，只有行不存在才让方案消失
    return major && grade ? { major, grade } : null;
};
const trainingPlanDtoOf = (plan) => {
    const names = trainingPlanJoinOf(plan);

    if (!names) return null;
    return { id: plan.id, schoolId: plan.schoolId, majorId: plan.majorId, majorName: names.major.name,
        gradeId: plan.gradeId, gradeName: names.grade.name, versionNo: plan.versionNo,
        requiredCredits: plan.requiredCredits, passScore: plan.passScore, status: plan.status,
        revision: plan.revision, publishedAt: plan.publishedAt, createdAt: plan.createdAt };
};
const trainingPlanOptionDtoOf = (plan) => {
    const names = trainingPlanJoinOf(plan);

    if (!names) return null;
    return { id: plan.id, schoolId: plan.schoolId, majorId: plan.majorId, majorCode: names.major.code,
        majorName: names.major.name, gradeId: plan.gradeId, gradeCode: names.grade.code,
        gradeName: names.grade.name, versionNo: plan.versionNo, status: plan.status };
};
// 明细 join 课程的条件是 `item.CourseId == course.Id` 加 `course.SchoolId == 请求的 schoolId`，不判课程启用
const trainingPlanItemDtoOf = (item, schoolId) => {
    const course = schoolCourses.find((c) => c.id === item.courseId && c.schoolId === schoolId);

    if (!course) return null;
    return { id: item.id, lineNo: item.lineNo, courseId: course.id, courseCode: course.code,
        courseName: course.name, courseCredits: course.credits, required: item.required,
        minCredits: item.minCredits };
};
const trainingPlanDetailOf = (plan) => {
    const dto = trainingPlanDtoOf(plan);

    if (!dto) return null;
    dto.items = schoolTrainingPlanItems
        .filter((item) => item.planId === plan.id)
        .sort((a, b) => a.lineNo - b.lineNo)
        .map((item) => trainingPlanItemDtoOf(item, plan.schoolId))
        .filter((item) => item !== null);
    return dto;
};
// 列表、详情、回放三处共用同一条投影：主 join 是学生与方案，label 另算且命不中留空串
function graduationCheckRowOf(check) {
    const student = schoolStudents.find((x) => x.id === check.studentId),
        plan = schoolTrainingPlans.find((x) => x.id === check.trainingPlanId);
    if (!student || !plan) return null;
    const names = trainingPlanJoinOf(plan);

    return { id: check.id, schoolId: check.schoolId, studentId: check.studentId, studentNo: student.studentNo,
        studentName: student.name, trainingPlanId: check.trainingPlanId,
        trainingPlanLabel: names ? `${names.major.name} / ${names.grade.name}` : '',
        trainingPlanVersion: plan.versionNo, ruleVersion: check.ruleVersion, result: check.result,
        issues: check.issues, checkedAt: check.checkedAt };
}
// Core 的数字格式是 `{0:0.##}`：整数不带小数点，小数最多两位且去掉尾零
function graduationCreditText(value) {
    const num = Number(value);

    return Number.isInteger(num) ? String(num) : String(Math.round(num * 100) / 100);
}
// Service:357-374 的四段 InnerJoin：成绩 → 教学班 → 开课计划 → 课程，只认 PUBLISHED 成绩行
function graduationGradeRows(schoolId, studentIds) {
    return schoolCourseGrades
        .filter((x) => x.schoolId === schoolId && x.status === 'PUBLISHED' && studentIds.includes(x.studentId))
        .map((x) => {
            const teachingClass = schoolTeachingClasses.find((t) => t.id === x.teachingClassId),
                offering = teachingClass && schoolOfferings.find((o) => o.id === teachingClass.offeringId),
                course = offering && schoolCourses.find((c) => c.id === offering.courseId);

            if (!course) return null;
            return { studentId: x.studentId, courseId: course.id, courseCode: course.code,
                courseName: course.name, credits: course.credits, totalScore: x.totalScore };
        })
        .filter((row) => row !== null);
}
function graduationPlanItemsOf(plan, schoolId) {
    return schoolTrainingPlanItems
        .filter((item) => item.planId === plan.id)
        .map((item) => trainingPlanItemDtoOf(item, schoolId))
        .filter((item) => item !== null);
}
// Service:380-430 的判定链，顺序与 issue 顺序都不能变
function graduationEvaluate(student, plan, gradeRows) {
    const issues = [];
    const manualReview = student.majorId !== plan.majorId || student.gradeId !== plan.gradeId;

    if (manualReview) {
        issues.push({ code: 'PLAN_SCOPE_MISMATCH', message: '学生当前专业或年级与培养方案不一致，需要人工复核。',
            courseId: null });
    }
    if (String(student.status || '').toUpperCase() !== 'ACTIVE') {
        issues.push({ code: 'STUDENT_STATUS',
            message: `学生当前学籍状态为 ${student.status}，不满足毕业审查条件。`, courseId: null });
    }
    const planItems = graduationPlanItemsOf(plan, plan.schoolId);
    const bestByCourse = {};

    gradeRows.filter((row) => row.studentId === student.id).forEach((row) => {
        const held = bestByCourse[row.courseId];

        if (!held || row.totalScore > held.totalScore) bestByCourse[row.courseId] = row;
    });
    const passed = Object.keys(bestByCourse).map((key) => bestByCourse[key])
        .filter((row) => row.totalScore >= plan.passScore);
    const passedMap = {};

    passed.forEach((row) => { passedMap[row.courseId] = row; });
    planItems.filter((item) => item.required).forEach((item) => {
        const grade = passedMap[item.courseId];

        if (!grade || grade.credits < item.minCredits) {
            issues.push({ code: 'REQUIRED_COURSE_NOT_PASSED', courseId: item.courseId,
                message: `必修课程 ${item.courseCode} ${item.courseName} 尚未通过。` });
        }
    });
    const planCourseIds = planItems.map((item) => item.courseId);
    const earnedCredits = passed.filter((row) => planCourseIds.includes(row.courseId))
        .reduce((sum, row) => sum + Number(row.credits), 0);

    if (earnedCredits < plan.requiredCredits) {
        issues.push({ code: 'INSUFFICIENT_CREDITS', courseId: null,
            message: `已取得 ${graduationCreditText(earnedCredits)} 学分，培养方案要求 ${graduationCreditText(plan.requiredCredits)} 学分。` });
    }
    return { result: manualReview ? 'MANUAL_REVIEW' : issues.length === 0 ? 'PASS' : 'FAIL', issues };
}

// 模型层与服务层的分界：Items 的 [MinLength(1)]/[MaxLength(500)] 与四个 [Range] 都归 MVC ⇒ 400 固定文案，
// 所以服务里「培养方案课程不能为空且最多 500 行。」与「课程及格线必须大于 0 且不超过 100 分。」这两句从桩够不到，
// 桩按可达分支实现，其余校验顺序照 Service:131-154 逐条落。非空 Guid（SchoolId/MajorId/GradeId）缺键是 Guid.Empty，
// 走的是 403 的「专业不存在或不属于当前学校。」，不是 400。
function graduationPlanPayloadError(body) {
    const items = Array.isArray(body.items) ? body.items : null,
        expectedRevision = body.expectedRevision === undefined || body.expectedRevision === null
            ? 0 : Number(body.expectedRevision),
        creditsInRange = (value, max) => Number(value) >= 0.01 && Number(value) <= max;

    return !items || items.length === 0 || items.length > 500 ||
        !(Number(body.versionNo) >= 1) || !creditsInRange(body.requiredCredits, 99999.99) ||
        !(Number(body.passScore) >= 1 && Number(body.passScore) <= 100) || !(expectedRevision >= 0) ||
        items.some((item) => !creditsInRange(item.minCredits, 999.99));
}
function graduationSavePlan(res, entry, body) {
    if (body.id === '') return fail(res, 400, 'The Id field is invalid.');
    if (graduationPlanPayloadError(body)) return fail(res, 400, 'SaveSchoolTrainingPlanInput is invalid.');
    const items = body.items, versionNo = Number(body.versionNo),
        requiredCredits = Number(body.requiredCredits), passScore = Number(body.passScore),
        expectedRevision = Number(body.expectedRevision || 0), routeId = body.id || null;

    if (new Set(items.map((item) => item.courseId)).size !== items.length) {
        return failBiz(res, '培养方案课程不能重复。');
    }
    // 专业与年级都必须是"存在 + 同校 + 启用"，两条文案不同不能互推
    if (!schoolMajors.some((x) => x.id === body.majorId && x.schoolId === body.schoolId && x.enabled)) {
        return failBiz(res, '专业不存在或不属于当前学校。');
    }
    if (!schoolGrades.some((x) => x.id === body.gradeId && x.schoolId === body.schoolId && x.enabled)) {
        return failBiz(res, '年级不存在或不属于当前学校。');
    }
    const courseIds = items.map((item) => item.courseId),
        courses = schoolCourses.filter((x) => x.schoolId === body.schoolId && x.enabled && courseIds.includes(x.id));

    if (courses.length !== courseIds.length) return failBiz(res, '培养方案包含不存在或已停用课程。');
    const courseMap = {};

    courses.forEach((course) => { courseMap[course.id] = course; });
    if (items.some((item) => !(Number(item.minCredits) > 0 &&
        Number(item.minCredits) <= courseMap[item.courseId].credits))) {
        return failBiz(res, '课程最低学分必须大于 0 且不能超过课程学分。');
    }
    if (items.filter((item) => item.required !== false)
        .reduce((sum, item) => sum + Number(item.minCredits), 0) > requiredCredits) {
        return failBiz(res, '毕业总学分不能低于必修课程最低学分合计。');
    }
    if (requiredCredits > items.reduce((sum, item) => sum + Number(courseMap[item.courseId].credits), 0)) {
        return failBiz(res, '毕业总学分不能超过培养方案课程可取得学分合计。');
    }

    const now = new Date().toISOString();
    let planId = routeId;

    if (routeId) {
        const current = schoolTrainingPlans.find((x) => x.id === routeId && x.schoolId === body.schoolId);

        if (!current) return failBiz(res, '培养方案不存在。');
        if (current.status !== 'DRAFT') return failBiz(res, '已发布培养方案不能修改。');
        if (current.versionNo !== versionNo) return failBiz(res, '培养方案版本号不能修改。');
        // 条件更新是 `Status='DRAFT' and Revision=expected`：DRAFT 与版本号都在上面判过，这里只剩并发冲突
        if (current.revision !== expectedRevision) return failBiz(res, '培养方案版本已变化，请刷新后重试。');
        Object.assign(current, { majorId: body.majorId, gradeId: body.gradeId, requiredCredits, passScore,
            revision: expectedRevision + 1, updatedAt: now });
        for (let index = schoolTrainingPlanItems.length - 1; index >= 0; index--) {
            if (schoolTrainingPlanItems[index].planId === routeId) schoolTrainingPlanItems.splice(index, 1);
        }
    } else {
        if (schoolTrainingPlans.some((x) => x.schoolId === body.schoolId && x.majorId === body.majorId &&
            x.gradeId === body.gradeId && x.versionNo === versionNo)) {
            return failBiz(res, '当前专业、年级的培养方案版本已存在。');
        }
        planId = guid();
        schoolTrainingPlans.push({ id: planId, schoolId: body.schoolId, majorId: body.majorId,
            gradeId: body.gradeId, versionNo, requiredCredits, passScore, status: 'DRAFT', revision: 0,
            publishCommandId: null, publishedBy: null, publishedAt: null, createdBy: entry.userId,
            createdAt: now, updatedAt: null });
    }
    // 明细整批重插，LineNo 按提交顺序 1..n（Core 不保留原行号）
    items.forEach((item, index) => schoolTrainingPlanItems.push({ id: guid(), planId, lineNo: index + 1,
        courseId: item.courseId, required: item.required !== false, minCredits: Number(item.minCredits) }));
    return send(res, 200, planId);
}

// PublishPlanAsync（Service:220-252）：命令ID 的判定排在方案存在性之前；幂等只比 PublishCommandId，
// 不比操作人也不比原因（与资助、奖惩那条"命令ID已经用于不同操作"的口径不同）。出参 data 恒为 null。
function graduationPublishPlan(res, entry, planId, body) {
    const expectedRevision = Number(body.expectedRevision);

    if (!body.commandId) return failBiz(res, '发布命令ID不能为空。');
    const plan = schoolTrainingPlans.find((x) => x.id === planId && x.schoolId === body.schoolId);

    if (!plan) return failBiz(res, '培养方案不存在。');
    if (plan.status === 'PUBLISHED' && plan.publishCommandId === body.commandId) return send(res, 200, null);
    if (plan.status !== 'DRAFT') return failBiz(res, '当前培养方案不能发布。');
    if (plan.revision !== expectedRevision) return failBiz(res, '培养方案版本已变化，请刷新后重试。');
    if (!schoolTrainingPlanItems.some((x) => x.planId === planId)) return failBiz(res, '培养方案课程不能为空。');
    const now = new Date().toISOString();

    Object.assign(plan, { status: 'PUBLISHED', publishCommandId: body.commandId, publishedBy: entry.userId,
        publishedAt: now, revision: expectedRevision + 1, updatedAt: now });
    return send(res, 200, null);
}

// RunChecksAsync（Service:315-512）：每次执行**追加一批新行**，同一学生同一方案的历史因此可以有多条，
// 列表按 CheckedAt desc 全量翻页，页面没有"作废/重跑覆盖"这种能力。学校存在性判定在事务里、排在学生校验之后。
function graduationRunChecks(res, entry, body) {
    const studentIds = Array.isArray(body.studentIds) ? body.studentIds : [];

    if (!body.commandId) return failBiz(res, '审查命令ID不能为空。');
    if (studentIds.length === 0 || studentIds.length > 500) {
        return fail(res, 400, 'RunSchoolGraduationCheckInput is invalid.');
    }
    const distinct = [...new Set(studentIds)];

    if (distinct.length !== studentIds.length) return failBiz(res, '毕业审查学生不能重复。');

    const replayOf = (rows) => {
        const sameScope = rows.every((x) => x.trainingPlanId === body.trainingPlanId) &&
            rows.map((x) => x.studentId).sort().join() === distinct.slice().sort().join();

        return sameScope ? send(res, 200, rows) :
            failBiz(res, '相同审查命令已用于其他培养方案或学生范围，请更换命令ID后重试。');
    };
    const replayRows = schoolGraduationChecks
        .filter((x) => x.schoolId === body.schoolId && x.commandId === body.commandId)
        .map(graduationCheckRowOf)
        .filter((x) => x !== null);

    if (replayRows.length > 0) return replayOf(replayRows);

    const plan = schoolTrainingPlans.find((x) => x.id === body.trainingPlanId && x.schoolId === body.schoolId);

    if (!plan) return failBiz(res, '培养方案不存在。');
    if (plan.status !== 'PUBLISHED') return failBiz(res, '只能使用已发布培养方案进行毕业审查。');
    if (graduationPlanItemsOf(plan, body.schoolId).length === 0) return failBiz(res, '培养方案没有课程，不能进行毕业审查。');
    const students = schoolStudents.filter((x) => x.schoolId === body.schoolId && distinct.includes(x.id));

    if (students.length !== distinct.length) return failBiz(res, '毕业审查包含不存在或跨学校学生。');
    if (!schoolInfos.some((x) => x.id === body.schoolId)) return failBiz(res, '学校不存在。');

    const gradeRows = graduationGradeRows(body.schoolId, distinct), now = new Date().toISOString();
    const created = students.slice().sort((a, b) => a.studentNo.localeCompare(b.studentNo)).map((student) => {
        const verdict = graduationEvaluate(student, plan, gradeRows);

        return { id: guid(), schoolId: body.schoolId, studentId: student.id, trainingPlanId: plan.id,
            commandId: body.commandId, ruleVersion: 'graduation-v1', result: verdict.result,
            issues: verdict.issues, checkedBy: entry.userId, checkedAt: now };
    });

    schoolGraduationChecks.push(...created);
    return send(res, 200, created.map(graduationCheckRowOf).filter((x) => x !== null));
}

// 账号绑定（SchoolAccountBindingAdminService）。SchoolAccountBindingQuery 继承的是 **PageRequest**（既不是
// SchoolAdminQuery 也不是 SchoolScopedAdminQuery）：全类只有 schoolId?/userId?/subjectType?/enabled? 四个条件，
// **基类连 keyword 都没有**；排序 CreatedAt desc；投影 8 列，与 teaching-operation 各页相反，**CreatedAt 与 UpdatedAt 都下发**。
// 三端点齐全：GET account-bindings、POST account-bindings/save（**入参带可空 Id，有真编辑**）、DELETE account-bindings/{id}
// （**纯 DELETE，无引用检查也无 not-found，未命中一样 200**）——考勤没有删除、请假没有撤销，这张页是 School 里少见的"三件都有"。
// save 顺序：NormalizeType → EnsureSubject（主体存在且同校，**不看启用**）→ 给了 Id 却查不到行 → 同(学校,账号,类型) 占用 →
// 同(类型,主体) 占用 → insert 或**整行覆盖六列**（含 SchoolId/UserId，所以没有考勤那种"定位键锁死"）。
// 🔴 值域写在源码里（`type is not ("TEACHER" or "STUDENT")`）→ 页面出封闭下拉；空串先撞 [Required] 得 400，
//    **纯空白漏过 Required 后撞同一条「身份类型仅支持 TEACHER / STUDENT。」**
// 🔴 列表端点也跑 NormalizeType（NormalizeOptionalType 只在"整串空白"时返回 null）→ **subjectType 传非法值不是空页而是 403**
// 两条唯一约束在 DDL（065:10-11）：uk(school_id,user_id,subject_type) 与 uk(subject_type,subject_id)，
//    **第二条不带学校**，但主体必须先满足"属于该学校"，跨校命中不了，实际效果等同同校唯一。
// Enabled 是 bool 非空且带 ` = true` 初始化：JSON 缺键等于交 true。
const schoolAccountBindings = [
    { id: 'sch-bnd-1', schoolId: 'sch-1', userId: '00000000-0000-0000-0000-000000000003', subjectType: 'TEACHER',
        subjectId: 'sch-tch-1', enabled: true,
        createdAt: new Date(schoolNow - 20 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bnd-2', schoolId: 'sch-1', userId: '00000000-0000-0000-0000-000000000004', subjectType: 'STUDENT',
        subjectId: 'sch-stu-1', enabled: true,
        createdAt: new Date(schoolNow - 12 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 5 * 864e5).toISOString() },
    { id: 'sch-bnd-3', schoolId: 'sch-1', userId: '00000000-0000-0000-0000-000000000007', subjectType: 'STUDENT',
        subjectId: 'sch-stu-2', enabled: false, createdAt: new Date(schoolNow - 3 * 864e5).toISOString(),
        updatedAt: null },
    // 停用教师（sch-tch-4 已离职且 Enabled=false）照样绑得上，因为服务端只判"存在且同校"；这条同时在 sch-2 上验学校隔离
    { id: 'sch-bnd-4', schoolId: 'sch-2', userId: '00000000-0000-0000-0000-000000000005', subjectType: 'TEACHER',
        subjectId: 'sch-tch-4', enabled: true, createdAt: new Date(schoolNow - 1 * 864e5).toISOString(),
        updatedAt: null }
];
const accountBindingDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, userId: x.userId,
    subjectType: x.subjectType, subjectId: x.subjectId, enabled: x.enabled, createdAt: x.createdAt,
    updatedAt: x.updatedAt });

// 列表与写入共用同一条值域判定：optional 时"整串空白"代表不过滤（返回 null），非法值返回 undefined 由调用方抛业务异常
function bindingTypeOf(value, optional) {
    const text = value === undefined || value === null ? '' : String(value);
    if (optional && text.trim() === '') return null;
    const type = text.trim().toUpperCase();
    return type === 'TEACHER' || type === 'STUDENT' ? type : undefined;
}

// 被账号绑定占住的主体 id 集合：教师/学生删除的引用检查用它真查，不再靠 inUse 标志代表这一项
function boundSubjectIds(type) {
    return new Set(schoolAccountBindings.filter((x) => x.subjectType === type).map((x) => x.subjectId));
}

// 宿舍（SchoolDormitoryAdminService，12 端点四类资源）。四张表在 Core/sql/063_school_dormitory.sql，
// 菜单 extjs 行也来自 063：school.student.dormitory（宿舍分配 / route school/student/dormitory /
// component school/student/Dormitory / icon iconfont icon-zhuye / sort 10 / permissionCode 同 code）。
// 四个查询类**都继承 SchoolScopedAdminQuery**（schoolId? + 基类 keyword + enabled），但服务用法各不相同：
//   buildings 判 schoolId?/campusId?/enabled?/keyword(code|name)，排序 **Code asc**；
//   rooms 判 schoolId?/buildingId?/enabled?/keyword(roomNo|name)，排序 **Floor asc → RoomNo asc**（两个 OrderBy 链式）；
//   beds 判 schoolId?/roomId?/enabled?/availableOnly?/keyword(bedNo)，排序 BedNo asc，
//        **Occupied 是第二趟查询算出来的**（只算 status=ACTIVE 的入住记录，历史行不算占用），
//        availableOnly=true 时先取全部 ACTIVE 的 bedId 再排除；
//   assignments 判 schoolId?/studentId?/buildingId?/roomId?/status?/keyword(学号|姓名)，排序 **CheckInDate desc**，
//        **五表 InnerJoin**（学生/床位/房间/楼栋）所以投影直接带 StudentNo/StudentName/BuildingName/RoomNo/BedNo，
//        但也意味着关联不上（学生或床位被物理删）的行不出现；基类的 **enabled 这一列服务根本不判**（表没有该列）。
// 三条 save 同构：外键(存在且同校) → id/exists → not-found → 同域 dup → Require/Normalize → insert 或整行 update，
//   楼栋外键是校区、房间外键是楼栋、床位外键是房间；楼栋与房间的 GenderLimit 走 NormalizeGender
//   （**值域写在源码里：MALE / FEMALE / MIXED**，纯空白先撞「性别限制不能为空。」，别的值撞「性别限制只允许 MALE / FEMALE / MIXED。」）。
// 三条 delete 都是纯 DELETE + 一条下级引用检查，**都没有 not-found 早退**（未命中 200 空操作）；
//   床位的引用检查查的是**所有入住记录（含 TRANSFERRED / CHECKED_OUT 历史）**，所以"没占着但住过"的床位也删不掉。
// 入住三端点没有删除入口：assign 新增 ACTIVE 行；transfer 把老行改成 TRANSFERRED 并**新插一行 ACTIVE**（返回新行 id）；
//   checkout 把 ACTIVE 改成 CHECKED_OUT。两处 [StringLength(500)] 的 Remark 都是可空，交空串按 Optional 存 null。
// 🔴 三层启用：assign/transfer 取床位上下文时要求 **床位 enabled && 房间 enabled && 楼栋 enabled && 同校**，
//    任一层停用都回「床位不存在、已停用或不属于当前学校。」
// 🔴 性别限制：学生性别为 null/空白直接跳过；否则 M/男 → MALE、F/女 → FEMALE，其余按大写值；
//    房间与楼栋都必须是 MIXED 或与归一后的性别相等，否则「学生性别与宿舍楼或房间限制不匹配。」
//    （楼栋 MALE + 房间 MIXED 仍然拦女学生，因为楼栋那一层不过。）
// 🔴 assign 还要求**学生 enabled**（「学生不存在、已停用或不属于当前学校。」），但 transfer 只查学生存在
//    （「学生不存在。」），不判学校也不判启用——两条文案与判定范围都不同，不能互推。
// CheckInDate/TransferDate/CheckOutDate 都是非空 DateOnly 且无 [Required]：缺字段绑 0001-01-01 而不是报缺。
const schoolDormitoryBuildings = [
    { id: 'sch-bld-1', schoolId: 'sch-1', campusId: 'sch-cmp-1', code: 'A', name: 'A 号楼', genderLimit: 'MALE',
        enabled: true, createdAt: new Date(schoolNow - 200 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bld-2', schoolId: 'sch-1', campusId: 'sch-cmp-1', code: 'B', name: 'B 号楼', genderLimit: 'FEMALE',
        enabled: true, createdAt: new Date(schoolNow - 190 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 30 * 864e5).toISOString() },
    { id: 'sch-bld-3', schoolId: 'sch-1', campusId: 'sch-cmp-2', code: 'C', name: 'C 号楼（混合）', genderLimit: 'MIXED',
        enabled: true, createdAt: new Date(schoolNow - 180 * 864e5).toISOString(), updatedAt: null },
    // 整栋停用：里面的房间和床位即使各自 enabled=true，也照样取不到上下文
    { id: 'sch-bld-4', schoolId: 'sch-1', campusId: 'sch-cmp-1', code: 'D', name: 'D 号楼（停用）', genderLimit: 'MALE',
        enabled: false, createdAt: new Date(schoolNow - 170 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bld-5', schoolId: 'sch-2', campusId: 'sch-cmp-3', code: 'E', name: 'E 号楼', genderLimit: 'MIXED',
        enabled: true, createdAt: new Date(schoolNow - 160 * 864e5).toISOString(), updatedAt: null }
];
const schoolDormitoryRooms = [
    { id: 'sch-rm-1', schoolId: 'sch-1', buildingId: 'sch-bld-1', roomNo: '101', name: '男生一号', floor: 1,
        genderLimit: 'MALE', enabled: true, createdAt: new Date(schoolNow - 199 * 864e5).toISOString(), updatedAt: null },
    // 楼栋 MALE + 房间 MIXED：限制仍然生效，用来证明"两层都要过"
    { id: 'sch-rm-2', schoolId: 'sch-1', buildingId: 'sch-bld-1', roomNo: '102', name: '男生二号', floor: 1,
        genderLimit: 'MIXED', enabled: true, createdAt: new Date(schoolNow - 198 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-rm-3', schoolId: 'sch-1', buildingId: 'sch-bld-2', roomNo: '201', name: '女生一号', floor: 2,
        genderLimit: 'FEMALE', enabled: true, createdAt: new Date(schoolNow - 197 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-rm-4', schoolId: 'sch-1', buildingId: 'sch-bld-3', roomNo: '301', name: '混合一号', floor: 3,
        genderLimit: 'MIXED', enabled: true, createdAt: new Date(schoolNow - 196 * 864e5).toISOString(), updatedAt: null },
    // 房间自身启用，但所在楼停用
    { id: 'sch-rm-5', schoolId: 'sch-1', buildingId: 'sch-bld-4', roomNo: '401', name: '停用楼里的房间', floor: 4,
        genderLimit: 'MALE', enabled: true, createdAt: new Date(schoolNow - 195 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-rm-6', schoolId: 'sch-2', buildingId: 'sch-bld-5', roomNo: '501', name: 'E 楼一号', floor: 1,
        genderLimit: 'MIXED', enabled: true, createdAt: new Date(schoolNow - 159 * 864e5).toISOString(), updatedAt: null }
];
const schoolDormitoryBeds = [
    { id: 'sch-bed-1', schoolId: 'sch-1', roomId: 'sch-rm-1', bedNo: '01', enabled: true,
        createdAt: new Date(schoolNow - 194 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bed-2', schoolId: 'sch-1', roomId: 'sch-rm-1', bedNo: '02', enabled: true,
        createdAt: new Date(schoolNow - 194 * 864e5).toISOString(), updatedAt: null },
    // 床位自身停用
    { id: 'sch-bed-3', schoolId: 'sch-1', roomId: 'sch-rm-1', bedNo: '03', enabled: false,
        createdAt: new Date(schoolNow - 194 * 864e5).toISOString(), updatedAt: null },
    // 只被历史（CHECKED_OUT）占过：不占床位但删不掉
    { id: 'sch-bed-4', schoolId: 'sch-1', roomId: 'sch-rm-2', bedNo: '01', enabled: true,
        createdAt: new Date(schoolNow - 193 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bed-5', schoolId: 'sch-1', roomId: 'sch-rm-3', bedNo: '01', enabled: true,
        createdAt: new Date(schoolNow - 193 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bed-6', schoolId: 'sch-1', roomId: 'sch-rm-3', bedNo: '02', enabled: true,
        createdAt: new Date(schoolNow - 193 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bed-7', schoolId: 'sch-1', roomId: 'sch-rm-4', bedNo: '01', enabled: true,
        createdAt: new Date(schoolNow - 192 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bed-8', schoolId: 'sch-1', roomId: 'sch-rm-5', bedNo: '01', enabled: true,
        createdAt: new Date(schoolNow - 192 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bed-9', schoolId: 'sch-2', roomId: 'sch-rm-6', bedNo: '01', enabled: true,
        createdAt: new Date(schoolNow - 158 * 864e5).toISOString(), updatedAt: null }
];
// 三行 ACTIVE + 一行 TRANSFERRED（调宿留下的）+ 一行 CHECKED_OUT（退宿留下的，占着 sch-bed-4 的历史）
const schoolDormitoryAssignments = [
    { id: 'sch-asg-1', schoolId: 'sch-1', studentId: 'sch-stu-1', bedId: 'sch-bed-1', checkInDate: '2025-09-01',
        checkOutDate: null, status: 'ACTIVE', remark: '入学统一分配', checkOutRemark: null,
        createdAt: new Date(schoolNow - 20 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-asg-2', schoolId: 'sch-1', studentId: 'sch-stu-2', bedId: 'sch-bed-5', checkInDate: '2025-09-01',
        checkOutDate: null, status: 'ACTIVE', remark: null, checkOutRemark: null,
        createdAt: new Date(schoolNow - 20 * 864e5).toISOString(), updatedAt: null },
    // stu-3 的 gender 是 null：这条就是"性别空白跳过限制"的活证据（楼栋与房间其实都是 MIXED，两说都行）
    { id: 'sch-asg-3', schoolId: 'sch-1', studentId: 'sch-stu-3', bedId: 'sch-bed-7', checkInDate: '2025-09-02',
        checkOutDate: null, status: 'ACTIVE', remark: null, checkOutRemark: null,
        createdAt: new Date(schoolNow - 19 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-asg-4', schoolId: 'sch-1', studentId: 'sch-stu-5', bedId: 'sch-bed-2', checkInDate: '2024-09-01',
        checkOutDate: '2025-09-01', status: 'TRANSFERRED', remark: null, checkOutRemark: '调宿留下的历史行',
        createdAt: new Date(schoolNow - 380 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 20 * 864e5).toISOString() },
    { id: 'sch-asg-5', schoolId: 'sch-1', studentId: 'sch-stu-1', bedId: 'sch-bed-4', checkInDate: '2024-02-26',
        checkOutDate: '2024-07-05', status: 'CHECKED_OUT', remark: '寒假临时住过', checkOutRemark: '假期退宿',
        createdAt: new Date(schoolNow - 560 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 430 * 864e5).toISOString() }
];
const dormitoryBuildingDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, campusId: x.campusId, code: x.code,
    name: x.name, genderLimit: x.genderLimit, enabled: x.enabled, createdAt: x.createdAt, updatedAt: x.updatedAt });
const dormitoryRoomDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, buildingId: x.buildingId, roomNo: x.roomNo,
    name: x.name, floor: x.floor, genderLimit: x.genderLimit, enabled: x.enabled, createdAt: x.createdAt,
    updatedAt: x.updatedAt });
const dormitoryBedDtoOf = (x, occupiedIds) => ({ id: x.id, schoolId: x.schoolId, roomId: x.roomId, bedNo: x.bedNo,
    enabled: x.enabled, occupied: occupiedIds.has(x.id), createdAt: x.createdAt, updatedAt: x.updatedAt });
// Core 的入住列表是五表 InnerJoin 出来的名字：关联不上（学生或床位被物理删）是**整行不出现**，
// 而不是少两个键，所以桩也先 join 再投影，join 不上的直接丢
function joinAssignmentRows(source) {
    const joined = [];

    source.forEach((x) => {
        const brief = studentBriefOf(x.studentId), context = bedContextOf(x.bedId);

        if (brief && context) joined.push(Object.assign({}, x, brief, context));
    });
    return joined;
}

const dormitoryAssignmentDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, studentId: x.studentId,
    studentNo: x.studentNo, studentName: x.studentName, bedId: x.bedId, buildingName: x.buildingName,
    roomNo: x.roomNo, bedNo: x.bedNo, checkInDate: x.checkInDate, checkOutDate: x.checkOutDate, status: x.status,
    remark: x.remark, checkOutRemark: x.checkOutRemark, createdAt: x.createdAt, updatedAt: x.updatedAt });
function studentBriefOf(studentId) {
    const student = schoolStudents.find((x) => x.id === studentId);

    return student ? { studentNo: student.studentNo, studentName: student.name } : null;
}

function bedContextOf(bedId) {
    const bed = schoolDormitoryBeds.find((x) => x.id === bedId),
        room = bed && schoolDormitoryRooms.find((x) => x.id === bed.roomId),
        building = room && schoolDormitoryBuildings.find((x) => x.id === room.buildingId);

    return building ? { buildingName: building.name, roomNo: room.roomNo, bedNo: bed.bedNo } : null;
}
// 🔴 三层启用：assign/transfer 取床位上下文时要求 **床位 enabled && 房间 enabled && 楼栋 enabled && 同校**，
//    任一层停用都回「床位不存在、已停用或不属于当前学校。」
// 🔴 性别限制：学生性别为 null/空白直接跳过；否则 M/男 → MALE、F/女 → FEMALE，其余按大写值；
//    房间与楼栋都必须是 MIXED 或与归一后的性别相等，否则「学生性别与宿舍楼或房间限制不匹配。」
//    （楼栋 MALE + 房间 MIXED 仍然拦女学生，因为楼栋那一层不过。）
// 🔴 assign 还要求**学生 enabled**（「学生不存在、已停用或不属于当前学校。」），但 transfer 只查学生存在
//    （「学生不存在。」），不判学校也不判启用——两条文案与判定范围都不同，不能互推。
// CheckInDate/TransferDate/CheckOutDate 都是非空 DateOnly 且无 [Required]：缺字段绑 0001-01-01 而不是报缺。
//
// 入站校验的公共判定（Core 的 MVC 模型错误一律收成 400「请求参数错误。」，桩只关心是不是 400）：
// textValid = [Required][StringLength]；guidsValid = 非空 Guid 交 null 或空串是模型错误、**缺键绑 Guid.Empty 交给外键校验**；
// nullableGuidValid = 可空 Guid 只有空串是模型错误；tooLong = 只有 [StringLength] 没有 [Required] 的可空串；
// boolOrNull = 可空 bool 的绑定域（空白=null，true/false 大小写不敏感，别的字符串是模型错误）；
// pagingOk = PageRequest 的 [Range(1,int.MaxValue)] 与 [Range(1,1000)]。
function textValid(value, max) {
    return !(value === undefined || value === null || value === '' || String(value).length > max);
}

function guidsValid(body, keys) {
    return keys.every((key) => body[key] !== '' && body[key] !== null);
}

function nullableGuidValid(body, key) {
    return body[key] !== '';
}

// 可空串只带 [StringLength]：空串合法（服务再按 Optional 收成 null），超长才是模型错误
function tooLong(value, max) {
    return value !== undefined && value !== null && String(value).length > max;
}

function boolOrNull(value) {
    if (value === undefined || value === null || String(value).trim() === '') return null;
    const text = String(value).trim().toLowerCase();

    return text === 'true' ? true : text === 'false' ? false : 'invalid';
}

function pagingOk(query) {
    const pageIndex = Number(query.pageIndex || 1), pageSize = Number(query.pageSize || 20);

    return pageIndex >= 1 && pageSize >= 1 && pageSize <= 1000;
}

function trimmedOrEmpty(value) {
    return value === undefined || value === null ? '' : String(value).trim();
}

// 床位 → 房间 → 楼栋 的链：列表过滤不看启用，assign/transfer 的上下文判定才看
function dormChainOf(bedId) {
    const bed = schoolDormitoryBeds.find((x) => x.id === bedId),
        room = bed && schoolDormitoryRooms.find((x) => x.id === bed.roomId),
        building = room && schoolDormitoryBuildings.find((x) => x.id === room.buildingId);

    return bed && room && building ? { bed, room, building } : null;
}

// 服务里那段 GetBedContextAsync：同校 + 三层都启用，任一条不满足都是同一条文案
function dormBedContextOf(schoolId, bedId) {
    const chain = dormChainOf(bedId);

    return chain && chain.bed.schoolId === schoolId && chain.bed.enabled && chain.room.enabled &&
        chain.building.enabled ? chain : null;
}

function activeAssignmentOf(key, value) {
    return schoolDormitoryAssignments.find((x) => x.status === 'ACTIVE' && x[key] === value);
}

// NormalizeGender：Require 在前、值域在后（纯空白与非法值文案不同）
function dormitoryGenderOrError(value) {
    const text = trimmedOrEmpty(value);

    if (!text) return { error: '性别限制不能为空。' };
    const gender = text.toUpperCase();

    return gender === 'MALE' || gender === 'FEMALE' || gender === 'MIXED'
        ? { gender } : { error: '性别限制只允许 MALE / FEMALE / MIXED。' };
}

// EnsureGender：性别为空跳过，M/男 与 F/女 先归一，再要求房间与楼栋都放行
function genderMismatchOf(student, room, building) {
    const raw = trimmedOrEmpty(student.gender);

    if (!raw) return false;
    const gender = raw === 'M' || raw === '男' ? 'MALE' : raw === 'F' || raw === '女' ? 'FEMALE' : raw.toUpperCase();

    return (room.genderLimit !== 'MIXED' && room.genderLimit !== gender) ||
        (building.genderLimit !== 'MIXED' && building.genderLimit !== gender);
}


// 成绩（SchoolTeachingOperationAdminService.grades 段）。SchoolCourseGradeQuery：schoolId? + termId? +
// teachingClassId? + studentId? + status?（基类 keyword/enabled 服务端不用）；排序 **StudentId asc**。
// 八端点：GET grades、GET grades/scheme、POST grades/scheme、POST grades/save、
// POST grades/{teachingClassId}/submit、POST grades/{teachingClassId}/publish、
// GET grades/{gradeId}/changes、POST grades/correct。**没有成绩删除端点**（只有科目成绩行删不掉，
// 变更日志和方案行都跟着不能单独维护）。
// 状态值域写在源码里：save 只写 DRAFT、submit 只 DRAFT→SUBMITTED、publish 只 SUBMITTED→PUBLISHED、correct 不改状态。
// grades/save 的入参**没有 SchoolId/TermId**，新增行的两列取自教学班；scheme 的三个权重都无 [Required]，
// 缺字段绑 0，所以"全不填"先撞「成绩构成权重合计必须为 100%。」而不是"教学班不存在"。
// submit/publish 都不校验教学班是否存在：不存在的班在读人数为 0，直接回「教学班没有在读学生。」。
// sch-grd-1/2 让 tc-1（在读 stu-1、stu-2 两人）凑成"全部已录"，submit 与 publish 的成功链可走通；
// sch-grd-3 是 tc-2 的已发布行（该生后来退课），correct 不查在选名单，所以这条更正照样能过；
// sch-grd-4 在 sch-2 且已是 SUBMITTED，用来验学校隔离与 publish 只作用于 SUBMITTED。
const schoolGradeSchemes = [
    { id: 'sch-schm-1', schoolId: 'sch-1', teachingClassId: 'sch-tc-1', usualWeight: 30, midtermWeight: 20,
        finalWeight: 50, createdAt: new Date(schoolNow - 30 * 864e5).toISOString(), updatedAt: null }
];
const schoolCourseGrades = [
    { id: 'sch-grd-1', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-1', studentId: 'sch-stu-1',
        usualScore: 80, midtermScore: 70, finalScore: 65, totalScore: 70.5, gradePoint: 3.5, status: 'DRAFT',
        submittedAt: null, publishedAt: null,
        createdAt: new Date(schoolNow - 4 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-grd-2', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-1', studentId: 'sch-stu-2',
        usualScore: 90, midtermScore: 85, finalScore: 78, totalScore: 82, gradePoint: 4, status: 'DRAFT',
        submittedAt: null, publishedAt: null,
        createdAt: new Date(schoolNow - 4 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-grd-3', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-2', studentId: 'sch-stu-3',
        usualScore: 75, midtermScore: 60, finalScore: 88, totalScore: 78.5, gradePoint: null, status: 'PUBLISHED',
        submittedAt: new Date(schoolNow - 12 * 864e5).toISOString(),
        publishedAt: new Date(schoolNow - 10 * 864e5).toISOString(),
        createdAt: new Date(schoolNow - 15 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 9 * 864e5).toISOString() },
    { id: 'sch-grd-4', schoolId: 'sch-2', termId: 'sch-trm-4', teachingClassId: 'sch-tc-5', studentId: 'sch-stu-4',
        usualScore: 66, midtermScore: 72, finalScore: 81, totalScore: 74.7, gradePoint: 3.7, status: 'SUBMITTED',
        submittedAt: new Date(schoolNow - 6 * 864e5).toISOString(), publishedAt: null,
        createdAt: new Date(schoolNow - 9 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 6 * 864e5).toISOString() },
    // 学生1 在 tc-2 / tc-3 各一门已发布不及格：默认阈值 2 门下正好触发"不及格课程 2 门"
    { id: 'sch-grd-5', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-2', studentId: 'sch-stu-1',
        usualScore: 40, midtermScore: 45, finalScore: 48, totalScore: 45.9, gradePoint: 1, status: 'PUBLISHED',
        submittedAt: new Date(schoolNow - 8 * 864e5).toISOString(),
        publishedAt: new Date(schoolNow - 7 * 864e5).toISOString(),
        createdAt: new Date(schoolNow - 12 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 7 * 864e5).toISOString() },
    { id: 'sch-grd-6', schoolId: 'sch-1', termId: 'sch-trm-1', teachingClassId: 'sch-tc-3', studentId: 'sch-stu-1',
        usualScore: 55, midtermScore: 50, finalScore: 52, totalScore: 52, gradePoint: 1.5, status: 'PUBLISHED',
        submittedAt: new Date(schoolNow - 5 * 864e5).toISOString(),
        publishedAt: new Date(schoolNow - 4 * 864e5).toISOString(),
        createdAt: new Date(schoolNow - 9 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 4 * 864e5).toISOString() }
];
// 更正日志：Core 每次 correct 追加一行，所以一张已发布单可以有多条历史；读取端点按 ChangedAt desc 排。
// 数值要首尾相接：lgc-3(-11d) 的新值 = lgc-1(-10d) 的旧值，lgc-1 的新值 = lgc-2(-9d) 的旧值，
// lgc-2 的新值 = 成绩行 sch-grd-3 的当前值（75/60/88，tc-2 没配 scheme，总分按服务端实际的默认 30/20/50 算）。
// lgc-3 的更正教师 sch-tch-9 不在教师表里 —— Core 删教师的占用校验（SchoolPeopleAdminService.cs:87-92）
// 没列 school_grade_change_log，所以"教师更正后被删"是可达状态，而 InnerJoin 会把这条留痕静默丢掉：
// sch-grd-3 表里三行、接口只回两行。
const schoolGradeChangeLogs = [
    { id: 'sch-lgc-1', gradeId: 'sch-grd-3', oldUsualScore: 70, oldMidtermScore: 55, oldFinalScore: 80,
        oldTotalScore: 72, newUsualScore: 73, newMidtermScore: 58, newFinalScore: 84, newTotalScore: 75.5,
        reason: '期中卷面加分，复核后上调', changedByTeacherId: 'sch-tch-2',
        changedAt: new Date(schoolNow - 10 * 864e5).toISOString() },
    { id: 'sch-lgc-2', gradeId: 'sch-grd-3', oldUsualScore: 73, oldMidtermScore: 58, oldFinalScore: 84,
        oldTotalScore: 75.5, newUsualScore: 75, newMidtermScore: 60, newFinalScore: 88, newTotalScore: 78.5,
        reason: '平时分登错，按原始签到表更正', changedByTeacherId: 'sch-tch-3',
        changedAt: new Date(schoolNow - 9 * 864e5).toISOString() },
    { id: 'sch-lgc-3', gradeId: 'sch-grd-3', oldUsualScore: 65, oldMidtermScore: 50, oldFinalScore: 78,
        oldTotalScore: 68.5, newUsualScore: 70, newMidtermScore: 55, newFinalScore: 80, newTotalScore: 72,
        reason: '最早一次更正，操作教师后来已被删除', changedByTeacherId: 'sch-tch-9',
        changedAt: new Date(schoolNow - 11 * 864e5).toISOString() }
];
const courseGradeDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, termId: x.termId, teachingClassId: x.teachingClassId,
    studentId: x.studentId, usualScore: x.usualScore, midtermScore: x.midtermScore, finalScore: x.finalScore,
    totalScore: x.totalScore, gradePoint: x.gradePoint, status: x.status, submittedAt: x.submittedAt,
    publishedAt: x.publishedAt });
// SchoolGradeSchemeDto 七列；未配置时服务端现场 new，updatedAt 恒 null、isDefault=true，
// 配置过的行 isDefault 留 false、updatedAt 只在被改过时才有值
const gradeSchemeDtoOf = (x) => ({ schoolId: x.schoolId, teachingClassId: x.teachingClassId,
    usualWeight: x.usualWeight, midtermWeight: x.midtermWeight, finalWeight: x.finalWeight,
    isDefault: false, updatedAt: x.updatedAt });
// SchoolGradeChangeLogDto 十四列：四旧四新 + 原因 + 教师 id/名 + 时间，没有 id 之外的成绩定位键
const gradeChangeDtoOf = (x, teacher) => ({ id: x.id, gradeId: x.gradeId,
    oldUsualScore: x.oldUsualScore, oldMidtermScore: x.oldMidtermScore, oldFinalScore: x.oldFinalScore,
    oldTotalScore: x.oldTotalScore, newUsualScore: x.newUsualScore, newMidtermScore: x.newMidtermScore,
    newFinalScore: x.newFinalScore, newTotalScore: x.newTotalScore, reason: x.reason,
    changedByTeacherId: x.changedByTeacherId, changedByTeacherName: teacher.name, changedAt: x.changedAt });

// 学期开始日回退到周一（.NET DayOfWeek 0=周日，与 Core 的 (day+6)%7 同式）
function termWeekAnchor(term) {
    const start = new Date(term.startDate + 'T00:00:00Z').getTime();
    const end = new Date(term.endDate + 'T00:00:00Z').getTime();
    const dayOffset = (new Date(start).getUTCDay() + 6) % 7;

    return {start, end, firstMonday: start - dayOffset * 864e5};
}

// 与 Core 的 GetSessionConflictMessage 同构：节次闭区间相交 + 已取消课次不占资源，
// 教师 → 教室 → 教学班 三条文案顺序固定。save 与 generate 共用（Core 也是同一个私有方法）。
function sessionConflictOf(sessions, teacherId, classroomId, teachingClassId, startSection, endSection) {
    const overlap = sessions.filter((x) => x.status !== 'CANCELLED' &&
        x.startSection <= endSection && x.endSection >= startSection);
    if (overlap.some((x) => x.teacherId === teacherId)) return '教师在该课次时间已有安排。';
    if (overlap.some((x) => x.classroomId === classroomId)) return '教室在该课次时间已被占用。';
    if (overlap.some((x) => x.teachingClassId === teachingClassId)) return '教学班在该课次时间已有安排。';
    return null;
}

// 学校首页聚合（SchoolDashboardAdminService）。term 一律"显式 termId 优先、否则当前学期"，
// 与概览 / 学期运行 / 学生预警三处口径对齐。
function dashTermOf(schoolId, termId) {
    return termId
        ? schoolTerms.find((x) => x.id === termId && x.schoolId === schoolId)
        : schoolTerms.find((x) => x.schoolId === schoolId && x.isCurrent && x.enabled);
}

// 院系统计：教学班数走 开课计划(按学期) → 教学班(按 offeringId) → 所属院系 两跳聚合，服务里没有 status 过滤
function dashDeptStatsOf(schoolId, termId) {
    const departments = schoolDepartments.filter((x) => x.schoolId === schoolId && x.enabled)
        .sort((a, b) => a.sort - b.sort);
    const majors = schoolMajors.filter((x) => x.schoolId === schoolId && x.enabled);
    const teachers = schoolTeachers.filter((x) => x.schoolId === schoolId && x.enabled);
    const students = schoolStudents.filter((x) => x.schoolId === schoolId && x.enabled);
    const courses = schoolCourses.filter((x) => x.schoolId === schoolId && x.enabled);
    const offerings = schoolOfferings.filter((x) => x.schoolId === schoolId && (!termId || x.termId === termId));
    const classCountByDept = {};
    offerings.forEach((offering) => {
        const count = schoolTeachingClasses.filter((tc) => tc.offeringId === offering.id).length;
        classCountByDept[offering.departmentId] = (classCountByDept[offering.departmentId] || 0) + count;
    });

    return departments.map((d) => ({
        departmentId: d.id, departmentCode: d.code, departmentName: d.name,
        majorCount: majors.filter((y) => y.departmentId === d.id).length,
        teacherCount: teachers.filter((y) => y.departmentId === d.id).length,
        studentCount: students.filter((y) => y.departmentId === d.id).length,
        courseCount: courses.filter((y) => y.departmentId === d.id).length,
        teachingClassCount: classCountByDept[d.id] || 0
    }));
}

// 专业统计：专业 InnerJoin 院系（只看专业 enabled，不看院系），排序 d.Sort → m.Code；
// 平均分只算该专业学生已发布成绩，按 .NET 两位银行家舍入
function dashMajorStatsOf(schoolId, termId) {
    const rows = [];
    schoolMajors.filter((m) => m.schoolId === schoolId && m.enabled).forEach((m) => {
        const dept = schoolDepartments.find((x) => x.id === m.departmentId);
        if (dept) rows.push({ major: m, dept });
    });
    rows.sort((a, b) => a.dept.sort - b.dept.sort || String(a.major.code).localeCompare(String(b.major.code), 'en'));
    const students = schoolStudents.filter((x) => x.schoolId === schoolId && x.enabled);
    const classes = schoolClasses.filter((x) => x.schoolId === schoolId && x.enabled);
    const grades = [];
    schoolCourseGrades.filter((g) => g.schoolId === schoolId && g.status === 'PUBLISHED' && (!termId || g.termId === termId))
        .forEach((g) => {
            const student = schoolStudents.find((x) => x.id === g.studentId);
            if (student) grades.push({ majorId: student.majorId, totalScore: g.totalScore });
        });

    return rows.map((r) => {
        const majorGrades = grades.filter((y) => y.majorId === r.major.id);
        return {
            majorId: r.major.id, departmentId: r.major.departmentId, departmentName: r.dept.name,
            majorCode: r.major.code, majorName: r.major.name,
            studentCount: students.filter((y) => y.majorId === r.major.id).length,
            classCount: classes.filter((y) => y.majorId === r.major.id).length,
            publishedGradeCount: majorGrades.length,
            averagePublishedScore: majorGrades.length === 0 ? null
                : roundToEven(majorGrades.reduce((sum, y) => sum + y.totalScore, 0) / majorGrades.length, 2)
        };
    });
}

// 学生预警：阈值 clamp[1,100]，reasons 文案与排序照服务（(缺勤+不及格) desc → 学号 asc）
function dashWarningsOf(schoolId, termId, absenceThreshold, failedCourseThreshold) {
    const term = dashTermOf(schoolId, termId);
    if (!term) return { error: '学期不存在，且当前学校未设置当前学期。' };
    const absence = Math.min(Math.max(absenceThreshold, 1), 100);
    const failed = Math.min(Math.max(failedCourseThreshold, 1), 100);
    const students = [];
    schoolStudents.filter((x) => x.schoolId === schoolId && x.enabled).forEach((s) => {
        const dept = schoolDepartments.find((x) => x.id === s.departmentId);
        const major = schoolMajors.find((x) => x.id === s.majorId);
        const klass = schoolClasses.find((x) => x.id === s.classId);
        if (dept && major && klass) {
            students.push({ id: s.id, studentNo: s.studentNo, name: s.name, departmentName: dept.name,
                majorName: major.name, className: klass.name });
        }
    });
    if (students.length === 0) return { rows: [] };
    const studentIds = students.map((x) => x.id);
    const sessionIds = schoolClassSessions.filter((x) => x.schoolId === schoolId && x.termId === term.id).map((x) => x.id);
    const absenceMap = {};
    schoolAttendanceRecords.forEach((a) => {
        if (studentIds.indexOf(a.studentId) >= 0 && sessionIds.indexOf(a.sessionId) >= 0 && a.status === 'ABSENT') {
            absenceMap[a.studentId] = (absenceMap[a.studentId] || 0) + 1;
        }
    });
    const failedMap = {};
    schoolCourseGrades.forEach((g) => {
        if (g.schoolId === schoolId && g.termId === term.id && studentIds.indexOf(g.studentId) >= 0 &&
            g.status === 'PUBLISHED' && Number(g.totalScore) < 60) {
            failedMap[g.studentId] = (failedMap[g.studentId] || 0) + 1;
        }
    });

    return {
        rows: students.map((student) => {
            const absenceCount = absenceMap[student.id] || 0;
            const failedCount = failedMap[student.id] || 0;
            const reasons = [];
            if (absenceCount >= absence) reasons.push(`缺勤 ${absenceCount} 次`);
            if (failedCount >= failed) reasons.push(`不及格课程 ${failedCount} 门`);
            return { studentId: student.id, studentNo: student.studentNo, studentName: student.name,
                departmentName: student.departmentName, majorName: student.majorName, className: student.className,
                absenceCount, failedCourseCount: failedCount, reasons };
        }).filter((x) => x.reasons.length > 0)
            .sort((a, b) => (b.absenceCount + b.failedCourseCount) - (a.absenceCount + a.failedCourseCount) ||
                String(a.studentNo).localeCompare(String(b.studentNo), 'en'))
    };
}

// .NET 的 Math.Round(decimal, 2) 默认 MidpointRounding.ToEven（四舍六入五成双），JS 的 Math.round 是"五入"，
// CalcTotal 的三项加权恰好落在半分位时两者会差一分（如 80.15*30/100 = 24.045），所以按银行家舍入实现
function roundToEven(value, digits) {
    const factor = Math.pow(10, digits);
    const scaled = value * factor;
    const floor = Math.floor(scaled);
    const diff = scaled - floor;
    const rounded = Math.abs(diff - 0.5) < 1e-9
        ? (floor % 2 === 0 ? floor : floor + 1)
        : Math.round(scaled);

    return rounded / factor;
}

// Core 的 CalcTotal：三项加权求和后**只对合计**取两位小数，方案缺失时用 30/20/50 兜底（grades 与 correct 共用）
function calcGradeTotal(usual, midterm, final, scheme) {
    return roundToEven(usual * scheme.usualWeight / 100 + midterm * scheme.midtermWeight / 100 +
        final * scheme.finalWeight / 100, 2);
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
    // DateOnly.Parse 除了形状还验真实日历：2025-13-45、2025-02-30 都是模型绑定错误而不是"合法日期"
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    const calendar = parts && new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
    if (!parts || calendar.getMonth() !== Number(parts[2]) - 1 || calendar.getDate() !== Number(parts[3])) {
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
    { code: 'erp', name: 'ERP', icon: 'iconfont icon-zu', description: '企业资源、采购、库存、销售、合同与预算。', homeMenuCode: 'erp.workbench', sort: 50 },
    { code: 'mes', name: 'MES', icon: 'iconfont icon-renwu', description: '制造执行、工单、设备、质量与生产现场。', homeMenuCode: 'mes.home', sort: 60 },
    { code: 'school', name: '学校管理', icon: 'iconfont icon-shizhong', description: '教务、教师、学生、排课、考试与成绩。', homeMenuCode: 'school.home', sort: 70 }
];

// 058 的回填按 code 前缀判域，桩用同一套规则，避免两边判定漂移
function businessSystemCodeOf(code) {
    if (/^(mall|oa|erp|mes|school)(\.|$)/.test(code)) return code.split('.')[0];
    if (/^(content|video|podcast|literature|social|community|member|game)(\.|$)/.test(code)) return 'community';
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

    // 桩专属：Literature 管理端已有 works / chapters / 两组 status / comments 端点（Core LiteratureAdminController），
    // ExtJS 落作品治理与评论治理两页。图标只用本仓库现有 class，正式菜单 SQL 归 Core，清单见交付文档。
    // 逐字对齐 Core 已写的两条种子（214000/214100 回复）：118 = 目录 sort 45 + 评论叶子 sort 20；
    // 119 = 作品叶子 sort 10、图标 x-fa fa-bookmark（避开与目录 fa-book 重复，该字形在 _icons.scss:145 有定义）。
    // 三行 permission_code 都是 literature.manage；处置另有 literature.audit（110 + ApiActionSyncService.cs:325-326），
    // 所以菜单码不能当 audit 门禁用。
    menu('m-literature', null, 'literature', '小说治理', 'literature', null, 'x-fa fa-book', 45, undefined, 'literature.manage'),
    menu('m-litwork', 'm-literature', 'literature.work', '作品治理', 'literature/work', 'literature/Work', 'x-fa fa-bookmark', 10, undefined, 'literature.manage'),
    menu('m-litcmt', 'm-literature', 'literature.comment', '评论治理', 'literature/comment', 'literature/Comment', 'x-fa fa-comments', 20, undefined, 'literature.manage'),

    menu('m-member', null, 'member', '会员运营', 'member', null, 'x-fa fa-id-card', 50),
    menu('m-membermanage', 'm-member', 'member.manage', '会员管理', 'member/manage', 'sys/Member', 'x-fa fa-crown', 10),

    // 桩专属：Core 侧 demo 系列已被 026:129 整批停用，这里留着只为走通 dyn: 与编译页两条分支
    menu('m-demo', null, 'demo', '演示', 'demo', null, 'x-fa fa-flask', 90),
    menu('m-grid', 'm-demo', 'demo.grid', 'Grid 示例', 'demo/grid', 'demo/Grid', 'x-fa fa-table', 10),
    menu('m-dyn', 'm-demo', 'demo.dyn', '动态页示例', 'demo/dyn', 'dyn:Demo', 'x-fa fa-bolt', 20),
    // 桩专属：ERP 域名下的九行，route/component/sort 照抄 066，icon 按 Core/sql/seed/030 的现状分两套
    // （030 只对先放开的五行逐行设了 x-fa，其余仍是 066 那条统一表达式的 iconfont icon-zu）
    // 九行现已全部启用：030 放开五行，Core/sql/seed/032_extjs_erp_menu_enable_second.sql 放开第二批四行
    // ERP 首页叶子：extjs 菜单集里 erp.home 是目录（ERP 基础资料，挂着往来单位/库存基础等子节点），
    // 不能同时当首页叶子，所以另起 erp.workbench 并把域 homeMenuCode 指过来。方案已回 Core 待定（见 10-05 完成记录）。
    menu('m-erp-workbench', null, 'erp.workbench', 'ERP 工作台', 'erp/workbench', 'erp/Home', 'iconfont icon-zhuye', 5, 'erp'),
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
    menu('m-wf-app', 'm-wf-root', 'workflow.applications', '流程应用', 'workflow/applications', 'workflow/Applications', 'x-fa fa-project-diagram', 10, 'oa'),
    menu('m-wf-route', 'm-wf-root', 'workflow.routes', '流程路由', 'workflow/routes', 'workflow/Routes', 'x-fa fa-route', 20, 'oa'),
    menu('m-wf-inst', 'm-wf-root', 'workflow.instances', '流程实例', 'workflow/instances', 'workflow/Instances', 'x-fa fa-tasks', 30, 'oa')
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
// 新增公文叶：C 类详情页，权限码取 Core seed 042/079 的 oa.official-document（与 oa.manage 不同码），
// 排序 50 避开已被会议占用的 40；正式 extjs 菜单 SQL 由 Core 落库，桩先自加镜像叶。
menus.push(
    menu('m-oa-admin', null, 'oa.admin', '行政管理', 'oa', null, 'x-fa fa-building', 30, 'oa'),
    menu('m-oa-notice', 'm-oa-admin', 'oa.notice', '公告管理', 'oa/notices', 'oa/Notices', 'x-fa fa-bullhorn', 10, 'oa'),
    menu('m-oa-request', 'm-oa-admin', 'oa.request', '行政单据', 'oa/requests', 'oa/Requests', 'x-fa fa-clipboard-list', 20, 'oa'),
    menu('m-oa-room', 'm-oa-admin', 'oa.meeting-room', '会议室', 'oa/rooms', 'oa/Rooms', 'x-fa fa-door-open', 30, 'oa'),
    menu('m-oa-meeting', 'm-oa-admin', 'oa.meeting', '会议管理', 'oa/meetings', 'oa/Meetings', 'x-fa fa-users', 40, 'oa'),
    menu('m-oa-official-doc', 'm-oa-admin', 'oa.official-document', '公文管理', 'oa/official-documents', 'oa/OfficialDocuments', 'x-fa fa-file-signature', 50, 'oa'),
    // 印章两叶：043 明确"客户端页面落地前不提前创建菜单"，所以 extjs 菜单码仓库里没有落库 SQL，桩先自加镜像叶。
    // 两叶的接口权限码都是 oa.seal.manage（043 的两条 UPDATE），与菜单码不同名 ⇒ 必须显式传第 10 个参数
    menu('m-oa-seal', 'm-oa-admin', 'oa.seal', '印章台账', 'oa/seals', 'oa/Seals', 'x-fa fa-stamp', 60, 'oa', 'oa.seal.manage'),
    menu('m-oa-seal-request', 'm-oa-admin', 'oa.seal-request', '用印申请执行', 'oa/seal-requests', 'oa/SealRequests', 'x-fa fa-clipboard-check', 70, 'oa', 'oa.seal.manage'),
    // 车辆两叶：058 同样"客户端页面落地前不提前创建菜单"，extjs 菜单码仓库里没有落库 SQL，桩先自加镜像叶。
    // 两叶的接口权限码都是 oa.vehicle.manage（058 的 manage 那条 UPDATE）⇒ 显式传第 10 个参数；
    // 派车/出车/归车是 oa.vehicle.dispatch，按权限在页内门控，不单列菜单码
    menu('m-oa-vehicle', 'm-oa-admin', 'oa.vehicle', '车辆台账', 'oa/vehicles', 'oa/Vehicles', 'x-fa fa-truck', 80, 'oa', 'oa.vehicle.manage'),
    menu('m-oa-vehicle-request', 'm-oa-admin', 'oa.vehicle-request', '用车派车执行', 'oa/vehicle-requests', 'oa/VehicleRequests', 'x-fa fa-route', 90, 'oa', 'oa.vehicle.manage'),
    // 资产与证照两叶：056/053 同样"用户借还由保管员身份校验，不另造后台权限"⇒ 只有一个页面码，
    // 借出/归还属用户端链路，管理端没有对应端点，所以两页都是纯台账（列表 + save），不单列动作码
    menu('m-oa-asset', 'm-oa-admin', 'oa.asset', '资产台账', 'oa/assets', 'oa/Assets', 'x-fa fa-boxes', 100, 'oa', 'oa.asset.manage'),
    menu('m-oa-certificate', 'm-oa-admin', 'oa.certificate', '证照台账', 'oa/certificates', 'oa/Certificates', 'x-fa fa-id-card', 110, 'oa', 'oa.certificate.manage'),
    // 用品两叶：050 表头"客户端页面未完成前不创建占位菜单"，extjs 菜单码仓库里没有落库 SQL，桩先自加镜像叶。
    // 两叶的接口权限码都是 oa.supply.manage（050 的第一条 UPDATE）⇒ 显式传第 10 个参数；
    // 补库存 oa.supply.stock-in、发放 oa.supply.issue 按权限在页内门控，不单列菜单码
    menu('m-oa-supply', 'm-oa-admin', 'oa.supply', '办公用品台账', 'oa/supplies', 'oa/Supplies', 'x-fa fa-cube', 120, 'oa', 'oa.supply.manage'),
    menu('m-oa-supply-request', 'm-oa-admin', 'oa.supply-request', '领用发放执行', 'oa/supply-requests', 'oa/SupplyRequests', 'x-fa fa-hand-holding', 130, 'oa', 'oa.supply.manage'),
    // 访客叶：079 给 adminweb 落库的菜单码是 oa.visitor、permission_code 也写成菜单码本身，
    // 但 060 要求 /api/v1/admin/oa/visitors% 的接口码是 oa.visitor.manage ⇒ 真机上只勾菜单那一行的角色能看见页面、
    // 列表请求先 403。桩里显式把 permissionCode 设成 manage，保证"看得见菜单 = 调得动接口"这条能被页面验证，
    // 分叉本身已回 CoreAgent（见 20261017 回复）。
    menu('m-oa-visitor', 'm-oa-admin', 'oa.visitor', '访客到访办理', 'oa/visitors', 'oa/Visitors', 'x-fa fa-user-check', 140, 'oa', 'oa.visitor.manage')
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

// School 首页（Core 060_school_business_menu.sql:11 的 extjs 行）：顶层 school.home，sort 10，permissionCode 同 code。
// 026 整域停用后 081 尚未补这一叶，页面落地后再请 Core 定向放开。
menus.push(
    menu('m-school-home', null, 'school.home', '学校首页', 'school/home', 'school/Home', 'iconfont icon-zhuye', 10, 'school')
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
    // 师生档案（Core 060 extjs 行逐字镜像）；账号绑定叶由 065 种出，本轮按原值镜像。
    menu('m-school-people', null, 'school.people', '师生档案', 'school/people', null, 'iconfont icon-yonghurenwu', 40, 'school'),
    menu('m-school-people-teacher', 'm-school-people', 'school.people.teacher', '教师', 'school/people/teacher', 'school/people/Teacher', 'iconfont icon-yonghu', 10, 'school'),
    menu('m-school-people-student', 'm-school-people', 'school.people.student', '学生', 'school/people/student', 'school/people/Student', 'iconfont icon-yonghu1', 20, 'school'),
    // 065:19 的 extjs 行逐字：code/权限码 school.people.binding、route school/people/binding、
    // component school/people/AccountBinding、icon iconfont icon-lianjiehebing、sort 30。与运行时映射（ApiActionSyncService.cs:241）同码。
    menu('m-school-people-binding', 'm-school-people', 'school.people.binding', '账号绑定',
        'school/people/binding', 'school/people/AccountBinding', 'iconfont icon-lianjiehebing', 30, 'school')
);

// 教学运行（Core 060_school_business_menu.sql 的 extjs 行：school.teaching 目录 sort 50 + 四叶，四叶已全部建页）。
// 后四叶由 064_school_attendance_exam_grade.sql:155-158 种出（实际课次 / 考勤 / 考试 / 成绩，sort 50-80），已全部镜像。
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
        'school/teaching/attendance', 'school/teaching/Attendance', 'iconfont icon-cc-yes', 60, 'school'),
    menu('m-school-teaching-exam', 'm-school-teaching', 'school.teaching.exam', '考试',
        'school/teaching/exam', 'school/teaching/Exam', 'iconfont icon-neirongxiezuo', 70, 'school'),
    menu('m-school-teaching-grade', 'm-school-teaching', 'school.teaching.grade', '成绩',
        'school/teaching/grade', 'school/teaching/Grade', 'iconfont icon-paixu', 80, 'school')
);

// 学生事务（063 种 extjs school.student 目录；026 曾整域停用 School，036 只把 school.student 目录重新放开）。
// 学籍异动叶由 036 逐字种出：route school/student/academic-changes、**component school/AcademicChange（不在 student 子目录）**、
// icon x-fa fa-sync-alt（主题打包的是 Font Awesome 5，FA6 名画不出字形却仍占 16+6 图标位）、sort 30、permissionCode 同 code；审核动作 school.student.academic-change.review。
// dormitory 叶（063 已种）等对应页落地再镜像，不预建空入口；leave 叶按 064:159 镜像（sort 20、icon icon-renwu）。
menus.push(
    menu('m-school-student', null, 'school.student', '学生事务', 'school/student', null, 'iconfont icon-yonghu1', 60, 'school'),
    menu('m-school-student-leave', 'm-school-student', 'school.student.leave', '学生请假',
        'school/student/leave', 'school/student/Leave', 'iconfont icon-renwu', 20, 'school'),
    // 063 的 extjs 行：宿舍分配 / route school/student/dormitory / component school/student/Dormitory / icon icon-zhuye / sort 10
    menu('m-school-student-dormitory', 'm-school-student', 'school.student.dormitory', '宿舍分配',
        'school/student/dormitory', 'school/student/Dormitory', 'iconfont icon-zhuye', 10, 'school'),
    menu('m-school-student-academic-change', 'm-school-student', 'school.student.academic-change', '学籍异动',
        'school/student/academic-changes', 'school/AcademicChange', 'x-fa fa-sync-alt', 30, 'school'),
    // 奖惩：Core 只登记了接口权限与高风险动作（seed/041，注释写着"页面未开发，不创建或启用菜单"），
    // extjs 菜单行还没有 → 本页先自加镜像叶，清单已回 Core 落 SQL 并补进 seed/081 启用白名单。
    menu('m-school-student-award-discipline', 'm-school-student', 'school.student.award-discipline', '学生奖惩',
        'school/student/award-discipline', 'school/student/AwardDiscipline', 'x-fa fa-medal', 40, 'school'),
    // 资助页的菜单行 Core 已在 068_extjs_school_mall_menu_contract.sql 逐字登记（名称「奖学金与资助」、
    // route school/student/aid、component school/student/Aid、icon x-fa fa-hand-holding-heart、sort 50），
    // 但同一条 seed 里 visible/enabled 都是 false（"客户端页面不存在时保持隐藏停用"）。页面本轮落地，
    // 桩按 068 的原值自加并置为可见启用，放开正式库那一行仍由 Core 做（启用白名单同 081 那条流程）。
    menu('m-school-student-aid', 'm-school-student', 'school.student.aid', '奖学金与资助',
        'school/student/aid', 'school/student/Aid', 'x-fa fa-hand-holding-heart', 50, 'school'),
    // 毕业资格叶同样已在 068 逐字登记（名称「毕业资格」、route school/student/graduation、
    // component school/student/Graduation、icon x-fa fa-graduation-cap、sort 60），visible/enabled 也还是 false；
    // 桩镜像原值并置为可见启用，正式库放开走 Core 的启用增量（同 107 资助那一刀的流程）
    menu('m-school-student-graduation', 'm-school-student', 'school.student.graduation', '毕业资格',
        'school/student/graduation', 'school/student/Graduation', 'x-fa fa-graduation-cap', 60, 'school')
);

function menu(id, parentId, code, name, route, component, icon, sort, businessSystemCode, permissionCode) {
    return {
        id, parentId, systemCode: 'extjs', code, name, route, component, icon, sort,
        businessSystemCode: businessSystemCode || businessSystemCodeOf(code),
        // 绝大多数叶子的菜单码就是接口码（Core sql/seed/006 第 32 行的口径），只有 Literature 这类
        // 一个模块权限挂多条菜单的情况需要覆盖：118 号种子里三行的 permission_code 都是 literature.manage
        permissionCode: permissionCode || code,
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

// UserController 的两个批量入口自己 catch UserFriendlyException，回 400 + InvalidArgument(1000001) 且原文回显，
// 不走全局过滤器那条 403/1300001，也不是 fail(res,400) 的固定"请求参数错误。"。
// 客户端"保留选择并显示具体原因"就依赖这条回显，桩里收成固定文案等于把要测的东西测不到。
function failArg(res, message) {
    return sendRaw(res, 400, { success: false, msg: message, code: 1000001, data: null });
}

// CheckPermissionAsync 的 403 分支：StatusCode(403, Fail($"你没有{action}的权限。", Forbidden=1200001))
function failPerm(res, message) {
    return sendRaw(res, 403, { success: false, msg: message, code: 1200001, data: null });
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

// ===== ERP 大屏快照：字段逐条照 Core/modules/ERP/Hui.Core.ERP.Application.Contracts/ErpDashboardDtos.cs =====
// finance.canView=false 与 receivable / supplierResponses / asn 的 available=false 都是 ErpDashboardService 里的
// 固定降级分支（Reason 原文照抄），保留是为了让界面能区分"权限不足"和"事实模型未落地"两种非空态。
// risks 里 code=low-stock 那条 Core 当前不产出（service 只加 project-overdue / payable-overdue / po-overdue 三种 danger），
// 放进来只为验 level 默认值与告警配色，前端不得按 code 分支。
const erpDashboardMeta = (refreshAfterSec) => {
    const now = new Date().toISOString();

    return {
        generatedAt: now,
        dataAsOf: now,
        timezone: 'UTC',
        period: 'current',
        isDemo: false,
        refreshAfterSec,
        staleAfterSec: Math.max(refreshAfterSec * 3, 60)
    };
};

const erpMoney = (...pairs) => pairs.map(([currencyCode, amount]) => ({ currencyCode, amount }));

const erpStatusCounts = (pairs) => pairs.map(([status, count]) => ({ status, count }));

function erpExecutiveSnapshot() {
    return {
        meta: erpDashboardMeta(45),
        procurement: {
            orderCount: 128,
            openOrderCount: 37,
            orderedAmounts: erpMoney(['CNY', 8421500.5], ['USD', 214000]),
            receivedAmounts: erpMoney(['CNY', 6120400.8], ['USD', 158000]),
            statuses: erpStatusCounts([['DRAFT', 12], ['SUBMITTED', 9], ['APPROVED', 70], ['RECEIVING', 37]])
        },
        sales: {
            orderCount: 96,
            openOrderCount: 21,
            statuses: erpStatusCounts([['DRAFT', 8], ['SUBMITTED', 5], ['APPROVED', 62], ['DELIVERING', 21]])
        },
        inventory: { materialCount: 1842, lowStockMaterialCount: 27 },
        finance: {
            canView: false, unavailableReason: '无财务大屏权限。',
            outstandingPayables: [], paidAmounts: []
        },
        receivable: { available: false, reason: 'ERP 当前尚未落应收事实模型。' },
        contracts: { contractCount: 64, signedCount: 41, signedAmounts: erpMoney(['CNY', 12840000], ['USD', 420000]) },
        budget: { available: true, reason: null },
        projects: { projectCount: 18, activeCount: 11, overdueCount: 3 },
        risks: [
            {
                code: 'project-overdue', level: 'danger', title: '项目计划逾期',
                description: '启用项目已超过计划结束日期。', count: 3
            },
            {
                code: 'low-stock', level: 'warning', title: '库存低于安全线',
                description: '物料当前库存低于安全库存线。', count: 27
            }
        ],
        recentEvents: [
            { type: 'purchase-order', title: 'PO-2026-0128', description: 'APPROVED', occurredAt: new Date(Date.now() - 26 * 60000).toISOString() },
            { type: 'goods-receipt', title: 'GR-2026-0212', description: 'PARTIAL', occurredAt: new Date(Date.now() - 74 * 60000).toISOString() },
            { type: 'sales-order', title: 'SO-2026-0096', description: 'DELIVERING', occurredAt: new Date(Date.now() - 155 * 60000).toISOString() },
            { type: 'purchase-order', title: 'PO-2026-0127', description: 'DRAFT', occurredAt: new Date(Date.now() - 3 * 3600000).toISOString() }
        ]
    };
}

function erpSupplyChainSnapshot() {
    const ranking = erpSuppliers.slice(0, 3).map((supplier, index) => ({
        supplierId: supplier.id,
        supplierName: supplier.name,
        orderCount: 34 - index * 9,
        openOrderCount: 11 - index * 3,
        overdueOrderCount: index === 0 ? 3 : 0,
        orderedAmounts: erpMoney(['CNY', 2140000 - index * 480000])
    }));

    return {
        meta: erpDashboardMeta(30),
        rfq: { totalCount: 24, publishedCount: 15, deadlinePassedCount: 4 },
        quotations: { totalCount: 61, submittedCount: 38 },
        purchaseOrders: {
            totalCount: 128, pendingCount: 37, overdueCount: 6,
            totalLineCount: 512, completedLineCount: 431, fulfillmentRate: 0.8418,
            orderedAmounts: erpMoney(['CNY', 8421500.5], ['USD', 214000])
        },
        supplierResponses: { available: false, reason: 'PartnerPortal 供应商响应事实尚未落地。' },
        asn: { available: false, reason: 'ASN 事实模型尚未落地。' },
        receipts: { receiptCount: 212, lineCount: 486, rejectedLineCount: 11, cleanReceiptRate: 0.9774 },
        finance: {
            canView: true, unavailableReason: null,
            outstandingPayables: erpMoney(['CNY', 1980400.25], ['USD', 62000]),
            paidAmounts: erpMoney(['CNY', 4140000], ['USD', 96000])
        },
        supplierRanking: ranking,
        risks: [
            {
                code: 'po-overdue', level: 'danger', title: '采购订单交付逾期',
                description: '订单已超过预计到货日期且未全部收货。', count: 6
            }
        ]
    };
}

// 我的待办镜像 Core WorkItemController（用户端路由 api/v1/work-items）：字段逐条照 WorkItemDto /
// WorkItemActionDto，不额外塞前端好读的字段。createdAt/dueAt 按当前时间倒推，
// 首页「6 小时前」「已超期」这类相对口径才不会随桩的编写日期失真。
function hoursFromNow(hours) {
    return new Date(Date.now() + hours * 3600e3).toISOString();
}

function workItemAction(code, label, behavior, isPrimary, permissionCode) {
    return {
        code, label, behavior, isPrimary,
        requiredPermissionCode: permissionCode ?? null,
        eligible: true, enabled: true, requiresClaim: false, disabledReason: null
    };
}

const workItems = [
    {
        id: 'wi-1', source: 'erp-purchase-request-sourcing', sourceItemId: 'pr-1001', kind: 'approval',
        businessSystemCode: 'erp', requiredPermissionCode: 'erp.purchase.request.approve',
        bizType: 'erp.purchase.request', bizId: 'pr-1001',
        contextType: null, contextId: null, contextCode: null, contextName: null,
        title: '生产部请购单 PR-1001 待审批', summary: '金额 CNY 86,400.00，需求日期 10-12',
        actionLabel: '去处理',
        actions: [
            workItemAction('erp.purchase.request.open', '查看请购单', 'navigate', true, 'erp.purchase.request.approve'),
            workItemAction('workflow.approve', '同意', 'command', false, 'erp.purchase.request.approve')
        ],
        priority: 'high', revision: 3, assignmentType: 'role', handleMode: 'dedicated',
        isClaimed: false, claimedByMe: false, canClaim: false, canRelease: false,
        claimedAt: null, dueAt: hoursFromNow(20), createdAt: hoursFromNow(-6), isOverdue: false
    },
    {
        id: 'wi-2', source: 'workflow', sourceItemId: 'task-2002', kind: 'approval',
        businessSystemCode: 'erp', requiredPermissionCode: 'erp.purchase.order.approve',
        bizType: 'erp.purchase.order', bizId: 'po-2002',
        contextType: null, contextId: null, contextCode: null, contextName: null,
        title: '采购订单 PO-2002 待审批', summary: '供应商：青岛华信物资有限公司',
        actionLabel: '去审批',
        actions: [workItemAction('workflow.task.open', '打开任务', 'navigate', true, 'erp.purchase.order.approve')],
        priority: 'normal', revision: 1, assignmentType: 'user', handleMode: 'dedicated',
        isClaimed: true, claimedByMe: true, canClaim: false, canRelease: true,
        claimedAt: hoursFromNow(-30), dueAt: hoursFromNow(-8), createdAt: hoursFromNow(-32), isOverdue: true
    },
    {
        id: 'wi-3', source: 'workflow', sourceItemId: 'task-2100', kind: 'approval',
        businessSystemCode: 'erp', requiredPermissionCode: 'erp.finance.payment.approve',
        bizType: 'erp.payment.request', bizId: 'pay-2100',
        contextType: null, contextId: null, contextCode: null, contextName: null,
        title: '付款申请 PAY-2100 待复核', summary: 'CNY 412,000.00，账期 11-05',
        actionLabel: '去复核',
        actions: [workItemAction('workflow.approve', '同意', 'command', true, 'erp.finance.payment.approve')],
        priority: 'normal', revision: 2, assignmentType: 'role', handleMode: 'shared-any',
        isClaimed: false, claimedByMe: false, canClaim: true, canRelease: false,
        claimedAt: null, dueAt: hoursFromNow(48), createdAt: hoursFromNow(-26), isOverdue: false
    },
    {
        id: 'wi-4', source: 'oa-task', sourceItemId: 'task-3301', kind: 'task',
        businessSystemCode: 'oa', requiredPermissionCode: 'oa.project.task',
        bizType: 'oa.project.task', bizId: 'task-3301',
        contextType: 'oa.project', contextId: 'proj-10', contextCode: 'PJ-2026-10', contextName: '年度设备大修项目',
        title: '完成设备大修进度填报', summary: '第 3 阶段，负责人：王工',
        actionLabel: '去填报',
        actions: [workItemAction('oa.task.complete', '标记完成', 'command', true, 'oa.project.task')],
        priority: 'normal', revision: 1, assignmentType: 'user', handleMode: 'dedicated',
        isClaimed: false, claimedByMe: false, canClaim: false, canRelease: false,
        claimedAt: null, dueAt: hoursFromNow(4), createdAt: hoursFromNow(-50), isOverdue: false
    },
    {
        id: 'wi-5', source: 'workflow', sourceItemId: 'task-4102', kind: 'approval',
        businessSystemCode: 'oa', requiredPermissionCode: 'oa.leave.approve',
        bizType: 'oa.leave', bizId: 'leave-4102',
        contextType: null, contextId: null, contextCode: null, contextName: null,
        title: '李强的年假申请待审批', summary: '10-09 至 10-11，共 3 天',
        actionLabel: '去审批',
        actions: [
            workItemAction('workflow.approve', '同意', 'command', true, 'oa.leave.approve'),
            workItemAction('workflow.reject', '驳回', 'command', false, 'oa.leave.approve')
        ],
        priority: 'normal', revision: 1, assignmentType: 'role', handleMode: 'claimable',
        isClaimed: false, claimedByMe: false, canClaim: true, canRelease: false,
        claimedAt: null, dueAt: null, createdAt: hoursFromNow(-3), isOverdue: false
    },
    {
        id: 'wi-6', source: 'workflow', sourceItemId: 'task-5207', kind: 'confirmation',
        businessSystemCode: 'erp', requiredPermissionCode: 'erp.receipt.confirm',
        bizType: 'erp.receipt', bizId: 'rcv-5207',
        contextType: null, contextId: null, contextCode: null, contextName: null,
        title: '收货单 RCV-5207 待确认', summary: '3 行物料，2 行待验',
        actionLabel: '去确认',
        actions: [workItemAction('workflow.task.open', '打开单据', 'navigate', true, 'erp.receipt.confirm')],
        priority: 'normal', revision: 1, assignmentType: 'role', handleMode: 'dedicated',
        isClaimed: false, claimedByMe: false, canClaim: false, canRelease: false,
        claimedAt: null, dueAt: hoursFromNow(-2), createdAt: hoursFromNow(-74), isOverdue: true
    }
];

// 过滤照 WorkItemQuery：source / kind / businessSystemCode / claimState / keyword 五个可选条件
function filterWorkItems(query) {
    const keyword = (query.keyword || '').trim();

    return workItems.filter((item) => {
        if (query.source && item.source !== query.source) return false;
        if (query.kind && item.kind !== query.kind) return false;
        if (query.businessSystemCode && item.businessSystemCode !== query.businessSystemCode) return false;
        if (query.claimState === 'mine' && !item.claimedByMe) return false;
        if (query.claimState === 'unclaimed' && item.isClaimed) return false;
        if (keyword && !`${item.title}${item.summary || ''}${item.contextName || ''}`.includes(keyword)) return false;
        return true;
    });
}

function workItemSummary(rows) {
    const kinds = {};

    rows.forEach((item) => {
        kinds[item.kind] = (kinds[item.kind] || 0) + 1;
    });

    return {
        totalCount: rows.length,
        overdueCount: rows.filter((item) => item.isOverdue).length,
        kinds: Object.entries(kinds).map(([kind, count]) => ({ kind, count }))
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

// Core UserService.ExecuteBatchAsync（Application/Users/UserService.cs:321-386）的镜像：
// ids 去重并排序、缺失只计数不阻断、保护类错误整批拒绝，三段文案逐字照抄，
// 因为客户端要"保留选择并显示具体原因"，改一个字就对不上真机。
const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';

// 有效管理员 = 用户→启用角色→固定角色 code=='ADMINISTRATOR'，Core 明确不能只看 SYSTEM_ADMIN 角色码
function administratorIds(ids) {
    return [...new Set(ids.filter((id) => (userRoles[id] || []).some((roleId) => {
        const role = roles.find((r) => r.id === roleId);

        return role && role.enabled && (role.fixedRoleIds || []).some((fixedId) =>
            (fixedRoles.find((f) => f.id === fixedId) || {}).code === 'ADMINISTRATOR');
    })))];
}

function runUserBatch(body, entry, deleteMode) {
    const raw = body && body.ids;
    if (!raw || raw.length < 1 || raw.length > 500 || raw.includes(EMPTY_GUID)) {
        return { fail: '请选择1至500个有效用户后操作。' };
    }
    if (deleteMode && (!entry || !entry.userId || entry.userId === EMPTY_GUID)) {
        return { fail: '无法识别当前操作账号，请重新登录。' };
    }

    const ids = [...new Set(raw)].sort(),
        found = users.filter((u) => ids.includes(u.id)).sort((a, b) => (a.id < b.id ? -1 : 1)),
        existingIds = found.map((u) => u.id),
        missingIds = ids.filter((id) => !existingIds.includes(id));
    let unchanged = 0,
        changedIds = existingIds;

    if (deleteMode) {
        if (existingIds.includes(entry.userId)) return { fail: '不能删除当前登录账号，请取消选择后重试。' };
        if (administratorIds(existingIds).length) return { fail: '所选用户包含有效管理员账号，请取消选择后重试。' };
        found.forEach((user) => users.splice(users.indexOf(user), 1));
    } else {
        if (found.some((u) => u.state === 2)) return { fail: '所选用户包含已注销账号，不能重新启用，请取消选择后重试。' };
        if (found.some((u) => u.state !== 0 && u.state !== 1)) return { fail: '所选用户存在无法识别的状态，请先核对数据。' };
        changedIds = found.filter((u) => u.state !== 1).map((u) => u.id);
        unchanged = found.length - changedIds.length;
        changedIds.forEach((id) => users.find((u) => u.id === id).state = 1);
    }

    return {
        result: {
            requestedCount: ids.length,
            successCount: changedIds.length,
            unchangedCount: unchanged,
            missingCount: missingIds.length,
            missingIds
        }
    };
}

// CheckPermissionAsync：内部两步登录的 token 决定权限码，'*'（hui）放行全部
function permMissing(entry, code, action) {
    const codes = permCodesOf(entry);

    return codes.includes('*') || codes.includes(code) ? null : `你没有${action}的权限。`;
}

// 通用那一档是 AdminPermissionMiddleware：命中不到 sys_api_action.permission_code 就固定回
// 「无权限执行该操作。」，不像 UserController 自检那样把动作名拼进文案，所以这里只判命中、不造文案
function permAllowed(entry, code) {
    const codes = permCodesOf(entry);

    return codes.includes('*') || codes.includes(code);
}

function upsertRole(body) {    if (!body.code || !body.name) return null;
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

// ===== DEV24-CRM：Core CrmLeadAdminController（api/v1/admin/crm，统一权限 crm.manage）。
// 形状照 CrmLeadAdminService：编辑按 expectedRevision 条件更新；负责人限本组织在职员工；
// 跟进 commandId 幂等重放，同命令不同内容/时间/操作者/原版本拒绝；组织取登录态，入参不带 orgId。
const crmLeads = [];
const crmActivities = [];
const crmSeedOwners = employees.filter((e) => e.orgId === 'o-root' && e.state === 1).slice(0, 3);
[
    { title: '港口设备年度维保合同续签', companyName: '宁波恒信机械有限公司', contactName: '陈经理',
        contactPhone: '13905740001', description: '现有维保合同 12 月到期，客户希望续签两年并增加备件条款。', owner: 0 },
    { title: '仓储管理系统扩容咨询', companyName: '舟山远洋物流集团', contactName: '刘主管',
        contactPhone: null, description: null, owner: 1 },
    { title: '新厂区网络改造意向', companyName: '东南精密制造股份公司', contactName: '赵工',
        contactPhone: '13805740002', description: '二期厂房计划明年三月交付，网络与监控需要整体规划。', owner: 2 }
].forEach((seed, i) => {
    const owner = crmSeedOwners[seed.owner],
        createdAt = new Date(Date.UTC(2026, 8, 20 + i, 2, 30)).toISOString(),
        lead = {
            id: guid(), orgId: 'o-root', title: seed.title, companyName: seed.companyName,
            contactName: seed.contactName, contactPhone: seed.contactPhone,
            ownerUserId: owner.userId, description: seed.description,
            revision: 1 + i, createdBy: crmSeedOwners[0].userId, createdAt,
            updatedAt: i > 0 ? new Date(Date.UTC(2026, 9, 8, 6, 0)).toISOString() : null
        };

    crmLeads.push(lead);
    if (i === 0) {
        crmActivities.push({
            id: guid(), orgId: lead.orgId, leadId: lead.id, commandId: guid(),
            content: '电话初步沟通，对方约下周上门演示。', occurredAt: new Date(Date.UTC(2026, 8, 22, 3, 0)).toISOString(),
            leadRevision: lead.revision, createdBy: owner.userId,
            createdAt: new Date(Date.UTC(2026, 8, 22, 3, 5)).toISOString()
        });
    }
});

// 负责人/跟进人姓名按当前组织回填，不跨组织反查（Core SetOwnerNamesAsync 同口径）
const crmOwnerNameOf = (orgId, userId) => {
    const employee = employees.find((e) => e.orgId === orgId && e.userId === userId);

    return employee ? employee.name : null;
};

const crmLeadDto = (row) => ({
    id: row.id, title: row.title, companyName: row.companyName, contactName: row.contactName,
    contactPhone: row.contactPhone, ownerUserId: row.ownerUserId,
    ownerName: crmOwnerNameOf(row.orgId, row.ownerUserId), description: row.description,
    revision: row.revision, createdAt: row.createdAt, updatedAt: row.updatedAt
});

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const query = Object.fromEntries(url.searchParams.entries());

    if (req.method === 'OPTIONS') return sendRaw(res, 204, null);

    if (path === '/internal/auth/prepare' && req.method === 'POST') {
        const body = await readBody(req);
        // hui 是布局管理员；user002 无角色、非管理员，用来验跨用户的布局可见性与越权分支；
        // user003 挂小说治理员 + 印章管理员 + 车辆管理员 + 用品管理员，用来验"能查不能处置/执行"这一档
        // （literature.manage、oa.seal.manage、oa.vehicle.manage、oa.supply.manage 有，处置/执行/派车/补库存/发放码无）
        const loginAccounts = ['hui', 'user002', 'user003'];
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
        // 列权限以角色为权限组：桩里给 hui 全部启用角色；user002 只给用户管理员，用来验权限反推的业务域收窄；
        // user003 给小说治理员 + 印章管理员 + 车辆管理员，用来验"有 manage 没有处置/执行/派车码"这一档
        // （literature.audit、oa.seal.execute、oa.vehicle.dispatch、oa.supply.stock-in/issue 都缺）
        const memberRoles = account === 'hui' ? roles.filter((r) => r.enabled).map((r) => r.id)
            : account === 'user003' ? ['r-lit-mgr', 'r-oa-seal', 'r-oa-vehicle', 'r-oa-supply'] : ['r-user-mgr'];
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

    // 管理端：System 与 Job、内容治理（Blog/Forum/Space/Social/Chat）、会员、存储台账、CRM 共用这一层鉴权
    // （Core 的 crm 路由统一走 crm.manage，桩的菜单种子还没有 CRM 行，先按登录态放行）
    const adminModuleRe = /^\/admin\/(blog|forum|space|social|members|video|podcast|literature|chat|storage|erp|crm)(\/|$)/;
    if (path.startsWith('/admin/system/') || path.startsWith('/admin/jobs') || adminModuleRe.test(path)) {
        if (!internalUser(req)) return fail(res, 401, '未登录或票据失效');

        if (path === '/admin/system/users' && req.method === 'GET') {
            return send(res, 200, page(pagedUsers(query), query));
        }
        if (path === '/admin/system/users/save' && req.method === 'POST') {
            const body = await readBody(req);
            // Core SaveAsync 的注销保护（UserService.cs:209-210）：已注销账号不能通过编辑恢复。
            // 这条走全局业务异常包络（403 + 1300001 + 后端原文），和 MVC 校验的 400 固定文案不是一条路径。
            const target = body.id && users.find((u) => u.id === body.id);
            if (target && target.state === 2 && body.state !== 2) {
                return failBiz(res, '账号已注销，不能通过编辑用户恢复，请取消本次保存。');
            }
            const id = upsertUser(body);
            if (!id) return fail(res, 400, '账号与姓名为必填项');
            return send(res, 200, id);
        }
        if (path === '/admin/system/users/batch-enable' && req.method === 'POST') {
            const entry = internalUser(req),
                denied = permMissing(entry, 'system.user.batch-enable', '批量启用用户');
            if (denied) return failPerm(res, denied);
            const out = runUserBatch(await readBody(req), entry, false);
            return out.fail ? failArg(res, out.fail) : send(res, 200, out.result);
        }
        if (path === '/admin/system/users/batch-delete' && req.method === 'POST') {
            const entry = internalUser(req),
                denied = permMissing(entry, 'system.user.batch-delete', '批量删除用户');
            if (denied) return failPerm(res, denied);
            const out = runUserBatch(await readBody(req), entry, true);
            return out.fail ? failArg(res, out.fail) : send(res, 200, out.result);
        }
        if (path.startsWith('/admin/system/users/') && req.method === 'DELETE') {
            // Core 现在让单删复用同一条保护路径（DeleteAsync → BatchDeleteAsync([id])），
            // 所以不存在的 Id 不再报"用户不存在"，而是 200 + 计数里记缺失
            const out = runUserBatch({ ids: [path.split('/').pop()] }, internalUser(req), true);
            return out.fail ? failArg(res, out.fail) : send(res, 200, null);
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
                    id: guid(), userId: u.id, userName: notifyUserNameOf(u.id), isBroadcast: false, title, content,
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

        // ===== 小说治理：Core LiteratureAdminController 的六条端点（works / chapters / 两组 status / comments 两组）
        // 权限码按 ApiActionSyncService.cs:325-326 —— /api/v1/admin/literature 前缀是 literature.manage，
        // 以 /status 结尾的是 literature.audit；拒绝文案是 AdminPermissionMiddleware 固定那句，不是 UserController 自检那句
        // sendRaw 没有返回值，所以这里自己回 true 当"已经答过了"，调用方 return 即可
        const litDenied = (code) => {
            if (permAllowed(internalUser(req), code)) return false;
            failPerm(res, '无权限执行该操作。');
            return true;
        };

        if (path === '/admin/literature/works' && req.method === 'GET') {
            if (litDenied('literature.manage')) return;

            const keyword = (query.keyword || '').trim(),
                categoryName = (query.categoryName || '').trim(),
                status = shortOrNull(query.status);
            const list = literatureWorks
                .filter((x) => (status === null || x.status === status) &&
                    (!query.authorId || x.authorId === query.authorId) &&
                    (!categoryName || x.categoryName === categoryName) &&
                    (!keyword || x.title.includes(keyword) || (x.summary || '').includes(keyword)))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

            return send(res, 200, page(list.map(litWorkDtoOf), query));
        }
        // 章节列表：作品不存在先抛业务异常；Core 是 InnerJoin 卷 + 卷序号→章节序号排序（Service:69-78）
        const litChapterList = path.match(/^\/admin\/literature\/works\/([^/]+)\/chapters$/);
        if (litChapterList && req.method === 'GET') {
            if (litDenied('literature.manage')) return;

            const workId = litChapterList[1];
            if (!literatureWorks.some((w) => w.id === workId)) return failBiz(res, '作品不存在。');
            const list = literatureChapters
                .filter((x) => x.workId === workId && literatureVolumes.some((v) => v.id === x.volumeId))
                .map((x) => {
                    const volume = literatureVolumes.find((v) => v.id === x.volumeId);

                    return { id: x.id, workId: x.workId, volumeId: x.volumeId, volumeTitle: volume.title,
                        volumeSort: volume.sortOrder, title: x.title, sortOrder: x.sortOrder,
                        wordCount: x.wordCount, status: x.status, publishedAt: x.publishedAt };
                })
                .sort((a, b) => a.volumeSort - b.volumeSort || a.sortOrder - b.sortOrder);

            return send(res, 200, list);
        }

        // 三段校验的顺序照 Core：MVC 先挡 Reason（[Required, MinLength(2), MaxLength(500)），
        // 服务内再 IsValid → 找对象 → CanAdminTransition（只允许 1 已发布 ↔ 2 已下架）
        if (/^\/admin\/literature\/works\/[^/]+\/status$/.test(path) && req.method === 'POST') {
            if (litDenied('literature.audit')) return;

            const body = await readBody(req),
                id = path.split('/')[4],
                // Status 是 short 且无校验属性，请求里缺失时 Core 的模型绑定给 0，不是 400
                status = Number(body.status ?? 0);

            if (body.reason === null || body.reason === undefined || body.reason === '') return fail(res, 400, 'The Reason field is required.');
            if (String(body.reason).length > 500) return fail(res, 400, 'The field Reason must be a string with a maximum length of 500.');
            if (String(body.reason).length < 2) return fail(res, 400, 'The field Reason must be a string with a minimum length of 2 and a maximum length of 500.');
            if (![0, 1, 2].includes(status)) return failBiz(res, '目标作品状态无效。');

            const work = literatureWorks.find((x) => x.id === id);
            if (!work) return failBiz(res, '作品不存在。');
            if (!((work.status === 1 && status === 2) || (work.status === 2 && status === 1))) {
                return failBiz(res, `当前作品状态（${work.status}）不支持变更为目标状态（${status}），管理端仅支持已发布与已下架之间的违规处置与恢复。`);
            }

            work.status = status;
            work.updatedAt = new Date().toISOString();
            return send(res, 200, null);
        }

        if (/^\/admin\/literature\/chapters\/[^/]+\/status$/.test(path) && req.method === 'POST') {
            if (litDenied('literature.audit')) return;

            const body = await readBody(req),
                id = path.split('/')[4],
                status = Number(body.status ?? 0);

            if (body.reason === null || body.reason === undefined || body.reason === '') return fail(res, 400, 'The Reason field is required.');
            if (String(body.reason).length > 500) return fail(res, 400, 'The field Reason must be a string with a maximum length of 500.');
            if (String(body.reason).length < 2) return fail(res, 400, 'The field Reason must be a string with a minimum length of 2 and a maximum length of 500.');
            if (![0, 1, 2].includes(status)) return failBiz(res, '目标章节状态无效。');

            const chapter = literatureChapters.find((x) => x.id === id);
            if (!chapter) return failBiz(res, '章节不存在。');
            if (!((chapter.status === 1 && status === 2) || (chapter.status === 2 && status === 1))) {
                return failBiz(res, `当前章节状态（${chapter.status}）不支持变更为目标状态（${status}），管理端仅支持已发布与已下架之间的违规处置与恢复。`);
            }

            chapter.status = status;
            // Core 处置章节后按"已发布章节"重算作品字数与章数，且这一步不 join 卷（Service:196-212）
            const work = literatureWorks.find((x) => x.id === chapter.workId),
                published = literatureChapters.filter((x) => x.workId === chapter.workId && x.status === 1);

            work.totalWords = published.reduce((sum, x) => sum + x.wordCount, 0);
            work.chapterCount = published.length;
            work.updatedAt = new Date().toISOString();
            return send(res, 200, null);
        }

        if (path === '/admin/literature/comments' && req.method === 'GET') {
            if (litDenied('literature.manage')) return;

            const status = shortOrNull(query.status);
            // Core 的评论查询是 InnerJoin LiteratureWork（Service:224），作品行不存在时评论不可见
            const list = literatureComments
                .filter((x) => literatureWorks.some((w) => w.id === x.workId) &&
                    (!query.workId || x.workId === query.workId) &&
                    (!query.chapterId || x.chapterId === query.chapterId) &&
                    (!query.userId || x.userId === query.userId) &&
                    (status === null || x.status === status) &&
                    (!query.keyword || x.content.includes(query.keyword)))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

            return send(res, 200, page(list.map(litCommentDtoOf), query));
        }
        if (/^\/admin\/literature\/comments\/[^/]+\/status$/.test(path) && req.method === 'POST') {
            if (litDenied('literature.audit')) return;

            const body = await readBody(req),
                comment = literatureComments.find((x) => x.id === path.split('/')[4]),
                status = Number(body.status ?? 0);

            // 守卫顺序照 ChangeCommentStatusAsync:313-317：先取行判「评论不存在。」，再判 LiteratureCommentStatuses.IsValid。
            // 评论状态只有 1 正常 / 2 隐藏，不沿用作品那套 0/1/2；Status 是 short 且无校验属性，缺失时绑定成 0 后落在这条业务异常上
            if (!comment) return failBiz(res, '评论不存在。');
            if (status !== 1 && status !== 2) return failBiz(res, '评论状态无效。');

            comment.status = status;
            return send(res, 200, null);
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
        // 名称按 Core 出参下发（ChatAdminService.cs:64-92）：会话 OwnerName、消息 SenderName，
        // 与会议/资助/奖惩同一套取名口径；OwnerId 为空或用户已删除都是 null。
        if (path === '/admin/chat/sessions' && req.method === 'GET') {
            const list = chatSessions
                .filter((x) => (!query.type || x.type === query.type) &&
                    (!query.keyword || (x.name || '').includes(query.keyword)))
                .slice()
                .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt) ||
                    b.createdAt.localeCompare(a.createdAt))
                .map((x) => ({ ...x, ownerName: userNameOf(x.ownerId) }));
            return send(res, 200, page(list, query));
        }
        // 删消息不回算 MessageCount：Core 的 DeleteMessageAsync 只有一条 Deleteable
        if (path === '/admin/chat/messages' && req.method === 'GET') {
            const list = chatMessages
                .filter((x) => (!query.sessionId || x.sessionId === query.sessionId) &&
                    (!query.senderId || x.senderId === query.senderId))
                .slice()
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .map((x) => ({ ...x, senderName: userNameOf(x.senderId) }));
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

        // ===== CRM 线索与跟进（Core CrmLeadAdminController / CrmLeadAdminService，2026-10-24）=====
        // 校验顺序与文案逐字跟服务层：MVC [Required]/[Range] 是 400 固定文案，
        // 业务规则（负责人资格、版本条件更新、命令重放）是 403 + 1300001 原文。
        const crmOrgId = internalUser(req).orgId;

        if (path === '/admin/crm/leads' && req.method === 'GET') {
            const keyword = (query.keyword || '').trim();
            let rows = crmLeads.filter((x) => x.orgId === crmOrgId);

            if (query.ownerUserId) rows = rows.filter((x) => x.ownerUserId === query.ownerUserId);
            if (keyword) rows = rows.filter((x) => x.title.includes(keyword) || x.companyName.includes(keyword));
            rows = rows.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt) || (a.id < b.id ? -1 : 1));
            return send(res, 200, page(rows.map(crmLeadDto), query));
        }
        if (path === '/admin/crm/owners/options' && req.method === 'GET') {
            const keyword = (query.keyword || '').trim();
            const rows = employees
                .filter((e) => e.orgId === crmOrgId && e.state === 1)
                .filter((e) => !keyword || e.name.includes(keyword) || e.employeeNo.includes(keyword))
                .sort((a, b) => a.employeeNo.localeCompare(b.employeeNo) || (a.id < b.id ? -1 : 1))
                .map((e) => ({ userId: e.userId, employeeNo: e.employeeNo, name: e.name }));

            return send(res, 200, page(rows, query));
        }
        if (/^\/admin\/crm\/leads\/[^/]+\/activities$/.test(path) && req.method === 'GET') {
            const leadId = path.split('/')[4];

            // 服务层先查线索存在性，UserFriendlyException 是 403 而不是 404
            if (!crmLeads.some((x) => x.orgId === crmOrgId && x.id === leadId)) {
                return failBiz(res, '线索不存在。');
            }
            const rows = crmActivities
                .filter((x) => x.orgId === crmOrgId && x.leadId === leadId)
                .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)
                    || b.createdAt.localeCompare(a.createdAt) || (a.id < b.id ? -1 : 1))
                .map((x) => ({
                    id: x.id, content: x.content, occurredAt: x.occurredAt, createdBy: x.createdBy,
                    createdByName: crmOwnerNameOf(x.orgId, x.createdBy), createdAt: x.createdAt
                }));

            return send(res, 200, page(rows, query));
        }
        if (/^\/admin\/crm\/leads\/[^/]+\/activities$/.test(path) && req.method === 'POST') {
            const body = await readBody(req),
                leadId = path.split('/')[4],
                content = typeof body.content === 'string' ? body.content.trim() : '',
                lead = crmLeads.find((x) => x.orgId === crmOrgId && x.id === leadId);

            if (!body.commandId || !body.occurredAt || !content) {
                return failBiz(res, '跟进命令、发生时间和内容不能为空。');
            }
            if (typeof content === 'string' && content.length > 2000) return fail(res, 400, '跟进内容超长');
            if (!lead) return failBiz(res, '线索不存在。');
            const replay = crmActivities.find((x) => x.orgId === crmOrgId && x.leadId === leadId
                && x.commandId === body.commandId);

            if (replay) {
                if (replay.content !== content || replay.occurredAt !== body.occurredAt
                    || replay.createdBy !== internalUser(req).userId
                    || replay.leadRevision !== body.expectedRevision + 1) {
                    return failBiz(res, '同一跟进命令不能用于不同内容。');
                }
                return send(res, 200, { id: replay.id, leadRevision: replay.leadRevision, replayed: true });
            }
            if (lead.revision !== body.expectedRevision) {
                return failBiz(res, '线索已被修改，请刷新后再登记跟进。');
            }
            const now = new Date().toISOString();

            lead.revision += 1;
            lead.updatedAt = now;
            const activity = {
                id: guid(), orgId: crmOrgId, leadId, commandId: body.commandId, content,
                occurredAt: body.occurredAt, leadRevision: lead.revision,
                createdBy: internalUser(req).userId, createdAt: now
            };

            crmActivities.push(activity);
            return send(res, 200, { id: activity.id, leadRevision: activity.leadRevision, replayed: false });
        }
        if (path.startsWith('/admin/crm/leads/') && req.method === 'GET') {
            // Core SuccessOrNotFound：详情未命中是 MVC NotFound() → 404 固定文案，不是业务 403
            const row = crmLeads.find((x) => x.orgId === crmOrgId && x.id === path.split('/')[4]);

            if (!row) return fail(res, 404, '资源不存在。');
            return send(res, 200, crmLeadDto(row));
        }
        if (path === '/admin/crm/leads/save' && req.method === 'POST') {
            const body = await readBody(req),
                title = typeof body.title === 'string' ? body.title.trim() : '',
                companyName = typeof body.companyName === 'string' ? body.companyName.trim() : '';

            if (!title || !companyName) return fail(res, 400, '线索标题和公司名称为必填项');
            if (title.length > 200 || companyName.length > 200
                || (body.contactName && body.contactName.length > 100)
                || (body.contactPhone && body.contactPhone.length > 50)
                || (body.description && body.description.length > 2000)) {
                return fail(res, 400, '字段长度超限');
            }
            if (!body.ownerUserId || !employees.some((e) => e.orgId === crmOrgId
                && e.userId === body.ownerUserId && e.state === 1)) {
                return failBiz(res, '负责人不在当前组织或已离职。');
            }
            if (body.id) {
                const row = crmLeads.find((x) => x.orgId === crmOrgId && x.id === body.id);

                if (!body.expectedRevision) {
                    return failBiz(res, '编辑线索必须提供当前版本号。');
                }
                // 条件更新：版本对不上整体拒绝，保留服务端原内容
                if (!row || row.revision !== body.expectedRevision) {
                    return failBiz(res, '线索不存在或已被修改，请刷新后重试。');
                }
                Object.assign(row, {
                    title, companyName,
                    contactName: body.contactName ? body.contactName.trim() : null,
                    contactPhone: body.contactPhone ? body.contactPhone.trim() : null,
                    ownerUserId: body.ownerUserId,
                    description: body.description ? body.description.trim() : null,
                    revision: row.revision + 1, updatedAt: new Date().toISOString()
                });
                return send(res, 200, { id: row.id, revision: row.revision });
            }
            const now = new Date().toISOString(),
                lead = {
                    id: guid(), orgId: crmOrgId, title, companyName,
                    contactName: body.contactName ? body.contactName.trim() : null,
                    contactPhone: body.contactPhone ? body.contactPhone.trim() : null,
                    ownerUserId: body.ownerUserId,
                    description: body.description ? body.description.trim() : null,
                    revision: 1, createdBy: internalUser(req).userId, createdAt: now, updatedAt: null
                };

            crmLeads.push(lead);
            return send(res, 200, { id: lead.id, revision: lead.revision });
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

    // ===== OA 公文（admin/oa/official-documents）=====
    // 分层：CreateOaOfficialDocumentInput 的 Direction[Required,StringLength16]/Title[Required,StringLength200]、
    // CreateOaOfficialRevisionInput 的 Content[Required]、Issue 的 DocumentNo[Required,StringLength80]、
    // 各输入的 ExpectedRevision[Range(0,int.MaxValue)]、Circulation 的 Title[StringLength200] → MVC 400 固定文案；
    // 其余业务校验全部走 UserFriendlyException → 403/1300001，文案逐字取 OaOfficialDocumentAdminService。
    // 签发与归档是「条件更新 + 命令ID重放」：改 0 行且命令ID已用于同一目标即静默成功，否则报版本/状态冲突。
    // 详情 404 走 SuccessOrNotFound 的「资源不存在。」；revisions 是内联 join，公文不在组织内时返回空数组而非 404。
    const oaDocOrgId = (u) => u.orgId || 'o-root';
    // 缺字段按 int 默认 0（Core [Range(0,int.MaxValue)] 对缺省值放行）；非整数或越界才是 400。
    const oaExpectRevision = (value) => {
        const n = value === undefined || value === null ? 0 : Number(value);
        return Number.isInteger(n) && n >= 0 && n <= 2147483647 ? n : null;
    };
    if (path === '/admin/oa/official-documents' && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const orgId = oaDocOrgId(user);
        const kw = erpText(query.keyword);
        const direction = erpText(query.direction).toUpperCase();
        const status = erpText(query.status).toUpperCase();
        const archiveStatus = erpText(query.archiveStatus).toUpperCase();
        const rows = oaOfficialDocuments.filter((x) => {
            if (x.orgId !== orgId) return false;
            if (direction && x.direction !== direction) return false;
            if (status && x.status !== status) return false;
            if (archiveStatus && x.archiveStatus !== archiveStatus) return false;
            if (kw && !(x.title.includes(kw) || String(x.documentNo || '').includes(kw))) return false;
            return true;
        }).sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
        return send(res, 200, page(rows.map(oaDocListDto), query));
    }
    if (path === '/admin/oa/official-documents' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // Direction 有 "OUTGOING" 默认值：缺字段按默认走，显式空串才触发 [Required]
        const directionRaw = body.direction === undefined || body.direction === null ? 'OUTGOING' : String(body.direction);
        if (body.direction !== undefined && body.direction !== null && directionRaw === '') {
            return fail(res, 400, 'The Direction field is required.');
        }
        if (directionRaw.length > 16) return fail(res, 400, 'The field Direction must be a string with a maximum length of 16.');
        if (body.title === undefined || body.title === null || String(body.title) === '') {
            return fail(res, 400, 'The Title field is required.');
        }
        if (String(body.title).length > 200) return fail(res, 400, 'The field Title must be a string with a maximum length of 200.');
        const direction = directionRaw.trim().toUpperCase();
        if (direction !== 'INCOMING' && direction !== 'OUTGOING') return failBiz(res, '公文方向只支持 INCOMING / OUTGOING。');
        const title = String(body.title).trim();
        if (!title) return failBiz(res, '公文标题不能为空。');
        const now = new Date().toISOString();
        const created = {
            id: guid(), orgId: oaDocOrgId(user), direction, title, documentNo: null,
            currentRevisionId: null, issuedRevisionId: null, status: 'DRAFT', archiveStatus: 'NONE',
            revision: 0, issueCommandId: null, archiveCommandId: null, issuedAt: null, archivedAt: null,
            createdAt: now, updatedAt: null
        };
        oaOfficialDocuments.push(created);
        return send(res, 200, created.id);
    }
    if (/^\/admin\/oa\/official-documents\/[^/]+$/.test(path) && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const doc = oaOfficialDocuments.find((x) => x.id === path.split('/')[4] && x.orgId === oaDocOrgId(user));
        if (!doc) return fail(res, 404, '资源不存在。');
        const current = doc.currentRevisionId
            ? oaOfficialRevisions.find((r) => r.id === doc.currentRevisionId && r.documentId === doc.id) : null;
        return send(res, 200, Object.assign(oaDocListDto(doc),
            { currentRevision: current ? oaRevisionDto(current) : null }));
    }
    if (/^\/admin\/oa\/official-documents\/[^/]+\/revisions$/.test(path) && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const id = path.split('/')[4];
        // 内联 join：公文不在当前组织内时没有任何版次可返回，与 Core 一样给空数组
        if (!oaOfficialDocuments.some((x) => x.id === id && x.orgId === oaDocOrgId(user))) return send(res, 200, []);
        return send(res, 200, oaOfficialRevisions.filter((r) => r.documentId === id)
            .sort((a, b) => b.versionNo - a.versionNo).map(oaRevisionDto));
    }
    if (/^\/admin\/oa\/official-documents\/[^/]+\/revisions$/.test(path) && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const id = path.split('/')[4];
        const body = await readBody(req);
        if (body.content === undefined || body.content === null || String(body.content) === '') {
            return fail(res, 400, 'The Content field is required.');
        }
        const expectedRevision = oaExpectRevision(body.expectedRevision);
        if (expectedRevision === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        if (!String(body.content).trim()) return failBiz(res, '公文内容不能为空。');
        const doc = oaOfficialDocuments.find((x) => x.id === id && x.orgId === oaDocOrgId(user));
        if (!doc) return failBiz(res, '公文不存在。');
        if (doc.status !== 'DRAFT') return failBiz(res, '已签发公文不能新增版次。');
        if (doc.revision !== expectedRevision) return failBiz(res, '公文已被其他人修改，请刷新后重试。');
        const now = new Date().toISOString();
        const versionNo = oaOfficialRevisions.filter((r) => r.documentId === id)
            .reduce((max, r) => Math.max(max, r.versionNo), 0) + 1;
        const revision = {
            id: guid(), documentId: id, versionNo, content: String(body.content),
            checksum: crypto.createHash('sha256').update(String(body.content), 'utf8').digest('hex'),
            createdBy: user.userId, createdAt: now
        };
        oaOfficialRevisions.push(revision);
        Object.assign(doc, { currentRevisionId: revision.id, revision: doc.revision + 1, updatedAt: now });
        return send(res, 200, oaRevisionDto(revision));
    }
    if (/^\/admin\/oa\/official-documents\/[^/]+\/issue$/.test(path) && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const id = path.split('/')[4];
        const body = await readBody(req);
        if (body.documentNo === undefined || body.documentNo === null || String(body.documentNo) === '') {
            return fail(res, 400, 'The DocumentNo field is required.');
        }
        if (String(body.documentNo).length > 80) return fail(res, 400, 'The field DocumentNo must be a string with a maximum length of 80.');
        const expectIssued = oaExpectRevision(body.expectedRevision);
        if (expectIssued === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        const commandId = body.commandId ? String(body.commandId) : '';
        const emptyGuid = '00000000-0000-0000-0000-000000000000';
        if (!commandId || commandId === emptyGuid) return failBiz(res, '签发命令ID不能为空。');
        const documentNo = String(body.documentNo).trim();
        if (!documentNo) return failBiz(res, '公文号不能为空。');
        const revisionId = body.revisionId ? String(body.revisionId) : '';
        if (!oaOfficialRevisions.some((r) => r.id === revisionId && r.documentId === id)) return failBiz(res, '签发版次不存在。');
        if (oaOfficialDocuments.some((x) => x.orgId === oaDocOrgId(user) && x.id !== id && x.documentNo === documentNo)) {
            return failBiz(res, '公文号已存在。');
        }
        const doc = oaOfficialDocuments.find((x) => x.id === id && x.orgId === oaDocOrgId(user));
        const changed = doc && doc.status === 'DRAFT' && doc.revision === expectIssued ? 1 : 0;
        if (changed > 0) {
            const now = new Date().toISOString();
            Object.assign(doc, {
                documentNo, currentRevisionId: revisionId, issuedRevisionId: revisionId, status: 'ISSUED',
                issueCommandId: commandId, issuedAt: now, revision: doc.revision + 1, updatedAt: now
            });
            return send(res, 200, null);
        }
        if (!doc) return failBiz(res, '公文不存在。');
        if (doc.status === 'ISSUED' && doc.issueCommandId === commandId) return send(res, 200, null);
        return failBiz(res, '公文版本冲突或当前状态不能签发。');
    }
    if (/^\/admin\/oa\/official-documents\/[^/]+\/archive$/.test(path) && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const id = path.split('/')[4];
        const body = await readBody(req);
        const expectArchived = oaExpectRevision(body.expectedRevision);
        if (expectArchived === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        const commandId = body.commandId ? String(body.commandId) : '';
        if (!commandId || commandId === '00000000-0000-0000-0000-000000000000') return failBiz(res, '归档命令ID不能为空。');
        const doc = oaOfficialDocuments.find((x) => x.id === id && x.orgId === oaDocOrgId(user));
        const changed = doc && doc.status === 'ISSUED' && doc.archiveStatus === 'NONE' &&
            doc.revision === expectArchived ? 1 : 0;
        if (changed > 0) {
            const now = new Date().toISOString();
            Object.assign(doc, {
                archiveStatus: 'ARCHIVED', archiveCommandId: commandId, archivedAt: now,
                revision: doc.revision + 1, updatedAt: now
            });
            return send(res, 200, null);
        }
        if (!doc) return failBiz(res, '公文不存在。');
        if (doc.archiveStatus === 'ARCHIVED' && doc.archiveCommandId === commandId) return send(res, 200, null);
        return failBiz(res, '公文版本冲突或当前状态不能归档。');
    }
    if (/^\/admin\/oa\/official-documents\/[^/]+\/circulations$/.test(path) && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        const id = path.split('/')[4];
        const body = await readBody(req);
        if (body.title !== undefined && body.title !== null && String(body.title).length > 200) {
            return fail(res, 400, 'The field Title must be a string with a maximum length of 200.');
        }
        const doc = oaOfficialDocuments.find((x) => x.id === id && x.orgId === oaDocOrgId(user));
        if (!doc) return failBiz(res, '公文不存在。');
        const revisionId = body.revisionId ? String(body.revisionId) : '';
        if (doc.status !== 'ISSUED' || doc.archiveStatus !== 'NONE' || doc.issuedRevisionId !== revisionId) {
            return failBiz(res, '传阅只能使用已签发的冻结版次。');
        }
        const emptyGuid = '00000000-0000-0000-0000-000000000000';
        const recipientIds = [...new Set((Array.isArray(body.recipientUserIds) ? body.recipientUserIds : [])
            .map((x) => (x ? String(x) : '')).filter((x) => x && x !== emptyGuid))];
        if (recipientIds.length === 0 || recipientIds.length > 500) return failBiz(res, '传阅接收人不能为空且最多 500 人。');
        const validCount = employees.filter((e) => e.orgId === oaDocOrgId(user) && e.state === 1 &&
            recipientIds.includes(e.userId)).length;
        if (validCount !== recipientIds.length) return failBiz(res, '传阅接收人必须是当前组织有效员工。');
        const now = new Date().toISOString();
        const title = body.title && String(body.title).trim() ? String(body.title).trim() : doc.title;
        oaCirculations.push({
            id: guid(), orgId: oaDocOrgId(user), documentId: id, revisionId, title,
            dueAt: body.dueAt || null, status: 'OPEN', revision: 0, createdAt: now, updatedAt: null
        });
        return send(res, 200, oaCirculations[oaCirculations.length - 1].id);
    }

    // ===== OA 印章台账与用印申请执行（admin/oa/seals + admin/oa/seal-requests）=====
    // 五条端点的分层照 OaSealAdminController / OaSealRequestAdminController：
    // 权限码照 043 的两条 UPDATE —— seals 全组与 seal-requests 的读端点是 oa.seal.manage，只有 execute 是 oa.seal.execute；
    // 门禁排在 401 之后、模型绑定与业务守卫之前（AdminPermissionMiddleware 在 MVC 之前），所以越权不会先撞状态校验。
    // 业务异常文案逐字取 OaSealAdminService，全部走 403 + code 1300001；详情 404 走 SuccessOrNotFound 的「资源不存在。」。
    const oaSealOrgId = (u) => u.orgId || 'o-root';
    const oaSealDenied = (code) => {
        if (permAllowed(internalUser(req), code)) return false;
        failPerm(res, '无权限执行该操作。');
        return true;
    };
    // 整数入参按 Core 的 [Range] 语义：缺字段绑定成类型默认 0，非整数或越界才 400
    const oaSealInt = (value, min, max) => {
        const n = value === undefined || value === null ? 0 : Number(value);

        return Number.isInteger(n) && n >= min && n <= max ? n : null;
    };

    if (path === '/admin/oa/seals' && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaSealDenied('oa.seal.manage')) return;
        const orgId = oaSealOrgId(user);
        const kw = erpText(query.keyword);
        // Core 是 bool? Enabled：只有显式 true/false 参与过滤，空串回到"不过滤"
        const enabled = query.enabled === 'true' ? true : query.enabled === 'false' ? false : null;
        const rows = oaSeals.filter((x) => {
            if (x.orgId !== orgId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (kw && !(x.code.includes(kw) || x.name.includes(kw))) return false;
            return true;
        }).sort((a, b) => String(a.code).localeCompare(String(b.code)));
        return send(res, 200, page(rows.map(oaSealDtoOf), query));
    }

    if (path === '/admin/oa/seals/save' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaSealDenied('oa.seal.manage')) return;
        const body = await readBody(req);
        if (body.code === undefined || body.code === null || String(body.code) === '') {
            return fail(res, 400, 'The Code field is required.');
        }
        if (String(body.code).length > 40) return fail(res, 400, 'The field Code must be a string with a maximum length of 40.');
        if (body.name === undefined || body.name === null || String(body.name) === '') {
            return fail(res, 400, 'The Name field is required.');
        }
        if (String(body.name).length > 100) return fail(res, 400, 'The field Name must be a string with a maximum length of 100.');
        const expectedRevision = oaExpectRevision(body.expectedRevision);
        if (expectedRevision === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        const orgId = oaSealOrgId(user);
        // Core 先 Trim 再 ToUpperInvariant，然后才判空：整串空白会走到「印章编码不能为空。」
        const code = String(body.code).trim().toUpperCase();
        const name = String(body.name).trim();
        if (!code) return failBiz(res, '印章编码不能为空。');
        if (!name) return failBiz(res, '印章名称不能为空。');
        // 保管人有效性排在重复编码之前（OaSealAdminService.cs:45-51），顺序错会让前端看到两种不同拦截
        const keeper = employees.find((e) => e.id === (body.keeperEmployeeId ? String(body.keeperEmployeeId) : '') &&
            e.orgId === orgId && e.state === 1);
        if (!keeper) return failBiz(res, '保管人必须是当前组织有效员工。');
        const id = body.id ? String(body.id) : '';
        if (oaSeals.some((x) => x.orgId === orgId && x.code === code && (!id || x.id !== id))) {
            return failBiz(res, '印章编码已存在。');
        }
        const now = new Date().toISOString();
        const enabledVal = body.enabled === undefined || body.enabled === null ? true : Boolean(body.enabled);
        if (id) {
            const seal = oaSeals.find((x) => x.id === id && x.orgId === orgId && x.revision === expectedRevision);
            if (!seal) return failBiz(res, '印章不存在或版本已变化。');
            Object.assign(seal, {
                code, name, keeperEmployeeId: keeper.id, enabled: enabledVal,
                revision: seal.revision + 1, updatedAt: now
            });
            return send(res, 200, id);
        }
        const created = {
            id: guid(), orgId, code, name, keeperEmployeeId: keeper.id, enabled: enabledVal,
            revision: 0, createdAt: now, updatedAt: null
        };
        oaSeals.push(created);
        return send(res, 200, created.id);
    }

    if (path === '/admin/oa/seal-requests' && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaSealDenied('oa.seal.manage')) return;
        const orgId = oaSealOrgId(user);
        const kw = erpText(query.keyword);
        const status = query.status === undefined || query.status === '' ? null : Number(query.status);
        const sealId = erpText(query.sealId);
        // Core 对 ExecutionStatus 先 Trim 再 ToUpper，命中等值
        const executionStatus = erpText(query.executionStatus).toUpperCase();
        // Inner join 语义：印章行或员工行没了一条都不出，列表与详情同一口径
        const rows = oaSealRequests.filter((x) => {
            if (x.orgId !== orgId) return false;
            if (!oaSeals.some((s) => s.id === x.sealId)) return false;
            const employee = employees.find((e) => e.id === x.employeeId);
            if (!employee) return false;
            if (status !== null && Number.isInteger(status) && x.status !== status) return false;
            if (sealId && x.sealId !== sealId) return false;
            if (executionStatus && x.executionStatus !== executionStatus) return false;
            if (kw && !(x.requestNo.includes(kw) || x.documentTitle.includes(kw) || employee.name.includes(kw))) return false;
            return true;
        }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return send(res, 200, page(rows.map(oaSealRequestDtoOf), query));
    }

    if (/^\/admin\/oa\/seal-requests\/[^/]+$/.test(path) && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaSealDenied('oa.seal.manage')) return;
        const orgId = oaSealOrgId(user);
        const id = path.split('/')[4];
        const row = oaSealRequests.find((x) => x.id === id && x.orgId === orgId &&
            oaSeals.some((s) => s.id === x.sealId) && employees.some((e) => e.id === x.employeeId));
        if (!row) return fail(res, 404, '资源不存在。');
        return send(res, 200, oaSealRequestDtoOf(row));
    }

    if (/^\/admin\/oa\/seal-requests\/[^/]+\/execute$/.test(path) && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaSealDenied('oa.seal.execute')) return;
        const body = await readBody(req);
        const copies = oaSealInt(body.copies, 1, 1000);
        if (copies === null) return fail(res, 400, 'The field Copies must be between 1 and 1000.');
        const expectedRevision = oaExpectRevision(body.expectedRevision);
        if (expectedRevision === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        const orgId = oaSealOrgId(user);
        const id = path.split('/')[4];
        const emptyGuid = '00000000-0000-0000-0000-000000000000';
        const commandId = body.commandId ? String(body.commandId) : '';
        if (!commandId || commandId === emptyGuid) return failBiz(res, '执行命令ID不能为空。');
        // Core 这句在 CommandId 之后、取申请之前，但 [Range(1,1000)] 已经把 0 变成 400，真机走不到这一支
        if (copies <= 0) return failBiz(res, '实际用印份数必须大于零。');
        // 申请查表用的是原表而不是 join 视图：员工行被删的孤儿申请在这一支仍然"存在"，只是列表看不到
        const request = oaSealRequests.find((x) => x.id === id && x.orgId === orgId);
        if (!request) return failBiz(res, '用印申请不存在。');
        if (request.executionStatus === 'EXECUTED' && request.executeCommandId === commandId) return send(res, 200, null);
        if (request.status !== 2) return failBiz(res, '只有审批通过的用印申请可以执行。');
        if (request.executionStatus !== 'PENDING') return failBiz(res, '当前用印申请已经执行或不可执行。');
        if (copies > request.copies) return failBiz(res, '实际用印份数不能超过审批申请份数。');
        const seal = oaSeals.find((x) => x.id === request.sealId && x.orgId === orgId && x.enabled);
        if (!seal) return failBiz(res, '申请对应印章不存在或已停用。');
        // 条件更新之外还有部分唯一索引 uk_oa_seal_request_execute_command：
        // 同一个 commandId 用在另一条申请上会在写库时撞索引，Core 没有前置守卫，真机是未捕获异常 ⇒ 500
        if (oaSealRequests.some((x) => x.id !== id && x.executeCommandId === commandId)) {
            return fail(res, 500, '系统内部错误。');
        }
        const changed = request.status === 2 && request.executionStatus === 'PENDING' &&
            request.revision === expectedRevision ? 1 : 0;
        if (changed > 0) {
            const now = new Date().toISOString();
            Object.assign(request, {
                executionStatus: 'EXECUTED', actualCopies: copies, usedBy: user.userId, usedAt: now,
                executeCommandId: commandId, revision: request.revision + 1, updatedAt: now
            });
            return send(res, 200, null);
        }
        if (request.executionStatus === 'EXECUTED' && request.executeCommandId === commandId) return send(res, 200, null);
        return failBiz(res, '用印申请版本已变化，请刷新后重试。');
    }

    // ===== OA 车辆台账与派车执行（admin/oa/vehicles + admin/oa/vehicle-requests）=====
    // 六条端点的分层照 OaVehicleAdminController；权限码照 058 的两条 UPDATE —— vehicles% 与 vehicle-requests% 的
    // GET 落 oa.vehicle.manage，派车/出车/归车落 oa.vehicle.dispatch；门禁排在 401 之后、模型绑定与业务守卫之前。
    // 业务异常文案逐字取 OaVehicleAdminService，全部走 403 + code 1300001。
    const oaVehicleOrgId = (u) => u.orgId || 'o-root';
    const oaVehicleDenied = (code) => {
        if (permAllowed(internalUser(req), code)) return false;
        failPerm(res, '无权限执行该操作。');
        return true;
    };
    // 整数入参按 Core 的 [Range] 语义：缺字段绑定成类型默认 0，非整数或越界才 400
    const oaVehicleInt = (value, min, max) => {
        const n = value === undefined || value === null ? 0 : Number(value);

        return Number.isInteger(n) && n >= min && n <= max ? n : null;
    };
    // StartKm/EndKm 是 decimal（[Range(0,999999999)]），允许小数
    const oaVehicleDec = (value, min, max) => {
        const n = value === undefined || value === null ? 0 : Number(value);

        return Number.isFinite(n) && n >= min && n <= max ? n : null;
    };
    const oaVehicleEmptyGuid = '00000000-0000-0000-0000-000000000000';
    const oaVehicleCommandId = (body) => (body.commandId ? String(body.commandId) : '');

    if (path === '/admin/oa/vehicles' && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaVehicleDenied('oa.vehicle.manage')) return;
        const orgId = oaVehicleOrgId(user);
        const kw = erpText(query.keyword);
        const enabled = query.enabled === 'true' ? true : query.enabled === 'false' ? false : null;
        const rows = oaVehicles.filter((x) => {
            if (x.orgId !== orgId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (kw && !(x.plateNo.includes(kw) || x.name.includes(kw))) return false;
            return true;
        }).sort((a, b) => String(a.plateNo).localeCompare(String(b.plateNo)));
        return send(res, 200, page(rows.map(oaVehicleDtoOf), query));
    }

    if (path === '/admin/oa/vehicles/save' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaVehicleDenied('oa.vehicle.manage')) return;
        const body = await readBody(req);
        if (body.plateNo === undefined || body.plateNo === null || String(body.plateNo) === '') {
            return fail(res, 400, 'The PlateNo field is required.');
        }
        if (String(body.plateNo).length > 30) return fail(res, 400, 'The field PlateNo must be a string with a maximum length of 30.');
        if (body.name === undefined || body.name === null || String(body.name) === '') {
            return fail(res, 400, 'The Name field is required.');
        }
        if (String(body.name).length > 100) return fail(res, 400, 'The field Name must be a string with a maximum length of 100.');
        const capacity = oaVehicleInt(body.capacity, 1, 100);
        if (capacity === null) return fail(res, 400, 'The field Capacity must be between 1 and 100.');
        const expectedRevision = oaExpectRevision(body.expectedRevision);
        if (expectedRevision === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        const orgId = oaVehicleOrgId(user);
        // Core 先 Trim 再 ToUpperInvariant，然后才判空：整串空白会走到「车牌号和车辆名称不能为空。」
        const plateNo = String(body.plateNo).trim().toUpperCase();
        const name = String(body.name).trim();
        if (!plateNo || !name) return failBiz(res, '车牌号和车辆名称不能为空。');
        // [Range(1,100)] 已经把 <=0 变成 400，真机走不到这一支
        if (capacity <= 0) return failBiz(res, '核载人数必须大于零。');
        const id = body.id ? String(body.id) : '';
        if (oaVehicles.some((x) => x.id !== id && x.orgId === orgId && x.plateNo === plateNo)) {
            return failBiz(res, '车牌号已存在。');
        }
        const now = new Date().toISOString();
        const enabledVal = body.enabled === undefined || body.enabled === null ? true : Boolean(body.enabled);
        if (id) {
            const vehicle = oaVehicles.find((x) => x.id === id && x.orgId === orgId);
            if (!vehicle) return failBiz(res, '车辆不存在。');
            if (vehicle.revision !== expectedRevision) return failBiz(res, '车辆已被其他人修改，请刷新后重试。');
            const hasHeldBooking = oaVehicleBookings.some((b) =>
                b.orgId === orgId && b.resourceType === 'vehicle' && b.resourceId === id && b.status === 'HELD');
            if (hasHeldBooking && (!enabledVal || vehicle.capacity !== capacity))
                return failBiz(res, '车辆存在未结束派车，不能停用或修改核载人数。');
            // Core 的条件更新里带 Revision == ExpectedRevision 且改 0 行再报错；这里上一句已卡住版本，该分支不可达
            Object.assign(vehicle, {
                plateNo, name, capacity, enabled: enabledVal,
                revision: vehicle.revision + 1, updatedAt: now
            });
            return send(res, 200, id);
        }
        const created = {
            id: guid(), orgId, plateNo, name, capacity, enabled: enabledVal,
            revision: 0, createdAt: now, updatedAt: null
        };
        oaVehicles.push(created);
        return send(res, 200, created.id);
    }

    if (path === '/admin/oa/vehicle-requests' && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaVehicleDenied('oa.vehicle.manage')) return;
        const orgId = oaVehicleOrgId(user);
        const kw = erpText(query.keyword);
        const status = query.status === undefined || query.status === '' ? null : Number(query.status);
        const from = erpText(query.from);
        const to = erpText(query.to);
        // Core：From 与 To 同时给且 To <= From 直接业务失败
        if (from && to && Date.parse(to) <= Date.parse(from)) return failBiz(res, '查询结束时间必须晚于开始时间。');
        // Core 的 join 是 Inner(Employee) + Left(Vehicle)：申请人员工行缺失即整行不出；车辆行缺失不影响
        const rows = oaVehicleRequests.filter((x) => {
            if (x.orgId !== orgId) return false;
            const applicant = employees.find((e) => e.id === x.employeeId);
            if (!applicant) return false;
            if (status !== null && Number.isInteger(status) && x.status !== status) return false;
            if (from && !(Date.parse(x.endAt) > Date.parse(from))) return false;
            if (to && !(Date.parse(x.startAt) < Date.parse(to))) return false;
            if (kw && !(x.requestNo.includes(kw) || x.destination.includes(kw) ||
                x.purpose.includes(kw) || applicant.name.includes(kw))) return false;
            return true;
        }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return send(res, 200, page(rows.map(oaVehicleRequestDtoOf), query));
    }

    if (/^\/admin\/oa\/vehicle-requests\/[^/]+\/dispatch$/.test(path) && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaVehicleDenied('oa.vehicle.dispatch')) return;
        const body = await readBody(req);
        const expectedRevision = oaExpectRevision(body.expectedRevision);
        if (expectedRevision === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        const commandId = oaVehicleCommandId(body);
        const vehicleId = body.vehicleId ? String(body.vehicleId) : '';
        const driverEmployeeId = body.driverEmployeeId ? String(body.driverEmployeeId) : '';
        // 三个 Guid 都是服务里的非空守卫（不是 [Required]），任一为空给这句
        if (!commandId || commandId === oaVehicleEmptyGuid || !vehicleId || vehicleId === oaVehicleEmptyGuid ||
            !driverEmployeeId || driverEmployeeId === oaVehicleEmptyGuid) {
            return failBiz(res, '派车命令ID、车辆和司机不能为空。');
        }
        const orgId = oaVehicleOrgId(user);
        const requestId = path.split('/')[4];
        const request = oaVehicleRequests.find((x) => x.id === requestId && x.orgId === orgId);
        if (!request) return failBiz(res, '用车申请不存在。');
        const existing = oaVehicleDispatches.find((x) => x.requestId === requestId);
        if (existing) {
            // 同命令ID重放同一申请是幂等成功，换命令ID才是"已经派车"
            if (existing.assignCommandId === commandId) return send(res, 200, existing.id);
            return failBiz(res, '该用车申请已经派车。');
        }
        if (request.status !== 2 || request.bookingId || request.revision !== expectedRevision)
            return failBiz(res, '用车申请未审批通过、已派车或版本已变化。');
        const vehicle = oaVehicles.find((x) => x.id === vehicleId && x.orgId === orgId);
        if (!vehicle) return failBiz(res, '车辆不存在。');
        if (!vehicle.enabled) return failBiz(res, '车辆已停用，不能派车。');
        if (vehicle.capacity < request.passengerCount) return failBiz(res, '车辆核载人数不足。');
        if (!employees.some((e) => e.id === driverEmployeeId && e.orgId === orgId && e.state === 1))
            return failBiz(res, '司机不是当前组织有效员工。');
        if (oaVehicleDispatches.some((x) => x.orgId === orgId && x.assignCommandId === commandId))
            return failBiz(res, '派车命令ID已用于其他申请。');
        const hasConflict = oaVehicleBookings.some((b) =>
            b.orgId === orgId && b.resourceType === 'vehicle' && b.resourceId === vehicleId && b.status === 'HELD' &&
            Date.parse(b.startAt) < Date.parse(request.endAt) && Date.parse(b.endAt) > Date.parse(request.startAt));
        if (hasConflict) return failBiz(res, '车辆在申请时间段内已被占用。');

        const now = new Date().toISOString();
        const bookingId = guid();
        const dispatchId = guid();
        oaVehicleBookings.push({
            id: bookingId, orgId, resourceType: 'vehicle', resourceId: vehicleId, bizType: 'oa.vehicle',
            bizId: requestId, startAt: request.startAt, endAt: request.endAt, status: 'HELD',
            createdBy: user.userId, createdAt: now
        });
        oaVehicleDispatches.push({
            id: dispatchId, orgId, requestId, vehicleId, driverEmployeeId, bookingId, status: 'ASSIGNED',
            assignCommandId: commandId, departCommandId: null, returnCommandId: null,
            departedAt: null, returnedAt: null, startKm: null, endKm: null, revision: 0,
            createdBy: user.userId, createdAt: now, updatedAt: null
        });
        // Core 的条件更新还要求 Approved && BookingId == null && Revision == ExpectedRevision 且改 1 行；
        // 上面已逐条卡住，那里的 changed != 1 分支不可达
        Object.assign(request, { vehicleId, bookingId, revision: request.revision + 1, updatedAt: now });
        return send(res, 200, dispatchId);
    }

    if (/^\/admin\/oa\/vehicle-dispatches\/[^/]+\/depart$/.test(path) && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaVehicleDenied('oa.vehicle.dispatch')) return;
        const body = await readBody(req);
        const startKm = oaVehicleDec(body.startKm, 0, 999999999);
        if (startKm === null) return fail(res, 400, 'The field StartKm must be between 0 and 999999999.');
        const expectedRevision = oaExpectRevision(body.expectedRevision);
        if (expectedRevision === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        const commandId = oaVehicleCommandId(body);
        if (!commandId || commandId === oaVehicleEmptyGuid) return failBiz(res, '出车命令ID不能为空。');
        // [Range(0,...)] 已经把负数变成 400，真机走不到这一支
        if (startKm < 0) return failBiz(res, '出车里程不能小于零。');
        const orgId = oaVehicleOrgId(user);
        const dispatchId = path.split('/')[4];
        const row = oaVehicleDispatches.find((x) => x.id === dispatchId && x.orgId === orgId);
        if (!row) return failBiz(res, '派车记录不存在。');
        if (row.departCommandId === commandId) return send(res, 200, null);
        if (row.revision !== expectedRevision || row.status !== 'ASSIGNED')
            return failBiz(res, '派车记录版本已变化或当前状态不能出车。');
        if (oaVehicleDispatches.some((x) => x.id !== dispatchId && x.orgId === orgId && x.departCommandId === commandId))
            return failBiz(res, '出车命令ID已用于其他派车记录。');
        const now = new Date().toISOString();
        Object.assign(row, {
            status: 'DEPARTED', departedAt: now, startKm, departCommandId: commandId,
            revision: row.revision + 1, updatedAt: now
        });
        return send(res, 200, null);
    }

    if (/^\/admin\/oa\/vehicle-dispatches\/[^/]+\/return$/.test(path) && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaVehicleDenied('oa.vehicle.dispatch')) return;
        const body = await readBody(req);
        const endKm = oaVehicleDec(body.endKm, 0, 999999999);
        if (endKm === null) return fail(res, 400, 'The field EndKm must be between 0 and 999999999.');
        const expectedRevision = oaExpectRevision(body.expectedRevision);
        if (expectedRevision === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        const commandId = oaVehicleCommandId(body);
        if (!commandId || commandId === oaVehicleEmptyGuid) return failBiz(res, '归车命令ID不能为空。');
        if (endKm < 0) return failBiz(res, '归车里程不能小于零。');
        const orgId = oaVehicleOrgId(user);
        const dispatchId = path.split('/')[4];
        const row = oaVehicleDispatches.find((x) => x.id === dispatchId && x.orgId === orgId);
        if (!row) return failBiz(res, '派车记录不存在。');
        if (row.returnCommandId === commandId) return send(res, 200, null);
        if (row.revision !== expectedRevision || row.status !== 'DEPARTED')
            return failBiz(res, '派车记录版本已变化或当前状态不能归车。');
        if (row.startKm === null || row.startKm === undefined || endKm < row.startKm)
            return failBiz(res, '归车里程不能小于出车里程。');
        if (oaVehicleDispatches.some((x) => x.id !== dispatchId && x.orgId === orgId && x.returnCommandId === commandId))
            return failBiz(res, '归车命令ID已用于其他派车记录。');
        const now = new Date().toISOString();
        Object.assign(row, {
            status: 'RETURNED', returnedAt: now, endKm, returnCommandId: commandId,
            revision: row.revision + 1, updatedAt: now
        });
        const booking = oaVehicleBookings.find((b) =>
            b.id === row.bookingId && b.orgId === orgId && b.status === 'HELD');
        if (booking) booking.status = 'RELEASED';
        return send(res, 200, null);
    }

    // ===== OA 资产台账与证照台账（admin/oa/assets + admin/oa/certificates）=====
    // 两域各两条端点、一个页面权限码（056/053 的 UPDATE + ApiActionSyncService.cs:220-221 的同码分支）；
    // 门禁排在 401 之后、模型绑定与业务守卫之前，拒绝文案是 AdminPermissionMiddleware 那句固定「无权限执行该操作。」（403 + 1200001）。
    // 业务异常顺序逐字照 OaAssetAdminService.SaveAsync / OaCertificateAdminService.SaveAsync：
    // 空编号或空名 → 保管人有效性 → 重复编码 → （更新时）对象存在 → 版本比对 → 借出守卫 → 条件更新。
    const oaLedgerOrgId = (u) => u.orgId || 'o-root';
    const oaLedgerDenied = (code) => {
        if (permAllowed(internalUser(req), code)) return false;
        failPerm(res, '无权限执行该操作。');
        return true;
    };
    const oaLedgerInt = (value, min, max) => {
        const n = value === undefined || value === null ? 0 : Number(value);

        return Number.isInteger(n) && n >= min && n <= max ? n : null;
    };
    // [StringLength] 对 null 放行（可空字段），只卡非空时的长度
    const oaLedgerLength = (value, max) => value !== undefined && value !== null && String(value).length > max;

    if (path === '/admin/oa/assets' && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaLedgerDenied('oa.asset.manage')) return;
        const orgId = oaLedgerOrgId(user);
        const kw = erpText(query.keyword);
        const enabled = query.enabled === 'true' ? true : query.enabled === 'false' ? false : null;
        // Inner join：保管人员工行没了的行读不出来，与印章台账的 LeftJoin 相反
        const rows = oaAssets.filter((x) => {
            if (x.orgId !== orgId) return false;
            const custodian = employees.find((e) => e.id === x.custodianEmployeeId);
            if (!custodian) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (kw && !(x.assetNo.includes(kw) || x.name.includes(kw) || custodian.name.includes(kw))) return false;
            return true;
        }).sort((a, b) => String(a.assetNo).localeCompare(String(b.assetNo)));
        return send(res, 200, page(rows.map(oaAssetDtoOf), query));
    }

    if (path === '/admin/oa/assets/save' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaLedgerDenied('oa.asset.manage')) return;
        const body = await readBody(req);
        if (body.assetNo === undefined || body.assetNo === null || String(body.assetNo) === '') {
            return fail(res, 400, 'The AssetNo field is required.');
        }
        if (oaLedgerLength(body.assetNo, 50)) return fail(res, 400, 'The field AssetNo must be a string with a maximum length of 50.');
        if (body.name === undefined || body.name === null || String(body.name) === '') {
            return fail(res, 400, 'The Name field is required.');
        }
        if (oaLedgerLength(body.name, 100)) return fail(res, 400, 'The field Name must be a string with a maximum length of 100.');
        if (oaLedgerLength(body.specification, 200)) return fail(res, 400, 'The field Specification must be a string with a maximum length of 200.');
        const expectedRevision = oaExpectRevision(body.expectedRevision);
        if (expectedRevision === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        const orgId = oaLedgerOrgId(user);
        // Core 把编号 Trim + ToUpper 后落库，名称只 Trim，规格 Trim 且可空
        const assetNo = String(body.assetNo).trim().toUpperCase();
        const name = String(body.name).trim();
        const specification = body.specification === undefined || body.specification === null
            ? null : String(body.specification).trim();
        if (!assetNo || !name) return failBiz(res, '资产编号和名称不能为空。');
        const custodianId = body.custodianEmployeeId ? String(body.custodianEmployeeId) : '';
        const custodian = employees.find((e) => e.id === custodianId && e.orgId === orgId && e.state === 1);
        if (!custodian) return failBiz(res, '资产保管人不是当前组织有效员工。');
        const id = body.id ? String(body.id) : '';
        if (oaAssets.some((x) => x.id !== id && x.orgId === orgId && x.assetNo === assetNo)) {
            return failBiz(res, '资产编号已存在。');
        }
        const now = new Date().toISOString();
        const enabledVal = body.enabled === undefined || body.enabled === null ? true : Boolean(body.enabled);
        if (id) {
            const asset = oaAssets.find((x) => x.id === id && x.orgId === orgId);
            if (!asset) return failBiz(res, '资产不存在。');
            if (asset.revision !== expectedRevision) return failBiz(res, '资产已被其他人修改，请刷新后重试。');
            // 借出守卫只看"停用或换保管人"这两种改动，改名称/规格/编号都放行（OaAssetAdminService.cs:67-70）
            const hasActiveLoan = oaAssetLoans.some((l) => l.assetId === id && l.executionStatus === 'BORROWED');
            if (hasActiveLoan && (!enabledVal || asset.custodianEmployeeId !== custodianId)) {
                return failBiz(res, '资产借出期间不能停用或更换保管人。');
            }
            Object.assign(asset, {
                assetNo, name, specification, custodianEmployeeId: custodianId, enabled: enabledVal,
                revision: asset.revision + 1, updatedAt: now
            });
            return send(res, 200, id);
        }
        const created = {
            id: guid(), orgId, assetNo, name, specification, custodianEmployeeId: custodianId,
            enabled: enabledVal, revision: 0, createdAt: now
        };
        oaAssets.push(created);
        return send(res, 200, created.id);
    }

    if (path === '/admin/oa/certificates' && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaLedgerDenied('oa.certificate.manage')) return;
        const orgId = oaLedgerOrgId(user);
        const kw = erpText(query.keyword);
        const enabled = query.enabled === 'true' ? true : query.enabled === 'false' ? false : null;
        const rows = oaCertificates.filter((x) => {
            if (x.orgId !== orgId) return false;
            const keeper = employees.find((e) => e.id === x.keeperEmployeeId);
            if (!keeper) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (kw && !(x.code.includes(kw) || x.name.includes(kw) || keeper.name.includes(kw))) return false;
            return true;
        }).sort((a, b) => String(a.code).localeCompare(String(b.code)));
        return send(res, 200, page(rows.map(oaCertificateDtoOf), query));
    }

    if (path === '/admin/oa/certificates/save' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaLedgerDenied('oa.certificate.manage')) return;
        const body = await readBody(req);
        if (body.code === undefined || body.code === null || String(body.code) === '') {
            return fail(res, 400, 'The Code field is required.');
        }
        if (oaLedgerLength(body.code, 50)) return fail(res, 400, 'The field Code must be a string with a maximum length of 50.');
        if (body.name === undefined || body.name === null || String(body.name) === '') {
            return fail(res, 400, 'The Name field is required.');
        }
        if (oaLedgerLength(body.name, 150)) return fail(res, 400, 'The field Name must be a string with a maximum length of 150.');
        const expectedRevision = oaExpectRevision(body.expectedRevision);
        if (expectedRevision === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        const orgId = oaLedgerOrgId(user);
        const code = String(body.code).trim().toUpperCase();
        const name = String(body.name).trim();
        if (!code || !name) return failBiz(res, '证照编码和名称不能为空。');
        const keeperId = body.keeperEmployeeId ? String(body.keeperEmployeeId) : '';
        const keeper = employees.find((e) => e.id === keeperId && e.orgId === orgId && e.state === 1);
        if (!keeper) return failBiz(res, '证照保管人不是当前组织有效员工。');
        const id = body.id ? String(body.id) : '';
        if (oaCertificates.some((x) => x.id !== id && x.orgId === orgId && x.code === code)) {
            return failBiz(res, '证照编码已存在。');
        }
        // ExpiresOn 是 DateTime?：缺字段/null 存 null，非日期字符串按绑定失败给 400 固定文案
        let expiresOn = null;
        if (body.expiresOn !== undefined && body.expiresOn !== null && String(body.expiresOn) !== '') {
            const parsed = new Date(String(body.expiresOn));
            if (Number.isNaN(parsed.getTime())) return fail(res, 400, 'The field ExpiresOn must be a date.');
            expiresOn = parsed.toISOString();
        }
        const now = new Date().toISOString();
        const enabledVal = body.enabled === undefined || body.enabled === null ? true : Boolean(body.enabled);
        if (id) {
            const cert = oaCertificates.find((x) => x.id === id && x.orgId === orgId);
            if (!cert) return failBiz(res, '证照不存在。');
            if (cert.revision !== expectedRevision) return failBiz(res, '证照已被其他人修改，请刷新后重试。');
            const hasActiveLoan = oaCertificateLoans.some((l) => l.certificateId === id && l.executionStatus === 'BORROWED');
            if (hasActiveLoan && (!enabledVal || cert.keeperEmployeeId !== keeperId)) {
                return failBiz(res, '证照借出期间不能停用或更换保管人。');
            }
            Object.assign(cert, {
                code, name, keeperEmployeeId: keeperId, expiresOn, enabled: enabledVal,
                revision: cert.revision + 1, updatedAt: now
            });
            return send(res, 200, id);
        }
        const created = {
            id: guid(), orgId, code, name, keeperEmployeeId: keeperId, expiresOn,
            enabled: enabledVal, revision: 0, createdAt: now
        };
        oaCertificates.push(created);
        return send(res, 200, created.id);
    }

    // ===== OA 访客到访办理（admin/oa/visitors）=====
    // 三条端点的分层照 OaVisitorAdminController.cs:13-23；权限码照 060 的那一条 UPDATE —— visitors% 的
    // 列表与两个办理写全落 oa.visitor.manage（ApiActionSyncService.cs:228 同码专属分支），门禁排在 401 之后、
    // 模型绑定与业务守卫之前。业务异常文案逐字取 OaVisitorAdminService.TransitAsync，全部走 403 + code 1300001。
    const oaVisitorOrgId = (u) => u.orgId || 'o-root';
    const oaVisitorDenied = (code) => {
        if (permAllowed(internalUser(req), code)) return false;
        failPerm(res, '无权限执行该操作。');
        return true;
    };
    const oaVisitorEmptyGuid = '00000000-0000-0000-0000-000000000000';
    // ConfirmOaVisitorVisitInput.ExpectedRevision 没有 [Range]：非整数才是绑定错误 400，负数照样绑定成功，
    // 一路走到版本比对拿「访客申请已被其他人修改…」——不能套用 oaExpectRevision 那条 0..int.MaxValue 的 400
    const oaVisitorRevision = (value) => {
        const n = value === undefined || value === null ? 0 : Number(value);

        return Number.isInteger(n) ? n : null;
    };

    if (path === '/admin/oa/visitors' && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaVisitorDenied('oa.visitor.manage')) return;
        const orgId = oaVisitorOrgId(user);
        const kw = erpText(query.keyword);
        const status = query.status === undefined || query.status === '' ? null : Number(query.status);
        // Core 对 ExecutionStatus 先 Trim 再 ToUpper（OaVisitorAdminService.cs:18）
        const executionStatus = erpText(query.executionStatus).toUpperCase();
        // Inner join 语义：接待人员工行没了整条读不到；关键字命中的是 join 出来的接待人姓名，不是 id
        const rows = oaVisitorRequests.filter((x) => {
            if (x.orgId !== orgId) return false;
            const host = employees.find((e) => e.id === x.hostEmployeeId);
            if (!host) return false;
            if (status !== null && Number.isInteger(status) && x.status !== status) return false;
            if (executionStatus && x.executionStatus !== executionStatus) return false;
            if (kw && !(x.requestNo.includes(kw) || x.visitorName.includes(kw) || host.name.includes(kw))) return false;
            return true;
        }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return send(res, 200, page(rows.map(oaVisitorDtoOf), query));
    }

    // 到访与离开共用 TransitAsync：守卫顺序一致，只有三处按方向分叉，所以两个路由合成一支
    const oaVisit = path.match(/^\/admin\/oa\/visitors\/([^/]+)\/(arrive|leave)$/);
    if (oaVisit && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaVisitorDenied('oa.visitor.manage')) return;
        const body = await readBody(req);
        const expectedRevision = oaVisitorRevision(body.expectedRevision);
        if (expectedRevision === null) return fail(res, 400, 'The field ExpectedRevision must be a number.');
        const arrive = oaVisit[2] === 'arrive';
        const orgId = oaVisitorOrgId(user);
        const id = oaVisit[1];
        const commandId = body.commandId ? String(body.commandId) : '';
        if (!commandId || commandId === oaVisitorEmptyGuid) {
            return failBiz(res, arrive ? '到访命令ID不能为空。' : '离开命令ID不能为空。');
        }
        // TransitAsync 读的是原表：列表被 Inner join 挡掉的孤儿申请在这一支仍然"存在"、也真的能被办掉
        const row = oaVisitorRequests.find((x) => x.id === id && x.orgId === orgId);
        if (!row) return failBiz(res, '访客申请不存在。');
        // 重放短路排在版本与状态校验之前：同一命令ID重复提交一律静默成功，即使期间单据已被别人改过
        if (arrive && row.arriveCommandId === commandId) return send(res, 200, null);
        if (!arrive && row.leaveCommandId === commandId) return send(res, 200, null);
        // 版本比对排在状态校验之前（OaVisitorAdminService.cs:75-78）：驳回/撤销的单子带错版本先报版本，不报状态
        if (row.revision !== expectedRevision) return failBiz(res, '访客申请已被其他人修改，请刷新后重试。');
        if (row.status !== 2) return failBiz(res, '只有审批通过的访客申请才能办理到访或离开。');
        if (arrive && row.executionStatus !== 'PENDING') return failBiz(res, '当前访客申请不能办理到访。');
        if (!arrive && row.executionStatus !== 'ARRIVED') return failBiz(res, '只有已到访记录才能办理离开。');
        // 跨申请占用命令ID在 Core 是显式守卫（:84-86/:108-110），与印章那条撞唯一索引出 500 不同
        if (oaVisitorRequests.some((x) => x.id !== id && x.orgId === orgId &&
            (arrive ? x.arriveCommandId : x.leaveCommandId) === commandId)) {
            return failBiz(res, arrive ? '到访命令ID已用于其他申请。' : '离开命令ID已用于其他申请。');
        }
        // 真机是 行锁 + 条件更新（changed != 1 才报「访客申请状态已变化，请刷新后重试。」）：
        // 桩单线程、上面几道守卫已经把三个条件都验过，那一支在本轮不可达，只留注释不留死分支
        const now = new Date().toISOString();
        Object.assign(row, arrive
            ? {
                executionStatus: 'ARRIVED', arrivedAt: now, arrivedByUserId: user.userId,
                arriveCommandId: commandId, revision: row.revision + 1, updatedAt: now
            }
            : {
                executionStatus: 'LEFT', leftAt: now, leftByUserId: user.userId,
                leaveCommandId: commandId, revision: row.revision + 1, updatedAt: now
            });
        return send(res, 200, null);
    }

    // ===== OA 办公用品台账与领用发放（admin/oa/supplies + admin/oa/supply-requests + admin/oa/supply-flows）=====
    // 七条端点的分层照 OaSupplyAdminController；权限码照 050 的三条 UPDATE —— supplies% 与 supply-requests%、
    // supply-flows% 的 GET 落 oa.supply.manage，POST supplies/{id}/receive 落 oa.supply.stock-in、
    // POST supply-requests/{id}/issue 落 oa.supply.issue；门禁排在 401 之后、模型绑定与业务守卫之前。
    // 业务异常文案逐字取 OaSupplyAdminService，全部走 403 + code 1300001。
    const oaSupplyOrgId = (u) => u.orgId || 'o-root';
    const oaSupplyDenied = (code) => {
        if (permAllowed(internalUser(req), code)) return false;
        failPerm(res, '无权限执行该操作。');
        return true;
    };
    const oaSupplyEmptyGuid = '00000000-0000-0000-0000-000000000000';
    const oaSupplyCommandId = (body) => (body.commandId ? String(body.commandId) : '');
    // Quantity 是 decimal（[Range 0.0001..99999999999999.9999]）：缺字段绑定成 0，越界才 400
    const oaSupplyDec = (value, min, max) => {
        const n = value === undefined || value === null ? 0 : Number(value);

        return Number.isFinite(n) && n >= min && n <= max ? n : null;
    };

    if (path === '/admin/oa/supplies' && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaSupplyDenied('oa.supply.manage')) return;
        const orgId = oaSupplyOrgId(user);
        const kw = erpText(query.keyword);
        const enabled = query.enabled === 'true' ? true : query.enabled === 'false' ? false : null;
        // 命中编码或名称的 Contains；排序按 Code 升序
        const rows = oaSupplies.filter((x) => {
            if (x.orgId !== orgId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (kw && !(x.code.includes(kw) || x.name.includes(kw))) return false;
            return true;
        }).sort((a, b) => String(a.code).localeCompare(String(b.code)));
        return send(res, 200, page(rows.map(oaSupplyDtoOf), query));
    }

    if (path === '/admin/oa/supplies/save' && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaSupplyDenied('oa.supply.manage')) return;
        const body = await readBody(req);
        if (body.code === undefined || body.code === null || String(body.code) === '') {
            return fail(res, 400, 'The Code field is required.');
        }
        if (String(body.code).length > 50) return fail(res, 400, 'The field Code must be a string with a maximum length of 50.');
        if (body.name === undefined || body.name === null || String(body.name) === '') {
            return fail(res, 400, 'The Name field is required.');
        }
        if (String(body.name).length > 150) return fail(res, 400, 'The field Name must be a string with a maximum length of 150.');
        if (body.unit === undefined || body.unit === null || String(body.unit) === '') {
            return fail(res, 400, 'The Unit field is required.');
        }
        if (String(body.unit).length > 20) return fail(res, 400, 'The field Unit must be a string with a maximum length of 20.');
        const expectedRevision = oaExpectRevision(body.expectedRevision);
        if (expectedRevision === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        const orgId = oaSupplyOrgId(user);
        // Core 先 Trim 再 ToUpperInvariant，判空放在归一化之后：整串空白会走到「编码、名称和单位不能为空。」
        const code = String(body.code).trim().toUpperCase();
        const name = String(body.name).trim();
        const unit = String(body.unit).trim();
        if (!code || !name || !unit) return failBiz(res, '办公用品编码、名称和单位不能为空。');
        const id = body.id ? String(body.id) : '';
        if (oaSupplies.some((x) => x.orgId === orgId && x.code === code && (!id || x.id !== id))) {
            return failBiz(res, '办公用品编码已存在。');
        }
        const now = new Date().toISOString();
        const enabledVal = body.enabled === undefined || body.enabled === null ? true : Boolean(body.enabled);
        if (id) {
            const supply = oaSupplies.find((x) => x.id === id && x.orgId === orgId);
            // Core 的条件更新把"不存在"和"版本不符"收成同一句
            if (!supply || supply.revision !== expectedRevision) return failBiz(res, '办公用品不存在或版本已变化。');
            Object.assign(supply, { code, name, unit, enabled: enabledVal, revision: supply.revision + 1, updatedAt: now });
            return send(res, 200, id);
        }
        const created = {
            id: guid(), orgId, code, name, unit, balanceQty: 0, enabled: enabledVal,
            revision: 0, createdAt: now, updatedAt: null
        };
        oaSupplies.push(created);
        return send(res, 200, created.id);
    }

    if (/^\/admin\/oa\/supplies\/[^/]+\/receive$/.test(path) && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaSupplyDenied('oa.supply.stock-in')) return;
        const body = await readBody(req);
        const quantity = oaSupplyDec(body.quantity, 0.0001, 99999999999999.9999);
        if (quantity === null) return fail(res, 400, 'The field Quantity must be between 0.0001 and 99999999999999.9999.');
        const expectedRevision = oaExpectRevision(body.expectedRevision);
        if (expectedRevision === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        const commandId = oaSupplyCommandId(body);
        const orgId = oaSupplyOrgId(user);
        const supplyId = path.split('/')[4];
        // 服务层守卫顺序照 ReceiveAsync：命令ID非空 → 数量>0 → 对象存在 → 幂等重放 → 启用 → 版本 → 落库
        if (!commandId || commandId === oaSupplyEmptyGuid) return failBiz(res, '入库命令ID不能为空。');
        // [Range] 已把 <=0 变成 400，真机走不到这一支
        if (quantity <= 0) return failBiz(res, '入库数量必须大于零。');
        const supply = oaSupplies.find((x) => x.id === supplyId && x.orgId === orgId);
        if (!supply) return failBiz(res, '办公用品不存在。');
        if (oaSupplyFlows.some((f) =>
            f.orgId === orgId && f.commandId === commandId && f.direction === 'IN' && f.supplyId === supplyId)) {
            return send(res, 200, null);
        }
        if (!supply.enabled) return failBiz(res, '已停用办公用品不能补库存。');
        if (supply.revision !== expectedRevision) return failBiz(res, '办公用品版本已变化，请刷新后重试。');
        const now = new Date().toISOString();
        supply.balanceQty += quantity;
        supply.revision += 1;
        supply.updatedAt = now;
        oaSupplyFlows.push({
            id: guid(), orgId, supplyId, requestItemId: null, direction: 'IN', quantity,
            balanceAfter: supply.balanceQty, commandId, operatorUserId: user.userId, occurredAt: now
        });
        return send(res, 200, null);
    }

    if (path === '/admin/oa/supply-requests' && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaSupplyDenied('oa.supply.manage')) return;
        const orgId = oaSupplyOrgId(user);
        const kw = erpText(query.keyword);
        const status = shortOrNull(query.status);
        const executionStatus = erpText(query.executionStatus).toUpperCase();
        // Core 的 join 是 Inner(Employee)：申请人员工行缺失即整行不出，不按 state 过滤停用员工
        const rows = oaSupplyRequests.filter((x) => {
            if (x.orgId !== orgId) return false;
            const applicant = employees.find((e) => e.id === x.employeeId);
            if (!applicant) return false;
            if (status !== null && Number.isInteger(status) && x.status !== status) return false;
            if (executionStatus && x.executionStatus !== executionStatus) return false;
            if (kw && !(x.requestNo.includes(kw) || applicant.name.includes(kw) || x.purpose.includes(kw))) return false;
            return true;
        }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return send(res, 200, page(rows.map(oaSupplyRequestDtoOf), query));
    }

    if (/^\/admin\/oa\/supply-requests\/[^/]+$/.test(path) && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaSupplyDenied('oa.supply.manage')) return;
        const orgId = oaSupplyOrgId(user);
        const requestId = path.split('/')[4];
        const row = oaSupplyRequests.find((x) => x.id === requestId && x.orgId === orgId);
        const applicant = row ? employees.find((e) => e.id === row.employeeId) : null;
        // GetRequestAsync 走 SuccessOrNotFound：未命中（含申请人员工行缺失）是 404 包络「资源不存在。」
        if (!row || !applicant) return fail(res, 404, '资源不存在。');
        const dto = oaSupplyRequestDtoOf(row);
        dto.items = oaSupplyRequestItems.filter((i) => i.requestId === requestId)
            .sort((a, b) => a.lineNo - b.lineNo).map(oaSupplyRequestItemDtoOf);
        return send(res, 200, dto);
    }

    if (/^\/admin\/oa\/supply-requests\/[^/]+\/issue$/.test(path) && req.method === 'POST') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaSupplyDenied('oa.supply.issue')) return;
        const body = await readBody(req);
        const items = Array.isArray(body.items) ? body.items : [];
        // Items 的 [MinLength(1)]/[MaxLength(200)] 与各行 Quantity [Range] 归 MVC：先 400，
        // 服务层那句「实际发放明细不能为空且数量必须大于零。」在真机不可达
        if (items.length === 0) return fail(res, 400, 'The field Items must be a list with a minimum length of 1.');
        if (items.length > 200) return fail(res, 400, 'The field Items must be a list with a maximum length of 200.');
        const expectedRevision = oaExpectRevision(body.expectedRevision);
        if (expectedRevision === null) return fail(res, 400, 'The field ExpectedRevision must be between 0 and 2147483647.');
        if (items.some((x) => oaSupplyDec(x.quantity, 0.0001, 99999999999999.9999) === null)) {
            return fail(res, 400, 'The field Quantity must be between 0.0001 and 99999999999999.9999.');
        }
        const commandId = oaSupplyCommandId(body);
        // 服务层守卫顺序照 IssueAsync：命令ID非空 → 明细不重复 → 对象存在 → 幂等重放 → 状态/版本 →
        // 明细覆盖 → 用品有效/存在 → 逐行余额
        if (!commandId || commandId === oaSupplyEmptyGuid) return failBiz(res, '发放命令ID不能为空。');
        const requestItemIds = items.map((x) => (x.requestItemId ? String(x.requestItemId) : ''));
        if (new Set(requestItemIds).size !== requestItemIds.length) return failBiz(res, '实际发放明细不能重复。');
        const orgId = oaSupplyOrgId(user);
        const requestId = path.split('/')[4];
        const request = oaSupplyRequests.find((x) => x.id === requestId && x.orgId === orgId);
        if (!request) return failBiz(res, '领用申请不存在。');
        // 同命令ID重放已发放的申请是幂等成功；换命令ID才是"状态不对"
        if (request.executionStatus === 'ISSUED' && request.issueCommandId === commandId) return send(res, 200, null);
        if (request.status !== 2 || request.executionStatus !== 'PENDING')
            return failBiz(res, '只有审批通过且未发放的领用申请可以执行。');
        if (request.revision !== expectedRevision) return failBiz(res, '领用申请版本已变化，请刷新后重试。');
        const requestItems = oaSupplyRequestItems.filter((x) => x.requestId === requestId)
            .sort((a, b) => a.lineNo - b.lineNo);
        if (requestItems.length !== items.length) return failBiz(res, '实际发放必须覆盖全部申请明细。');
        const actualMap = {};
        items.forEach((x) => { actualMap[x.requestItemId ? String(x.requestItemId) : ''] = Number(x.quantity); });
        if (requestItems.some((item) => actualMap[item.id] === undefined || actualMap[item.id] > item.quantity))
            return failBiz(res, '实际发放明细无效或超过审批申请数量。');
        const supplyIds = [...new Set(requestItems.map((x) => x.supplyId))].sort();
        const supplies = supplyIds.map((sid) => oaSupplies.find((x) => x.id === sid && x.orgId === orgId)).filter(Boolean);
        if (supplies.length !== supplyIds.length || supplies.some((x) => !x.enabled))
            return failBiz(res, '领用申请包含不存在或已停用的办公用品。');
        const supplyMap = {};
        supplies.forEach((x) => { supplyMap[x.id] = x; });
        const now = new Date().toISOString();
        const flows = [];
        // 逐行按申请明细顺序累加扣减：同一用品多行时余额判断用的是扣减后的中间值
        for (const item of requestItems) {
            const quantity = actualMap[item.id];
            const supply = supplyMap[item.supplyId];
            if (supply.balanceQty < quantity)
                return failBiz(res, `办公用品 ${supply.code} ${supply.name} 库存不足。`);
            supply.balanceQty -= quantity;
            supply.revision += 1;
            supply.updatedAt = now;
            item.issuedQuantity = quantity;
            flows.push({
                id: guid(), orgId, supplyId: supply.id, requestItemId: item.id, direction: 'OUT', quantity,
                balanceAfter: supply.balanceQty, commandId, operatorUserId: user.userId, occurredAt: now
            });
        }
        oaSupplyFlows.push(...flows);
        // Core 的条件更新还带 Status==Approved && ExecutionStatus=="PENDING" && Revision==ExpectedRevision 且改 1 行；
        // 上面已逐条卡住，那里的 changed != 1 分支不可达
        Object.assign(request, {
            executionStatus: 'ISSUED', issuedBy: user.userId, issuedAt: now, issueCommandId: commandId,
            revision: request.revision + 1, updatedAt: now
        });
        return send(res, 200, null);
    }

    if (path === '/admin/oa/supply-flows' && req.method === 'GET') {
        const user = internalUser(req);
        if (!user) return fail(res, 401, '未登录');
        if (oaSupplyDenied('oa.supply.manage')) return;
        const orgId = oaSupplyOrgId(user);
        const supplyId = erpText(query.supplyId);
        const direction = erpText(query.direction).toUpperCase();
        // Core 的 join 是 Inner(OaSupply)：用品行缺失即流水不出；按 OccurredAt 倒序
        const rows = oaSupplyFlows.filter((x) => {
            if (x.orgId !== orgId) return false;
            if (!oaSupplies.some((s) => s.id === x.supplyId)) return false;
            if (supplyId && x.supplyId !== supplyId) return false;
            if (direction && x.direction !== direction) return false;
            return true;
        }).sort((a, b) => String(b.occurredAt).localeCompare(String(a.occurredAt)));
        return send(res, 200, page(rows.map(oaSupplyFlowDtoOf), query));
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
            organizerName: userNameOf(x.organizerUserId), roomId: x.roomId, roomName: oaMeetingRoomName(x.roomId),
            startAt: x.startAt, endAt: x.endAt, status: x.status, revision: x.revision })), query));
    }
    if (/^\/admin\/oa\/meetings\/[^/]+$/.test(path) && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const meeting = oaMeetings.find((x) => x.id === path.split('/')[4]);
        if (!meeting) return fail(res, 404, '资源不存在。');
        const memberIds = oaMeetingMembers.filter((m) => m.meetingId === meeting.id).map((m) => m.userId);
        return send(res, 200, { id: meeting.id, title: meeting.title, organizerUserId: meeting.organizerUserId,
            organizerName: userNameOf(meeting.organizerUserId), roomId: meeting.roomId,
            roomName: oaMeetingRoomName(meeting.roomId), startAt: meeting.startAt, endAt: meeting.endAt,
            status: meeting.status, revision: meeting.revision, description: meeting.description, minutes: meeting.minutes,
            memberIds: memberIds, memberNames: memberIds.map(userNameOf) });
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
            .map((a) => ({ operatorUserId: a.operatorUserId, operatorName: userNameOf(a.operatorUserId),
                reason: a.reason, occurredAt: a.occurredAt })));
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
        if (row && (row.inUse || boundSubjectIds('TEACHER').has(row.id))) {
            return failBiz(res, '教师已有班级、教学、审批或账号绑定记录，不能删除，可改为停用。');
        }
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
        if (row.inUse || boundSubjectIds('STUDENT').has(row.id)) {
            return failBiz(res, '学生已有奖惩、资助、学籍、选课、考勤、请假、成绩、宿舍或账号绑定记录，不能删除，可改为停用。');
        }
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
        // 冲突判定排在 not-found 之前（拿不存在的 id 撞时段回的是冲突文案），取消掉的课次不占资源
        const overlap = schoolClassSessions.filter((x) => x.id !== id && x.termId === body.termId &&
            x.sessionDate === sessionDate &&
            x.startSection <= endSection && x.endSection >= startSection);
        const conflict = sessionConflictOf(overlap, body.teacherId, body.classroomId, body.teachingClassId,
            startSection, endSection);
        if (conflict) return failBiz(res, conflict);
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
        // 排序与 Core 一致：TeachingClassId → DayOfWeek → StartSection → Id，决定批次内谁先占下槽位
        const schedules = schoolSchedules.filter((x) => x.schoolId === body.schoolId && x.termId === body.termId &&
            (!body.teachingClassId || x.teachingClassId === body.teachingClassId))
            .sort((a, b) => String(a.teachingClassId).localeCompare(String(b.teachingClassId)) ||
                a.dayOfWeek - b.dayOfWeek || a.startSection - b.startSection ||
                String(a.id).localeCompare(String(b.id)));
        // 没有课表不是错误，直接回 0 行
        if (schedules.length === 0) return send(res, 200, 0);
        const existingKeys = new Set(schoolClassSessions
            .filter((x) => x.schoolId === body.schoolId && x.termId === body.termId && x.scheduleId &&
                (!body.teachingClassId || x.teachingClassId === body.teachingClassId))
            .map((x) => `${x.scheduleId}|${x.sessionDate.replace(/-/g, '')}|${x.startSection}|${x.endSection}`));
        // 已占用课次按教师/教室/教学班三组 id 命中，且不吃 teachingClassId 过滤（Core 的 occupied 查询如此）
        const teacherIds = new Set(schedules.map((x) => x.teacherId));
        const classroomIds = new Set(schedules.map((x) => x.classroomId));
        const teachingClassIdSet = new Set(schedules.map((x) => x.teachingClassId));
        const occupiedByDate = new Map();
        for (const x of schoolClassSessions) {
            if (x.schoolId !== body.schoolId || x.termId !== body.termId || x.status === 'CANCELLED') continue;
            if (!teacherIds.has(x.teacherId) && !classroomIds.has(x.classroomId) &&
                !teachingClassIdSet.has(x.teachingClassId)) continue;
            if (!occupiedByDate.has(x.sessionDate)) occupiedByDate.set(x.sessionDate, []);
            occupiedByDate.get(x.sessionDate).push(x);
        }
        const anchor = termWeekAnchor(term);
        const created = [];
        const now = new Date().toISOString();
        for (const sc of schedules) {
            for (let week = sc.startWeek; week <= sc.endWeek; week++) {
                const ms = anchor.firstMonday + ((week - 1) * 7 + sc.dayOfWeek - 1) * 864e5;
                if (ms < anchor.start || ms > anchor.end) continue;
                const sessionDate = new Date(ms).toISOString().slice(0, 10);
                const key = `${sc.id}|${sessionDate.replace(/-/g, '')}|${sc.startSection}|${sc.endSection}`;
                if (existingKeys.has(key)) continue;
                existingKeys.add(key);
                if (!occupiedByDate.has(sessionDate)) occupiedByDate.set(sessionDate, []);
                const daySessions = occupiedByDate.get(sessionDate);
                // 冲突候选直接跳过，不让整批失败；日桶里既有既存课次也有本批次同日刚生成的候选
                if (sessionConflictOf(daySessions, sc.teacherId, sc.classroomId, sc.teachingClassId,
                        sc.startSection, sc.endSection)) continue;
                const row = { id: guid(), schoolId: body.schoolId, termId: body.termId,
                    teachingClassId: sc.teachingClassId, scheduleId: sc.id, sessionDate, teacherId: sc.teacherId,
                    classroomId: sc.classroomId, startSection: sc.startSection, endSection: sc.endSection,
                    status: 'SCHEDULED', sourceType: 'SCHEDULE', topic: null,
                    createdAt: now };
                created.push(row);
                daySessions.push(row);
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
    if (path === '/admin/school/teaching-operation/attendance/changes' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const rows = schoolAttendanceChangeLogs.filter((x) => {
            if (query.sessionId && x.sessionId !== query.sessionId) return false;
            if (query.studentId && x.studentId !== query.studentId) return false;
            return true;
        }).sort((a, b) => String(b.changedAt).localeCompare(String(a.changedAt)));
        return send(res, 200, page(rows.map(attendanceChangeDtoOf), query));
    }
    if ((path === '/admin/school/teaching-operation/attendance/correct' ||
            path === '/admin/school/teaching-operation/attendance/revoke') && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        const revoking = path.endsWith('/revoke');
        const record = schoolAttendanceRecords.find((x) => x.sessionId === body.sessionId && x.studentId === body.studentId);
        if (!record) return failBiz(res, '考勤记录不存在。');
        const teacher = schoolTeachers.find((x) => x.id === body.changedByTeacherId && x.schoolId === record.schoolId);
        if (!teacher) return failBiz(res, '操作教师不存在或不属于当前学校。');
        const reason = body.reason === null || body.reason === undefined ? '' : String(body.reason).trim();
        if (!reason) return failBiz(res, revoking ? '考勤撤销原因不能为空。' : '考勤更正原因不能为空。');
        if (reason.length > 500) return fail(res, 400, 'The field Reason must be a string with a maximum length of 500.');
        const now = new Date().toISOString();
        if (revoking) {
            schoolAttendanceChangeLogs.push({
                id: guid(), sessionId: record.sessionId, studentId: record.studentId, action: 'REVOKE',
                oldStatus: record.status, newStatus: 'REVOKED', oldRemark: record.remark, newRemark: null,
                reason, changedByTeacherId: teacher.id, changedAt: now
            });
            schoolAttendanceRecords.splice(schoolAttendanceRecords.indexOf(record), 1);
            return send(res, 200, null);
        }
        if (body.status === null || body.status === '') return fail(res, 400, 'The Status field is required.');
        const attendanceStatus = String(body.status ?? 'NORMAL').trim().toUpperCase();
        if (!['NORMAL', 'LATE', 'EARLY', 'ABSENT', 'LEAVE'].includes(attendanceStatus)) {
            return failBiz(res, '考勤状态无效。');
        }
        const remark = body.remark === null || body.remark === undefined || String(body.remark).trim() === ''
            ? null : String(body.remark).trim();
        if (remark && remark.length > 300) return fail(res, 400, 'The field Remark must be a string with a maximum length of 300.');
        schoolAttendanceChangeLogs.push({
            id: guid(), sessionId: record.sessionId, studentId: record.studentId, action: 'CORRECT',
            oldStatus: record.status, newStatus: attendanceStatus, oldRemark: record.remark, newRemark: remark,
            reason, changedByTeacherId: teacher.id, changedAt: now
        });
        record.status = attendanceStatus;
        record.remark = remark;
        record.recordedByTeacherId = teacher.id;
        record.recordedAt = now;
        record.updatedAt = now;
        return send(res, 200, null);
    }

    // 学生请假（SchoolTeachingOperationAdminController + SchoolTeachingOperationAdminService）：逐字镜像 leaves 段。
    if (path === '/admin/school/teaching-operation/leaves' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const leaveStatus = (query.status || '').trim().toUpperCase();
        const rows = schoolLeaveRequests.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.studentId && x.studentId !== query.studentId) return false;
            if (leaveStatus && x.status !== leaveStatus) return false;
            return true;
        }).sort((a, b) => String(b.appliedAt).localeCompare(String(a.appliedAt)));
        return send(res, 200, page(rows.map(leaveDtoOf), query));
    }
    if (path === '/admin/school/teaching-operation/leaves' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // StartDate/EndDate 是非空 DateOnly：缺字段绑 0001-01-01 而不是报缺，所以"两个都不填"是合法的（相等不触发先后校验）
        const leaveType = body.leaveType === undefined || body.leaveType === null ? 'PERSONAL' : String(body.leaveType);
        const reason = body.reason === undefined || body.reason === null ? '' : String(body.reason);
        if (leaveType === '') return fail(res, 400, 'The LeaveType field is required.');
        if (leaveType.length > 30) return fail(res, 400, 'The field LeaveType must be a string with a maximum length of 30.');
        if (reason === '') return fail(res, 400, 'The Reason field is required.');
        if (reason.length > 1000) return fail(res, 400, 'The field Reason must be a string with a maximum length of 1000.');
        const startDate = dateOnlyOr400(res, body.startDate, 'StartDate');
        if (startDate === null) return undefined;
        const endDate = dateOnlyOr400(res, body.endDate, 'EndDate');
        if (endDate === null) return undefined;
        // 服务顺序：结束早于开始 → 学生（存在且同校）→ 该生同区间已有 PENDING → LeaveType Normalize / Reason Require
        if (endDate < startDate) return failBiz(res, '请假结束日期不能早于开始日期。');
        if (!schoolStudents.some((x) => x.id === body.studentId && x.schoolId === body.schoolId)) {
            return failBiz(res, '学生不存在或不属于当前学校。');
        }
        if (schoolLeaveRequests.some((x) => x.studentId === body.studentId && x.status === 'PENDING' &&
            x.startDate <= endDate && x.endDate >= startDate)) {
            return failBiz(res, '该时间段已有待审批请假申请。');
        }
        const leaveTypeText = leaveType.trim();
        const reasonText = reason.trim();
        if (!leaveTypeText) return failBiz(res, '值不能为空。');
        if (!reasonText) return failBiz(res, '请假原因不能为空。');
        const appliedAt = new Date().toISOString();
        const leaveId = guid();
        schoolLeaveRequests.push({ id: leaveId, schoolId: body.schoolId, studentId: body.studentId,
            leaveType: leaveTypeText.toUpperCase(), startDate, endDate, reason: reasonText, status: 'PENDING',
            appliedAt, reviewedAt: null, createdAt: appliedAt, updatedAt: null });
        return send(res, 200, leaveId);
    }
    const reviewLeave = path.match(/^\/admin\/school\/teaching-operation\/leaves\/([^/]+)\/review$/);
    if (reviewLeave && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // ReviewSchoolLeaveInput 只有 Comment 带特性：Approved 缺失绑 false，等于直接驳回
        if (body.comment !== null && body.comment !== undefined && String(body.comment).length > 500) {
            return fail(res, 400, 'The field Comment must be a string with a maximum length of 500.');
        }
        const request = schoolLeaveRequests.find((x) => x.id === reviewLeave[1]);
        if (!request) return failBiz(res, '请假申请不存在。');
        if (request.status !== 'PENDING') return failBiz(res, '当前请假申请已处理。');
        if (!schoolTeachers.some((x) => x.id === body.reviewerTeacherId && x.schoolId === request.schoolId)) {
            return failBiz(res, '审批教师不存在或不属于当前学校。');
        }
        const now = new Date().toISOString();
        const decision = body.approved ? 'APPROVED' : 'REJECTED';
        const comment = body.comment === undefined || body.comment === null || String(body.comment).trim() === ''
            ? null : String(body.comment).trim();
        schoolLeaveApprovals.push({ id: guid(), leaveRequestId: request.id, stepNo: 1,
            reviewerTeacherId: body.reviewerTeacherId, decision, comment, actedAt: now });
        request.status = decision;
        request.reviewedAt = now;
        request.updatedAt = now;
        if (body.approved) {
            const enrolledClassIds = schoolEnrollments
                .filter((x) => x.studentId === request.studentId && x.status === 'ACTIVE')
                .map((x) => x.teachingClassId);
            const sessions = schoolClassSessions.filter((x) => x.schoolId === request.schoolId &&
                x.sessionDate >= request.startDate && x.sessionDate <= request.endDate &&
                x.status !== 'CANCELLED' && enrolledClassIds.includes(x.teachingClassId));
            for (const session of sessions) {
                const existing = schoolAttendanceRecords.find((x) => x.studentId === request.studentId &&
                    x.sessionId === session.id);
                if (existing) {
                    // 覆盖状态与备注，但不动 recordedByTeacherId 与 recordedAt（原登记教师与时间保留）
                    existing.status = 'LEAVE';
                    existing.remark = '已批准请假自动同步';
                    existing.updatedAt = now;
                }
                else schoolAttendanceRecords.push({ id: guid(), schoolId: request.schoolId, sessionId: session.id,
                    studentId: request.studentId, status: 'LEAVE', remark: '已批准请假自动同步',
                    recordedByTeacherId: null, recordedAt: now, updatedAt: null });
            }
        }
        return send(res, 200, null);
    }
    const leaveApprovals = path.match(/^\/admin\/school\/teaching-operation\/leaves\/([^/]+)\/approvals$/);
    if (leaveApprovals && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        if (!schoolLeaveRequests.some((x) => x.id === leaveApprovals[1])) return failBiz(res, '请假申请不存在。');
        const rows = schoolLeaveApprovals
            .map((x) => {
                const reviewer = schoolTeachers.find((t) => t.id === x.reviewerTeacherId);

                return x.leaveRequestId === leaveApprovals[1] && reviewer ? leaveApprovalDtoOf(x, reviewer) : null;
            })
            .filter((x) => x !== null)
            .sort((a, b) => String(b.actedAt).localeCompare(String(a.actedAt)));
        return send(res, 200, page(rows, query));
    }
    const cancelLeave = path.match(/^\/admin\/school\/teaching-operation\/leaves\/([^/]+)\/cancel$/);
    if (cancelLeave && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        // Core 是条件更新，命中就 200；这里不读请求体，因为 CancelLeaveAsync(Guid id) 根本没有入参
        const request = schoolLeaveRequests.find((x) => x.id === cancelLeave[1]);
        if (request && request.status === 'PENDING') {
            request.status = 'CANCELLED';
            request.updatedAt = new Date().toISOString();
            return send(res, 200, null);
        }
        return failBiz(res, request ? '只有待审批请假可以作废。' : '请假申请不存在。');
    }

    // 学生奖惩（SchoolAwardDisciplineAdminController + SchoolAwardDisciplineAdminService）：八端点逐字镜像。
    // MVC 校验（[Range] 与 [StringLength]）全在服务之前，所以 400 排在「学校ID不能为空。」前面；
    // [Required] 只拦空串，纯空白能过，落到 ValidateDraft 才报"必须合法"那条 403。
    if (path === '/admin/school/student/award-disciplines' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        if ((query.status || '').length > 20 || (query.recordType || '').length > 20 || (query.keyword || '').length > 200) {
            return fail(res, 400, 'The field is too long.');
        }
        if (!query.schoolId) return failBiz(res, '学校ID不能为空。');
        // 两个白名单都是"给了值就必须合法"，非法值不是空结果而是 403；status 先判（源码顺序）
        const awardStatus = (query.status || '').trim().toUpperCase();
        if (awardStatus && !['DRAFT', 'PUBLISHED', 'REVOKED', 'CANCELLED'].includes(awardStatus)) {
            return failBiz(res, '类型或状态筛选值不合法。');
        }
        const awardType = (query.recordType || '').trim().toUpperCase();
        if (awardType && !['AWARD', 'DISCIPLINE'].includes(awardType)) {
            return failBiz(res, '类型或状态筛选值不合法。');
        }
        const awardKeyword = (query.keyword || '').trim();
        const rows = schoolAwardDisciplines
            .map((x) => {
                const student = schoolStudents.find((s) => s.id === x.studentId && s.schoolId === x.schoolId);

                if (!student || x.schoolId !== query.schoolId) return null;
                if (query.studentId && x.studentId !== query.studentId) return null;
                if (awardStatus && x.status !== awardStatus) return null;
                if (awardType && x.recordType !== awardType) return null;
                if (awardKeyword && !(x.title.includes(awardKeyword) || x.code.includes(awardKeyword))) return null;
                return awardDisciplineDtoOf(x, student);
            })
            .filter((x) => x !== null)
            .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) ||
                String(b.id).localeCompare(String(a.id)));
        return send(res, 200, page(rows, query));
    }
    const awardRecord = path.match(/^\/admin\/school\/student\/award-disciplines\/([^/]+)$/);
    if (awardRecord && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!query.schoolId) return failBiz(res, '学校ID不能为空。');
        const row = schoolAwardDisciplines.find((x) => x.id === awardRecord[1] && x.schoolId === query.schoolId);
        const student = row && schoolStudents.find((s) => s.id === row.studentId && s.schoolId === row.schoolId);
        return row && student ? send(res, 200, awardDisciplineDtoOf(row, student)) : fail(res, 404, '资源不存在。');
    }
    if (path === '/admin/school/student/award-disciplines' && req.method === 'POST') {
        const entry = internalUser(req);

        if (!entry) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (!textValid(body.code, 50) || !textValid(body.title, 200) || !textValid(body.reason, 1000) ||
            !textValid(body.recordType, 20)) return fail(res, 400, 'CreateSchoolAwardDisciplineInput is invalid.');
        const createdDate = dateOnlyOr400(res, body.effectiveDate, 'EffectiveDate');
        if (createdDate === null) return undefined;
        if (!body.schoolId) return failBiz(res, '学校ID不能为空。');
        const createCode = String(body.code).trim(), createTitle = String(body.title).trim(),
            createReason = String(body.reason).trim();
        if (!createCode || createCode.length > 50 || !createTitle || createTitle.length > 200 || !createReason ||
            createReason.length > 1000 || createdDate === '0001-01-01') {
            return failBiz(res, '编号、标题、原因和生效日期必须合法。');
        }
        const createType = String(body.recordType).trim().toUpperCase();
        if (!['AWARD', 'DISCIPLINE'].includes(createType)) return failBiz(res, '请选择奖励或处分类型。');
        // Core 先 UPDATE 学生行的 updated_at 当串行锁：学生要存在、同校、启用，学校也要存在且启用
        const createStudent = schoolStudents.find((x) => x.id === body.studentId && x.schoolId === body.schoolId &&
            x.enabled);
        const createSchool = schoolInfos.find((x) => x.id === body.schoolId && x.enabled);
        if (!createStudent || !createSchool) {
            return failBiz(res, '学校或学生不存在、已停用，或学生不属于当前学校。');
        }
        const createNow = new Date().toISOString();
        const createId = guid();
        const createRecord = { id: createId, schoolId: body.schoolId, studentId: body.studentId,
            recordType: createType, code: createCode, title: createTitle, reason: createReason,
            effectiveDate: createdDate, status: 'DRAFT', revision: 0, createdBy: entry.userId, createdAt: createNow,
            updatedBy: null, updatedAt: null, publishedAt: null, revokedAt: null };

        createStudent.updatedAt = createNow;
        schoolAwardDisciplines.push(createRecord);
        schoolAwardDisciplineActions.push({ id: guid(), schoolId: body.schoolId, recordId: createId,
            actionType: 'CREATE', commandId: null, expectedRevision: -1, revision: 0, status: 'DRAFT', reason: null,
            snapshot: awardSnapshotOf(createRecord), operatorId: entry.userId, createdAt: createNow });
        return send(res, 200, createId);
    }
    if (awardRecord && req.method === 'PUT') {
        const entry = internalUser(req);

        if (!entry) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (!textValid(body.code, 50) || !textValid(body.title, 200) || !textValid(body.reason, 1000) ||
            (body.expectedRevision !== undefined && body.expectedRevision !== null &&
                Number(body.expectedRevision) < 0)) return fail(res, 400, 'UpdateSchoolAwardDisciplineInput is invalid.');
        const editedDate = dateOnlyOr400(res, body.effectiveDate, 'EffectiveDate');
        if (editedDate === null) return undefined;
        if (!body.schoolId) return failBiz(res, '学校ID不能为空。');
        const editCode = body.code === undefined || body.code === null ? '' : String(body.code).trim(),
            editTitle = body.title === undefined || body.title === null ? '' : String(body.title).trim(),
            editReason = body.reason === undefined || body.reason === null ? '' : String(body.reason).trim(),
            expectedRevision = Number(body.expectedRevision || 0);
        if (!editCode || editCode.length > 50 || !editTitle || editTitle.length > 200 || !editReason ||
            editReason.length > 1000 || editedDate === '0001-01-01') {
            return failBiz(res, '编号、标题、原因和生效日期必须合法。');
        }
        // 入参里没有 StudentId 与 RecordType：定位键与类型都不给改，条件更新只认 DRAFT + 版本
        const editRecord = schoolAwardDisciplines.find((x) => x.id === awardRecord[1] &&
            x.schoolId === body.schoolId && x.status === 'DRAFT' && x.revision === expectedRevision);
        if (!editRecord) return failBiz(res, '记录不存在、已发布或版本冲突，请刷新后重试。');
        const editNow = new Date().toISOString();

        Object.assign(editRecord, {code: editCode, title: editTitle, reason: editReason,
            effectiveDate: editedDate, revision: editRecord.revision + 1, updatedBy: entry.userId, updatedAt: editNow});
        schoolAwardDisciplineActions.push({ id: guid(), schoolId: editRecord.schoolId, recordId: editRecord.id,
            actionType: 'EDIT', commandId: null, expectedRevision, revision: editRecord.revision,
            status: editRecord.status, reason: null, snapshot: awardSnapshotOf(editRecord),
            operatorId: entry.userId, createdAt: editNow });
        return send(res, 200, null);
    }
    const awardCommand = path.match(/^\/admin\/school\/student\/award-disciplines\/([^/]+)\/(publish|revoke|cancel)$/);
    if (awardCommand && req.method === 'POST') {
        const entry = internalUser(req);

        if (!entry) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.reason !== undefined && body.reason !== null && String(body.reason).length > 1000) {
            return fail(res, 400, 'The field Reason must be a string with a maximum length of 1000.');
        }
        const actionType = awardCommand[2].toUpperCase();
        const toStatus = actionType === 'PUBLISH' ? 'PUBLISHED' : actionType === 'REVOKE' ? 'REVOKED' : 'CANCELLED';
        return awardTransition(res, entry, awardCommand[1], body, actionType,
            actionType === 'REVOKE' ? 'PUBLISHED' : 'DRAFT', toStatus);
    }
    const awardActions = path.match(/^\/admin\/school\/student\/award-disciplines\/([^/]+)\/actions$/);
    if (awardActions && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        if (!query.schoolId) return failBiz(res, '学校ID不能为空。');
        if (!schoolAwardDisciplines.some((x) => x.id === awardActions[1] && x.schoolId === query.schoolId)) {
            return failBiz(res, '奖惩记录不存在。');
        }
        const history = schoolAwardDisciplineActions
            .filter((x) => x.schoolId === query.schoolId && x.recordId === awardActions[1])
            .sort((a, b) => b.revision - a.revision);
        return send(res, 200, page(history.map(awardActionDtoOf), query));
    }

    // 学生资助（SchoolAidAdminController）：13 个端点按 Controller:13-45 顺序落。
    // 读取端顺序统一 internalUser → pagingOk（仅分页类）→ 长度校验（400）→ RequireSchool（403）→ 状态白名单（403）。
    // 🔴 programs/options 必须排在 programs/{id} 之前：Core 靠 `{id:guid}` 约束区分两者，桩是字符串正则，顺序错了 "options" 会被当成 Id。
    if (path === '/admin/school/aid/programs' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        if ((query.status || '').length > 20) return fail(res, 400, 'The field Status must be a string with a maximum length of 20.');
        if (!query.schoolId) return failBiz(res, '请选择学校。');
        const aidStatus = (query.status || '').trim().toUpperCase();
        if (aidStatus && !['DRAFT', 'OPEN', 'CLOSED'].includes(aidStatus)) return failBiz(res, '状态或操作不合法。');
        const rows = schoolAidPrograms
            .map(aidProgramRowOf)
            .filter((x) => x !== null)
            .filter((x) => x.schoolId === query.schoolId)
            .filter((x) => !query.termId || x.termId === query.termId)
            .filter((x) => !aidStatus || x.status === aidStatus)
            .sort((a, b) => String(b.id).localeCompare(String(a.id)));
        return send(res, 200, page(rows, query));
    }
    if (path === '/admin/school/aid/programs/options' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        if ((query.status || '').length > 20 || (query.keyword || '').length > 150) {
            return fail(res, 400, 'The field is too long.');
        }
        if (!query.schoolId) return failBiz(res, '请选择学校。');
        const optionStatus = (query.status || '').trim().toUpperCase();
        if (optionStatus && !['DRAFT', 'OPEN', 'CLOSED'].includes(optionStatus)) return failBiz(res, '状态或操作不合法。');
        const optionKeyword = (query.keyword || '').trim();
        // SchoolOptionDto 的 Credits 对资助没有意义：Core 不赋值（Service:27）⇒ 桩给 null，页面不能拿它当"学分"渲染
        const options = schoolAidPrograms
            .map(aidProgramRowOf)
            .filter((x) => x !== null)
            .filter((x) => x.schoolId === query.schoolId)
            .filter((x) => !query.termId || x.termId === query.termId)
            .filter((x) => !query.id || x.id === query.id)
            .filter((x) => !optionStatus || x.status === optionStatus)
            .filter((x) => !optionKeyword || x.code.includes(optionKeyword) || x.name.includes(optionKeyword))
            .sort((a, b) => String(a.code).localeCompare(String(b.code)) || String(a.id).localeCompare(String(b.id)))
            .map((x) => ({ id: x.id, code: x.code, name: x.name, credits: null }));
        return send(res, 200, page(options, query));
    }
    const aidProgram = path.match(/^\/admin\/school\/aid\/programs\/([^/]+)$/);
    if (aidProgram && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!query.schoolId) return failBiz(res, '请选择学校。');
        const row = schoolAidPrograms.find((x) => x.id === aidProgram[1] && x.schoolId === query.schoolId);
        const shape = row && aidProgramRowOf(row);
        return shape ? send(res, 200, shape) : fail(res, 404, '资源不存在。');
    }
    if (path === '/admin/school/aid/programs' && req.method === 'POST') {
        const entry = internalUser(req);

        if (!entry) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // Controller:22 在服务之前先拦"创建带 ID"，这条同样是 UserFriendlyException ⇒ 403 + 原文
        if (body.id) return failBiz(res, '创建项目不能指定ID。');
        return aidSaveProgram(res, entry, body, null);
    }
    if (aidProgram && req.method === 'PUT') {
        const entry = internalUser(req);

        if (!entry) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.id && body.id !== aidProgram[1]) return failBiz(res, '项目ID与路由不一致。');
        return aidSaveProgram(res, entry, body, aidProgram[1]);
    }
    const aidProgramCommand = path.match(/^\/admin\/school\/aid\/programs\/([^/]+)\/(publish|close)$/);
    if (aidProgramCommand && req.method === 'POST') {
        const entry = internalUser(req);

        if (!entry) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (body.reason !== undefined && body.reason !== null && String(body.reason).length > 1000) {
            return fail(res, 400, 'The field Reason must be a string with a maximum length of 1000.');
        }
        return aidTransition(res, entry, aidProgramCommand[1], body, aidProgramCommand[2] === 'close');
    }
    const aidProgramActions = path.match(/^\/admin\/school\/aid\/programs\/([^/]+)\/actions$/);
    if (aidProgramActions && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!query.schoolId) return failBiz(res, '请选择学校。');
        // 出参是 List 不是 PageResult（Controller:37）⇒ data 直接是数组，没有 items/totalCount 壳，页面这边不能挂分页条
        if (!schoolAidPrograms.some((x) => x.id === aidProgramActions[1] && x.schoolId === query.schoolId)) {
            return failBiz(res, '项目不存在。');
        }
        return send(res, 200, schoolAidProgramActions
            .filter((x) => x.schoolId === query.schoolId && x.programId === aidProgramActions[1])
            .sort((a, b) => a.revision - b.revision)
            .map(aidProgramActionDtoOf));
    }
    if (path === '/admin/school/aid/applications' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        if ((query.status || '').length > 20) return fail(res, 400, 'The field Status must be a string with a maximum length of 20.');
        if (!query.schoolId) return failBiz(res, '请选择学校。');
        const applyStatus = (query.status || '').trim().toUpperCase();
        if (applyStatus && !['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].includes(applyStatus)) {
            return failBiz(res, '状态或操作不合法。');
        }
        const rows = schoolAidApplications
            .map(aidApplicationRowOf)
            .filter((x) => x !== null)
            .filter((x) => x.schoolId === query.schoolId)
            .filter((x) => !query.programId || x.programId === query.programId)
            .filter((x) => !query.studentId || x.studentId === query.studentId)
            .filter((x) => !applyStatus || x.status === applyStatus)
            .sort((a, b) => String(b.id).localeCompare(String(a.id)));
        return send(res, 200, page(rows, query));
    }
    const aidApplication = path.match(/^\/admin\/school\/aid\/applications\/([^/]+)$/);
    if (aidApplication && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!query.schoolId) return failBiz(res, '请选择学校。');
        const row = schoolAidApplications.find((x) => x.id === aidApplication[1] && x.schoolId === query.schoolId);
        const shape = row && aidApplicationRowOf(row);
        return shape ? send(res, 200, shape) : fail(res, 404, '资源不存在。');
    }
    const aidReviewRoute = path.match(/^\/admin\/school\/aid\/applications\/([^/]+)\/review$/);
    if (aidReviewRoute && req.method === 'POST') {
        const entry = internalUser(req);

        if (!entry) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // Decision 是 [Required, StringLength(20)]：缺键/空串/超 20 字符归 MVC ⇒ 400；纯空白与表外值归 Service ⇒ 403
        if (!textValid(body.decision, 20)) return fail(res, 400, 'ReviewSchoolAidInput is invalid.');
        if (body.reason !== undefined && body.reason !== null && String(body.reason).length > 1000) {
            return fail(res, 400, 'The field Reason must be a string with a maximum length of 1000.');
        }
        return aidReview(res, entry, aidReviewRoute[1], body);
    }
    const aidApplicationActions = path.match(/^\/admin\/school\/aid\/applications\/([^/]+)\/actions$/);
    if (aidApplicationActions && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!query.schoolId) return failBiz(res, '请选择学校。');
        if (!schoolAidApplications.some((x) => x.id === aidApplicationActions[1] && x.schoolId === query.schoolId)) {
            return failBiz(res, '申请不存在。');
        }
        return send(res, 200, schoolAidApplicationActions
            .filter((x) => x.schoolId === query.schoolId && x.applicationId === aidApplicationActions[1])
            .sort((a, b) => a.revision - b.revision)
            .map(aidApplicationActionDtoOf));
    }

    // ===== 培养方案与毕业审查（SchoolGraduationAdminController，8 端点）。
    // 🔴 与资助页最要紧的差别：查询 DTO 的 SchoolId 是**非空 Guid、服务不判空也没有「请选择学校。」**，
    // 缺 schoolId 时就是 `plan.SchoolId = 00000000-…` 的空页；status / result 也没有值域白名单，非法值同样是空页。
    // 页面因此不能假设"没选学校会有业务文案可回显"，也不能把非法状态下拉值当成错误。
    if (path === '/admin/school/training-plans' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const planStatus = (query.status || '').trim().toUpperCase();
        const rows = schoolTrainingPlans
            .map(trainingPlanDtoOf)
            .filter((x) => x !== null)
            .filter((x) => x.schoolId === (query.schoolId || ''))
            .filter((x) => !query.majorId || x.majorId === query.majorId)
            .filter((x) => !query.gradeId || x.gradeId === query.gradeId)
            .filter((x) => !planStatus || x.status === planStatus)
            .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

        return send(res, 200, page(rows, query));
    }
    // options 端点才吃 Id 与 Keyword（keyword 命中专业或年级的编码/名称，不命中方案自身任何字段）。
    // 过滤必须在实体上做：投影里没有 Status 列，Core 是在 SQL 里判完才投影的。
    if (path === '/admin/school/training-plans/options' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const optionStatus = (query.status || '').trim().toUpperCase(),
            keyword = (query.keyword || '').trim();
        const rows = schoolTrainingPlans
            .filter((plan) => plan.schoolId === (query.schoolId || ''))
            .filter((plan) => !query.id || plan.id === query.id)
            .filter((plan) => !query.majorId || plan.majorId === query.majorId)
            .filter((plan) => !query.gradeId || plan.gradeId === query.gradeId)
            .filter((plan) => !optionStatus || plan.status === optionStatus)
            .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
            .map(trainingPlanOptionDtoOf)
            .filter((x) => x !== null)
            .filter((x) => !keyword ||
                `${x.majorCode}${x.majorName}${x.gradeCode}${x.gradeName}`.includes(keyword));

        return send(res, 200, page(rows, query));
    }
    const trainingPlanRoute = path.match(/^\/admin\/school\/training-plans\/([^/]+)$/);

    if (trainingPlanRoute && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const plan = schoolTrainingPlans.find((x) => x.id === trainingPlanRoute[1] && x.schoolId === (query.schoolId || ''));
        const shape = plan && trainingPlanDetailOf(plan);

        // 跨校与不存在都是 404（Core 的 SuccessOrNotFound），专业被删导致的孤儿行同样落到这里
        return shape ? send(res, 200, shape) : fail(res, 404, '资源不存在。');
    }
    if (path === '/admin/school/training-plans/save' && req.method === 'POST') {
        const entry = internalUser(req);

        if (!entry) return fail(res, 401, '未登录');
        const body = await readBody(req);

        return graduationSavePlan(res, entry, body);
    }
    const trainingPlanPublish = path.match(/^\/admin\/school\/training-plans\/([^/]+)\/publish$/);

    if (trainingPlanPublish && req.method === 'POST') {
        const entry = internalUser(req);

        if (!entry) return fail(res, 401, '未登录');
        const body = await readBody(req);

        return graduationPublishPlan(res, entry, trainingPlanPublish[1], body);
    }
    if (path === '/admin/school/graduation-checks' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const checkResult = (query.result || '').trim().toUpperCase();
        const rows = schoolGraduationChecks
            .map(graduationCheckRowOf)
            .filter((x) => x !== null)
            .filter((x) => x.schoolId === (query.schoolId || ''))
            .filter((x) => !query.studentId || x.studentId === query.studentId)
            .filter((x) => !query.trainingPlanId || x.trainingPlanId === query.trainingPlanId)
            .filter((x) => !checkResult || x.result === checkResult)
            .sort((a, b) => String(b.checkedAt).localeCompare(String(a.checkedAt)));

        return send(res, 200, page(rows, query));
    }
    // 发起审查：出参是 List 不是 PageResult（Controller:42），每次执行追加新行，同命令同范围才回放
    if (path === '/admin/school/graduation-checks' && req.method === 'POST') {
        const entry = internalUser(req);

        if (!entry) return fail(res, 401, '未登录');
        const body = await readBody(req);

        return graduationRunChecks(res, entry, body);
    }
    const graduationCheckRoute = path.match(/^\/admin\/school\/graduation-checks\/([^/]+)$/);

    if (graduationCheckRoute && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const check = schoolGraduationChecks.find((x) => x.id === graduationCheckRoute[1] &&
            x.schoolId === (query.schoolId || ''));
        const shape = check && graduationCheckRowOf(check);

        return shape ? send(res, 200, shape) : fail(res, 404, '资源不存在。');
    }

    // 账号绑定（SchoolPeopleAdminController + SchoolAccountBindingAdminService）：逐字镜像 account-bindings 段。
    if (path === '/admin/school/people/account-bindings' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const typeFilter = bindingTypeOf(query.subjectType, true);
        if (typeFilter === undefined) return failBiz(res, '身份类型仅支持 TEACHER / STUDENT。');
        const enabled = boolOrNull(query.enabled);

        if (enabled === 'invalid') return fail(res, 400, 'The Enabled field is invalid.');
        const rows = schoolAccountBindings.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.userId && x.userId !== query.userId) return false;
            if (typeFilter && x.subjectType !== typeFilter) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            return true;
        }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return send(res, 200, page(rows.map(accountBindingDtoOf), query));
    }
    if (path === '/admin/school/people/account-bindings/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // SaveSchoolAccountBindingInput 只有 SubjectType 带特性：null/''/缺键都算 Required 不过 → 400，>16 → 400
        const rawType = body.subjectType === undefined || body.subjectType === null ? '' : String(body.subjectType);
        if (rawType === '') return fail(res, 400, 'The SubjectType field is required.');
        if (rawType.length > 16) return fail(res, 400, 'The field SubjectType must be a string with a maximum length of 16.');
        // 三个非空 Guid 交空串是模型绑定错误；缺字段/null 绑 Guid.Empty，由后面的主体校验兜住
        for (const key of ['schoolId', 'userId', 'subjectId']) {
            if (body[key] === '') return fail(res, 400, `The ${key} field is invalid.`);
        }
        // Id 是 Guid?：交空串同样是模型绑定错误，缺字段/null 才走新建
        if (body.id === '') return fail(res, 400, 'The Id field is invalid.');
        if (body.enabled === null) return fail(res, 400, 'The Enabled field is invalid.');
        const type = bindingTypeOf(rawType, false);
        if (type === undefined) return failBiz(res, '身份类型仅支持 TEACHER / STUDENT。');
        if (type === 'TEACHER') {
            if (!schoolTeachers.some((x) => x.id === body.subjectId && x.schoolId === body.schoolId)) {
                return failBiz(res, '教师不存在或不属于当前学校。');
            }
        } else if (!schoolStudents.some((x) => x.id === body.subjectId && x.schoolId === body.schoolId)) {
            return failBiz(res, '学生不存在或不属于当前学校。');
        }
        // Core 先 `var id = input.Id ?? IdGenerator.New()`，只有"给了 Id 且查不到行"才报记录不存在
        const id = body.id || guid();
        const exists = schoolAccountBindings.some((x) => x.id === id);
        if (body.id && !exists) return failBiz(res, '账号绑定记录不存在。');
        if (schoolAccountBindings.some((x) => x.id !== id && x.schoolId === body.schoolId &&
                x.userId === body.userId && x.subjectType === type)) {
            return failBiz(res, '当前账号在该学校已绑定同类型身份。');
        }
        if (schoolAccountBindings.some((x) => x.id !== id && x.subjectType === type &&
                x.subjectId === body.subjectId)) {
            return failBiz(res, '当前教师/学生已经绑定其他平台账号。');
        }
        const enabled = body.enabled === undefined ? true : !!body.enabled;
        const now = new Date().toISOString();
        const fields = { schoolId: body.schoolId, userId: body.userId, subjectType: type,
            subjectId: body.subjectId, enabled };
        const row = schoolAccountBindings.find((x) => x.id === id);
        // 更新整行覆盖五列（含 SchoolId/UserId）：这张页能改任何一项，与考勤的键锁完全不同
        if (row) Object.assign(row, fields, { updatedAt: now });
        else schoolAccountBindings.push({ id, ...fields, createdAt: now, updatedAt: null });
        return send(res, 200, id);
    }
    const deleteBinding = path.match(/^\/admin\/school\/people\/account-bindings\/([^/]+)$/);
    if (deleteBinding && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        // 纯 DELETE FROM：不查引用、不判存在，未命中也是 200
        const at = schoolAccountBindings.findIndex((x) => x.id === deleteBinding[1]);
        if (at >= 0) schoolAccountBindings.splice(at, 1);
        return send(res, 200, null);
    }

    // ===== 宿舍（SchoolDormitoryAdminController + SchoolDormitoryAdminService）：四类资源 12 端点逐字镜像 =====
    const dormIdOf = (urlPath, kind) => {
        const matched = urlPath.match(new RegExp('^/admin/school/student/dormitory/' + kind + '/([^/]+)$'));

        return matched ? matched[1] : null;
    };

    // ---- 宿舍楼：外键是校区；编码 NormalizeCode 排在"记录不存在"之前 ----
    if (path === '/admin/school/student/dormitory/buildings' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const keyword = (query.keyword || '').trim(), enabled = boolOrNull(query.enabled);

        if (enabled === 'invalid') return fail(res, 400, 'The Enabled field is invalid.');
        const rows = schoolDormitoryBuildings.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.campusId && x.campusId !== query.campusId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (keyword && !(String(x.code).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => String(a.code).localeCompare(String(b.code), 'en'));
        return send(res, 200, page(rows.map(dormitoryBuildingDtoOf), query));
    }
    if (path === '/admin/school/student/dormitory/buildings/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (!textValid(body.code, 40) || !textValid(body.name, 150) || (body.genderLimit !== undefined && !textValid(body.genderLimit, 16)) ||
            !guidsValid(body, ['schoolId', 'campusId']) || !nullableGuidValid(body, 'id') ||
            body.enabled === null) return fail(res, 400, 'SaveSchoolDormitoryBuildingInput is invalid.');
        if (!schoolCampuses.some((x) => x.id === body.campusId && x.schoolId === body.schoolId)) {
            return failBiz(res, '校区不存在或不属于当前学校。');
        }
        const id = body.id || guid();
        const code = trimmedOrEmpty(body.code).toUpperCase();

        if (!code) return failBiz(res, '编码不能为空。');
        if (body.id && !schoolDormitoryBuildings.some((x) => x.id === id)) return failBiz(res, '宿舍楼不存在。');
        if (schoolDormitoryBuildings.some((x) => x.id !== id && x.schoolId === body.schoolId && x.code === code)) {
            return failBiz(res, '当前学校下宿舍楼编码已存在。');
        }
        const name = trimmedOrEmpty(body.name);

        if (!name) return failBiz(res, '宿舍楼名称不能为空。');
        const gender = dormitoryGenderOrError(body.genderLimit === undefined ? 'MIXED' : body.genderLimit);

        if (gender.error) return failBiz(res, gender.error);
        const fields = { schoolId: body.schoolId, campusId: body.campusId, code, name, genderLimit: gender.gender,
            enabled: body.enabled === undefined ? true : !!body.enabled };
        const row = schoolDormitoryBuildings.find((x) => x.id === id);
        const now = new Date().toISOString();

        if (row) Object.assign(row, fields, { updatedAt: now });
        else schoolDormitoryBuildings.push(Object.assign({ id, createdAt: now, updatedAt: null }, fields));
        return send(res, 200, id);
    }
    const deleteBuildingId = dormIdOf(path, 'buildings');
    if (deleteBuildingId && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (schoolDormitoryRooms.some((x) => x.buildingId === deleteBuildingId)) {
            return failBiz(res, '宿舍楼下已有房间，不能删除。');
        }
        const at = schoolDormitoryBuildings.findIndex((x) => x.id === deleteBuildingId);

        if (at >= 0) schoolDormitoryBuildings.splice(at, 1);
        return send(res, 200, null);
    }

    // ---- 房间：外键是楼栋；RoomNo 的 Require 排在"记录不存在"之前（与楼栋段同形但值不同）----
    if (path === '/admin/school/student/dormitory/rooms' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const keyword = (query.keyword || '').trim(), enabled = boolOrNull(query.enabled);

        if (enabled === 'invalid') return fail(res, 400, 'The Enabled field is invalid.');
        const rows = schoolDormitoryRooms.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.buildingId && x.buildingId !== query.buildingId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (keyword && !(String(x.roomNo).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => a.floor - b.floor || String(a.roomNo).localeCompare(String(b.roomNo), 'en'));
        return send(res, 200, page(rows.map(dormitoryRoomDtoOf), query));
    }
    if (path === '/admin/school/student/dormitory/rooms/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        const floor = body.floor === undefined ? 1 : Number(body.floor);

        if (!textValid(body.roomNo, 40) || !textValid(body.name, 150) || (body.genderLimit !== undefined && !textValid(body.genderLimit, 16)) ||
            !guidsValid(body, ['schoolId', 'buildingId']) || !nullableGuidValid(body, 'id') ||
            body.enabled === null || body.floor === '' || body.floor === null || !Number.isInteger(floor) || floor < -5 || floor > 200) {
            return fail(res, 400, 'SaveSchoolDormitoryRoomInput is invalid.');
        }
        if (!schoolDormitoryBuildings.some((x) => x.id === body.buildingId && x.schoolId === body.schoolId)) {
            return failBiz(res, '宿舍楼不存在或不属于当前学校。');
        }
        const id = body.id || guid();
        const roomNo = trimmedOrEmpty(body.roomNo);

        if (!roomNo) return failBiz(res, '房间号不能为空。');
        if (body.id && !schoolDormitoryRooms.some((x) => x.id === id)) return failBiz(res, '宿舍房间不存在。');
        if (schoolDormitoryRooms.some((x) => x.id !== id && x.buildingId === body.buildingId && x.roomNo === roomNo)) {
            return failBiz(res, '当前宿舍楼下房间号已存在。');
        }
        const name = trimmedOrEmpty(body.name);

        if (!name) return failBiz(res, '房间名称不能为空。');
        const gender = dormitoryGenderOrError(body.genderLimit === undefined ? 'MIXED' : body.genderLimit);

        if (gender.error) return failBiz(res, gender.error);
        const fields = { schoolId: body.schoolId, buildingId: body.buildingId, roomNo, name, floor,
            genderLimit: gender.gender, enabled: body.enabled === undefined ? true : !!body.enabled };
        const row = schoolDormitoryRooms.find((x) => x.id === id);
        const now = new Date().toISOString();

        if (row) Object.assign(row, fields, { updatedAt: now });
        else schoolDormitoryRooms.push(Object.assign({ id, createdAt: now, updatedAt: null }, fields));
        return send(res, 200, id);
    }
    const deleteRoomId = dormIdOf(path, 'rooms');
    if (deleteRoomId && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (schoolDormitoryBeds.some((x) => x.roomId === deleteRoomId)) {
            return failBiz(res, '房间下已有床位，不能删除。');
        }
        const at = schoolDormitoryRooms.findIndex((x) => x.id === deleteRoomId);

        if (at >= 0) schoolDormitoryRooms.splice(at, 1);
        return send(res, 200, null);
    }

    // ---- 床位：Occupied 只算 ACTIVE 的入住记录，availableOnly 据此排除 ----
    if (path === '/admin/school/student/dormitory/beds' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const keyword = (query.keyword || '').trim(), enabled = boolOrNull(query.enabled),
            availableOnly = boolOrNull(query.availableOnly);

        if (enabled === 'invalid' || availableOnly === 'invalid') return fail(res, 400, 'The Enabled field is invalid.');
        const occupiedIds = new Set(schoolDormitoryAssignments.filter((x) => x.status === 'ACTIVE')
            .map((x) => x.bedId));
        const rows = schoolDormitoryBeds.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.roomId && x.roomId !== query.roomId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (availableOnly === true && occupiedIds.has(x.id)) return false;
            if (keyword && !String(x.bedNo).includes(keyword)) return false;
            return true;
        }).sort((a, b) => String(a.bedNo).localeCompare(String(b.bedNo), 'en'));
        return send(res, 200, page(rows.map((x) => dormitoryBedDtoOf(x, occupiedIds)), query));
    }
    if (path === '/admin/school/student/dormitory/beds/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);

        if (!textValid(body.bedNo, 30) || !guidsValid(body, ['schoolId', 'roomId']) ||
            !nullableGuidValid(body, 'id') || body.enabled === null) {
            return fail(res, 400, 'SaveSchoolDormitoryBedInput is invalid.');
        }
        if (!schoolDormitoryRooms.some((x) => x.id === body.roomId && x.schoolId === body.schoolId)) {
            return failBiz(res, '宿舍房间不存在或不属于当前学校。');
        }
        const id = body.id || guid();
        const bedNo = trimmedOrEmpty(body.bedNo);

        if (!bedNo) return failBiz(res, '床位号不能为空。');
        if (body.id && !schoolDormitoryBeds.some((x) => x.id === id)) return failBiz(res, '床位不存在。');
        if (schoolDormitoryBeds.some((x) => x.id !== id && x.roomId === body.roomId && x.bedNo === bedNo)) {
            return failBiz(res, '当前房间下床位号已存在。');
        }
        const fields = { schoolId: body.schoolId, roomId: body.roomId, bedNo,
            enabled: body.enabled === undefined ? true : !!body.enabled };
        const row = schoolDormitoryBeds.find((x) => x.id === id);
        const now = new Date().toISOString();

        if (row) Object.assign(row, fields, { updatedAt: now });
        else schoolDormitoryBeds.push(Object.assign({ id, createdAt: now, updatedAt: null }, fields));
        return send(res, 200, id);
    }
    const deleteBedId = dormIdOf(path, 'beds');
    if (deleteBedId && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        // 🔴 查的是所有入住记录、不限 ACTIVE：住过的床位删不掉，只能停用
        if (schoolDormitoryAssignments.some((x) => x.bedId === deleteBedId)) {
            return failBiz(res, '床位已有住宿历史，不能删除，可改为停用。');
        }
        const at = schoolDormitoryBeds.findIndex((x) => x.id === deleteBedId);

        if (at >= 0) schoolDormitoryBeds.splice(at, 1);
        return send(res, 200, null);
    }

    // ---- 入住记录：五表 InnerJoin，楼栋/房间条件走床位所在的链；基类的 enabled 服务根本不判 ----
    if (path === '/admin/school/student/dormitory/assignments' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const keyword = (query.keyword || '').trim(), status = (query.status || '').trim().toUpperCase();
        const rows = joinAssignmentRows(schoolDormitoryAssignments.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.studentId && x.studentId !== query.studentId) return false;
            return true;
        })).filter((x) => {
            const chain = dormChainOf(x.bedId);

            if (query.buildingId && (!chain || chain.building.id !== query.buildingId)) return false;
            if (query.roomId && (!chain || chain.room.id !== query.roomId)) return false;
            if (status && x.status !== status) return false;
            if (keyword && !(String(x.studentNo).includes(keyword) || String(x.studentName).includes(keyword))) {
                return false;
            }
            return true;
        }).sort((a, b) => String(b.checkInDate).localeCompare(String(a.checkInDate)));
        return send(res, 200, page(rows.map(dormitoryAssignmentDtoOf), query));
    }
    if (path === '/admin/school/student/dormitory/assignments/assign' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);

        if (tooLong(body.remark, 500) ||
            !guidsValid(body, ['schoolId', 'studentId', 'bedId']) ||
            body.checkInDate === '' || body.checkInDate === null) return fail(res, 400, 'AssignSchoolDormitoryInput is invalid.');
        const checkInDate = dateOnlyOr400(res, body.checkInDate, 'CheckInDate');

        if (checkInDate === null) return undefined;
        // 学生这一段判 enabled，文案也把三种情况并成一条
        const student = schoolStudents.find((x) => x.id === body.studentId && x.schoolId === body.schoolId && x.enabled);

        if (!student) return failBiz(res, '学生不存在、已停用或不属于当前学校。');
        const chain = dormBedContextOf(body.schoolId, body.bedId);

        if (!chain) return failBiz(res, '床位不存在、已停用或不属于当前学校。');
        if (genderMismatchOf(student, chain.room, chain.building)) {
            return failBiz(res, '学生性别与宿舍楼或房间限制不匹配。');
        }
        if (activeAssignmentOf('studentId', body.studentId)) return failBiz(res, '该学生已有在住宿舍，请使用调宿。');
        if (activeAssignmentOf('bedId', body.bedId)) return failBiz(res, '该床位已被占用。');
        const id = guid();

        schoolDormitoryAssignments.push({ id, schoolId: body.schoolId, studentId: body.studentId,
            bedId: body.bedId, checkInDate, checkOutDate: null, status: 'ACTIVE',
            remark: trimmedOrEmpty(body.remark) || null, checkOutRemark: null,
            createdAt: new Date().toISOString(), updatedAt: null });
        return send(res, 200, id);
    }
    if (path === '/admin/school/student/dormitory/assignments/transfer' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);

        if (tooLong(body.remark, 500) ||
            !guidsValid(body, ['assignmentId', 'newBedId']) || body.transferDate === '' || body.transferDate === null) {
            return fail(res, 400, 'TransferSchoolDormitoryInput is invalid.');
        }
        const transferDate = dateOnlyOr400(res, body.transferDate, 'TransferDate');

        if (transferDate === null) return undefined;
        const current = schoolDormitoryAssignments.find((x) => x.id === body.assignmentId && x.status === 'ACTIVE');

        if (!current) return failBiz(res, '当前入住记录不存在或已退宿。');
        if (current.bedId === body.newBedId) return failBiz(res, '新床位不能与当前床位相同。');
        if (transferDate < current.checkInDate) return failBiz(res, '调宿日期不能早于入住日期。');
        // 🔴 transfer 只查学生存在，不判学校也不判启用（与 assign 不同一条文案）
        const student = schoolStudents.find((x) => x.id === current.studentId);

        if (!student) return failBiz(res, '学生不存在。');
        const chain = dormBedContextOf(current.schoolId, body.newBedId);

        if (!chain) return failBiz(res, '床位不存在、已停用或不属于当前学校。');
        if (genderMismatchOf(student, chain.room, chain.building)) {
            return failBiz(res, '学生性别与宿舍楼或房间限制不匹配。');
        }
        if (activeAssignmentOf('bedId', body.newBedId)) return failBiz(res, '新床位已被占用。');
        // 事务：老行改 TRANSFERRED 并写 checkOutDate/checkOutRemark，再新插一行 ACTIVE，返回的是**新行 id**
        const now = new Date().toISOString(), remark = trimmedOrEmpty(body.remark) || null;

        Object.assign(current, { status: 'TRANSFERRED', checkOutDate: transferDate,
            checkOutRemark: trimmedOrEmpty(body.remark) || null, updatedAt: now });
        const id = guid();

        schoolDormitoryAssignments.push({ id, schoolId: current.schoolId, studentId: current.studentId,
            bedId: body.newBedId, checkInDate: transferDate, checkOutDate: null, status: 'ACTIVE', remark,
            checkOutRemark: null, createdAt: now, updatedAt: null });
        return send(res, 200, id);
    }
    if (path === '/admin/school/student/dormitory/assignments/checkout' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);

        if (tooLong(body.remark, 500) || !guidsValid(body, ['assignmentId']) ||
            body.checkOutDate === '' || body.checkOutDate === null) return fail(res, 400, 'CheckoutSchoolDormitoryInput is invalid.');
        const checkOutDate = dateOnlyOr400(res, body.checkOutDate, 'CheckOutDate');

        if (checkOutDate === null) return undefined;
        const current = schoolDormitoryAssignments.find((x) => x.id === body.assignmentId && x.status === 'ACTIVE');

        if (!current) return failBiz(res, '当前入住记录不存在或已退宿。');
        if (checkOutDate < current.checkInDate) return failBiz(res, '退宿日期不能早于入住日期。');
        Object.assign(current, { status: 'CHECKED_OUT', checkOutDate,
            checkOutRemark: trimmedOrEmpty(body.remark) || null, updatedAt: new Date().toISOString() });
        return send(res, 200, null);
    }

    // 学校首页（SchoolDashboardAdminController + SchoolDashboardAdminService）：逐字镜像 dashboard 10 端点。
    // 概览 / 院系统计 / 专业统计 / 学期运行 / 学生预警五块同源，外加三个详情窗与学期教学班分页。
    if (path === '/admin/school/dashboard' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const school = schoolInfos.find((x) => x.id === query.schoolId);

        if (!school) return failBiz(res, '学校不存在。');
        const term = dashTermOf(school.id, null), termId = term ? term.id : null;
        const today = new Date().toISOString().slice(0, 10);
        const bedCount = schoolDormitoryBeds.filter((x) => x.schoolId === school.id && x.enabled).length;
        const occupiedBedCount = schoolDormitoryAssignments.filter((x) => x.schoolId === school.id && x.status === 'ACTIVE').length;
        const grades = schoolCourseGrades.filter((x) => x.schoolId === school.id && (!termId || x.termId === termId));
        const now = Date.now();

        return send(res, 200, {
            schoolId: school.id,
            schoolName: school.name,
            currentTermId: termId,
            currentTermName: term ? term.name : null,
            departmentCount: schoolDepartments.filter((x) => x.schoolId === school.id && x.enabled).length,
            teacherCount: schoolTeachers.filter((x) => x.schoolId === school.id && x.enabled).length,
            studentCount: schoolStudents.filter((x) => x.schoolId === school.id && x.enabled).length,
            courseCount: schoolCourses.filter((x) => x.schoolId === school.id && x.enabled).length,
            activeTeachingClassCount: schoolTeachingClasses.filter((x) => x.schoolId === school.id && x.status === 'ACTIVE' &&
                (!termId || x.termId === termId)).length,
            todaySessionCount: schoolClassSessions.filter((x) => x.schoolId === school.id && x.sessionDate === today &&
                x.status !== 'CANCELLED').length,
            pendingLeaveCount: schoolLeaveRequests.filter((x) => x.schoolId === school.id && x.status === 'PENDING').length,
            upcomingExamCount: schoolExams.filter((x) => x.schoolId === school.id &&
                new Date(x.startTime).getTime() >= now && (!termId || x.termId === termId)).length,
            dormitoryBedCount: bedCount,
            occupiedDormitoryBedCount: occupiedBedCount,
            dormitoryOccupancyRate: bedCount === 0 ? 0 : roundToEven(occupiedBedCount * 100 / bedCount, 2),
            draftGradeCount: grades.filter((x) => x.status === 'DRAFT').length,
            submittedGradeCount: grades.filter((x) => x.status === 'SUBMITTED').length,
            publishedGradeCount: grades.filter((x) => x.status === 'PUBLISHED').length
        });
    }
    if (path === '/admin/school/dashboard/departments' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        return send(res, 200, dashDeptStatsOf(query.schoolId, query.termId || null));
    }
    if (path === '/admin/school/dashboard/majors' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        return send(res, 200, dashMajorStatsOf(query.schoolId, query.termId || null));
    }
    if (path === '/admin/school/dashboard/term-operation' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const schoolId = query.schoolId, term = dashTermOf(schoolId, query.termId || null);

        if (!term) return failBiz(res, '学期不存在，且当前学校未设置当前学期。');
        const teachingClassIds = schoolTeachingClasses.filter((x) => x.schoolId === schoolId && x.termId === term.id).map((x) => x.id);
        // 服务里 sessionIds 只在存在教学班时才查，没有教学班时即使有课次也算 0
        const sessionIds = teachingClassIds.length === 0 ? []
            : schoolClassSessions.filter((x) => x.schoolId === schoolId && x.termId === term.id).map((x) => x.id);
        const grades = schoolCourseGrades.filter((x) => x.schoolId === schoolId && x.termId === term.id);

        return send(res, 200, {
            schoolId,
            termId: term.id,
            termName: term.name,
            startDate: term.startDate,
            endDate: term.endDate,
            offeringCount: schoolOfferings.filter((x) => x.schoolId === schoolId && x.termId === term.id).length,
            teachingClassCount: teachingClassIds.length,
            enrolledStudentCount: teachingClassIds.length === 0 ? 0
                : schoolEnrollments.filter((x) => teachingClassIds.indexOf(x.teachingClassId) >= 0 && x.status === 'ACTIVE').length,
            scheduleCount: schoolSchedules.filter((x) => x.schoolId === schoolId && x.termId === term.id).length,
            sessionCount: sessionIds.length,
            completedSessionCount: schoolClassSessions.filter((x) => x.schoolId === schoolId && x.termId === term.id &&
                x.status === 'COMPLETED').length,
            cancelledSessionCount: schoolClassSessions.filter((x) => x.schoolId === schoolId && x.termId === term.id &&
                x.status === 'CANCELLED').length,
            attendanceRecordCount: sessionIds.length === 0 ? 0
                : schoolAttendanceRecords.filter((x) => sessionIds.indexOf(x.sessionId) >= 0).length,
            examCount: schoolExams.filter((x) => x.schoolId === schoolId && x.termId === term.id).length,
            draftGradeCount: grades.filter((x) => x.status === 'DRAFT').length,
            submittedGradeCount: grades.filter((x) => x.status === 'SUBMITTED').length,
            publishedGradeCount: grades.filter((x) => x.status === 'PUBLISHED').length,
            pendingLeaveCount: schoolLeaveRequests.filter((x) => x.schoolId === schoolId && x.status === 'PENDING').length
        });
    }
    if (path === '/admin/school/dashboard/student-warnings' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const absenceThreshold = query.absenceThreshold === undefined || query.absenceThreshold === ''
            ? 3 : Math.trunc(Number(query.absenceThreshold));
        const failedCourseThreshold = query.failedCourseThreshold === undefined || query.failedCourseThreshold === ''
            ? 2 : Math.trunc(Number(query.failedCourseThreshold));
        const result = dashWarningsOf(query.schoolId, query.termId || null, absenceThreshold, failedCourseThreshold);

        if (result.error) return failBiz(res, result.error);
        return send(res, 200, result.rows);
    }
    const studentAcademicRecord = path.match(/^\/admin\/school\/dashboard\/students\/([^/]+)\/academic-record$/);
    if (studentAcademicRecord && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const schoolId = query.schoolId, studentId = studentAcademicRecord[1];
        const student = schoolStudents.find((x) => x.id === studentId && x.schoolId === schoolId);
        const dept = student && schoolDepartments.find((x) => x.id === student.departmentId);
        const major = student && schoolMajors.find((x) => x.id === student.majorId);
        const grade = student && schoolGrades.find((x) => x.id === student.gradeId);
        const klass = student && schoolClasses.find((x) => x.id === student.classId);

        if (!student || !dept || !major || !grade || !klass) return failBiz(res, '学生不存在。');
        const courses = [];
        schoolCourseGrades.filter((g) => g.studentId === studentId && g.status === 'PUBLISHED').forEach((g) => {
            const tc = schoolTeachingClasses.find((x) => x.id === g.teachingClassId);
            const offering = tc && schoolOfferings.find((x) => x.id === tc.offeringId);
            const course = offering && schoolCourses.find((x) => x.id === offering.courseId);
            const teacher = tc && schoolTeachers.find((x) => x.id === tc.teacherId);
            const term = g.termId && schoolTerms.find((x) => x.id === g.termId);
            if (tc && offering && course && teacher && term) {
                courses.push({ termId: term.id, termName: term.name, teachingClassId: tc.id, teachingClassName: tc.name,
                    courseCode: course.code, courseName: course.name, credits: course.credits, teacherName: teacher.name,
                    totalScore: g.totalScore, gradePoint: g.gradePoint, publishedAt: g.publishedAt, startDate: term.startDate });
            }
        });
        // 课程排序：学期开始日 desc → 课程编码 asc
        courses.sort((a, b) => String(b.startDate).localeCompare(String(a.startDate), 'en') ||
            String(a.courseCode).localeCompare(String(b.courseCode), 'en'));
        const attendance = [];
        schoolAttendanceRecords.filter((a) => a.studentId === studentId && (a.status === 'ABSENT' || a.status === 'LEAVE'))
            .forEach((a) => {
                const session = schoolClassSessions.find((x) => x.id === a.sessionId);
                if (session) attendance.push({ termId: session.termId, status: a.status });
            });
        const termNames = {};
        courses.forEach((c) => { termNames[c.termId] = c.termName; });
        const termIds = [];
        courses.forEach((c) => { if (termIds.indexOf(c.termId) < 0) termIds.push(c.termId); });
        attendance.forEach((a) => { if (termIds.indexOf(a.termId) < 0) termIds.push(a.termId); });
        termIds.forEach((id) => {
            if (!termNames[id]) {
                const t = schoolTerms.find((x) => x.id === id);
                if (t) termNames[id] = t.name;
            }
        });
        const gpaCourses = courses.filter((x) => x.gradePoint !== null && x.gradePoint !== undefined && x.credits > 0);
        const gpaCredits = gpaCourses.reduce((sum, x) => sum + x.credits, 0);
        const terms = termIds.map((termId) => {
            const termCourses = courses.filter((x) => x.termId === termId);
            const termGpaCourses = termCourses.filter((x) => x.gradePoint !== null && x.gradePoint !== undefined && x.credits > 0);
            const termGpaCredits = termGpaCourses.reduce((sum, x) => sum + x.credits, 0);
            return {
                termId, termName: termNames[termId] || '', courseCount: termCourses.length,
                credits: termCourses.reduce((sum, x) => sum + x.credits, 0),
                averageScore: termCourses.length === 0 ? null
                    : roundToEven(termCourses.reduce((s, x) => s + x.totalScore, 0) / termCourses.length, 2),
                weightedGpa: termGpaCredits <= 0 ? null
                    : roundToEven(termGpaCourses.reduce((s, x) => s + x.credits * x.gradePoint, 0) / termGpaCredits, 2),
                absenceCount: attendance.filter((x) => x.termId === termId && x.status === 'ABSENT').length
            };
        });

        return send(res, 200, {
            studentId: student.id, studentNo: student.studentNo, studentName: student.name,
            departmentName: dept.name, majorName: major.name, gradeName: grade.name, className: klass.name,
            enrollmentYear: student.enrollmentYear, enrollmentDate: student.enrollmentDate,
            graduationDate: student.graduationDate, status: student.status,
            publishedCourseCount: courses.length,
            publishedCredits: courses.reduce((sum, x) => sum + x.credits, 0),
            averageScore: courses.length === 0 ? null
                : roundToEven(courses.reduce((s, x) => s + x.totalScore, 0) / courses.length, 2),
            weightedGpa: gpaCredits <= 0 ? null : roundToEven(gpaCourses.reduce((s, x) => s + x.credits * x.gradePoint, 0) / gpaCredits, 2),
            absenceCount: attendance.filter((x) => x.status === 'ABSENT').length,
            leaveCount: attendance.filter((x) => x.status === 'LEAVE').length,
            terms,
            courses: courses.map((c) => ({ termId: c.termId, termName: c.termName, teachingClassId: c.teachingClassId,
                teachingClassName: c.teachingClassName, courseCode: c.courseCode, courseName: c.courseName,
                credits: c.credits, teacherName: c.teacherName, totalScore: c.totalScore, gradePoint: c.gradePoint,
                publishedAt: c.publishedAt }))
        });
    }
    const teacherTeachingRecord = path.match(/^\/admin\/school\/dashboard\/teachers\/([^/]+)\/teaching-record$/);
    if (teacherTeachingRecord && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const schoolId = query.schoolId, teacherId = teacherTeachingRecord[1];
        const teacher = schoolTeachers.find((x) => x.id === teacherId && x.schoolId === schoolId);
        const dept = teacher && schoolDepartments.find((x) => x.id === teacher.departmentId);

        if (!teacher || !dept) return failBiz(res, '教师不存在。');
        const classes = [];
        schoolTeachingClasses.filter((x) => x.schoolId === schoolId && x.teacherId === teacherId).forEach((tc) => {
            const term = schoolTerms.find((x) => x.id === tc.termId);
            if (term) classes.push({ id: tc.id, termId: term.id, termName: term.name, startDate: term.startDate });
        });
        const classIds = classes.map((x) => x.id);
        const enrollments = classIds.length === 0 ? []
            : schoolEnrollments.filter((x) => classIds.indexOf(x.teachingClassId) >= 0 && x.status === 'ACTIVE');
        const sessions = classIds.length === 0 ? [] : schoolClassSessions.filter((x) => classIds.indexOf(x.teachingClassId) >= 0);
        const exams = classIds.length === 0 ? [] : schoolExams.filter((x) => classIds.indexOf(x.teachingClassId) >= 0);
        const grades = classIds.length === 0 ? []
            : schoolCourseGrades.filter((x) => classIds.indexOf(x.teachingClassId) >= 0 && x.status === 'PUBLISHED');
        const groups = [];
        classes.forEach((c) => {
            let group = groups.find((x) => x.termId === c.termId);
            if (!group) {
                group = { termId: c.termId, termName: c.termName, startDate: c.startDate, ids: [] };
                groups.push(group);
            }
            group.ids.push(c.id);
        });
        const terms = groups.sort((a, b) => String(b.startDate).localeCompare(String(a.startDate), 'en')).map((group) => {
            const termGrades = grades.filter((x) => group.ids.indexOf(x.teachingClassId) >= 0);
            return {
                termId: group.termId, termName: group.termName, teachingClassCount: group.ids.length,
                enrollmentCount: enrollments.filter((x) => group.ids.indexOf(x.teachingClassId) >= 0).length,
                sessionCount: sessions.filter((x) => group.ids.indexOf(x.teachingClassId) >= 0).length,
                completedSessionCount: sessions.filter((x) => group.ids.indexOf(x.teachingClassId) >= 0 && x.status === 'COMPLETED').length,
                examCount: exams.filter((x) => group.ids.indexOf(x.teachingClassId) >= 0).length,
                publishedGradeCount: termGrades.length,
                averagePublishedScore: termGrades.length === 0 ? null
                    : roundToEven(termGrades.reduce((s, x) => s + x.totalScore, 0) / termGrades.length, 2)
            };
        });

        return send(res, 200, {
            teacherId: teacher.id, employeeNo: teacher.employeeNo, teacherName: teacher.name,
            departmentName: dept.name, title: teacher.title, status: teacher.status,
            teachingClassCount: classes.length, enrollmentCount: enrollments.length, sessionCount: sessions.length,
            completedSessionCount: sessions.filter((x) => x.status === 'COMPLETED').length,
            examCount: exams.length, publishedGradeCount: grades.length,
            averagePublishedScore: grades.length === 0 ? null
                : roundToEven(grades.reduce((s, x) => s + x.totalScore, 0) / grades.length, 2),
            terms
        });
    }
    const classDetail = path.match(/^\/admin\/school\/dashboard\/classes\/([^/]+)$/);
    if (classDetail && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const schoolId = query.schoolId, classId = classDetail[1];
        const klass = schoolClasses.find((x) => x.id === classId && x.schoolId === schoolId);
        const dept = klass && schoolDepartments.find((x) => x.id === klass.departmentId);
        const major = klass && schoolMajors.find((x) => x.id === klass.majorId);
        const grade = klass && schoolGrades.find((x) => x.id === klass.gradeId);

        if (!klass || !dept || !major || !grade) return failBiz(res, '行政班不存在。');
        const advisor = klass.advisorTeacherId ? schoolTeachers.find((x) => x.id === klass.advisorTeacherId) : null;
        const students = schoolStudents.filter((x) => x.schoolId === schoolId && x.classId === classId && x.enabled).map((x) => x.id);
        const pendingLeaveCount = students.length === 0 ? 0
            : schoolLeaveRequests.filter((x) => students.indexOf(x.studentId) >= 0 && x.status === 'PENDING').length;
        let warningCount = 0;

        if (students.length > 0) {
            // 服务用固定阈值 3 / 2 复用学生预警；没有学期时异常会直接冒出来
            const result = dashWarningsOf(schoolId, query.termId || null, 3, 2);

            if (result.error) return failBiz(res, result.error);
            warningCount = result.rows.filter((x) => students.indexOf(x.studentId) >= 0).length;
        }
        return send(res, 200, {
            classId: klass.id, classCode: klass.code, className: klass.name,
            departmentName: dept.name, majorName: major.name, gradeName: grade.name,
            advisorTeacherId: klass.advisorTeacherId, advisorTeacherName: advisor ? advisor.name : null,
            studentCount: students.length, pendingLeaveCount, warningStudentCount: warningCount
        });
    }
    const departmentDetail = path.match(/^\/admin\/school\/dashboard\/departments\/([^/]+)$/);
    if (departmentDetail && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const schoolId = query.schoolId, departmentId = departmentDetail[1];
        const department = schoolDepartments.find((x) => x.id === departmentId && x.schoolId === schoolId);

        if (!department) return failBiz(res, '院系不存在。');
        // 服务对停用院系会在 stats.First(...) 里抛未处理异常；页面只从启用列表进入，桩按零值兜底
        const stats = dashDeptStatsOf(schoolId, query.termId || null).find((x) => x.departmentId === departmentId);
        const majors = dashMajorStatsOf(schoolId, query.termId || null).filter((x) => x.departmentId === departmentId);

        return send(res, 200, {
            departmentId: department.id, departmentCode: department.code, departmentName: department.name,
            departmentType: department.departmentType,
            majorCount: stats ? stats.majorCount : 0, teacherCount: stats ? stats.teacherCount : 0,
            studentCount: stats ? stats.studentCount : 0, courseCount: stats ? stats.courseCount : 0,
            teachingClassCount: stats ? stats.teachingClassCount : 0,
            majors
        });
    }
    if (path === '/admin/school/dashboard/term-teaching-classes' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const schoolId = query.schoolId;
        let termId = query.termId || null;

        if (!termId) {
            const current = dashTermOf(schoolId, null);

            if (!current) return failBiz(res, '当前学校未设置当前学期。');
            termId = current.id;
        } else if (!schoolTerms.some((x) => x.id === termId && x.schoolId === schoolId)) {
            return failBiz(res, '学期不存在。');
        }
        const status = (query.status || '').trim().toUpperCase();
        const rows = [];
        schoolTeachingClasses.filter((tc) => tc.schoolId === schoolId && tc.termId === termId).forEach((tc) => {
            const offering = schoolOfferings.find((x) => x.id === tc.offeringId);
            const dept = offering && schoolDepartments.find((x) => x.id === offering.departmentId);
            const course = offering && schoolCourses.find((x) => x.id === offering.courseId);
            const teacher = schoolTeachers.find((x) => x.id === tc.teacherId);
            const term = schoolTerms.find((x) => x.id === tc.termId);

            if (!offering || !dept || !course || !teacher || !term) return;
            if (query.departmentId && offering.departmentId !== query.departmentId) return;
            if (query.teacherId && tc.teacherId !== query.teacherId) return;
            if (status && tc.status !== status) return;
            rows.push({
                teachingClassId: tc.id, termId: term.id, termName: term.name,
                departmentId: dept.id, departmentName: dept.name,
                teachingClassCode: tc.code, teachingClassName: tc.name,
                courseCode: course.code, courseName: course.name,
                teacherId: teacher.id, teacherName: teacher.name,
                capacity: tc.capacity,
                studentCount: schoolEnrollments.filter((x) => x.teachingClassId === tc.id && x.status === 'ACTIVE').length,
                sessionCount: schoolClassSessions.filter((x) => x.teachingClassId === tc.id).length,
                examCount: schoolExams.filter((x) => x.teachingClassId === tc.id).length,
                gradeRecordedCount: schoolCourseGrades.filter((x) => x.teachingClassId === tc.id).length,
                status: tc.status
            });
        });
        // 排序：院系 Sort asc → 教学班编码 asc
        rows.sort((a, b) => {
            const deptA = schoolDepartments.find((x) => x.id === a.departmentId);
            const deptB = schoolDepartments.find((x) => x.id === b.departmentId);
            return (deptA ? deptA.sort : 0) - (deptB ? deptB.sort : 0) ||
                String(a.teachingClassCode).localeCompare(String(b.teachingClassCode), 'en');
        });
        return send(res, 200, page(rows, query));
    }

    // 考试（SchoolTeachingOperationAdminController + SchoolTeachingOperationAdminService）：逐字镜像 exams 与 exams/score 段。
    if (path === '/admin/school/teaching-operation/exams' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const examType = (query.examType || '').trim().toUpperCase();
        const examStatus = (query.status || '').trim().toUpperCase();
        const rows = schoolExams.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.termId && x.termId !== query.termId) return false;
            if (query.teachingClassId && x.teachingClassId !== query.teachingClassId) return false;
            if (examType && x.examType !== examType) return false;
            if (examStatus && x.status !== examStatus) return false;
            return true;
        }).sort((a, b) => String(b.startTime).localeCompare(String(a.startTime)));
        return send(res, 200, page(rows.map(examDtoOf), query));
    }
    // 考试成绩名单：入参只有路径上的 examId（**没有任何过滤，也不判学校**），返回**非分页数组**。
    // 名单来自该考试教学班的 ACTIVE 在选 InnerJoin 学生，按 StudentNo 升序；未录分的行 score/remark 都是 null 而不是缺键。
    // 教学班没有在选学生时服务端直接回空数组（不是错误），分数行只在名单内回填（名单外孤儿分数行不出现）。
    const examScores = path.match(/^\/admin\/school\/teaching-operation\/exams\/([^/]+)\/scores$/);
    if (examScores && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const exam = schoolExams.find((x) => x.id === examScores[1]);
        if (!exam) return failBiz(res, '考试不存在。');
        const roster = schoolEnrollments
            .filter((x) => x.teachingClassId === exam.teachingClassId && x.status === 'ACTIVE')
            .map((x) => schoolStudents.find((s) => s.id === x.studentId))
            .filter((student) => student !== undefined)
            .sort((a, b) => String(a.studentNo).localeCompare(String(b.studentNo), 'en'));
        return send(res, 200, roster.map((student) => {
            const score = schoolExamScores.find((x) => x.examId === exam.id && x.studentId === student.id);

            return examScoreDtoOf(student, score);
        }));
    }
    if (path === '/admin/school/teaching-operation/exams/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // 缺字段按 C# 属性初始值绑（examType→FINAL、maxScore→100、status→DRAFT），name 初始是 string.Empty 所以缺字段撞 Required；
        // StartTime/EndTime 是非空 DateTime 且无初始值，缺字段绑 0001-01-01 而不是报缺，由「结束必须晚于开始」兜住
        const examName = body.name === undefined || body.name === null ? '' : String(body.name);
        const examType = body.examType === undefined || body.examType === null ? 'FINAL' : String(body.examType);
        const maxScore = body.maxScore === undefined || body.maxScore === null ? 100 : body.maxScore;
        const examStatus = body.status === undefined || body.status === null ? 'DRAFT' : String(body.status);
        if (examName === '') return fail(res, 400, 'The Name field is required.');
        if (examName.length > 150) return fail(res, 400, 'The field Name must be a string with a maximum length of 150.');
        if (examType === '') return fail(res, 400, 'The ExamType field is required.');
        if (examType.length > 30) return fail(res, 400, 'The field ExamType must be a string with a maximum length of 30.');
        if (!erpInRange(maxScore, 1, 1000)) return fail(res, 400, 'The field MaxScore must be between 1 and 1000.');
        if (examStatus === '') return fail(res, 400, 'The Status field is required.');
        if (examStatus.length > 20) return fail(res, 400, 'The field Status must be a string with a maximum length of 20.');
        const startTime = body.startTime ? new Date(body.startTime).toISOString() : '0001-01-01T00:00:00.000Z';
        const endTime = body.endTime ? new Date(body.endTime).toISOString() : '0001-01-01T00:00:00.000Z';
        // 服务顺序：结束晚于开始 → 教学班（同校同学期，首行不 EnsureSchool）→ 教室（可空）→ 监考教师（可空）→
        // not-found → 名称 Require → ExamType/Status Normalize
        if (endTime <= startTime) return failBiz(res, '考试结束时间必须晚于开始时间。');
        const teachingClass = schoolTeachingClasses.find((x) => x.id === body.teachingClassId);
        if (!teachingClass || teachingClass.schoolId !== body.schoolId || teachingClass.termId !== body.termId) {
            return failBiz(res, '教学班不存在或学校、学期不一致。');
        }
        const classroomId = body.classroomId || null;
        if (classroomId && !schoolClassrooms.some((x) => x.id === classroomId && x.schoolId === body.schoolId)) {
            return failBiz(res, '考试教室不存在或不属于当前学校。');
        }
        const invigilatorId = body.invigilatorTeacherId || null;
        if (invigilatorId && !schoolTeachers.some((x) => x.id === invigilatorId && x.schoolId === body.schoolId)) {
            return failBiz(res, '监考教师不存在或不属于当前学校。');
        }
        const id = body.id || guid();
        const existingExam = schoolExams.find((x) => x.id === id);
        if (body.id && !existingExam) return failBiz(res, '考试不存在。');
        const nameText = examName.trim();
        const examTypeText = examType.trim();
        const statusText = examStatus.trim();
        if (!nameText) return failBiz(res, '考试名称不能为空。');
        if (!examTypeText) return failBiz(res, '值不能为空。');
        if (!statusText) return failBiz(res, '值不能为空。');
        const examNow = new Date().toISOString();
        const fields = { schoolId: body.schoolId, termId: body.termId, teachingClassId: body.teachingClassId,
            name: nameText, examType: examTypeText.toUpperCase(), startTime, endTime, classroomId,
            invigilatorTeacherId: invigilatorId, maxScore: Number(maxScore), status: statusText.toUpperCase() };
        if (existingExam) Object.assign(existingExam, fields, { updatedAt: examNow });
        else schoolExams.push({id, ...fields, createdAt: examNow});
        return send(res, 200, id);
    }
    if (path === '/admin/school/teaching-operation/exams/score' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // Score 无 [Required]，缺字段绑 0 且落在 [Range(0,1000)] 内属合法
        const score = body.score === undefined || body.score === null ? 0 : Number(body.score);
        if (!erpInRange(score, 0, 1000)) return fail(res, 400, 'The field Score must be between 0 and 1000.');
        if (body.remark !== null && body.remark !== undefined && String(body.remark).length > 300) {
            return fail(res, 400, 'The field Remark must be a string with a maximum length of 300.');
        }
        // 服务顺序：考试存在 → 分数超过该行 MaxScore → 学生须在该考试教学班 ACTIVE 在选 → 按（考试,学生）upsert
        const exam = schoolExams.find((x) => x.id === body.examId);
        if (!exam) return failBiz(res, '考试不存在。');
        if (score > Number(exam.maxScore)) return failBiz(res, '成绩不能超过考试满分。');
        if (!schoolEnrollments.some((x) => x.teachingClassId === exam.teachingClassId &&
            x.studentId === body.studentId && x.status === 'ACTIVE')) {
            return failBiz(res, '学生不在该考试对应教学班。');
        }
        const remark = body.remark === null || body.remark === undefined || String(body.remark).trim() === ''
            ? null : String(body.remark).trim();
        const scoreNow = new Date().toISOString();
        const existingScore = schoolExamScores.find((x) => x.examId === body.examId && x.studentId === body.studentId);
        if (existingScore) Object.assign(existingScore, {score, remark, updatedAt: scoreNow});
        else schoolExamScores.push({ id: guid(), examId: body.examId, studentId: body.studentId, score, remark,
            createdAt: scoreNow, updatedAt: null });
        return send(res, 200, null);
    }

    // 成绩（SchoolTeachingOperationAdminController + SchoolTeachingOperationAdminService）：逐字镜像 grades 六端点。
    if (path === '/admin/school/teaching-operation/grades' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const gradeStatus = (query.status || '').trim().toUpperCase();
        const rows = schoolCourseGrades.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.termId && x.termId !== query.termId) return false;
            if (query.teachingClassId && x.teachingClassId !== query.teachingClassId) return false;
            if (query.studentId && x.studentId !== query.studentId) return false;
            if (gradeStatus && x.status !== gradeStatus) return false;
            return true;
        }).sort((a, b) => String(a.studentId).localeCompare(String(b.studentId)));
        return send(res, 200, page(rows.map(courseGradeDtoOf), query));
    }
    // 成绩构成读取：teachingClassId 是**查询串上的非空 Guid**，缺失或空串都是 MVC 绑定 400，
    // 之后撞的是「教学班不存在。」403。真机还会拒畸形 GUID，但桩满库都是 sch-tc-1 这类假 id、
    // 判形状会把所有正常查询都打成 400，所以这条分支不镜像（与各 `{id:guid}` 路径段的处理一致）。
    // 未配置时返回计算实际用的 30/20/50 并标 isDefault=true，这一支是现场 new 的 DTO、updatedAt 恒 null；
    // 配置过的行才带 updatedAt，isDefault 留 false。
    if (path === '/admin/school/teaching-operation/grades/scheme' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!query.teachingClassId) return fail(res, 400, 'The teachingClassId field is required.');
        const teachingClass = schoolTeachingClasses.find((x) => x.id === query.teachingClassId);
        if (!teachingClass) return failBiz(res, '教学班不存在。');
        const scheme = schoolGradeSchemes.find((x) => x.teachingClassId === query.teachingClassId);
        if (!scheme) {
            return send(res, 200, {schoolId: teachingClass.schoolId, teachingClassId: teachingClass.id,
                usualWeight: 30, midtermWeight: 20, finalWeight: 50, isDefault: true, updatedAt: null});
        }
        return send(res, 200, gradeSchemeDtoOf(scheme));
    }
    if (path === '/admin/school/teaching-operation/grades/scheme' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        // 三个权重都没有 [Required]：缺字段绑 0，所以"什么都不填"是先撞合计校验，不是撞教学班校验
        const usualWeight = body.usualWeight ?? 0;
        const midtermWeight = body.midtermWeight ?? 0;
        const finalWeight = body.finalWeight ?? 0;
        if (!erpInRange(usualWeight, 0, 100)) return fail(res, 400, 'The field UsualWeight must be between 0 and 100.');
        if (!erpInRange(midtermWeight, 0, 100)) return fail(res, 400, 'The field MidtermWeight must be between 0 and 100.');
        if (!erpInRange(finalWeight, 0, 100)) return fail(res, 400, 'The field FinalWeight must be between 0 and 100.');
        // Core 是 decimal 相加与 100m 比较，这里用容差等价掉浮点误差
        if (Math.abs(Number(usualWeight) + Number(midtermWeight) + Number(finalWeight) - 100) > 1e-9) {
            return failBiz(res, '成绩构成权重合计必须为 100%。');
        }
        if (!schoolTeachingClasses.some((x) => x.id === body.teachingClassId && x.schoolId === body.schoolId)) {
            return failBiz(res, '教学班不存在或不属于当前学校。');
        }
        if (schoolCourseGrades.some((x) => x.teachingClassId === body.teachingClassId && x.status !== 'DRAFT')) {
            return failBiz(res, '成绩已提交或发布，不能再修改成绩构成。');
        }
        const schemeNow = new Date().toISOString();
        const existingScheme = schoolGradeSchemes.find((x) => x.teachingClassId === body.teachingClassId);
        if (existingScheme) {
            Object.assign(existingScheme, {usualWeight: Number(usualWeight), midtermWeight: Number(midtermWeight),
                finalWeight: Number(finalWeight), updatedAt: schemeNow});
        }
        else schoolGradeSchemes.push({ id: guid(), schoolId: body.schoolId, teachingClassId: body.teachingClassId,
            usualWeight: Number(usualWeight), midtermWeight: Number(midtermWeight), finalWeight: Number(finalWeight),
            createdAt: schemeNow, updatedAt: null });
        return send(res, 200, null);
    }
    if (path === '/admin/school/teaching-operation/grades/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        const usualScore = Number(body.usualScore ?? 0);
        const midtermScore = Number(body.midtermScore ?? 0);
        const finalScore = Number(body.finalScore ?? 0);
        if (!erpInRange(usualScore, 0, 100)) return fail(res, 400, 'The field UsualScore must be between 0 and 100.');
        if (!erpInRange(midtermScore, 0, 100)) return fail(res, 400, 'The field MidtermScore must be between 0 and 100.');
        if (!erpInRange(finalScore, 0, 100)) return fail(res, 400, 'The field FinalScore must be between 0 and 100.');
        // gradePoint 是 decimal?：留空即 null（数字输入框交出的空串与 null 同口径落 null）
        const gradePoint = body.gradePoint === undefined || body.gradePoint === null || body.gradePoint === ''
            ? null : Number(body.gradePoint);
        if (gradePoint !== null && !erpInRange(gradePoint, 0, 20)) return fail(res, 400, 'The field GradePoint must be between 0 and 20.');
        // 服务顺序：教学班（**只按 id 查，不判学校**）→ 学生须在该班 ACTIVE → 已有行且非 DRAFT → 按方案算总分后 upsert
        const gradeClass = schoolTeachingClasses.find((x) => x.id === body.teachingClassId);
        if (!gradeClass) return failBiz(res, '教学班不存在。');
        if (!schoolEnrollments.some((x) => x.teachingClassId === body.teachingClassId &&
            x.studentId === body.studentId && x.status === 'ACTIVE')) {
            return failBiz(res, '学生不在当前教学班。');
        }
        const scheme = schoolGradeSchemes.find((x) => x.teachingClassId === body.teachingClassId) ||
            {usualWeight: 30, midtermWeight: 20, finalWeight: 50};
        const totalScore = calcGradeTotal(usualScore, midtermScore, finalScore, scheme);
        const existingGrade = schoolCourseGrades.find((x) => x.teachingClassId === body.teachingClassId &&
            x.studentId === body.studentId);
        if (existingGrade && existingGrade.status !== 'DRAFT') {
            return failBiz(res, '成绩已提交或发布，不能直接修改。');
        }
        const gradeNow = new Date().toISOString();
        if (existingGrade) {
            // 更新只放行三项分数、总分与绩点：status / submittedAt / publishedAt 都不在 SetColumns 里
            Object.assign(existingGrade, {usualScore, midtermScore, finalScore, totalScore, gradePoint,
                updatedAt: gradeNow});
        }
        else schoolCourseGrades.push({ id: guid(), schoolId: gradeClass.schoolId, termId: gradeClass.termId,
            teachingClassId: body.teachingClassId, studentId: body.studentId, usualScore, midtermScore, finalScore,
            totalScore, gradePoint, status: 'DRAFT', submittedAt: null, publishedAt: null,
            createdAt: gradeNow, updatedAt: null });
        return send(res, 200, null);
    }
    const submitGrades = path.match(/^\/admin\/school\/teaching-operation\/grades\/([^/]+)\/submit$/);
    if (submitGrades && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        // 不校验教学班是否存在：不存在的班在读人数为 0，直接回「教学班没有在读学生。」
        const studentCount = schoolEnrollments.filter((x) => x.teachingClassId === submitGrades[1] &&
            x.status === 'ACTIVE').length;
        const draftCount = schoolCourseGrades.filter((x) => x.teachingClassId === submitGrades[1] &&
            x.status === 'DRAFT').length;
        if (studentCount === 0) return failBiz(res, '教学班没有在读学生。');
        if (draftCount !== studentCount) return failBiz(res, '仍有学生成绩未录入，不能提交。');
        const submitNow = new Date().toISOString();
        schoolCourseGrades.forEach((x) => {
            if (x.teachingClassId === submitGrades[1] && x.status === 'DRAFT') {
                x.status = 'SUBMITTED';
                x.submittedAt = submitNow;
                x.updatedAt = submitNow;
            }
        });
        return send(res, 200, null);
    }
    const publishGrades = path.match(/^\/admin\/school\/teaching-operation\/grades\/([^/]+)\/publish$/);
    if (publishGrades && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const submittedCount = schoolCourseGrades.filter((x) => x.teachingClassId === publishGrades[1] &&
            x.status === 'SUBMITTED').length;
        if (submittedCount === 0) return failBiz(res, '没有待发布的已提交成绩。');
        const publishNow = new Date().toISOString();
        schoolCourseGrades.forEach((x) => {
            if (x.teachingClassId === publishGrades[1] && x.status === 'SUBMITTED') {
                x.status = 'PUBLISHED';
                x.publishedAt = publishNow;
                x.updatedAt = publishNow;
            }
        });
        return send(res, 200, null);
    }
    if (path === '/admin/school/teaching-operation/grades/correct' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        const usualScore = Number(body.usualScore ?? 0);
        const midtermScore = Number(body.midtermScore ?? 0);
        const finalScore = Number(body.finalScore ?? 0);
        if (!erpInRange(usualScore, 0, 100)) return fail(res, 400, 'The field UsualScore must be between 0 and 100.');
        if (!erpInRange(midtermScore, 0, 100)) return fail(res, 400, 'The field MidtermScore must be between 0 and 100.');
        if (!erpInRange(finalScore, 0, 100)) return fail(res, 400, 'The field FinalScore must be between 0 and 100.');
        const gradePoint = body.gradePoint === undefined || body.gradePoint === null || body.gradePoint === ''
            ? null : Number(body.gradePoint);
        if (gradePoint !== null && !erpInRange(gradePoint, 0, 20)) return fail(res, 400, 'The field GradePoint must be between 0 and 20.');
        if (body.reason === undefined || body.reason === null || body.reason === '') {
            return fail(res, 400, 'The Reason field is required.');
        }
        if (String(body.reason).length > 500) return fail(res, 400, 'The field Reason must be a string with a maximum length of 500.');
        // 服务顺序：只允许改已发布 → 更正教师须存在且属于**该行**学校（不查启用）→ 方案重算总分 →
        // 原因 Require（纯空白漏过 [Required] 才到这里）→ 写日志 + 更新行；correct **不重新核在选名单**
        const grade = schoolCourseGrades.find((x) => x.teachingClassId === body.teachingClassId &&
            x.studentId === body.studentId);
        if (!grade || grade.status !== 'PUBLISHED') return failBiz(res, '只允许更正已发布成绩。');
        if (!schoolTeachers.some((x) => x.id === body.changedByTeacherId && x.schoolId === grade.schoolId)) {
            return failBiz(res, '更正操作教师不存在或不属于当前学校。');
        }
        const scheme = schoolGradeSchemes.find((x) => x.teachingClassId === body.teachingClassId) ||
            {usualWeight: 30, midtermWeight: 20, finalWeight: 50};
        const totalScore = calcGradeTotal(usualScore, midtermScore, finalScore, scheme);
        const reason = String(body.reason).trim();
        if (!reason) return failBiz(res, '成绩更正原因不能为空。');
        const now = new Date().toISOString();
        schoolGradeChangeLogs.push({ id: guid(), gradeId: grade.id,
            oldUsualScore: grade.usualScore, oldMidtermScore: grade.midtermScore, oldFinalScore: grade.finalScore,
            oldTotalScore: grade.totalScore, newUsualScore: usualScore, newMidtermScore: midtermScore,
            newFinalScore: finalScore, newTotalScore: totalScore, reason,
            changedByTeacherId: body.changedByTeacherId, changedAt: now });
        Object.assign(grade, {usualScore, midtermScore, finalScore, totalScore, gradePoint, updatedAt: now});
        return send(res, 200, null);
    }

    // 成绩变更日志：先跑 PageRequest 的 [Range]（400），再判成绩行存在（403「成绩不存在。」）；
    // 与 SchoolTeacher 是 InnerJoin，而 Core 的教师删除占用校验**没有列 school_grade_change_log**
    // （SchoolPeopleAdminService.cs:87-92 只有班级/教学/课次/监考/请假审批/账号绑定六项），
    // 所以更正教师被删掉之后这条留痕就从接口里消失了 —— 种子 sch-lgc-3 就是这种孤儿行，用来钉住"静默丢行"。
    const gradeChanges = path.match(/^\/admin\/school\/teaching-operation\/grades\/([^/]+)\/changes$/);
    if (gradeChanges && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        if (!schoolCourseGrades.some((x) => x.id === gradeChanges[1])) return failBiz(res, '成绩不存在。');
        const rows = schoolGradeChangeLogs
            .map((x) => {
                const teacher = schoolTeachers.find((t) => t.id === x.changedByTeacherId);

                return x.gradeId === gradeChanges[1] && teacher ? gradeChangeDtoOf(x, teacher) : null;
            })
            .filter((x) => x !== null)
            .sort((a, b) => String(b.changedAt).localeCompare(String(a.changedAt)));
        return send(res, 200, page(rows, query));
    }

    // ===== ERP 大屏：Core 路由是 api/v2（ErpDashboardController），本桩全局只剥 /api/v1，
    // 所以这里按完整路径匹配，并自己补一次内部身份校验（admin 段守卫覆盖不到 v2）。
    if (path === '/api/v2/erp/dashboard/executive' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录或票据失效');
        return send(res, 200, erpExecutiveSnapshot());
    }
    if (path === '/api/v2/erp/dashboard/supply-chain' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录或票据失效');
        return send(res, 200, erpSupplyChainSnapshot());
    }

    // ===== 我的待办：Core 的 WorkItemController 挂在用户端 api/v1/work-items（不带 admin 段），
    // ExtJS 首页与 workflow/Todo.js 都按这份契约取数，所以这里保留完整用户端路径。
    if (path === '/work-items/pending' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录或票据失效');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        return send(res, 200, page(filterWorkItems(query), query));
    }
    if (path === '/work-items/summary' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录或票据失效');
        return send(res, 200, workItemSummary(filterWorkItems(query)));
    }

    return fail(res, 404, `契约桩未实现 ${req.method} ${url.pathname}`);
});

server.listen(port, () => console.log(`contract stub on http://localhost:${port} (origin ${origin})`));
