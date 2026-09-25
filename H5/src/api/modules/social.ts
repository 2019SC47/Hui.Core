import http from '@/api/http';

import type { FollowStatsDto } from '@/types/social';

/** 对齐 Core/modules/Social 用户端 Controller；好友、分组、黑名单属第三阶段不接入 */

export async function getFollowStats(userId: string): Promise<FollowStatsDto> {
  return await http.get<FollowStatsDto, FollowStatsDto>(
    `/v1/social/users/${userId}/follow-stats`,
  );
}

/** Core 不提供单个 Toggle，关注状态需重新读取 SocialUserDto.isFollowing */
export async function follow(userId: string): Promise<void> {
  await http.post<void, void>(`/v1/social/following/${userId}`);
}

export async function unfollow(userId: string): Promise<void> {
  await http.delete<void, void>(`/v1/social/following/${userId}`);
}
