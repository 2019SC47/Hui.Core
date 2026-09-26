import type {
  UserListItem,
  UserDetail,
  UserQueryRequest,
  UserSaveInput,
  OrgItem,
  OrgSaveInput,
  RoleItem,
  FixedRoleItem,
  RoleSaveInput,
  DictTypeItem,
  DictItem,
  MenuItem,
  MenuButtonItem,
  MenuActionItem,
  ApiActionItem
} from '../system'
import type { PagedResult } from '@/types/api'

// 1. Mock 组织
let orgList: OrgItem[] = [
  { id: 'org-1', parentId: null, code: 'HQ', name: '总公司', type: 'Company', sort: 1, enabled: true, remark: '集团总部' },
  { id: 'org-2', parentId: 'org-1', code: 'TECH', name: '技术研发中心', type: 'Department', sort: 10, enabled: true, remark: '核心技术体系' },
  { id: 'org-3', parentId: 'org-2', code: 'FRONT', name: '前端工程组', type: 'Group', sort: 1, enabled: true },
  { id: 'org-4', parentId: 'org-2', code: 'BACK', name: '后端架构组', type: 'Group', sort: 2, enabled: true },
  { id: 'org-5', parentId: 'org-1', code: 'BIZ', name: '业务运营部', type: 'Department', sort: 20, enabled: true }
]

export function getMockOrgs(): Promise<OrgItem[]> {
  return Promise.resolve(JSON.parse(JSON.stringify(orgList)))
}

export function saveMockOrg(input: OrgSaveInput): Promise<string> {
  if (input.id) {
    const idx = orgList.findIndex(o => o.id === input.id)
    if (idx !== -1) {
      orgList[idx] = { ...orgList[idx], ...input, id: orgList[idx].id }
      return Promise.resolve(input.id)
    }
  }
  const newId = `org-${Date.now()}`
  orgList.push({ ...input, id: newId })
  return Promise.resolve(newId)
}

export function deleteMockOrg(id: string): Promise<void> {
  const hasChild = orgList.some(o => o.parentId === id)
  if (hasChild) {
    return Promise.reject(new Error('该组织存在下级子组织，无法删除'))
  }
  orgList = orgList.filter(o => o.id !== id)
  return Promise.resolve()
}

// 2. Mock 角色与固定角色
const fixedRoles: FixedRoleItem[] = [
  { id: 'f-1', code: 'SuperAdmin', name: '超级管理员', description: '系统内建超级权限' },
  { id: 'f-2', code: 'SystemAdmin', name: '系统管理员', description: '系统基础维护' },
  { id: 'f-3', code: 'Purchaser', name: '采购人员', description: '采购业务固定角色' }
]

let roleList: RoleItem[] = [
  {
    id: 'role-1',
    code: 'ADMIN_ROLE',
    name: '系统运维管理员',
    description: '负责系统基础设施、配置与权限维护',
    enabled: true,
    fixedRoleIds: ['f-1', 'f-2'],
    permCodes: ['system.user.view', 'system.user.save', 'system.user.delete', 'system.org.view', 'system.role.view']
  },
  {
    id: 'role-2',
    code: 'DEV_OPERATOR',
    name: '开发测试员',
    description: '常规业务联调与数据查询',
    enabled: true,
    fixedRoleIds: [],
    permCodes: ['system.user.view', 'system.org.view']
  }
]

export function getMockRoles(): Promise<RoleItem[]> {
  return Promise.resolve(JSON.parse(JSON.stringify(roleList)))
}

export function getMockFixedRoles(): Promise<FixedRoleItem[]> {
  return Promise.resolve(JSON.parse(JSON.stringify(fixedRoles)))
}

export function saveMockRole(input: RoleSaveInput): Promise<string> {
  if (input.id) {
    const idx = roleList.findIndex(r => r.id === input.id)
    if (idx !== -1) {
      roleList[idx] = { ...roleList[idx], ...input, id: roleList[idx].id }
      return Promise.resolve(input.id)
    }
  }
  const newId = `role-${Date.now()}`
  roleList.push({ ...input, id: newId })
  return Promise.resolve(newId)
}

export function deleteMockRole(id: string): Promise<void> {
  roleList = roleList.filter(r => r.id !== id)
  return Promise.resolve()
}

