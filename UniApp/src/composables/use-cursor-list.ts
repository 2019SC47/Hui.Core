import { ref, type Ref } from 'vue';
import type { ListState } from '@/composables/use-paged-list';

/** 游标流的返回形状：条目 + 下一页游标，游标为空即到底。 */
export interface CursorFeed<T> {
  items: T[];
  nextCursor?: string | null;
}

/**
 * 游标分页列表（推荐流、话题列表这类没有 totalCount 的接口）。
 * 结束与否只看服务端 `nextCursor` 是否为空，客户端不解析游标内容。
 */
export function useCursorList<T>(fetcher: (cursor?: string) => Promise<CursorFeed<T>>) {
  const items = ref<T[]>([]) as Ref<T[]>;
  const state = ref<ListState>('loading');
  const loadingMore = ref(false);
  const finished = ref(false);
  const errorText = ref('加载失败');
  const cursor = ref<string | undefined>();

  async function load(reset: boolean): Promise<void> {
    if (!reset && (finished.value || loadingMore.value)) {
      return;
    }

    if (reset) {
      cursor.value = undefined;
      finished.value = false;
      state.value = 'loading';
    } else {
      loadingMore.value = true;
    }

    try {
      const feed = await fetcher(cursor.value);

      items.value = reset ? feed.items : [...items.value, ...feed.items];
      cursor.value = feed.nextCursor ?? undefined;
      finished.value = !feed.nextCursor;
      state.value = items.value.length ? 'ready' : 'empty';
    } catch (error) {
      if (reset) {
        errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
        state.value = 'error';
      }
      throw error;
    } finally {
      loadingMore.value = false;
    }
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

  /** 「不感兴趣」之后本地去掉一行，行数少于阈值时页面仍停在当前游标。 */
  function replaceItems(next: T[]): void {
    items.value = next;
    state.value = next.length ? 'ready' : 'empty';
  }

  return { items, state, loadingMore, finished, errorText, load, loadMore, replaceItems };
}
