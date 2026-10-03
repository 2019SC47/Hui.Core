/** 与 Core/modules/Social 用户端 Controller（/api/v1/social）对应 */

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

/** GET /api/v1/social/users 的搜索行，关系标记由服务端内联，客户端不推断 */
export interface SocialUserDto {
  userId: string;
  account: string;
  name?: string | null;
  nickname?: string | null;
  avatar?: string | null;
  isFriend: boolean;
  /** 我发出的、仍待对方处理的申请 */
  hasPendingRequestFromMe: boolean;
  /** 对方发给我、仍待我处理的申请 */
  hasPendingRequestToMe: boolean;
  isFollowing: boolean;
  isFollowedBy: boolean;
}

/** GET /api/v1/social/friends/{userId}/state，需登录 */
export interface FriendStateDto {
  userId: string;
  isFriend: boolean;
  /** 待处理申请的 id，用于直接撤回；没有申请为 null */
  pendingRequestId: string | null;
  hasPendingRequestFromMe: boolean;
  hasPendingRequestToMe: boolean;
}

/**
 * 好友申请：received 时 userId 是对方法向申请人，sent 时是接收人。
 * 列表包含已处理记录，status 见 utils/social 的 FRIEND_REQUEST_STATUS。
 */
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

/** friendCount 由服务端内联，客户端不再拉全量好友做统计 */
export interface ContactGroupDto {
  id: string;
  name: string;
  sort: number;
  friendCount: number;
}

export interface ContactGroupSummaryDto {
  ungroupedCount: number;
  groups: ContactGroupDto[];
}

/** 黑名单行没有 name 字段，Core 的 BlockedUserDto 只下发昵称与账号 */
export interface BlockedUserDto {
  userId: string;
  account: string;
  nickname?: string | null;
  avatar?: string | null;
  createdAt: string;
}