// 3. Mock 用户
let users: UserDetail[] = [
  {
    id: '018f0000-0000-7000-8000-000000000001',
    account: 'U000001',
    loginName: 'admin',
    name: '系统管理员',
    nickname: 'Admin',
    state: 1,
    avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png',
    lastLoginAt: '2026-09-25 12:30:00',
    remark: '平台超级管理员',
    roleIds: ['role-1'],
    roleNames: ['系统运维管理员'],
    orgs: [{ orgId: 'org-2', isPrimary: true }],
    orgNames: ['技术研发中心']
  },
  {
    id: '018f0000-0000-7000-8000-000000000002',
    account: 'U000002',
    loginName: 'user',
    name: '普通技术人员',
    nickname: 'DevUser',
    state: 1,
    avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png',
    lastLoginAt: '2026-09-24 16:15:00',
    remark: '研发团队成员',
    roleIds: ['role-2'],
    roleNames: ['开发测试员'],
    orgs: [{ orgId: 'org-3', isPrimary: true }],
    orgNames: ['前端工程组']
  }
]

export function getMockUsers(params: UserQueryRequest): Promise<PagedResult<UserListItem>> {
  let list = users.map(u => ({
    id: u.id,
    account: u.account,
    loginName: u.loginName,
    name: u.name,
    nickname: u.nickname,
    state: u.state,
    avatar: u.avatar,
    lastLoginAt: u.lastLoginAt,
    remark: u.remark,
    roleNames: u.roleNames,
    orgNames: u.orgNames
  }))

  if (params.keyword) {
    const kw = params.keyword.toLowerCase()
    list = list.filter(u => u.account.toLowerCase().includes(kw) || u.name.toLowerCase().includes(kw) || u.loginName.toLowerCase().includes(kw))
  }
  if (params.state !== undefined && params.state !== null) {
    list = list.filter(u => u.state === params.state)
  }

  const pageIndex = params.pageIndex || 1
  const pageSize = params.pageSize || 20
  const start = (pageIndex - 1) * pageSize
  const pagedItems = list.slice(start, start + pageSize)

  return Promise.resolve({
    totalCount: list.length,
    items: pagedItems
  })
}

export function getMockUserDetail(id: string): Promise<UserDetail> {
  const item = users.find(u => u.id === id)
  if (!item) {
    return Promise.reject(new Error('用户不存在'))
  }
  return Promise.resolve(JSON.parse(JSON.stringify(item)))
}

export function saveMockUser(input: UserSaveInput): Promise<string> {
  const roleNames = roleList.filter(r => input.roleIds.includes(r.id)).map(r => r.name)
  const orgNames = orgList.filter(o => input.orgs.some(userOrg => userOrg.orgId === o.id)).map(o => o.name)

  if (input.id) {
    const idx = users.findIndex(u => u.id === input.id)
    if (idx !== -1) {
      users[idx] = {
        ...users[idx],
        ...input,
        id: users[idx].id,
        roleNames,
        orgNames
      }
      return Promise.resolve(input.id)
    }
  }
  const newId = `user-${Date.now()}`
  users.unshift({
    ...input,
    id: newId,
    lastLoginAt: '从未登录',
    roleNames,
    orgNames
  })
  return Promise.resolve(newId)
}

export function deleteMockUser(id: string): Promise<void> {
  users = users.filter(u => u.id !== id)
  return Promise.resolve()
}

// 4. Mock 字典
let dictTypes: DictTypeItem[] = [
  { id: 'dt-1', code: 'USER_STATE', name: '用户状态', description: '系统账号可用状态', sort: 1, enabled: true },
  { id: 'dt-2', code: 'ORG_TYPE', name: '组织类别', description: '机构层级类型', sort: 2, enabled: true }
]

let dictItems: DictItem[] = [
  { id: 'di-1', typeId: 'dt-1', key: '1', value: '启用', sort: 1, enabled: true },
  { id: 'di-2', typeId: 'dt-1', key: '0', value: '禁用', sort: 2, enabled: true },
  { id: 'di-3', typeId: 'dt-2', key: 'Company', value: '公司/集团', sort: 1, enabled: true },
  { id: 'di-4', typeId: 'dt-2', key: 'Department', value: '部门', sort: 2, enabled: true },
  { id: 'di-5', typeId: 'dt-2', key: 'Group', value: '工作组/小组', sort: 3, enabled: true }
]

export function getMockDictTypes(): Promise<DictTypeItem[]> {
  return Promise.resolve(JSON.parse(JSON.stringify(dictTypes)))
}

