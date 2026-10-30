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
  // van-list 先通过 v-model 把 loading 置 true 再 emit load，用 loading 做重入判断会吃掉每一次翻页请求
  let busy = false;
  // 目录/筛选切换后，上一轮在途请求的响应不能再写进当前列表
  let ticket = 0;

  async function load() {
    if (busy || finished.value) {
      return;
    }
    const current = ticket;
    busy = true;
    loading.value = true;
    error.value = false;
    try {
      const result = await loader(pageIndex + 1, pageSize);
      if (current !== ticket) {
        return;
      }
      items.value.push(...result.items);
      totalCount.value = result.totalCount;
      pageIndex = result.pageIndex;
      finished.value = result.items.length === 0 || items.value.length >= result.totalCount;
    } catch {
      // 只置 error：van-list 的"加载失败，点击重试"依赖 error 复位后重新 check，finished 一起置 true 会让重试失效
      if (current === ticket) {
        error.value = true;
      }
    } finally {
      // 迟到响应连 loading / refreshing 也不能收尾，否则会把新一轮请求的加载态提前关掉
      if (current === ticket) {
        loading.value = false;
        busy = false;
        loaded.value = true;
        refreshing.value = false;
      }
    }
  }

  /**
   * keepDepth：发帖/评论后新条目在列表末尾，重载要补回已浏览的深度；原本已加载到底时直接追到新的末尾。
   * 用对象传参，避免模板里 @search / @change 把事件负载当成开关。
   */
  async function reload(options: { keepDepth?: boolean } = {}) {
    const keepDepth = options.keepDepth === true;
    const pages = keepDepth ? Math.max(1, Math.ceil(items.value.length / pageSize)) : 1;
    const toTail = keepDepth && finished.value;
    ticket += 1;
    const current = ticket;
    // 旧请求仍在途时也要立刻为新目录让路，结果由票号决定是否采用
    busy = false;
    pageIndex = 0;
    items.value = [];
    finished.value = false;
    error.value = false;
    await load();
    while (current === ticket && (pageIndex < pages || toTail) && !finished.value && !error.value) {
      await load();
    }
  }

  async function refresh() {
    refreshing.value = true;
    await reload();
  }

  /** 本地移除已加载条目：同步 totalCount，否则删一条就会永久锁死后续分页。 */
  function drop(predicate: (item: T) => boolean) {
    const kept = items.value.filter((item) => !predicate(item));
    const removed = items.value.length - kept.length;
    if (!removed) {
      return;
    }
    totalCount.value = Math.max(0, totalCount.value - removed);
    items.value = kept;
    finished.value = kept.length >= totalCount.value;
  }

  return { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh, drop };
}
