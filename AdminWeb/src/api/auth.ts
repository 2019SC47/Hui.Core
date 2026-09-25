import { post, get } from '@/utils/request'
import type { TokenResult, CurrentUser, MenuItem } from '@/types/api'
import { mockUsers, mockMenus } from './mock/data'

export interface LoginParams {
  userName: string
  password: string
  rememberMe?: boolean
}

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

/**
 * 登录
 */
export async function loginApi(params: LoginParams): Promise<TokenResult> {
  if (isMock) {
    // 模拟网络延迟
    await new Promise(resolve => setTimeout(resolve, 300))
    const userAccount = mockUsers[params.userName]
    if (!userAccount || params.password !== '123456') {
      throw new Error('用户名或密码错误 (默认密码: 123456)')
    }
    return {
      accessToken: userAccount.token,
      refreshToken: `${userAccount.token}_refresh`,
      tokenType: 'Bearer',
      expiresIn: 7200
    }
  }

  return post<TokenResult>('/auth/login', params)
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
    return mockMenus
  }

  return get<MenuItem[]>('/system/menu/user-menus')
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