export function saveMockDictType(input: Partial<DictTypeItem>): Promise<string> {
  if (input.id) {
    const idx = dictTypes.findIndex(d => d.id === input.id)
    if (idx !== -1) {
      dictTypes[idx] = { ...dictTypes[idx], ...input } as DictTypeItem
      return Promise.resolve(input.id)
    }
  }
  const newId = `dt-${Date.now()}`
  dictTypes.push({
    id: newId,
    code: input.code || '',
    name: input.name || '',
    description: input.description,
    sort: input.sort || 10,
    enabled: input.enabled !== false
  })
  return Promise.resolve(newId)
}

export function deleteMockDictType(id: string): Promise<void> {
  const hasItem = dictItems.some(item => item.typeId === id)
  if (hasItem) {
    return Promise.reject(new Error('该字典类型下仍有字典项，禁止删除'))
  }
  dictTypes = dictTypes.filter(d => d.id !== id)
  return Promise.resolve()
}

export function getMockDictItems(typeId: string): Promise<DictItem[]> {
  return Promise.resolve(dictItems.filter(item => item.typeId === typeId))
}

export function saveMockDictItem(input: Partial<DictItem>): Promise<string> {
  if (input.id) {
    const idx = dictItems.findIndex(i => i.id === input.id)
    if (idx !== -1) {
      dictItems[idx] = { ...dictItems[idx], ...input } as DictItem
      return Promise.resolve(input.id)
    }
  }
  const newId = `di-${Date.now()}`
  dictItems.push({
    id: newId,
    typeId: input.typeId || '',
    key: input.key || '',
    value: input.value || '',
    description: input.description,
    sort: input.sort || 10,
    enabled: input.enabled !== false
  })
  return Promise.resolve(newId)
}

export function deleteMockDictItem(id: string): Promise<void> {
  dictItems = dictItems.filter(i => i.id !== id)
  return Promise.resolve()
}

