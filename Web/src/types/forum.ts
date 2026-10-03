/** 与 Core/modules/Forum 用户端 DTO 一一对应（docs/Forum接口对接.md） */

import type { MentionDto, MentionInput } from '@/types/mention';

export interface ForumBoardDto {
  id: string;
  parentId: string | null;
  code: string;
  name: string;
  description: string | null;
  icon: string | null;
  sort: number;
}

/** 多级社区分类树（GET /api/v1/forum/boards/tree） */
export interface ForumBoardTreeDto extends ForumBoardDto {
  children: ForumBoardTreeDto[];
}

export interface ForumTopicQueryInput {
  pageIndex?: number;
  pageSize?: number;
  boardId?: string;
  authorId?: string;
  keyword?: string;
}

export interface ForumTopicDto {
  id: string;
  boardId: string;
  authorId: string;
  title: string;
  /** 1=已发布 2=隐藏 3=已关闭 */
  status: number;
  isTop: boolean;
  viewCount: number;
  replyCount: number;
  likeCount: number;
  favoriteCount: number;
  lastReplyAt: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface ForumTopicDetailDto extends ForumTopicDto {
  content: string;
  liked: boolean;
  favorited: boolean;
}

export interface SaveForumTopicInput {
  id?: string | null;
  boardId: string;
  title: string;
  content: string;
}

export interface ForumReplyDto {
  id: string;
  topicId: string;
  userId: string;
  parentId: string | null;
  replyUserId: string | null;
  content: string;
  createdAt: string;
  updatedAt: string | null;
  mentions: MentionDto[];
}

export interface AddForumReplyInput {
  parentId?: string | null;
  replyUserId?: string | null;
  content: string;
  mentions?: MentionInput[];
}
