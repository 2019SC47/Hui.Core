/** 对齐 Core/modules/Video 用户端 DTO（/api/v1/videos，见 VideoDtos.cs） */

import type { MentionDto, MentionInput } from '@/types/mention';

export interface VideoCategoryDto {
  id: string;
  name: string;
  sort: number;
}

export interface VideoQuery {
  pageIndex?: number;
  pageSize?: number;
  categoryId?: string;
  authorId?: string;
  keyword?: string;
  sort?: string;
}

export interface VideoDto {
  id: string;
  title: string;
  cover: string | null;
  durationSeconds: number;
  authorId: string;
  authorName: string | null;
  authorAvatar: string | null;
  categoryId: string | null;
  publishedAt: string | null;
  playCount: number;
  danmakuCount: number;
  likeCount: number;
  favoriteCount: number;
  status: number;
}

export interface VideoDetailDto extends VideoDto {
  description: string | null;
  videoUrl: string;
  tags: string[];
  danmakuEnabled: boolean;
  liked: boolean;
  favorited: boolean;
  progressSeconds: number | null;
}

export interface ToggleVideoResultDto {
  active: boolean;
  count: number;
}

export interface VideoCommentQuery {
  pageIndex?: number;
  pageSize?: number;
}

export interface VideoCommentDto {
  id: string;
  videoId: string;
  userId: string;
  parentId: string | null;
  replyUserId: string | null;
  authorName: string | null;
  authorAvatar: string | null;
  replyUserName: string | null;
  content: string;
  likeCount: number;
  liked: boolean;
  isAuthor: boolean;
  isTop: boolean;
  createdAt: string;
  mentions: MentionDto[];
}

export interface AddVideoCommentInput {
  parentId?: string | null;
  content: string;
  mentions?: MentionInput[];
}

export interface SaveVideoProgressInput {
  seconds: number;
  durationSeconds: number;
}

export interface VideoDanmakuDto {
  id: string;
  videoId: string;
  userId: string;
  timeSec: number;
  content: string;
  color: string;
  mode: number;
  createdAt: string;
}

export interface AddVideoDanmakuInput {
  timeSec: number;
  content: string;
  color?: string;
  mode?: number;
}

export interface VideoMineQuery {
  pageIndex?: number;
  pageSize?: number;
  status?: number;
  keyword?: string;
}

export interface SaveVideoInput {
  id?: string;
  title: string;
  cover?: string | null;
  description?: string | null;
  videoUrl: string;
  durationSeconds: number;
  categoryId?: string | null;
  tags?: string[];
  status?: number;
  danmakuEnabled?: boolean;
}

export interface SetVideoCommentTopInput {
  isTop: boolean;
}
