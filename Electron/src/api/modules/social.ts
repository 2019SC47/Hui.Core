import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type { ContactGroupDto, FriendDto, FriendRequestDto, SocialUserDto } from '@/types/social';

/** 对齐 Core/modules/Social 用户端 Controller（/api/v1/social），全部需登录 */

/** 返回用户基础资料并直接带 isFriend，不需要再循环查好友关系 */
export async function searchUsers(keyword: string, pageIndex = 1, pageSize = 20): Promise<PageResult<SocialUserDto>> {
  return await http.get<PageResult<SocialUserDto>, PageResult<SocialUserDto>>('/v1/social/users', {
    params: { keyword, pageIndex, pageSize },
  });
}

export async function getFriends(groupId?: string): Promise<FriendDto[]> {
  return await http.get<FriendDto[], FriendDto[]>('/v1/social/friends', {
    params: groupId ? { groupId } : undefined,
  });
}

export async function getGroups(): Promise<ContactGroupDto[]> {
  return await http.get<ContactGroupDto[], ContactGroupDto[]>('/v1/social/groups');
}

export async function getReceivedRequests(): Promise<FriendRequestDto[]> {
  return await http.get<FriendRequestDto[], FriendRequestDto[]>('/v1/social/requests/received');
}

export async function getSentRequests(): Promise<FriendRequestDto[]> {
  return await http.get<FriendRequestDto[], FriendRequestDto[]>('/v1/social/requests/sent');
}

export async function sendFriendRequest(toUserId: string, message?: string): Promise<string> {
  return await http.post<string, string>('/v1/social/requests', { toUserId, message: message ?? null });
}

export async function acceptFriendRequest(id: string): Promise<void> {
  await http.post<void, void>(`/v1/social/requests/${id}/accept`);
}

export async function rejectFriendRequest(id: string): Promise<void> {
  await http.post<void, void>(`/v1/social/requests/${id}/reject`);
}
