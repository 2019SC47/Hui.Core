import { useUserStore } from '@/stores/user'
import { useWorkspaceStore } from '@/stores/workspace'

export interface HomeMenuItemRef {
  code: string
  name: string
  path: string
}

export interface HomeVisitRecord extends HomeMenuItemRef {
  visitedAt: number
}

const RECENT_PREFIX = 'pems.home.recent'
const COMMON_PREFIX = 'pems.home.common'
const RECENT_MAX = 10

function scopeKey(prefix: string): string {
  const userStore = useUserStore()
  const workspaceStore = useWorkspaceStore()
  const userId = userStore.userInfo?.userId || 'anon'
  return `${prefix}.${workspaceStore.currentCode}.${userId}`
}

function readList<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeList(key: string, list: unknown[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(list))
  } catch {
    // 存储不可用时静默放弃，首页面板退化为空态
  }
}

/** 记录一次页面访问；同一页面只保留最新一条，最多 RECENT_MAX 条 */
export function recordRecentVisit(item: HomeMenuItemRef): void {
  if (!item.code || !item.path) return
  const key = scopeKey(RECENT_PREFIX)
  const list = readList<HomeVisitRecord>(key).filter(entry => entry.path !== item.path)
  list.unshift({ ...item, visitedAt: Date.now() })
  writeList(key, list.slice(0, RECENT_MAX))
}

export function readRecentVisits(): HomeVisitRecord[] {
  return readList<HomeVisitRecord>(scopeKey(RECENT_PREFIX))
}

/** 常用功能为用户手工挑选的菜单（按挑选顺序展示），v1 暂存本地 */
export function readCommonMenus(): HomeMenuItemRef[] {
  return readList<HomeMenuItemRef>(scopeKey(COMMON_PREFIX))
}

export function saveCommonMenus(items: HomeMenuItemRef[]): void {
  writeList(scopeKey(COMMON_PREFIX), items)
}
