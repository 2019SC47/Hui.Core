import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getToken, setToken, getRefreshToken, setRefreshToken, removeToken } from '@/utils/auth'
import {
  loginApi,
  logoutApi,
  refreshTokenApi,
  prepareInternalAuthApi,
  internalLoginApi,
  type InternalAuthPrepareResult,
  type InternalOrgOption
} from '@/api/auth'
import type { LoginInput, TokenResult } from '@/types/api'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | undefined>(getToken())
  const refreshToken = ref<string | undefined>(getRefreshToken())
  const tokenExpiresAt = ref<string | undefined>()
  const currentOrg = ref<InternalOrgOption | null>(null)

  /**
   * 内部认证第一步：预验证获取登录票据与组织列表
   */
  async function prepareInternalLogin(params: LoginInput): Promise<InternalAuthPrepareResult> {
    return prepareInternalAuthApi(params)
  }

  /**
   * 内部认证第二步：确定组织身份，换取正式 Token
   */
  async function completeInternalLogin(ticket: string, org: InternalOrgOption): Promise<TokenResult> {
    const res = await internalLoginApi({ loginTicket: ticket, orgId: org.orgId })
    currentOrg.value = org
    token.value = res.accessToken
    setToken(res.accessToken)
    if (res.refreshToken) {
      refreshToken.value = res.refreshToken
      setRefreshToken(res.refreshToken)
    }
    if (res.refreshTokenExpiresAt) {
      tokenExpiresAt.value = res.refreshTokenExpiresAt
    }
    return res
  }

  /**
   * 传统单步登录
   */
  async function login(params: LoginInput): Promise<TokenResult> {
    const res = await loginApi(params)
    token.value = res.accessToken
    setToken(res.accessToken)
    if (res.refreshToken) {
      refreshToken.value = res.refreshToken
      setRefreshToken(res.refreshToken)
    }
    if (res.refreshTokenExpiresAt) {
      tokenExpiresAt.value = res.refreshTokenExpiresAt
    }
    return res
  }

  async function refresh(): Promise<string> {
    if (!refreshToken.value) {
      throw new Error('未检测到 RefreshToken')
    }
    const res = await refreshTokenApi(refreshToken.value)
    token.value = res.accessToken
    setToken(res.accessToken)
    if (res.refreshToken) {
      refreshToken.value = res.refreshToken
      setRefreshToken(res.refreshToken)
    }
    if (res.refreshTokenExpiresAt) {
      tokenExpiresAt.value = res.refreshTokenExpiresAt
    }
    return res.accessToken
  }

  async function logout() {
    try {
      if (refreshToken.value) {
        await logoutApi(refreshToken.value)
      }
    } finally {
      resetToken()
    }
  }

  function resetToken() {
    token.value = undefined
    refreshToken.value = undefined
    tokenExpiresAt.value = undefined
    currentOrg.value = null
    removeToken()
  }

  return {
    token,
    refreshToken,
    tokenExpiresAt,
    currentOrg,
    prepareInternalLogin,
    completeInternalLogin,
    login,
    refresh,
    logout,
    resetToken
  }
})
