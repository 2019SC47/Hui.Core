import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type { FollowStateDto, FollowStatsDto, FollowUserDto, FriendDto } from '@/types/social';

/** 对齐 Core/modules/Social 用户端 Controller；好友、分组、黑名单属第三阶段不接入 */

export async function getFollowStats(userId: string): Promise<FollowStatsDto> {
  return await http.get<FollowStatsDto, FollowStatsDto>(
    `/v1/social/users/${userId}/follow-stats`,
  );
}

/** 需登录，调用方必须先确认登录态，避免匿名浏览被 401 刷新流程打断 */
export async function getFollowState(userId: string): Promise<FollowStateDto> {
  return await http.get<FollowStateDto, FollowStateDto>(
    `/v1/social/users/${userId}/follow-state`,
  );
}

/** Core 不提供单个 Toggle，关注状态需重新读取 SocialUserDto.isFollowing */
export async function follow(userId: string): Promise<void> {
  await http.post<void, void>(`/v1/social/following/${userId}`);
}

export async function unfollow(userId: string): Promise<void> {
  await http.delete<void, void>(`/v1/social/following/${userId}`);
}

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

export async function getFriends(): Promise<FriendDto[]> {
  return await http.get<FriendDto[], FriendDto[]>('/v1/social/friends');
}
