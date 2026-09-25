import type { CurrentUser, MenuItem } from '@/types/api'

export const mockUsers: Record<string, { user: CurrentUser; token: string }> = {
  admin: {
    user: {
      id: '018f0000-0000-7000-8000-000000000001',
      userName: 'admin',
      account: 'admin',
      nickName: '系统管理员',
      email: 'admin@pems.local',
      phoneNumber: '13800000000',
      avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png',
      roles: ['SuperAdmin', 'SystemAdmin'],
      permissions: [
        '*:*:*',
        'system:user:query',
        'system:user:add',
        'system:user:edit',
        'system:user:delete',
        'system:role:query',
        'system:role:add',
        'system:role:edit',
        'system:role:delete',
        'system:menu:query',
        'system:menu:add',
        'system:menu:edit',
        'system:menu:delete'
      ]
    },
    token: 'mock_token_super_admin_jwt_pems_mock_string'
  },
  user: {
    user: {
      id: '018f0000-0000-7000-8000-000000000002',
      userName: 'user',
      account: 'user',
      nickName: '普通用户',
      email: 'user@pems.local',
      phoneNumber: '13900000000',
      avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png',
      roles: ['NormalUser'],
      permissions: [
        'system:user:query',
        'system:role:query',
        'system:menu:query'
      ]
    },
    token: 'mock_token_normal_user_jwt_pems_mock_string'
  }
}

export const mockMenus: MenuItem[] = [
  {
    id: '1',
    parentId: null,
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
    id: '2',
    parentId: null,
    name: '系统管理',
    code: 'system',
    route: '/system',
    icon: 'Setting',
    sort: 2,
    visible: true,
    enabled: true,
    children: [
      {
        id: '2-1',
        parentId: '2',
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
        id: '2-2',
        parentId: '2',
        name: '角色管理',
        code: 'system:role',
        route: '/system/role',
        component: 'system/role/index',
        icon: 'UserFilled',
        sort: 2,
        visible: true,
        enabled: true
      },
      {
        id: '2-3',
        parentId: '2',
        name: '菜单管理',
        code: 'system:menu',
        route: '/system/menu',
        component: 'system/menu/index',
        icon: 'Menu',
        sort: 3,
        visible: true,
        enabled: true
      }
    ]
  }
]
