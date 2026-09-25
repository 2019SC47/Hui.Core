import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getToken, setToken, getRefreshToken, setRefreshToken, removeToken } from '@/utils/auth'
import { loginApi, logoutApi, refreshTokenApi } from '@/api/auth'
import type { LoginInput, TokenResult } from '@/types/api'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | undefined>(getToken())
  const refreshToken = ref<string | undefined>(getRefreshToken())
  const tokenExpiresAt = ref<string | undefined>()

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
      if (token.value) {
        await logoutApi()
      }
    } finally {
      resetToken()
    }
  }

  function resetToken() {
    token.value = undefined
    refreshToken.value = undefined
    tokenExpiresAt.value = undefined
    removeToken()
  }

  return {
    token,
    refreshToken,
    tokenExpiresAt,
    login,
    refresh,
    logout,
    resetToken
  }
})
