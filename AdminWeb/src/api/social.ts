import { get, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

// -------------------------------------------------------------
// 1. 好友关系数据模型 (/api/v1/admin/social/friends)
// -------------------------------------------------------------
export interface AdminFriendItem {
  id: string
  userId: string
  userName: string
  userAvatar?: string
  friendId: string
  friendName: string
  friendAvatar?: string
  remark?: string
  groupName?: string
  createdAt: string
}

export interface AdminFriendQueryRequest extends PagedRequest {
  userId?: string
  keyword?: string
}

// -------------------------------------------------------------
// 2. 好友申请流转模型 (/api/v1/admin/social/requests)
// -------------------------------------------------------------
export interface AdminFriendRequestItem {
  id: string
  fromUserId: string
  fromUserName: string
  fromUserAvatar?: string
  toUserId: string
  toUserName: string
  toUserAvatar?: string
  message?: string
  status: number // 0: 待处理(pending), 1: 已同意(accepted), 2: 已拒绝(rejected)
  createdAt: string
  handledAt?: string
}

export interface AdminFriendRequestQuery extends PagedRequest {
  status?: number
  userId?: string
}


// 接口方法
export async function getAdminFriendsApi(params: AdminFriendQueryRequest): Promise<PagedResult<AdminFriendItem>> {
  return get<PagedResult<AdminFriendItem>>('/admin/social/friends', params as Record<string, unknown>)
}

export async function deleteAdminFriendApi(userId: string, friendId: string): Promise<void> {
  return del<void>(`/admin/social/friends?userId=${userId}&friendId=${friendId}`)
}

export async function getAdminFriendRequestsApi(params: AdminFriendRequestQuery): Promise<PagedResult<AdminFriendRequestItem>> {
  return get<PagedResult<AdminFriendRequestItem>>('/admin/social/requests', params as Record<string, unknown>)
}
