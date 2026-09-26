import { API_PATHS } from '@/config';
import { del, get, post, put } from '@/utils/request';
import type { PageResult } from '@/api/types';

/** 服务端 FriendRequestStatus 是 const short：0 待处理、1 已接受、2 已拒绝。 */
export const FRIEND_REQUEST_STATUS = {
  pending: 0,
  accepted: 1,
  rejected: 2,
} as const;

export const FRIEND_REQUEST_STATUS_TEXT: Record<number, string> = {
  [FRIEND_REQUEST_STATUS.pending]: '待处理',
  [FRIEND_REQUEST_STATUS.accepted]: '已接受',
  [FRIEND_REQUEST_STATUS.rejected]: '已拒绝',
};

/** 搜索结果内联了关系标记，关注按钮状态直接用它，不在客户端推断。 */
export interface SocialUser {
  userId: string;
  account: string;
  name?: string;
  nickname?: string;
  avatar?: string;
  isFriend: boolean;
  isFollowing: boolean;
  isFollowedBy: boolean;
}

export interface FollowUser {
  userId: string;
  account: string;
  name?: string;
  nickname?: string;
  avatar?: string;
  followedAt: string;
  /** 登录态由服务端内联；匿名访问时这两个字段不下发，不能按 false 处理。 */
  isFollowing?: boolean;
  isFollowedBy?: boolean;
}

export interface FollowStats {
  userId: string;
  followingCount: number;
  followerCount: number;
}

export interface Friend extends SocialUser {
  remark?: string;
  groupId?: string;
  createdAt: string;
}

/** userId 是对方，不是申请人自己。 */
export interface FriendRequest {
  id: string;
  userId: string;
  account: string;
  name?: string;
  nickname?: string;
  avatar?: string;
  message?: string;
  status: number;
  createdAt: string;
  handledAt?: string;
}

export interface SocialUserQuery {
  pageIndex: number;
  pageSize: number;
  keyword?: string;
}

/** 联系人分组：服务端按 sort、name 升序返回，名称在同一用户下唯一。 */
export interface ContactGroup {
  id: string;
  name: string;
  sort: number;
}

export interface BlockedUser {
  userId: string;
  account: string;
  nickname?: string;
  avatar?: string;
  createdAt: string;
}

export function searchUsers(query: SocialUserQuery): Promise<PageResult<SocialUser>> {
  return get<PageResult<SocialUser>>(API_PATHS.social.users, { ...query });
}

/** 关注与取关是两个接口，服务端幂等且不返回状态，操作后按计数刷新。 */
export function followUser(userId: string): Promise<void> {
  return post<void>(API_PATHS.social.following(userId));
}

export function unfollowUser(userId: string): Promise<void> {
  return del<void>(API_PATHS.social.following(userId));
}

/**
 * 关注 / 粉丝按 `follow.createdAt + id` 倒序分页，只返回启用状态的用户。
 * 接口匿名可访问，列表自带昵称与头像，不需要再查一次用户批量资料。
 */
export function listFollowings(
  userId: string,
  query: { pageIndex: number; pageSize: number }
): Promise<PageResult<FollowUser>> {
  return get<PageResult<FollowUser>>(API_PATHS.social.followings(userId), query);
}

export function listFollowers(
  userId: string,
  query: { pageIndex: number; pageSize: number }
): Promise<PageResult<FollowUser>> {
  return get<PageResult<FollowUser>>(API_PATHS.social.followers(userId), query);
}

/** 关系是两条独立有向记录，所以「我关注 TA」和「TA 关注我」要分开判断。 */
export interface FollowState {
  userId: string;
  isFollowing: boolean;
  isFollowedBy: boolean;
}

/** 需要登录；这是唯一能按用户 ID 查单向关注关系的接口，个人主页的关注按钮靠它取初始态。 */
export function getFollowState(userId: string): Promise<FollowState> {
  return get<FollowState>(API_PATHS.social.followState(userId));
}