// 5. Mock 菜单、按钮与动作
let systemMenus: MenuItem[] = [
  {
    id: 'm-dash',
    parentId: null,
    systemCode: 'Admin',
    name: '仪表盘',
    code: 'dashboard',
    route: '/dashboard',
    component: 'dashboard/index',
    icon: 'Odometer',
    sort: 1,
    visible: true,
    enabled: true
  },
  {
    id: 'm-sys',
    parentId: null,
    systemCode: 'Admin',
    name: '系统管理',
    code: 'system',
    route: '/system',
    icon: 'Setting',
    sort: 2,
    visible: true,
    enabled: true,
    children: [
      {
        id: 'm-sys-user',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '用户管理',
        code: 'system:user',
        route: '/system/user',
        component: 'system/user/index',
        icon: 'User',
        sort: 1,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-org',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '组织管理',
        code: 'system:org',
        route: '/system/org',
        component: 'system/org/index',
        icon: 'OfficeBuilding',
        sort: 2,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-dept',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '部门管理',
        code: 'system:department',
        route: '/system/department',
        component: 'system/department/index',
        icon: 'Suitcase',
        sort: 3,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-emp',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '员工管理',
        code: 'system:employee',
        route: '/system/employee',
        component: 'system/employee/index',
        icon: 'User',
        sort: 4,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-role',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '角色管理',
        code: 'system:role',
        route: '/system/role',
        component: 'system/role/index',
        icon: 'UserFilled',
        sort: 3,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-dict',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '字典管理',
        code: 'system:dict',
        route: '/system/dict',
        component: 'system/dict/index',
        icon: 'Collection',
        sort: 4,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-menu',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '菜单权限',
        code: 'system:menu',
        route: '/system/menu',
        component: 'system/menu/index',
        icon: 'Menu',
        sort: 5,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-api',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: 'API 动作',
        code: 'system:api-action',
        route: '/system/api-action',
        component: 'system/api-action/index',
        icon: 'Connection',
        sort: 6,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-i18n',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '动态多语言',
        code: 'system:i18n',
        route: '/system/i18n',
        component: 'system/i18n/index',
        icon: 'Compass',
        sort: 7,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-config',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '系统配置',
        code: 'system:config',
        route: '/system/config',
        component: 'system/config/index',
        icon: 'Tools',
        sort: 8,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-blacklist',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '黑名单治理',
        code: 'system:blacklist',
        route: '/system/blacklist',
        component: 'system/blacklist/index',
        icon: 'Lock',
        sort: 9,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-member',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '会员与成长',
        code: 'system:member',
        route: '/system/member',
        component: 'system/member/index',
        icon: 'User',
        sort: 10,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-audit-log',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '操作审计日志',
        code: 'system:audit-log',
        route: '/system/audit-log',
        component: 'system/audit-log/index',
        icon: 'DocumentChecked',
        sort: 11,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-report',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '举报治理',
        code: 'system:report',
        route: '/system/report',
        component: 'system/report/index',
        icon: 'Warning',
        sort: 12,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-login-log',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '登录日志',
        code: 'system:login-log',
        route: '/system/login-log',
        component: 'system/login-log/index',
        icon: 'Key',
        sort: 13,
        visible: true,
        enabled: true
      },
      {
        id: 'm-sys-notification',
        parentId: 'm-sys',
        systemCode: 'Admin',
        name: '系统通知',
        code: 'system:notification',
        route: '/system/notification',
        component: 'system/notification/index',
        icon: 'Bell',
        sort: 14,
        visible: true,
        enabled: true
      }
    ]
  },
  {
    id: 'm-content',
    parentId: null,
    systemCode: 'Admin',
    name: '内容管理',
    code: 'content',
    route: '/content',
    icon: 'Document',
    sort: 3,
    visible: true,
    enabled: true,
    children: [
      {
        id: 'm-content-post',
        parentId: 'm-content',
        systemCode: 'Admin',
        name: '文章与帖子',
        code: 'content:post',
        route: '/content/post',
        component: 'content/post/index',
        icon: 'DocumentCopy',
        sort: 1,
        visible: true,
        enabled: true
      },
      {
        id: 'm-content-tag',
        parentId: 'm-content',
        systemCode: 'Admin',
        name: '标签分类',
        code: 'content:tag',
        route: '/content/tag',
        component: 'content/tag/index',
        icon: 'PriceTag',
        sort: 2,
        visible: true,
        enabled: true
      },
      {
        id: 'm-content-comment',
        parentId: 'm-content',
        systemCode: 'Admin',
        name: '评论管理',
        code: 'content:comment',
        route: '/content/comment',
        component: 'content/comment/index',
        icon: 'ChatDotRound',
        sort: 3,
        visible: true,
        enabled: true
      },
      {
        id: 'm-content-space',
        parentId: 'm-content',
        systemCode: 'Admin',
        name: '空间动态',
        code: 'content:space',
        route: '/content/space',
        component: 'content/space/index',
        icon: 'Picture',
        sort: 4,
        visible: true,
        enabled: true
      },
      {
        id: 'm-content-game',
        parentId: 'm-content',
        systemCode: 'Admin',
        name: '游戏资产治理',
        code: 'content:game',
        route: '/content/game',
        component: 'content/game/index',
        icon: 'VideoPlay',
        sort: 5,
        visible: true,
        enabled: true
      },
      {
        id: 'm-content-video',
        parentId: 'm-content',
        systemCode: 'Admin',
        name: '视频管理',
        code: 'content:video',
        route: '/content/video',
        component: 'content/video/index',
        icon: 'icon-shipin',
        sort: 6,
        visible: true,
        enabled: true
      },
      {
        id: 'm-content-video-comment',
        parentId: 'm-content',
        systemCode: 'Admin',
        name: '视频评论',
        code: 'content:video-comment',
        route: '/content/video-comment',
        component: 'content/video-comment/index',
        icon: 'icon-pinglun',
        sort: 7,
        visible: true,
        enabled: true
      },
      {
        id: 'm-content-danmaku',
        parentId: 'm-content',
        systemCode: 'Admin',
        name: '弹幕管理',
        code: 'content:danmaku',
        route: '/content/danmaku',
        component: 'content/danmaku/index',
        icon: 'icon-xiaoxi',
        sort: 8,
        visible: true,
        enabled: true
      },
      {
        id: 'm-content-podcast',
        parentId: 'm-content',
        systemCode: 'Admin',
        name: '播客管理',
        code: 'content:podcast',
        route: '/content/podcast',
        component: 'content/podcast/index',
        icon: 'icon-yy',
        sort: 9,
        visible: true,
        enabled: true
      },
      {
        id: 'm-content-forum-board',
        parentId: 'm-content',
        systemCode: 'Admin',
        name: '论坛版块',
        code: 'content:forum-board',
        route: '/content/forum-board',
        component: 'content/forum-board/index',
        icon: 'Menu',
        sort: 10,
        visible: true,
        enabled: true
      },
      {
        id: 'm-content-forum-topic',
        parentId: 'm-content',
        systemCode: 'Admin',
        name: '论坛主题',
        code: 'content:forum-topic',
        route: '/content/forum-topic',
        component: 'content/forum-topic/index',
        icon: 'ChatLineRound',
        sort: 11,
        visible: true,
        enabled: true
      }
    ]
  },
  {
    id: 'm-mall',
    parentId: null,
    systemCode: 'Admin',
    name: '商城管理',
    code: 'mall',
    route: '/mall',
    icon: 'ShoppingCart',
    sort: 4,
    visible: true,
    enabled: true,
    children: [
      {
        id: 'm-mall-product',
        parentId: 'm-mall',
        systemCode: 'Admin',
        name: '商品与规格',
        code: 'mall:product',
        route: '/mall/product',
        component: 'mall/product/index',
        icon: 'Goods',
        sort: 1,
        visible: true,
        enabled: true
      },
      {
        id: 'm-mall-order',
        parentId: 'm-mall',
        systemCode: 'Admin',
        name: '订单与履约',
        code: 'mall:order',
        route: '/mall/order',
        component: 'mall/order/index',
        icon: 'Tickets',
        sort: 2,
        visible: true,
        enabled: true
      },
      {
        id: 'm-mall-category',
        parentId: 'm-mall',
        systemCode: 'Admin',
        name: '分类与IP专区',
        code: 'mall:category',
        route: '/mall/category',
        component: 'mall/category/index',
        icon: 'CollectionTag',
        sort: 3,
        visible: true,
        enabled: true
      }
    ]
  },
  {
    id: 'm-social',
    parentId: null,
    systemCode: 'Admin',
    name: '社交管理',
    code: 'social',
    route: '/social',
    icon: 'Share',
    sort: 5,
    visible: true,
    enabled: true,
    children: [
      {
        id: 'm-social-relation',
        parentId: 'm-social',
        systemCode: 'Admin',
        name: '好友与关系',
        code: 'social:relation',
        route: '/social/relation',
        component: 'social/relation/index',
        icon: 'UserFilled',
        sort: 1,
        visible: true,
        enabled: true
      },
      {
        id: 'm-social-chat',
        parentId: 'm-social',
        systemCode: 'Admin',
        name: '聊天与会话',
        code: 'social:chat',
        route: '/social/chat',
        component: 'social/chat/index',
        icon: 'ChatDotSquare',
        sort: 2,
        visible: true,
        enabled: true
      }
    ]
  },
  {
    id: 'm-ops',
    parentId: null,
    systemCode: 'Admin',
    name: '平台运维',
    code: 'ops',
    route: '/ops',
    icon: 'Cpu',
    sort: 5,
    visible: true,
    enabled: true,
    children: [
      {
        id: 'm-ops-job',
        parentId: 'm-ops',
        systemCode: 'Admin',
        name: '定时任务调度',
        code: 'ops:job',
        route: '/ops/job',
        component: 'ops/job/index',
        icon: 'Timer',
        sort: 1,
        visible: true,
        enabled: true
      }
    ]
  },
  {
    id: 'm-storage',
    parentId: null,
    systemCode: 'Admin',
    name: '存储资产',
    code: 'storage',
    route: '/storage',
    icon: 'FolderOpened',
    sort: 6,
    visible: true,
    enabled: true,
    children: [
      {
        id: 'm-storage-file',
        parentId: 'm-storage',
        systemCode: 'Admin',
        name: '物理存储池',
        code: 'storage:file',
        route: '/storage/file',
        component: 'storage/file/index',
        icon: 'Document',
        sort: 1,
        visible: true,
        enabled: true
      }
    ]
  },
  {
    id: 'm-erp',
    parentId: null,
    systemCode: 'Admin',
    name: '企业资源 (ERP)',
    code: 'erp',
    route: '/erp',
    icon: 'Box',
    sort: 7,
    visible: true,
    enabled: true,
    children: [
      {
        id: 'm-erp-partner',
        parentId: 'm-erp',
        systemCode: 'Admin',
        name: '客商与供应链',
        code: 'erp:partner',
        route: '/erp/partner',
        component: 'erp/partner/index',
        icon: 'OfficeBuilding',
        sort: 1,
        visible: true,
        enabled: true
      },
      {
        id: 'm-erp-inventory',
        parentId: 'm-erp',
        systemCode: 'Admin',
        name: '物资与库存台账',
        code: 'erp:inventory',
        route: '/erp/inventory',
        component: 'erp/inventory/index',
        icon: 'Goods',
        sort: 2,
        visible: true,
        enabled: true
      }
    ]
  },
  {
    id: 'm-workflow',
    parentId: null,
    systemCode: 'Admin',
    name: '协同中心',
    code: 'workflow',
    route: '/workflow',
    icon: 'Finished',
    sort: 8,
    visible: true,
    enabled: true,
    children: [
      {
        id: 'm-workflow-designer',
        parentId: 'm-workflow',
        systemCode: 'Admin',
        name: '流程编排与设计',
        code: 'workflow:designer',
        route: '/workflow/designer',
        component: 'workflow/designer/index',
        icon: 'Share',
        sort: 1,
        visible: false,
        enabled: true
      },
      {
        id: 'm-workflow-todo',
        parentId: 'm-workflow',
        systemCode: 'Admin',
        name: '待办与审批中心',
        code: 'workflow:todo',
        route: '/workflow/todo',
        component: 'workflow/todo/index',
        icon: 'List',
        sort: 2,
        visible: true,
        enabled: true
      }
    ]
  }
]

