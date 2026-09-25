import { post, get } from '@/utils/request'
import type { TokenResult, CurrentUser, MenuItem, LoginInput } from '@/types/api'
import { mockUsers, mockMenus } from './mock/data'

export type { LoginInput }

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

/**
 * 账号密码登录 (POST /api/v1/auth/login)
 */
export async function loginApi(params: LoginInput): Promise<TokenResult> {
  if (isMock) {
    // 模拟网络延迟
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
    // 默认返回当前 token 对应的 mock 用户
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

  return get<MenuItem[]>('/system/menus/my-tree?systemCode=Admin')
}

/**
 * 退出登录
 */
export async function logoutApi(): Promise<void> {
  if (isMock) {
    return Promise.resolve()
  }

  return post<void>('/auth/logout')
}
