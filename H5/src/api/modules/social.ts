import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  BlockedUserDto,
  ContactGroupSummaryDto,
  FollowStateDto,
  FollowStatsDto,
  FollowUserDto,
  FriendDto,
  FriendRequestDto,
  FriendStateDto,
  SocialUserDto,
} from '@/types/social';

/**
 * 对齐 Core/modules/Social 用户端 Controller（/api/v1/social）。
 * 这里只暴露视图真正消费的能力：不分页的 `GET groups` / `GET blocks` 没有消费方
 * （列表页走 `groups/summary` 与 `blocks/page`），不在此堆未用的端点。
 */

/**
 * 找人页搜索：服务端按账号 / 登录名 / 名字 / 昵称模糊匹配，已排除本人与禁用用户。
 * 真实可用参数只有 pageIndex / pageSize / keyword（SocialUserQuery 无其它筛选），
 * keyword 不生效时必须整个省略而不是传空串。
 */
export async function searchUsers(query: {
  pageIndex: number;
  pageSize: number;
  keyword?: string;
}): Promise<PageResult<SocialUserDto>> {
  return await http.get<PageResult<SocialUserDto>, PageResult<SocialUserDto>>('/v1/social/users', {
    params: { pageIndex: query.pageIndex, pageSize: query.pageSize, keyword: query.keyword },
  });
}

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

/** 不分页全量列表，仅适合邀请选人这类小集合；好友页一律走 getFriendsPage */
export async function getFriends(): Promise<FriendDto[]> {
  return await http.get<FriendDto[], FriendDto[]>('/v1/social/friends');
}

/**
 * groupId 与 ungrouped 都是可选筛选：不生效时必须整个省略（传 undefined 而不是空串）。
 * 服务端约定 ungrouped=true 时忽略 groupId，两参数同传不会报错。
 */
export async function getFriendsPage(
  pageIndex: number,
  pageSize: number,
  options: { groupId?: string; ungrouped?: boolean } = {},
): Promise<PageResult<FriendDto>> {
  return await http.get<PageResult<FriendDto>, PageResult<FriendDto>>(
    '/v1/social/friends/page',
    { params: { pageIndex, pageSize, groupId: options.groupId, ungrouped: options.ungrouped } },
  );
}

/** 需登录；服务端把双方 pending 申请方向与 pendingRequestId 一起返回，客户端不靠报错猜状态 */
export async function getFriendState(userId: string): Promise<FriendStateDto> {
  return await http.get<FriendStateDto, FriendStateDto>(`/v1/social/friends/${userId}/state`);
}

/**
 * PUT 是整体覆盖：Remark 与 GroupId 两列一起写，只想改备注也必须把当前 groupId 原值回填，
 * 反之亦然；空白 remark 会被服务端归一成 null（即清除）。
 */
export async function updateFriend(
  friendId: string,
  input: { remark?: string | null; groupId?: string | null },
): Promise<void> {
  await http.put<void, void>(`/v1/social/friends/${friendId}`, input);
}

/** 200 + ApiResponse<object?>；连带删除双向好友关系，不影响关注 */
export async function deleteFriend(friendId: string): Promise<void> {
  await http.delete<void, void>(`/v1/social/friends/${friendId}`);
}

/** 收到/发出的申请都是不分页全量列表（含已处理记录），不要在客户端假装分页 */
export async function getReceivedRequests(): Promise<FriendRequestDto[]> {
  return await http.get<FriendRequestDto[], FriendRequestDto[]>('/v1/social/requests/received');
}

export async function getSentRequests(): Promise<FriendRequestDto[]> {
  return await http.get<FriendRequestDto[], FriendRequestDto[]>('/v1/social/requests/sent');
}

/** 200 + 裸 Guid 标量；双方已有任一方向的待处理申请、已是好友或存在拉黑关系时服务端报错 */
export async function sendFriendRequest(toUserId: string, message?: string): Promise<string> {
  return await http.post<string, string>('/v1/social/requests', { toUserId, message });
}

export async function acceptFriendRequest(id: string): Promise<void> {
  await http.post<void, void>(`/v1/social/requests/${id}/accept`);
}

export async function rejectFriendRequest(id: string): Promise<void> {
  await http.post<void, void>(`/v1/social/requests/${id}/reject`);
}

/** 只能撤回自己发出且仍为 Pending 的申请；已处理 / 非本人 / 不存在统一报「好友申请不存在、已处理或无权撤回。」 */
export async function cancelFriendRequest(id: string): Promise<void> {
  await http.post<void, void>(`/v1/social/requests/${id}/cancel`);
}

/** 分组内联好友计数 + 未分组计数，可整体替代客户端自己数 */
export async function getGroupSummary(): Promise<ContactGroupSummaryDto> {
  return await http.get<ContactGroupSummaryDto, ContactGroupSummaryDto>('/v1/social/groups/summary');
}

/**
 * 新建与修改共用（200 + 裸 Guid）：不带 id 为新建；改名只覆盖 name（sort 不传即保留原值），
 * 不会像好友 PUT 那样整行覆盖，但仍要先过服务端的重名校验。
 */
export async function saveGroup(input: {
  id?: string;
  name: string;
  sort?: number;
}): Promise<string> {
  return await http.post<string, string>('/v1/social/groups/save', input);
}

/** 200 + data null；组内好友的 groupId 被服务端置空回到未分组，好友关系不受影响 */
export async function deleteGroup(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/social/groups/${id}`);
}

export async function getBlocksPage(
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<BlockedUserDto>> {
  return await http.get<PageResult<BlockedUserDto>, PageResult<BlockedUserDto>>(
    '/v1/social/blocks/page',
    { params: { pageIndex, pageSize } },
  );
}

/**
 * 拉黑幂等（重复调用不报错）：解除双向关注并删除双方待处理的好友申请，
 * 但好友关系保留，要断开的联系需再单独删好友。
 */
export async function blockUser(userId: string): Promise<void> {
  await http.post<void, void>(`/v1/social/blocks/${userId}`);
}

/** 200 + data null */
export async function unblockUser(userId: string): Promise<void> {
  await http.delete<void, void>(`/v1/social/blocks/${userId}`);
}
