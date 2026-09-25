import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getToken, setToken, getRefreshToken, setRefreshToken, removeToken } from '@/utils/auth'
import { loginApi, logoutApi, type LoginParams } from '@/api/auth'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | undefined>(getToken())
  const refreshToken = ref<string | undefined>(getRefreshToken())

  async function login(params: LoginParams) {
    const res = await loginApi(params)
    token.value = res.accessToken
    setToken(res.accessToken)
    if (res.refreshToken) {
      refreshToken.value = res.refreshToken
      setRefreshToken(res.refreshToken)
    }
    return res
  }

  async function logout() {
    try {
      if (token.value) {
        await logoutApi()
      }
    } finally {
      token.value = undefined
      refreshToken.value = undefined
      removeToken()
    }
  }

  function resetToken() {
    token.value = undefined
    refreshToken.value = undefined
    removeToken()
  }

  return {
    token,
    refreshToken,
    login,
    logout,
    resetToken
  }
})
