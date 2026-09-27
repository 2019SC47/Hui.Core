/** 对齐 Core/modules/Search 用户端 DTO（/api/v1/search） */

/** Core SearchContentTypes */
export const SEARCH_TYPES = [
  { key: 'blog', label: '博客' },
  { key: 'forum', label: '论坛' },
  { key: 'space', label: '动态' },
  { key: 'video', label: '视频' },
  { key: 'podcast', label: '播客' },
  { key: 'game', label: '游戏' },
  { key: 'mall', label: '商城' },
  { key: 'user', label: '用户' },
] as const;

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

export interface SearchQuery {
  pageIndex?: number;
  pageSize?: number;
  keyword: string;
  contentType?: string;
}

export interface SearchHistoryDto {
  keyword: string;
  searchedAt: string;
}

export interface HotSearchDto {
  keyword: string;
  count: number;
}
