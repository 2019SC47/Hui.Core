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

/** 好友请求状态：0 待处理 / 1 已同意 / 2 已拒绝 */
export interface SocialUserDto {
  userId: string;
  account: string;
  name?: string | null;
  nickname?: string | null;
  avatar?: string | null;
  isFriend: boolean;
  isFollowing: boolean;
  isFollowedBy: boolean;
}

export interface SocialUserQueryInput {
  pageIndex: number;
  pageSize: number;
  keyword?: string;
}

export interface FriendDto extends SocialUserDto {
  remark?: string | null;
  groupId?: string | null;
  createdAt: string;
}

export interface FriendRequestDto {
  id: string;
  userId: string;
  account: string;
  name?: string | null;
  nickname?: string | null;
  avatar?: string | null;
  message?: string | null;
  status: number;
  createdAt: string;
  handledAt?: string | null;
}

export interface SendFriendRequestInput {
  toUserId: string;
  message?: string;
}

export interface ContactGroupDto {
  id: string;
  name: string;
  sort: number;
}

export interface SaveContactGroupInput {
  id?: string;
  name: string;
  sort: number;
}

/** PUT /v1/social/friends/{friendId}，未传字段即清空 */
export interface UpdateFriendInput {
  remark?: string | null;
  groupId?: string | null;
}

export interface BlockedUserDto {
  userId: string;
  account: string;
  nickname?: string | null;
  avatar?: string | null;
  createdAt: string;
}
