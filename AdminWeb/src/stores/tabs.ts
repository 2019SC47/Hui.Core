import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'

export interface TabItem {
  title: string
  path: string
  name?: string
  affix?: boolean
  keepAlive?: boolean
}

export const useTabsStore = defineStore('tabs', () => {
  const currentCode = ref('')
  const homePath = ref('')
  const workspaces = ref<Record<string, TabItem[]>>({})
  const visitedTabs = computed(() => workspaces.value[currentCode.value] || [])
  const cachedViews = computed(() => visitedTabs.value.filter(tab => tab.keepAlive && tab.name).map(tab => tab.name!))

  function setWorkspace(code: string, home: { path: string; title: string }, validPaths: string[]) {
    const valid = new Set(validPaths)
    const saved = (workspaces.value[code] || []).filter(tab => tab.path === home.path || valid.has(tab.path.split('?')[0]))
    const homeTab: TabItem = { title: home.title, path: home.path, affix: true, keepAlive: true }
    workspaces.value[code] = [homeTab, ...saved.filter(tab => tab.path !== home.path)]
    currentCode.value = code
    homePath.value = home.path
  }

  /** 切换业务系统时清掉旧工作区，只保留新平台首页。 */
  function resetWorkspace(code: string, home: { path: string; title: string }) {
    const homeTab: TabItem = { title: home.title, path: home.path, affix: true, keepAlive: true }
    workspaces.value = { [code]: [homeTab] }
    currentCode.value = code
    homePath.value = home.path
  }

  function addTab(route: RouteLocationNormalized) {
    if (!currentCode.value || !route.meta?.title || route.meta?.hidden || route.path === '/') return
    const path = route.fullPath || route.path
    const tabs = workspaces.value[currentCode.value]
    if (!tabs) return
    const existing = tabs.find(tab => tab.path === path)
    if (existing) {
      existing.name = route.name ? String(route.name) : undefined
      return
    }
    tabs.push({
      title: route.meta.title,
      path,
      name: route.name ? String(route.name) : undefined,
      keepAlive: route.meta.keepAlive !== false
    })
  }

  function removeTab(path: string) {
    const tabs = workspaces.value[currentCode.value]
    const index = tabs?.findIndex(tab => tab.path === path) ?? -1
    if (index > -1 && !tabs[index].affix) tabs.splice(index, 1)
  }

  function closeOtherTabs(path: string) {
    const tabs = workspaces.value[currentCode.value] || []
    workspaces.value[currentCode.value] = tabs.filter(tab => tab.affix || tab.path === path)
  }

  function closeAllTabs() {
    const tabs = workspaces.value[currentCode.value] || []
    workspaces.value[currentCode.value] = tabs.filter(tab => tab.affix)
  }

  function reset() {
    currentCode.value = ''
    homePath.value = ''
    workspaces.value = {}
  }

  return {
    currentCode, homePath, visitedTabs, cachedViews,
    setWorkspace, resetWorkspace, addTab, removeTab, closeOtherTabs, closeAllTabs, reset
  }
})
