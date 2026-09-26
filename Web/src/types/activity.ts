import type { PageResult } from './api';

export interface UserContentActivityQuery {
  pageIndex?: number;
  pageSize?: number;
  contentType?: string;
}

export interface UserContentActivityCountDto {
  totalCount: number;
  byType: Record<string, number>;
}

export interface UserContentActivityDto {
  contentType: string;
  contentId: string;
  at: string;
  available: boolean;
  title: string | null;
  summary: string | null;
  cover: string | null;
  authorId: string | null;
  authorName: string | null;
  authorAvatar: string | null;
  publishedAt: string | null;
  progressSeconds: number | null;
  durationSeconds: number | null;
}

export interface FavoriteFolderDto {
  id: string;
  name: string;
  description: string | null;
  isPublic: boolean;
  count: number;
  cover: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface SaveFavoriteFolderInput {
  name: string;
  description?: string | null;
  isPublic: boolean;
}

export interface AddFavoriteFolderItemInput {
  contentType: string;
  contentId: string;
}

export interface UserReplyQuery {
  pageIndex?: number;
  pageSize?: number;
  contentType?: string;
}

export interface UserReplyDto {
  id: string;
  contentType: string;
  targetId: string;
  available: boolean;
  targetTitle: string | null;
  targetAuthorId: string | null;
  targetAuthorName: string | null;
  targetAuthorAvatar: string | null;
  content: string;
  likeCount: number;
  replyCount: number;
  createdAt: string;
}

export interface UserReplyCountDto {
  totalCount: number;
  byType: Record<string, number>;
}

export interface UserDraftQuery {
  pageIndex?: number;
  pageSize?: number;
  contentType?: string;
}

export interface UserDraftDto {
  contentType: string;
  contentId: string;
  title: string;
  summary: string | null;
  cover: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserDraftCountDto {
  totalCount: number;
  byType: Record<string, number>;
}

export interface RecommendItemDto {
  contentType: string;
  contentId: string;
  title: string | null;
  summary: string | null;
  cover: string | null;
  authorId: string | null;
  authorName: string | null;
  authorAvatar: string | null;
  publishedAt: string;
  reason: string;
}

export interface RecommendFeedDto {
  items: RecommendItemDto[];
  nextCursor: string | null;
}

export interface RecommendEventInput {
  contentType: string;
  contentId: string;
  eventType: string;
  value?: number | null;
}
