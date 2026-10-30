import { ref, type Ref } from 'vue';
import { PAGE_SIZE } from '@/config';
import type { PageResult } from '@/api/types';

export type ListState = 'loading' | 'ready' | 'empty' | 'error';

/**
 * 列表分页状态：首次加载、触底追加、下拉重置。
 * 只处理分页与三态，业务查询条件由调用方在 fetcher 里带上。
 */
export function usePagedList<T>(
  fetcher: (pageIndex: number, pageSize: number) => Promise<PageResult<T>>
) {
  const items = ref<T[]>([]) as Ref<T[]>;
  const state = ref<ListState>('loading');
  const loadingMore = ref(false);
  const finished = ref(false);
  const errorText = ref('加载失败');
  const pageIndex = ref(1);
  const totalCount = ref(0);
  /** 切筛选条件或切 Tab 后，先发出的请求可能后到，用票号丢弃旧页 */
  let ticket = 0;

  async function load(reset: boolean): Promise<void> {
    if (!reset && (finished.value || loadingMore.value)) {
      return;
    }

    const current = reset ? ++ticket : ticket;

    if (reset) {
      pageIndex.value = 1;
      finished.value = false;
      loadingMore.value = false;
      state.value = 'loading';
    } else {
      loadingMore.value = true;
    }

    try {
      const result = await fetcher(pageIndex.value, PAGE_SIZE);
      if (current !== ticket) {
        return;
      }

      items.value = reset ? result.items : [...items.value, ...result.items];
      totalCount.value = result.totalCount;
      finished.value = items.value.length >= result.totalCount || result.items.length === 0;
      state.value = items.value.length ? 'ready' : 'empty';
      pageIndex.value += 1;
    } catch (error) {
      if (current !== ticket) {
        return;
      }
      if (reset) {
        errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
        state.value = 'error';
      }
      throw error;
    } finally {
      if (current === ticket) {
        loadingMore.value = false;
      }
    }
  }

  /**
   * 失败已经写入错误态。下拉、返回刷新和重试按钮只需要这个结果，
   * 再把拒绝抛回去会变成未处理拒绝，或把紧挨着的成功操作报成失败。
   */
  function loadQuiet(reset: boolean): Promise<void> {
    return load(reset).catch(() => undefined);
  }

  function beginLoad(reset: boolean): void {
    void loadQuiet(reset);
  }

  /** 触底加载；失败只在底部提示，不覆盖已展示内容。 */
  async function loadMore(): Promise<void> {
    if (state.value !== 'ready' || finished.value) {
      return;
    }

    try {
      await load(false);
    } catch {
      /* 已由请求层提示 */
    }
  }

  function replaceItems(next: T[]): void {
    items.value = next;
    state.value = next.length ? 'ready' : 'empty';
  }

  return {
    items,
    state,
    loadingMore,
    finished,
    errorText,
    totalCount,
    pageIndex,
    load,
    loadQuiet,
    beginLoad,
    loadMore,
    replaceItems,
  };
}
