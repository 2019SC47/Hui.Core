import http from '@/api/http';

import type { HotSearchDto, SearchHistoryDto, SearchPage } from '@/types/search';

export async function search(
  keyword: string,
  contentType: string | undefined,
  pageIndex: number,
  pageSize: number,
): Promise<SearchPage> {
  return await http.get<SearchPage, SearchPage>('/v1/search', {
    params: { keyword, contentType, pageIndex, pageSize },
  });
}

export async function getHot(limit = 10): Promise<HotSearchDto[]> {
  return await http.get<HotSearchDto[], HotSearchDto[]>('/v1/search/hot', { params: { limit } });
}

export async function getSuggestions(keyword: string, limit = 10): Promise<string[]> {
  return await http.get<string[], string[]>('/v1/search/suggestions', { params: { keyword, limit } });
}

export async function getHistory(limit = 20): Promise<SearchHistoryDto[]> {
  return await http.get<SearchHistoryDto[], SearchHistoryDto[]>('/v1/search/history', { params: { limit } });
}

export async function clearHistory(): Promise<void> {
  await http.delete<void, void>('/v1/search/history');
}
