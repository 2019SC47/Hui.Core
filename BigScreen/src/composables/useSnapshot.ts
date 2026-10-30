import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { subscribeDashboard, type DashboardScreen } from '@/realtime/dashboardHub'
import {
  SNAPSHOT_REALTIME_MERGE_MS,
  SNAPSHOT_RETRY_DELAY_MS,
  isOlderSnapshot,
  nextRefreshDelayMs,
  staleRemainingMs,
} from '@/composables/snapshotPolicy'

export function useSnapshot<T extends { meta: { refreshAfterSec: number; staleAfterSec: number; dataAsOf: string } }>(loader: () => Promise<T>, screen?: DashboardScreen) {
  const data = shallowRef<T | null>(null)
  const loading = ref(true)
  const error = ref('')
  const stale = ref(false)
  let timer = 0
  let staleTimer = 0
  let realtimeTimer = 0
  let unsubscribeRealtime: (() => void) | null = null
  let refreshing: Promise<void> | null = null
  let refreshPending = false
  let disposed = false

  function updateStaleState(snapshot: T) {
    window.clearTimeout(staleTimer)
    const remaining = staleRemainingMs(snapshot.meta, Date.now())
    if (remaining <= 0) {
      stale.value = true
      return
    }
    stale.value = false
    staleTimer = window.setTimeout(() => { stale.value = true }, remaining)
  }

  function refresh() {
    if (refreshing) {
      refreshPending = true
      return refreshing
    }
    refreshPending = false
    refreshing = (async () => {
      try {
        const snapshot = await loader()
        if (disposed) return
        const current = data.value
        if (current && isOlderSnapshot(snapshot.meta, current.meta)) {
          // 迟到的旧快照不能覆盖已展示的新数据；仍按服务端节奏排下一次轮询
          error.value = ''
          updateStaleState(current)
          window.clearTimeout(timer)
          timer = window.setTimeout(refresh, nextRefreshDelayMs(snapshot.meta))
          return
        }
        data.value = snapshot
        error.value = ''
        updateStaleState(snapshot)
        window.clearTimeout(timer)
        timer = window.setTimeout(refresh, nextRefreshDelayMs(snapshot.meta))
      } catch (cause) {
        if (disposed) return
        error.value = cause instanceof Error ? cause.message : '数据刷新失败'
        stale.value = !!data.value
        window.clearTimeout(timer)
        timer = window.setTimeout(refresh, SNAPSHOT_RETRY_DELAY_MS)
      } finally {
        if (!disposed) loading.value = false
      }
    })().finally(() => {
      refreshing = null
      if (!disposed && refreshPending) {
        refreshPending = false
        window.clearTimeout(timer)
        void refresh()
      }
    })
    return refreshing
  }

  onMounted(() => {
    disposed = false
    void refresh()
    if (screen) {
      unsubscribeRealtime = subscribeDashboard(screen, () => {
        window.clearTimeout(realtimeTimer)
        realtimeTimer = window.setTimeout(() => { void refresh() }, SNAPSHOT_REALTIME_MERGE_MS)
      })
    }
  })
  onBeforeUnmount(() => {
    disposed = true
    refreshPending = false
    window.clearTimeout(timer)
    window.clearTimeout(staleTimer)
    window.clearTimeout(realtimeTimer)
    unsubscribeRealtime?.()
  })
  return { data, loading, error, stale, refresh }
}
