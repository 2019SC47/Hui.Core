import { ref, type Ref } from 'vue';

import type { PageResult } from '@/types/api';

/**
 * 面向 Vant 列表的分页三态：
 * - loading / finished / error 直接绑定 van-list；
 * - reload 用于筛选变化，refresh 用于下拉刷新。
 */
export function usePagedList<T>(
  loader: (pageIndex: number, pageSize: number) => Promise<PageResult<T>>,
  pageSize = 20,
) {
  const items = ref<T[]>([]) as Ref<T[]>;
  const loading = ref(false);
  const refreshing = ref(false);
  const finished = ref(false);
  const error = ref(false);
  const loaded = ref(false);
  const totalCount = ref(0);
  let pageIndex = 0;

  async function load() {
    if (loading.value || finished.value) {
      return;
    }
    loading.value = true;
    error.value = false;
    try {
      const result = await loader(pageIndex + 1, pageSize);
      items.value.push(...result.items);
      totalCount.value = result.totalCount;
      pageIndex = result.pageIndex;
      finished.value = result.items.length === 0 || items.value.length >= result.totalCount;
    } catch {
      error.value = true;
      finished.value = true;
    } finally {
      loading.value = false;
      loaded.value = true;
      refreshing.value = false;
    }
  }

  async function reload() {
    pageIndex = 0;
    items.value = [];
    finished.value = false;
    error.value = false;
    await load();
  }

  async function refresh() {
    refreshing.value = true;
    await reload();
  }

  return { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh };
}
