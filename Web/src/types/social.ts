/** 对齐 Core/modules/Social 用户端 SocialDtos（Social GetUserId 取 Uid/sub） */
export interface FollowUserDto {
  userId: string;
  account: string;
  name?: string | null;
  nickname?: string | null;
  avatar?: string | null;
  followedAt: string;
}

export interface FollowStatsDto {
  userId: string;
  followingCount: number;
  followerCount: number;
}

export interface FollowStateDto {
  userId: string;
  isFollowing: boolean;
  isFollowedBy: boolean;
}

export interface BlockedUserDto {
  userId: string;
  account: string;
  nickname?: string | null;
  avatar?: string | null;
  createdAt: string;
}
