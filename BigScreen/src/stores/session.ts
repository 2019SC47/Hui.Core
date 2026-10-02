import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getMe, getMyOrgs, getMyPermissions, switchOrg, type AuthMe, type LoginOrg } from '@/api/auth'
import { clearTokens, hasAccessToken, setTokens } from '@/api/http'
import { canUseScreen, screenRegistry } from '@/app/screenRegistry'
import { stopDashboardHub } from '@/realtime/dashboardHub'

export const useSessionStore = defineStore('session', () => {
  const me = ref<AuthMe | null>(null)
  const permissions = ref<string[]>([])
  const organizations = ref<LoginOrg[]>([])
  const initialized = ref(false)

  const availableScreens = computed(() => screenRegistry.filter(item => canUseScreen(permissions.value, item.permission)))
  const currentOrg = computed(() => organizations.value.find(item => item.orgId === me.value?.orgId))

  async function initialize() {
    if (!hasAccessToken()) return false
    const [identity, permissionCodes, orgs] = await Promise.all([getMe(), getMyPermissions(), getMyOrgs()])
    me.value = identity
    permissions.value = permissionCodes
    organizations.value = orgs
    initialized.value = true
    return true
  }

  async function changeOrganization(orgId: string) {
    await stopDashboardHub()
    const token = await switchOrg(orgId)
    setTokens(token.accessToken, token.refreshToken)
    await initialize()
  }

  function logout() {
    void stopDashboardHub()
    clearTokens()
    me.value = null
    permissions.value = []
    organizations.value = []
    initialized.value = false
  }

  return { me, permissions, organizations, initialized, availableScreens, currentOrg, initialize, changeOrganization, logout }
})