/** 计数不跟随用户状态过滤，可能大于列表长度，展示时不拿两者做一致性校验。 */
export function getFollowStats(userId: string): Promise<FollowStats> {
  return get<FollowStats>(API_PATHS.social.followStats(userId));
}

/** 服务端按 `remark → nickname` 升序；不分组筛选时 groupId 不出现在请求里。 */
export interface FriendPageQuery {
  pageIndex: number;
  pageSize: number;
  groupId?: string;
}

export function listFriends(): Promise<Friend[]> {
  return get<Friend[]>(API_PATHS.social.friends);
}

/**
 * 好友分页。服务端把 `groupId` 缺省视为不筛选，因此「未分组」这一档无法用它表达，
 * 只能由分组管理页按全量数组统计，等 Core 支持后再接回筛选条。
 */
export function listFriendsPage(query: FriendPageQuery): Promise<PageResult<Friend>> {
  return get<PageResult<Friend>>(API_PATHS.social.friendsPage, { ...query });
}

/** 单条好友关系查询：个人主页判断「是否好友」用这个，不拉全量好友。 */
export interface FriendState {
  userId: string;
  isFriend: boolean;
}

export function getFriendState(userId: string): Promise<FriendState> {
  return get<FriendState>(API_PATHS.social.friendState(userId));
}

/** PUT 为整体覆盖，remark / groupId 传空即清空。 */
export function updateFriend(friendId: string, input: { remark?: string; groupId?: string }): Promise<void> {
  return put<void>(API_PATHS.social.friend(friendId), { ...input });
}

/** 删除好友连带双向关系，但不影响关注。 */
export function deleteFriend(friendId: string): Promise<void> {
  return del<void>(API_PATHS.social.friend(friendId));
}

export function listReceivedRequests(): Promise<FriendRequest[]> {
  return get<FriendRequest[]>(API_PATHS.social.requestsReceived);
}

export function listSentRequests(): Promise<FriendRequest[]> {
  return get<FriendRequest[]>(API_PATHS.social.requestsSent);
}

export function sendFriendRequest(toUserId: string, message?: string): Promise<string> {
  return post<string>(API_PATHS.social.requests, { toUserId, message });
}

export function handleFriendRequest(id: string, action: 'accept' | 'reject'): Promise<void> {
  return post<void>(API_PATHS.social.requestAction(id, action));
}

export function listContactGroups(): Promise<ContactGroup[]> {
  return get<ContactGroup[]>(API_PATHS.social.groups);
}

/** 新建与改名共用 save 接口：带 id 为更新，不带为新建，名称重复由服务端报错。 */
export function saveContactGroup(input: { id?: string; name: string; sort?: number }): Promise<string> {
  return post<string>(API_PATHS.social.saveGroup, { ...input });
}

/** 删除分组会把组内好友的 groupId 一并置空，好友关系不受影响。 */
export function deleteContactGroup(id: string): Promise<void> {
  return del<void>(API_PATHS.social.group(id));
}

export function listBlockedUsers(): Promise<BlockedUser[]> {
  return get<BlockedUser[]>(API_PATHS.social.blocks);
}

/** 黑名单按拉黑时间倒序分页。 */
export function listBlockedUsersPage(
  query: { pageIndex: number; pageSize: number }
): Promise<PageResult<BlockedUser>> {
  return get<PageResult<BlockedUser>>(API_PATHS.social.blocksPage, { ...query });
}

/**
 * 拉黑会连带删除双向待处理好友申请与双向关注，但不会解除好友关系，
 * 所以界面上要提示用户单独删除好友。
 */
export function blockUser(userId: string): Promise<void> {
  return post<void>(API_PATHS.social.block(userId));
}

export function unblockUser(userId: string): Promise<void> {
  return del<void>(API_PATHS.social.block(userId));
}
