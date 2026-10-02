import { onBeforeUnmount, onMounted, ref } from 'vue'

export function useSnapshot<T extends { meta: { refreshAfterSec: number; dataAsOf: string } }>(loader: () => Promise<T>) {
  const data = ref<T | null>(null)
  const loading = ref(true)
  const error = ref('')
  const stale = ref(false)
  let timer = 0

  async function refresh() {
    try {
      const snapshot = await loader()
      data.value = snapshot
      error.value = ''
      stale.value = false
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
  }

  onMounted(refresh)
  onBeforeUnmount(() => window.clearTimeout(timer))
  return { data, loading, error, stale, refresh }
}
