/** 与 Core/modules/Blog 用户端 DTO 一一对应（docs/Blog接口对接.md） */

import type { MentionDto, MentionInput } from '@/types/mention';

export interface BlogTagDto {
  id: string;
  name: string;
}

export interface BlogPostQueryInput {
  pageIndex?: number;
  pageSize?: number;
  keyword?: string;
  tagId?: string;
  authorId?: string;
}

export interface BlogPostDto {
  id: string;
  authorId: string;
  title: string;
  summary: string | null;
  cover: string | null;
  /** 0=草稿 1=已发布 2=隐藏 */
  status: number;
  publishedAt: string | null;
  viewCount: number;
  commentCount: number;
  likeCount: number;
  favoriteCount: number;
  createdAt: string;
  updatedAt: string | null;
  tags: BlogTagDto[];
}

export interface BlogPostDetailDto extends BlogPostDto {
  content: string;
  liked: boolean;
  favorited: boolean;
}

export interface SaveBlogPostInput {
  id?: string | null;
  title: string;
  summary?: string | null;
  content: string;
  cover?: string | null;
  /** 0=草稿 1=发布 */
  status: number;
  tagIds: string[];
}

export interface BlogCommentDto {
  id: string;
  postId: string;
  userId: string;
  parentId: string | null;
  replyUserId: string | null;
  content: string;
  createdAt: string;
  mentions: MentionDto[];
}

export interface AddBlogCommentInput {
  parentId?: string | null;
  replyUserId?: string | null;
  content: string;
  mentions?: MentionInput[];
}
