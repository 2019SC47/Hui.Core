import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type { SearchHistoryDto, SearchItemDto, SearchQuery } from '@/types/search';

/**
 * 对齐 Core/modules/Search 用户端 Controller（/api/v1/search）
 */

export async function search(input: SearchQuery): Promise<PageResult<SearchItemDto>> {
  return await http.get<PageResult<SearchItemDto>, PageResult<SearchItemDto>>('/v1/search', {
    params: input,
  });
}

export async function getSearchHistory(limit = 20): Promise<SearchHistoryDto[]> {
  return await http.get<SearchHistoryDto[], SearchHistoryDto[]>('/v1/search/history', {
    params: { limit },
  });
}

export async function clearSearchHistory(): Promise<void> {
  await http.delete<void, void>('/v1/search/history');
}
