import type { PagedResult } from '@/types/api'

export interface HomeCountItem {
  value: number
  loading: boolean
  denied: boolean
}

export function newHomeCount(): HomeCountItem {
  return { value: 0, loading: true, denied: false }
}

/**
 * 首页待办/概览计数：复用列表端点 pageSize=1 读 totalCount，
 * 保证数量与目标列表口径一致；无权限或异常按"无查看权限"呈现，不在首页堆错误提示。
 */
export async function loadHomeCount(item: HomeCountItem, request: () => Promise<PagedResult<unknown>>): Promise<void> {
  item.loading = true
  item.denied = false
  try {
    const result = await request()
    item.value = result.totalCount
  } catch {
    item.denied = true
  } finally {
    item.loading = false
  }
}
