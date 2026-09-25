import { get, post, put, del } from '@/utils/request'
import type { PagedRequest, PagedResult, CurrentUser, MenuItem } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

// 1. 用户管理
export interface UserQueryRequest extends PagedRequest {
  userName?: string
  phoneNumber?: string
}

export async function getUserListApi(params: UserQueryRequest): Promise<PagedResult<CurrentUser>> {
  if (isMock) {
    return {
      totalCount: 2,
      items: [
        {
          id: '018f0000-0000-7000-8000-000000000001',
          userName: 'admin',
          nickName: '系统管理员',
          email: 'admin@pems.local',
          phoneNumber: '13800000000',
          roles: ['SuperAdmin', 'SystemAdmin'],
          permissions: ['*:*:*']
        },
        {
          id: '018f0000-0000-7000-8000-000000000002',
          userName: 'user',
          nickName: '普通用户',
          email: 'user@pems.local',
          phoneNumber: '13900000000',
          roles: ['NormalUser'],
          permissions: ['system:user:query']
        }
      ]
    }
  }
  return get<PagedResult<CurrentUser>>('/system/user', params as Record<string, unknown>)
}

// 2. 角色管理
export interface RoleItem {
  id: string
  code: string
  name: string
  remark?: string
  enabled: boolean
}

export async function getRoleListApi(params?: PagedRequest): Promise<PagedResult<RoleItem>> {
  if (isMock) {
    return {
      totalCount: 2,
      items: [
        { id: '1', code: 'SuperAdmin', name: '超级管理员', remark: '系统全部权限', enabled: true },
        { id: '2', code: 'NormalUser', name: '普通用户', remark: '日常浏览操作', enabled: true }
      ]
    }
  }
  return get<PagedResult<RoleItem>>('/system/role', params as Record<string, unknown>)
}

// 3. 菜单管理
export async function getMenuListApi(): Promise<MenuItem[]> {
  if (isMock) {
    const { mockMenus } = await import('./mock/data')
    return mockMenus
  }
  return get<MenuItem[]>('/system/menu')
}

export async function createMenuApi(data: Partial<MenuItem>): Promise<MenuItem> {
  return post<MenuItem>('/system/menu', data)
}

export async function updateMenuApi(id: string, data: Partial<MenuItem>): Promise<void> {
  return put<void>(`/system/menu/${id}`, data)
}

export async function deleteMenuApi(id: string): Promise<void> {
  return del<void>(`/system/menu/${id}`)
}
