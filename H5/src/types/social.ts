/** 与 Core/modules/Social 用户端 Controller（/api/v1/social）对应，第一阶段只用关注关系 */

export interface FollowStatsDto {
  userId: string;
  followingCount: number;
  followerCount: number;
}
