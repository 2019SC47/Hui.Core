import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'

export interface TabItem {
  title: string
  path: string
  name?: string
  affix?: boolean
  keepAlive?: boolean
}

export const useTabsStore = defineStore('tabs', () => {
  const visitedTabs = ref<TabItem[]>([
    {
      title: '仪表盘',
      path: '/dashboard',
      name: 'Dashboard',
      affix: true,
      keepAlive: true
    }
  ])

  const cachedViews = ref<string[]>(['Dashboard'])

  function addTab(route: RouteLocationNormalized) {
    if (!route.meta?.title || route.meta?.hidden) return

    const path = route.fullPath || route.path
    const exists = visitedTabs.value.some(tab => tab.path === path)

    if (!exists) {
      visitedTabs.value.push({
        title: (route.meta.title as string) || '新标签',
        path,
        name: route.name ? String(route.name) : undefined,
        affix: !!route.meta.affix,
        keepAlive: route.meta.keepAlive !== false
      })
    }

    if (route.name && route.meta.keepAlive !== false) {
      const name = String(route.name)
      if (!cachedViews.value.includes(name)) {
        cachedViews.value.push(name)
      }
    }
  }

  function removeTab(path: string) {
    const index = visitedTabs.value.findIndex(tab => tab.path === path)
    if (index === -1) return

    const tab = visitedTabs.value[index]
    if (tab.affix) return

    visitedTabs.value.splice(index, 1)

    if (tab.name) {
      const cacheIdx = cachedViews.value.indexOf(tab.name)
      if (cacheIdx > -1) {
        cachedViews.value.splice(cacheIdx, 1)
      }
    }
  }

  function closeOtherTabs(path: string) {
    visitedTabs.value = visitedTabs.value.filter(tab => tab.affix || tab.path === path)
    const currentTab = visitedTabs.value.find(tab => tab.path === path)
    cachedViews.value = visitedTabs.value
      .filter(t => t.name)
      .map(t => t.name!)
    if (currentTab?.name && !cachedViews.value.includes(currentTab.name)) {
      cachedViews.value.push(currentTab.name)
    }
  }

  function closeAllTabs() {
    visitedTabs.value = visitedTabs.value.filter(tab => tab.affix)
    cachedViews.value = visitedTabs.value
      .filter(t => t.name)
      .map(t => t.name!)
  }

  return {
    visitedTabs,
    cachedViews,
    addTab,
    removeTab,
    closeOtherTabs,
    closeAllTabs
  }
})
