import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type { GameDetailDto, GameDto, GameQuery } from '@/types/game';

/** 对齐 Core/modules/Game 用户端 Controller（/api/v1/games），浏览匿名、关注需登录 */

export async function getGames(query: GameQuery): Promise<PageResult<GameDto>> {
  return await http.get<PageResult<GameDto>, PageResult<GameDto>>('/v1/games', { params: query });
}

export async function getGame(id: string): Promise<GameDetailDto> {
  return await http.get<GameDetailDto, GameDetailDto>(`/v1/games/${id}`);
}

export async function followGame(id: string): Promise<void> {
  await http.post<void, void>(`/v1/games/${id}/follow`);
}

export async function unfollowGame(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/games/${id}/follow`);
}

export async function getFollowingGames(): Promise<GameDto[]> {
  return await http.get<GameDto[], GameDto[]>('/v1/games/following');
}
