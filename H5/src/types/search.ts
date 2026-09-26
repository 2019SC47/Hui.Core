import type { PageResult } from '@/types/api';

export interface SearchItemDto {
  id: string;
  type: string;
  title: string;
  summary?: string;
  cover?: string;
  authorId?: string;
  author?: string;
  time: string;
}

export interface SearchHistoryDto {
  keyword: string;
  searchedAt: string;
}

export interface HotSearchDto {
  keyword: string;
  count: number;
}

export type SearchPage = PageResult<SearchItemDto>;
