import { defineStore } from 'pinia'
import { ref } from 'vue'
import { storage } from '@/utils/storage'
import { applyDarkMode, applyThemeColor, applyCompactMode } from '@/utils/theme'

export const useAppStore = defineStore('app', () => {
  const sidebarCollapsed = ref<boolean>(storage.get<boolean>('sidebar_collapsed', false) ?? false)
  const isDark = ref<boolean>(storage.get<boolean>('theme_dark', false) ?? false)
  const primaryColor = ref<string>(storage.get<string>('theme_primary_color', '#409eff') ?? '#409eff')
  const compactMode = ref<boolean>(storage.get<boolean>('theme_compact', false) ?? false)

  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value
    storage.set('sidebar_collapsed', sidebarCollapsed.value)
  }

  function setSidebarCollapsed(collapsed: boolean) {
    sidebarCollapsed.value = collapsed
    storage.set('sidebar_collapsed', collapsed)
  }

  function toggleDarkMode() {
    setDarkMode(!isDark.value)
  }

  function setDarkMode(dark: boolean) {
    isDark.value = dark
    storage.set('theme_dark', dark)
    applyDarkMode(dark)
    applyThemeColor(primaryColor.value, dark)
  }

  function setPrimaryColor(color: string) {
    primaryColor.value = color
    storage.set('theme_primary_color', color)
    applyThemeColor(color, isDark.value)
  }

  function toggleCompactMode() {
    setCompactMode(!compactMode.value)
  }

  function setCompactMode(compact: boolean) {
    compactMode.value = compact
    storage.set('theme_compact', compact)
    applyCompactMode(compact)
  }

  function initTheme() {
    applyDarkMode(isDark.value)
    applyThemeColor(primaryColor.value, isDark.value)
    applyCompactMode(compactMode.value)
  }

  return {
    sidebarCollapsed,
    isDark,
    primaryColor,
    compactMode,
    toggleSidebar,
    setSidebarCollapsed,
    toggleDarkMode,
    setDarkMode,
    setPrimaryColor,
    toggleCompactMode,
    setCompactMode,
    initTheme
  }
})
