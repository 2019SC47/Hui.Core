import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { subscribeDashboard, type DashboardScreen } from '@/realtime/dashboardHub'

export function useSnapshot<T extends { meta: { refreshAfterSec: number; staleAfterSec: number; dataAsOf: string } }>(loader: () => Promise<T>, screen?: DashboardScreen) {
  const data = shallowRef<T | null>(null)
  const loading = ref(true)
  const error = ref('')
  const stale = ref(false)
  let timer = 0
  let staleTimer = 0
  let unsubscribeRealtime: (() => void) | null = null
  let refreshing: Promise<void> | null = null

  function updateStaleState(snapshot: T) {
    window.clearTimeout(staleTimer)
    const dataTime = new Date(snapshot.meta.dataAsOf).getTime()
    const staleAfterMs = Math.max(snapshot.meta.staleAfterSec, snapshot.meta.refreshAfterSec) * 1000
    const remaining = staleAfterMs - (Date.now() - dataTime)
    if (!Number.isFinite(dataTime) || remaining <= 0) {
      stale.value = true
      return
    }
    stale.value = false
    staleTimer = window.setTimeout(() => { stale.value = true }, remaining)
  }

  function refresh() {
    if (refreshing) return refreshing
    refreshing = (async () => {
      try {
        const snapshot = await loader()
        data.value = snapshot
        error.value = ''
        updateStaleState(snapshot)
        window.clearTimeout(timer)
        timer = window.setTimeout(refresh, Math.max(snapshot.meta.refreshAfterSec, 10) * 1000)
      } catch (cause) {
        error.value = cause instanceof Error ? cause.message : '数据刷新失败'
        stale.value = !!data.value
        window.clearTimeout(timer)
        timer = window.setTimeout(refresh, 15000)
      } finally {
        loading.value = false
      }
    })().finally(() => { refreshing = null })
    return refreshing
  }

  onMounted(() => {
    void refresh()
    if (screen) unsubscribeRealtime = subscribeDashboard(screen, () => { void refresh() })
  })
  onBeforeUnmount(() => {
    window.clearTimeout(timer)
    window.clearTimeout(staleTimer)
    unsubscribeRealtime?.()
  })
  return { data, loading, error, stale, refresh }
}
