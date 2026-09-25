import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { CurrentUser } from '@/types/api'
import { getCurrentUserApi } from '@/api/auth'

export const useUserStore = defineStore('user', () => {
  const userInfo = ref<CurrentUser | null>(null)
  const roles = ref<string[]>([])
  const permissions = ref<string[]>([])

  async function getUserInfo() {
    const data = await getCurrentUserApi()
    userInfo.value = data
    roles.value = data.roles || []
    permissions.value = data.permissions || []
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

  function clearUserInfo() {
    userInfo.value = null
    roles.value = []
    permissions.value = []
  }

  function setPermissions(values: string[]) {
    permissions.value = values || []
  }

  return {
    userInfo,
    roles,
    permissions,
    getUserInfo,
    setPermissions,
    hasPermission,
    clearUserInfo
  }
})