let otherSystemMenus: Record<string, MenuItem[]> = {
  ExtJS: [
    {
      id: 'ext-m1',
      systemCode: 'ExtJS',
      name: '大屏数据看板',
      code: 'ext:dashboard',
      route: '/dashboard',
      icon: 'DataAnalysis',
      sort: 1,
      visible: true,
      enabled: true
    },
    {
      id: 'ext-m2',
      systemCode: 'ExtJS',
      name: '业务大数据网格',
      code: 'ext:grid',
      route: '/grid',
      icon: 'Grid',
      sort: 2,
      visible: true,
      enabled: true
    }
  ],
  H5: [
    {
      id: 'h5-m1',
      systemCode: 'H5',
      name: '社区首页',
      code: 'h5:home',
      route: '/home',
      icon: 'House',
      sort: 1,
      visible: true,
      enabled: true
    },
    {
      id: 'h5-m2',
      systemCode: 'H5',
      name: '动态广场',
      code: 'h5:space',
      route: '/space',
      icon: 'Share',
      sort: 2,
      visible: true,
      enabled: true
    }
  ],
  UniApp: [
    {
      id: 'uni-m1',
      systemCode: 'UniApp',
      name: '多端首页',
      code: 'uni:home',
      route: '/pages/index/index',
      icon: 'House',
      sort: 1,
      visible: true,
      enabled: true
    },
    {
      id: 'uni-m2',
      systemCode: 'UniApp',
      name: '个人中心',
      code: 'uni:my',
      route: '/pages/my/index',
      icon: 'User',
      sort: 2,
      visible: true,
      enabled: true
    }
  ]
}

