/** 与 Core/modules/Space 用户端 DTO 一一对应（docs/Space接口对接.md） */

import type { MentionDto, MentionInput } from '@/types/mention';

export interface SpacePostQueryInput {
  pageIndex?: number;
  pageSize?: number;
  userId?: string;
}

export interface SpacePostDto {
  id: string;
  userId: string;
  content: string;
  /** 0=公开 1=仅自己 2=好友可见 */
  visibility: number;
  commentCount: number;
  likeCount: number;
  createdAt: string;
  updatedAt: string | null;
  images: string[];
  mentions: MentionDto[];
}

export interface SpacePostDetailDto extends SpacePostDto {
  liked: boolean;
}

export interface SaveSpacePostInput {
  id?: string | null;
  content: string;
  visibility: number;
  images: string[];
  mentions?: MentionInput[];
}

export interface SpaceCommentDto {
  id: string;
  postId: string;
  userId: string;
  parentId: string | null;
  replyUserId: string | null;
  content: string;
  createdAt: string;
  mentions: MentionDto[];
}

export interface AddSpaceCommentInput {
  parentId?: string | null;
  replyUserId?: string | null;
  content: string;
  mentions?: MentionInput[];
}
