import { get, post, put, del } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export interface MemberListItem {
  id?: string
  userId: string
  account: string
  nickname?: string
  avatar?: string
  memberType?: 'Normal' | 'Vip' | 'SVip'
  level?: string
  isSuper?: boolean
  superExpiresAt?: string
  growthLevel: number
  experience: number
  checkinDays?: number
  totalCheckinCount?: number
  continuousCheckinDays?: number
  lastCheckinAt?: string
  lastCheckinDate?: string
  expireAt?: string
  state?: number
  balance: number
  points: number
  creationTime?: string
  createdAt?: string
}

export interface MemberQueryRequest {
  keyword?: string
  level?: string
  memberType?: string
  state?: number
  pageIndex?: number
  pageSize?: number
}

export interface AdjustAccountRequest {
  assetType: 'Balance' | 'Points'
  amount: number
  remark?: string
}

export interface SetSuperRequest {
  userId: string
  expiresAt?: string
}


export function getMemberListApi(params: MemberQueryRequest): Promise<PagedResult<MemberListItem>> {

  return get<PagedResult<MemberListItem>>('/admin/members', params as Record<string, unknown>)
}

export function adjustMemberAccountApi(userId: string, data: AdjustAccountRequest): Promise<void> {

  return post<void>(`/admin/members/${userId}/account/adjust`, data)
}

export function setSuperMemberApi(data: SetSuperRequest): Promise<void> {

  return put<void>('/admin/members/super', data)
}

export function setNormalMemberApi(userId: string): Promise<void> {

  return del<void>(`/admin/members/super/${userId}`)
}

export function adjustMemberGrowthApi(data: { memberId: string; deltaExp: number; reason: string }): Promise<void> {

  return post<void>(`/admin/members/${data.memberId}/account/adjust`, {
    assetType: 'Balance',
    amount: data.deltaExp,
    remark: data.reason
  })
}
