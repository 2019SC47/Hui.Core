import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { BusinessSystem } from '@/types/api'
import { SYSTEM_CODE, getMyBusinessSystemsApi } from '@/api/auth'
import { storage } from '@/utils/storage'

const CURRENT_KEY = 'workspace_current_business_system'

/**
 * 业务系统工作区。
 *
 * systemCode 与 businessSystemCode 是正交的两个维度：前者固定为 AdminWeb 的技术栈标识
 * admin，后者是 platform / community / mall 等业务系统。菜单、权限、路由都按业务系统隔离，
 * 因此当前业务系统是 Sidebar / Router / Breadcrumb 的公共前置条件。
 */
export const useWorkspaceStore = defineStore('workspace', () => {
  const businessSystems = ref<BusinessSystem[]>([])
  const currentCode = ref<string>('')
  const loaded = ref<boolean>(false)

  const current = computed(
    () => businessSystems.value.find(item => item.code === currentCode.value) || null
  )

  /** 只刷新当前账号可进入的平台清单，不主动改变当前平台。 */
  async function refreshBusinessSystems(): Promise<BusinessSystem[]> {
    const list = await getMyBusinessSystemsApi(SYSTEM_CODE)
    businessSystems.value = list
    loaded.value = true
    return list
  }

  /** 当前用户在该客户端技术栈下可进入的业务系统列表；无任何可进入业务系统时返回空数组 */
  async function loadBusinessSystems(): Promise<BusinessSystem[]> {
    const list = await refreshBusinessSystems()

    // 校验本地记忆的业务系统仍在授权范围内，否则回落首个
    const remembered = storage.get<string>(CURRENT_KEY)
    if (remembered && list.some(item => item.code === remembered)) {
      currentCode.value = remembered
    } else if (list.length > 0) {
      currentCode.value = list[0].code
      storage.set(CURRENT_KEY, currentCode.value)
    } else {
      currentCode.value = ''
    }

    return list
  }

  /** 确保业务系统已加载并返回当前业务系统标识；无可进入业务系统时返回空字符串 */
  async function ensureCurrent(): Promise<string> {
    if (!loaded.value) {
      await loadBusinessSystems()
    }
    return currentCode.value
  }

  function setCurrent(code: string) {
    currentCode.value = code
    storage.set(CURRENT_KEY, code)
  }

  function reset() {
    businessSystems.value = []
    currentCode.value = ''
    loaded.value = false
  }

  return {
    businessSystems,
    currentCode,
    loaded,
    current,
    loadBusinessSystems,
    refreshBusinessSystems,
    ensureCurrent,
    setCurrent,
    reset
  }
})
