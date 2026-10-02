import type { PageRequest } from '@/types/api';

/** 对齐 Core/modules/Game 用户端 DTO（/api/v1/games） */

export interface GameQuery extends PageRequest {
  keyword?: string;
  platform?: string;
}

export interface GameDto {
  id: string;
  name: string;
  nameEn: string | null;
  cover: string | null;
  banner: string | null;
  developer: string | null;
  publisher: string | null;
  /** DateOnly，格式 YYYY-MM-DD */
  releaseDate: string | null;
  score: number;
  followCount: number;
  followed: boolean;
}

export interface GamePlatformDto {
  platform: string;
  externalId: string;
  url: string | null;
}

export interface GameDetailDto extends GameDto {
  description: string | null;
  officialUrl: string | null;
  platforms: GamePlatformDto[];
  /** 关联社区：论坛板块 / 聊天会话（可能为空） */
  community: {
    forumBoardId: string | null;
    chatSessionId: string | null;
  } | null;
}
