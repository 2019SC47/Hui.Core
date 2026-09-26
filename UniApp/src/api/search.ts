import { API_PATHS } from '@/config';
import { del, get } from '@/utils/request';
import type { PageResult } from '@/api/types';

export interface SearchItem {
  id: string;
  type: string;
  title: string;
  summary?: string;
  cover?: string;
  authorId?: string;
  author?: string;
  time: string;
}

export interface SearchHistoryItem {
  keyword: string;
  searchedAt: string;
}

export interface HotSearchItem {
  keyword: string;
  count: number;
}

export function search(keyword: string, contentType?: string): Promise<PageResult<SearchItem>> {
  return get<PageResult<SearchItem>>(API_PATHS.search.root, {
    keyword,
    contentType,
    pageIndex: 1,
    pageSize: 30,
  });
}

export function getHot(limit = 10): Promise<HotSearchItem[]> {
  return get<HotSearchItem[]>(API_PATHS.search.hot, { limit });
}

export function getSuggestions(keyword: string, limit = 8): Promise<string[]> {
  return get<string[]>(API_PATHS.search.suggestions, { keyword, limit });
}

export function getHistory(limit = 20): Promise<SearchHistoryItem[]> {
  return get<SearchHistoryItem[]>(API_PATHS.search.history, { limit });
}

export function clearHistory(): Promise<void> {
  return del<void>(API_PATHS.search.history);
}