export function getMockSystemMenus(systemCode = 'Admin'): Promise<MenuItem[]> {
  if (systemCode === 'Admin') {
    return Promise.resolve(JSON.parse(JSON.stringify(systemMenus)))
  }
  const items = otherSystemMenus[systemCode] || []
  return Promise.resolve(JSON.parse(JSON.stringify(items)))
}

let menuButtons: MenuButtonItem[] = [
  { id: 'btn-1', menuId: 'm-sys-user', name: '新增用户', code: 'system.user.save', sort: 1, enabled: true },
  { id: 'btn-2', menuId: 'm-sys-user', name: '删除用户', code: 'system.user.delete', sort: 2, enabled: true },
  { id: 'btn-3', menuId: 'm-sys-role', name: '保存角色', code: 'system.role.save', sort: 1, enabled: true }
]

let menuActions: MenuActionItem[] = [
  { id: 'act-1', menuId: 'm-sys-user', name: '导出用户列表', code: 'system.user.export', sort: 1, enabled: true },
  { id: 'act-2', menuId: 'm-sys-user', name: '重置用户密码', code: 'system.user.resetPassword', sort: 2, enabled: true }
]

export function saveMockSystemMenu(input: Partial<MenuItem>): Promise<string> {
  const newId = input.id || `m-${Date.now()}`
  return Promise.resolve(newId)
}

