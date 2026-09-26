export interface SearchQuery {
  keyword: string;
  contentType?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface SearchItemDto {
  id: string;
  type: string;
  title: string;
  summary: string | null;
  cover: string | null;
  authorId: string | null;
  author: string | null;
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
