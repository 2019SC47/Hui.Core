import { ref, type Ref } from 'vue';

/** 游标一页：nextCursor 为空即到底，与服务端 keyset 游标的约定一致 */
export interface CursorPage<T> {
  items: T[];
  nextCursor?: string | null;
}

/**
 * 游标列表三态，与 usePagedList 同形（loading / finished / error 直接绑 van-list）。
 * 与分页版的区别：页序由服务端游标决定，客户端不保存页码，reload 从空游标重来。
 */
export function useCursorList<T>(
  loader: (cursor: string | null, pageSize: number) => Promise<CursorPage<T>>,
  pageSize = 20,
) {
  const items = ref<T[]>([]) as Ref<T[]>;
  const loading = ref(false);
  const refreshing = ref(false);
  const finished = ref(false);
  const error = ref(false);
  const loaded = ref(false);
  let cursor: string | null = null;
  // van-list 先通过 v-model 把 loading 置 true 再 emit load，重入判断不能用 loading
  let busy = false;

  async function load() {
    if (busy || finished.value) {
      return;
    }
    busy = true;
    loading.value = true;
    error.value = false;
    try {
      const page = await loader(cursor, pageSize);
      items.value.push(...page.items);
      cursor = page.nextCursor || null;
      // 空页也视为到底：服务端在扫描上限处不会返回空页，真出现空页时停住比空转安全
      finished.value = !cursor || page.items.length === 0;
    } catch {
      // 与分页版一致：失败只置 error，让 van-list 的"点击重试"能重新 check
      error.value = true;
    } finally {
      loading.value = false;
      busy = false;
      loaded.value = true;
      refreshing.value = false;
    }
  }

  async function reload() {
    cursor = null;
    items.value = [];
    finished.value = false;
    error.value = false;
    await load();
  }

  async function refresh() {
    refreshing.value = true;
    await reload();
  }

  return { items, loading, refreshing, finished, error, loaded, load, reload, refresh };
}
