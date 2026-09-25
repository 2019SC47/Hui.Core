import { post, get } from '@/utils/request'
import type { TokenResult, CurrentUser, MenuItem, LoginInput } from '@/types/api'
import { mockUsers } from './mock/data'

export type { LoginInput }

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

// -------------------------------------------------------------
// 内部员工组织认证 (docs/内部平台认证与员工接口对接.md)
// -------------------------------------------------------------
export interface InternalOrgOption {
  orgId: string
  orgName: string
  employeeId?: string
  deptName?: string
  jobTitle?: string
}

export interface InternalAuthPrepareResult {
  loginTicket: string
  orgs: InternalOrgOption[]
}

export interface InternalLoginInput {
  loginTicket: string
  orgId: string
}

/**
 * 内部平台认证第一步：预登录验证账号密码，获取可登录组织列表与 loginTicket
 * POST /api/v1/internal/auth/prepare
 */
export async function prepareInternalAuthApi(params: LoginInput): Promise<InternalAuthPrepareResult> {
  if (isMock) {
    await new Promise(resolve => setTimeout(resolve, 300))
    const userAccount = mockUsers[params.account]
    if (!userAccount || params.password !== '123456') {
      throw new Error('用户名或密码错误 (默认密码: 123456)')
    }
    return {
      loginTicket: `ticket_${Date.now()}_${params.account}`,
      orgs: [
        {
          orgId: 'org-1',
          orgName: 'PEMS 集团总公司',
          employeeId: 'emp-101',
          deptName: '技术研发中心',
          jobTitle: '技术架构总监'
        },
        {
          orgId: 'org-2',
          orgName: '华东区域分公司',
          employeeId: 'emp-102',
          deptName: '数字化运营部',
          jobTitle: '特聘运维专家'
        }
      ]
    }
  }

  return post<InternalAuthPrepareResult>('/internal/auth/prepare', params)
}

/**
 * 内部平台认证第二步：选择组织身份，换取包含 Platform=internal 上下文的正式 Token
 * POST /api/v1/internal/auth/login
 */
export async function internalLoginApi(params: InternalLoginInput): Promise<TokenResult> {
  if (isMock) {
    await new Promise(resolve => setTimeout(resolve, 200))
    const expiresAt = new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString()
    return {
      tokenType: 'Bearer',
      accessToken: `internal_access_token_${params.orgId}_${Date.now()}`,
      expiresIn: 7200,
      refreshToken: `internal_refresh_token_${params.orgId}_${Date.now()}`,
      refreshTokenExpiresAt: expiresAt
    }
  }

  return post<TokenResult>('/internal/auth/login', params)
}

/**
 * 传统单步登录 (向下兼容保留)
 */
export async function loginApi(params: LoginInput): Promise<TokenResult> {
  if (isMock) {
    await new Promise(resolve => setTimeout(resolve, 300))
    const userAccount = mockUsers[params.account]
    if (!userAccount || params.password !== '123456') {
      throw new Error('用户名或密码错误 (默认密码: 123456)')
    }
    const expiresAt = new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString()
    return {
      tokenType: 'Bearer',
      accessToken: userAccount.token,
      expiresIn: 7200,
      refreshToken: `${userAccount.token}_refresh_hash_64`,
      refreshTokenExpiresAt: expiresAt
    }
  }

  return post<TokenResult>('/auth/login', params)
}

/**
 * 刷新 Access Token (POST /api/v1/auth/refresh)
 */
export async function refreshTokenApi(refreshToken: string): Promise<TokenResult> {
  if (isMock) {
    await new Promise(resolve => setTimeout(resolve, 150))
    const expiresAt = new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString()
    return {
      tokenType: 'Bearer',
      accessToken: `mock_refreshed_access_token_${Date.now()}`,
      expiresIn: 7200,
      refreshToken: `mock_refreshed_refresh_token_${Date.now()}`,
      refreshTokenExpiresAt: expiresAt
    }
  }

  return post<TokenResult>('/auth/refresh', { refreshToken })
}

/**
 * 获取当前登录用户信息
 */
export async function getCurrentUserApi(): Promise<CurrentUser> {
  if (isMock) {
    await new Promise(resolve => setTimeout(resolve, 150))
    return mockUsers.admin.user
  }

  return get<CurrentUser>('/system/user/current')
}

/**
 * 获取当前用户菜单树
 */
export async function getUserMenusApi(): Promise<MenuItem[]> {
  if (isMock) {
    await new Promise(resolve => setTimeout(resolve, 150))
    const { getMockSystemMenus } = await import('./mock/systemData')
    return getMockSystemMenus('Admin')
  }

  return get<MenuItem[]>('/admin/system/menus/my-tree?systemCode=Admin')
}

/**
 * 首次进入后台时加载当前用户全部权限码，后续只读前端内存缓存。
 */
export async function getUserPermissionsApi(): Promise<string[]> {
  if (isMock) {
    return mockUsers.admin.user.permissions || []
  }

  return get<string[]>('/admin/system/menus/my-permissions')
}

/**
 * 退出登录
 */
export async function logoutApi(refreshToken: string): Promise<void> {
  if (isMock) {
    return Promise.resolve()
  }

  return post<void>('/auth/logout', { refreshToken })
}
