import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { AuthMe } from '@/types/api'
import { getAuthMeApi } from '@/api/auth'

export const useUserStore = defineStore('user', () => {
  const userInfo = ref<AuthMe | null>(null)
  const permissions = ref<string[]>([])

  /** 展示名：昵称优先，其次姓名，最后回落账号 */
  const displayName = computed(
    () => userInfo.value?.nickName || userInfo.value?.name || userInfo.value?.account || ''
  )

  async function getUserInfo() {
    const data = await getAuthMeApi()
    userInfo.value = data
    return data
  }

  function hasPermission(permission: string | string[]): boolean {
    if (!permissions.value || permissions.value.length === 0) {
      return false
    }
    // 包含超级通配符
    if (permissions.value.includes('*') || permissions.value.includes('*:*:*')) {
      return true
    }

    if (Array.isArray(permission)) {
      return permission.some(p => permissions.value.includes(p))
    }
    return permissions.value.includes(permission)
  }

  function setPermissions(values: string[]) {
    permissions.value = values || []
  }

  function clearUserInfo() {
    userInfo.value = null
    permissions.value = []
  }

  return {
    userInfo,
    permissions,
    displayName,
    getUserInfo,
    setPermissions,
    hasPermission,
    clearUserInfo
  }
})
