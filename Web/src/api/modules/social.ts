import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  BlockedUserDto,
  ContactGroupDto,
  FollowStateDto,
  FollowStatsDto,
  FollowUserDto,
  FriendDto,
  FriendRequestDto,
  SaveContactGroupInput,
  SendFriendRequestInput,
  SocialUserDto,
  SocialUserQueryInput,
  UpdateFriendInput,
} from '@/types/social';

/** 对齐 Core/modules/Social 用户端 Controller（/api/v1/social），除关注列表与统计外均需登录 */

export async function getFollowStats(userId: string): Promise<FollowStatsDto> {
  return await http.get<FollowStatsDto, FollowStatsDto>(`/v1/social/users/${userId}/follow-stats`);
}

export async function getFollowState(userId: string): Promise<FollowStateDto> {
  return await http.get<FollowStateDto, FollowStateDto>(`/v1/social/users/${userId}/follow-state`);
}

/** 排序 follow.CreatedAt DESC + follow.Id DESC（agents交流/20260925-200500） */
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

export async function follow(userId: string): Promise<void> {
  await http.post<void, void>(`/v1/social/following/${userId}`);
}

export async function unfollow(userId: string): Promise<void> {
  await http.delete<void, void>(`/v1/social/following/${userId}`);
}

export async function getBlocks(): Promise<BlockedUserDto[]> {
  return await http.get<BlockedUserDto[], BlockedUserDto[]>('/v1/social/blocks');
}

export async function searchUsers(input: SocialUserQueryInput): Promise<PageResult<SocialUserDto>> {
  return await http.get<PageResult<SocialUserDto>, PageResult<SocialUserDto>>('/v1/social/users', {
    params: input,
  });
}

export async function getFriends(groupId?: string): Promise<FriendDto[]> {
  return await http.get<FriendDto[], FriendDto[]>('/v1/social/friends', {
    params: groupId ? { groupId } : undefined,
  });
}

/** sort 传 0 由客户端顺序决定，Core 只按值排序 */
export async function getGroups(): Promise<ContactGroupDto[]> {
  return await http.get<ContactGroupDto[], ContactGroupDto[]>('/v1/social/groups');
}

export async function saveGroup(input: SaveContactGroupInput): Promise<string> {
  return await http.post<string, string>('/v1/social/groups/save', input);
}

export async function deleteGroup(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/social/groups/${id}`);
}

export async function updateFriend(friendId: string, input: UpdateFriendInput): Promise<void> {
  await http.put<void, void>(`/v1/social/friends/${friendId}`, input);
}

export async function deleteFriend(friendId: string): Promise<void> {
  await http.delete<void, void>(`/v1/social/friends/${friendId}`);
}

export async function getReceivedRequests(): Promise<FriendRequestDto[]> {
  return await http.get<FriendRequestDto[], FriendRequestDto[]>('/v1/social/requests/received');
}

export async function getSentRequests(): Promise<FriendRequestDto[]> {
  return await http.get<FriendRequestDto[], FriendRequestDto[]>('/v1/social/requests/sent');
}

export async function sendRequest(input: SendFriendRequestInput): Promise<string> {
  return await http.post<string, string>('/v1/social/requests', input);
}

export async function acceptRequest(id: string): Promise<void> {
  await http.post<void, void>(`/v1/social/requests/${id}/accept`);
}

export async function rejectRequest(id: string): Promise<void> {
  await http.post<void, void>(`/v1/social/requests/${id}/reject`);
}

export async function block(userId: string): Promise<void> {
  await http.post<void, void>(`/v1/social/blocks/${userId}`);
}

export async function unblock(userId: string): Promise<void> {
  await http.delete<void, void>(`/v1/social/blocks/${userId}`);
}
