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

export interface FollowUserDto {
  userId: string;
  account: string;
  name?: string | null;
  nickname?: string | null;
  avatar?: string | null;
  followedAt: string;
  /** 带登录态时服务端批量补齐，匿名访问是 null */
  isFollowing: boolean | null;
  isFollowedBy: boolean | null;
}

export interface FriendDto {
  userId: string;
  account: string;
  name?: string | null;
  nickname?: string | null;
  avatar?: string | null;
  isFriend: boolean;
  isFollowing: boolean;
  isFollowedBy: boolean;
  remark?: string | null;
  groupId?: string | null;
  createdAt: string;
}
