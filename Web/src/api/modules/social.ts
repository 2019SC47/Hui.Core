import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type { BlockedUserDto, FollowStateDto, FollowStatsDto, FollowUserDto } from '@/types/social';

/** 对齐 Core/modules/Social 用户端 Controller（/api/v1/social），除关注列表与统计外均需登录 */

export async function getFollowStats(userId: string): Promise<FollowStatsDto> {
  return await http.get<FollowStatsDto, FollowStatsDto>(`/v1/social/users/${userId}/follow-stats`);
}

export async function getFollowState(userId: string): Promise<FollowStateDto> {
  return await http.get<FollowStateDto, FollowStateDto>(`/v1/social/users/${userId}/follow-state`);
}

/** 排序 follow.CreatedAt DESC + follow.Id DESC（agents交流/20260925-200500） */
export async function getFollowing(
  userId: string,
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<FollowUserDto>> {
  return await http.get<PageResult<FollowUserDto>, PageResult<FollowUserDto>>(
    `/v1/social/users/${userId}/following`,
    { params: { pageIndex, pageSize } },
  );
}

export async function getFollowers(
  userId: string,
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<FollowUserDto>> {
  return await http.get<PageResult<FollowUserDto>, PageResult<FollowUserDto>>(
    `/v1/social/users/${userId}/followers`,
    { params: { pageIndex, pageSize } },
  );
}

export async function follow(userId: string): Promise<void> {
  await http.post<void, void>(`/v1/social/following/${userId}`);
}

export async function unfollow(userId: string): Promise<void> {
  await http.delete<void, void>(`/v1/social/following/${userId}`);
}

export async function getBlocks(): Promise<BlockedUserDto[]> {
  return await http.get<BlockedUserDto[], BlockedUserDto[]>('/v1/social/blocks');
}

export async function block(userId: string): Promise<void> {
  await http.post<void, void>(`/v1/social/blocks/${userId}`);
}

export async function unblock(userId: string): Promise<void> {
  await http.delete<void, void>(`/v1/social/blocks/${userId}`);
}