export function deleteMockSystemMenu(id: string): Promise<void> {
  return Promise.resolve()
}

export function getMockMenuButtons(menuId: string): Promise<MenuButtonItem[]> {
  return Promise.resolve(menuButtons.filter(b => b.menuId === menuId))
}

export function saveMockMenuButton(input: Partial<MenuButtonItem>): Promise<string> {
  const newId = input.id || `btn-${Date.now()}`
  if (!input.id) {
    menuButtons.push({ ...input, id: newId } as MenuButtonItem)
  }
  return Promise.resolve(newId)
}

export function deleteMockMenuButton(id: string): Promise<void> {
  menuButtons = menuButtons.filter(b => b.id !== id)
  return Promise.resolve()
}

export function getMockMenuActions(menuId: string): Promise<MenuActionItem[]> {
  return Promise.resolve(menuActions.filter(a => a.menuId === menuId))
}

export function saveMockMenuAction(input: Partial<MenuActionItem>): Promise<string> {
  const newId = input.id || `act-${Date.now()}`
  if (!input.id) {
    menuActions.push({ ...input, id: newId } as MenuActionItem)
  }
  return Promise.resolve(newId)
}

export function deleteMockMenuAction(id: string): Promise<void> {
  menuActions = menuActions.filter(a => a.id !== id)
  return Promise.resolve()
}

// 6. Mock API 动作
let apiActions: ApiActionItem[] = [
  { id: 'api-1', name: '用户分页列表', controller: 'UserController', action: 'GetListAsync', httpMethod: 'GET', url: '/api/v1/system/users', authType: 'Permission', permissionCode: 'system.user.view', enabled: true },
  { id: 'api-2', name: '保存用户', controller: 'UserController', action: 'SaveAsync', httpMethod: 'POST', url: '/api/v1/system/users/save', authType: 'Permission', permissionCode: 'system.user.save', enabled: true },
  { id: 'api-3', name: '删除用户', controller: 'UserController', action: 'DeleteAsync', httpMethod: 'DELETE', url: '/api/v1/system/users/{id}', authType: 'Permission', permissionCode: 'system.user.delete', enabled: true },
  { id: 'api-4', name: '系统组织树', controller: 'OrgController', action: 'GetListAsync', httpMethod: 'GET', url: '/api/v1/system/orgs', authType: 'Permission', permissionCode: 'system.org.view', enabled: true },
  { id: 'api-5', name: '系统角色列表', controller: 'RoleController', action: 'GetListAsync', httpMethod: 'GET', url: '/api/v1/system/roles', authType: 'Permission', permissionCode: 'system.role.view', enabled: true },
  { id: 'api-6', name: '保存系统角色', controller: 'RoleController', action: 'SaveAsync', httpMethod: 'POST', url: '/api/v1/system/roles/save', authType: 'Permission', permissionCode: 'system.role.save', enabled: true }
]

export function getMockApiActions(): Promise<ApiActionItem[]> {
  return Promise.resolve(JSON.parse(JSON.stringify(apiActions)))
}

export function saveMockApiAction(data: { id: string; name: string; permissionCode: string; enabled: boolean }): Promise<void> {
  const item = apiActions.find(a => a.id === data.id)
  if (item) {
    item.name = data.name
    item.permissionCode = data.permissionCode
    item.enabled = data.enabled
  }
  return Promise.resolve()
}

// 7. Mock 个人资料
let currentUserProfile = {
  id: '018f0000-0000-7000-8000-000000000001',
  account: 'admin',
  name: '系统管理员',
  nickname: 'AdminMaster',
  avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&q=80',
  gender: 1,
  birthday: '1995-06-18',
  bio: 'PEMS 核心中后台系统管理负责人，关注高并发分布式微服务与工程化效能。',
  phone: '13800138000',
  email: 'admin@pems.local',
  roleNames: ['超级管理员', '系统运维管理员'],
  orgNames: ['总公司', '技术研发中心']
}

export function getMockUserProfile(): Promise<typeof currentUserProfile> {
  return Promise.resolve({ ...currentUserProfile })
}

export function updateMockUserProfile(data: Partial<typeof currentUserProfile>): Promise<void> {
  currentUserProfile = { ...currentUserProfile, ...data }
  return Promise.resolve()
}

