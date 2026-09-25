import { get, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

// Mock 数据源
let mockFriends: AdminFriendItem[] = [
  {
    id: 'f-rel-1',
    userId: '018f0000-0000-7000-8000-000000000001',
    userName: '系统管理员',
    userAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&q=80',
    friendId: '018f0000-0000-7000-8000-000000000002',
    friendName: '开发测试员',
    friendAvatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=120&q=80',
    remark: '技术部张工',
    groupName: '研发同事',
    createdAt: '2026-09-24 10:00:00'
  },
  {
    id: 'f-rel-2',
    userId: '018f0000-0000-7000-8000-000000000002',
    userName: '开发测试员',
    userAvatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=120&q=80',
    friendId: '018f0000-0000-7000-8000-000000000001',
    friendName: '系统管理员',
    friendAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&q=80',
    remark: '运维负责人',
    groupName: '系统架构',
    createdAt: '2026-09-24 10:00:00'
  }
]

let mockRequests: AdminFriendRequestItem[] = [
  {
    id: 'req-1',
    fromUserId: '018f0000-0000-7000-8000-000000000002',
    fromUserName: '开发测试员',
    toUserId: '018f0000-0000-7000-8000-000000000001',
    toUserName: '系统管理员',
    message: '你好，我是研发中心的小张，申请加为好友沟通需求',
    status: 1,
    createdAt: '2026-09-24 09:50:00',
    handledAt: '2026-09-24 10:00:00'
  },
  {
    id: 'req-2',
    fromUserId: '018f0000-0000-7000-8000-000000000003',
    fromUserName: '访客李某',
    toUserId: '018f0000-0000-7000-8000-000000000001',
    toUserName: '系统管理员',
    message: '请教下关于单仓库分层架构的问题',
    status: 0,
    createdAt: '2026-09-25 11:30:00'
  }
]

// 接口方法
export async function getAdminFriendsApi(params: AdminFriendQueryRequest): Promise<PagedResult<AdminFriendItem>> {
  if (isMock) {
    let list = [...mockFriends]
    if (params.userId) {
      list = list.filter(f => f.userId === params.userId || f.friendId === params.userId)
    }
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(f => f.userName.toLowerCase().includes(kw) || f.friendName.toLowerCase().includes(kw) || f.remark?.toLowerCase().includes(kw))
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      pageIndex,
      pageSize,
      items: list.slice(start, start + pageSize)
    })
  }
  return get<PagedResult<AdminFriendItem>>('/admin/social/friends', params as Record<string, unknown>)
}

export async function deleteAdminFriendApi(userId: string, friendId: string): Promise<void> {
  if (isMock) {
    mockFriends = mockFriends.filter(f => !(f.userId === userId && f.friendId === friendId) && !(f.userId === friendId && f.friendId === userId))
    return Promise.resolve()
  }
  return del<void>(`/admin/social/friends?userId=${userId}&friendId=${friendId}`)
}

export async function getAdminFriendRequestsApi(params: AdminFriendRequestQuery): Promise<PagedResult<AdminFriendRequestItem>> {
  if (isMock) {
    let list = [...mockRequests]
    if (params.status !== undefined && params.status !== null) {
      list = list.filter(r => r.status === Number(params.status))
    }
    if (params.userId) {
      list = list.filter(r => r.fromUserId === params.userId || r.toUserId === params.userId)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      pageIndex,
      pageSize,
      items: list.slice(start, start + pageSize)
    })
  }
  return get<PagedResult<AdminFriendRequestItem>>('/admin/social/requests', params as Record<string, unknown>)
}
