/** 与 Core/modules/Social 用户端 Controller（/api/v1/social）对应，第一阶段只用关注关系 */

export interface FollowStatsDto {
  userId: string;
  followingCount: number;
  followerCount: number;
}

/** GET /api/v1/social/users/{userId}/follow-state，需登录 */
export interface FollowStateDto {
  userId: string;
  isFollowing: boolean;
  isFollowedBy: boolean;
}
