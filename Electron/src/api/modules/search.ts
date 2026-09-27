import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type { HotSearchDto, SearchHistoryDto, SearchItemDto, SearchQuery } from '@/types/search';

/** 对齐 Core/modules/Search 用户端 Controller（/api/v1/search） */

export async function search(input: SearchQuery): Promise<PageResult<SearchItemDto>> {
  return await http.get<PageResult<SearchItemDto>, PageResult<SearchItemDto>>('/v1/search', {
    params: input,
  });
}

export async function getHotKeywords(limit = 10): Promise<HotSearchDto[]> {
  return await http.get<HotSearchDto[], HotSearchDto[]>('/v1/search/hot', { params: { limit } });
}

export async function getSuggestions(keyword: string, limit = 10): Promise<string[]> {
  return await http.get<string[], string[]>('/v1/search/suggestions', {
    params: { keyword, limit },
  });
}

/** 搜索历史需要登录，匿名调用会 401 */
export async function getHistory(limit = 20): Promise<SearchHistoryDto[]> {
  return await http.get<SearchHistoryDto[], SearchHistoryDto[]>('/v1/search/history', {
    params: { limit },
  });
}

export async function clearHistory(): Promise<void> {
  await http.delete<void, void>('/v1/search/history');
}
