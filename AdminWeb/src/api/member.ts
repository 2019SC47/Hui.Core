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

// Mock 数据源
let mockMembers: MemberListItem[] = [
  {
    id: '018f0000-0000-7000-8000-000000000201',
    userId: '018f0000-0000-7000-8000-000000000001',
    account: 'admin',
    nickname: 'AdminMaster',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&q=80',
    memberType: 'SVip',
    level: 'svip',
    isSuper: true,
    superExpiresAt: '2027-12-31 23:59:59',
    growthLevel: 15,
    experience: 1520,
    checkinDays: 45,
    totalCheckinCount: 45,
    continuousCheckinDays: 12,
    lastCheckinDate: '2026-09-25',
    lastCheckinAt: '2026-09-25 08:30:11',
    expireAt: '2027-12-31 23:59:59',
    state: 1,
    balance: 888.5,
    points: 12800,
    creationTime: '2026-08-01 10:00:00'
  },
  {
    id: '018f0000-0000-7000-8000-000000000202',
    userId: '018f0000-0000-7000-8000-000000000002',
    account: 'user',
    nickname: 'DevUser',
    avatar: 'https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png',
    memberType: 'Vip',
    level: 'vip',
    isSuper: false,
    growthLevel: 5,
    experience: 580,
    checkinDays: 18,
    totalCheckinCount: 18,
    continuousCheckinDays: 5,
    lastCheckinDate: '2026-09-24',
    lastCheckinAt: '2026-09-24 19:10:05',
    expireAt: '2026-11-20 00:00:00',
    state: 1,
    balance: 120.0,
    points: 2450,
    creationTime: '2026-08-15 14:20:00'
  },
  {
    id: '018f0000-0000-7000-8000-000000000203',
    userId: '018f0000-0000-7000-8000-000000000003',
    account: 'tester',
    nickname: 'QualityTester',
    avatar: 'https://cube.elemecdn.com/3/7c/3ea6beec64369c2642b92c6726f1epng.png',
    memberType: 'Normal',
    level: 'normal',
    isSuper: false,
    growthLevel: 2,
    experience: 230,
    checkinDays: 8,
    totalCheckinCount: 8,
    continuousCheckinDays: 1,
    lastCheckinDate: '2026-09-23',
    lastCheckinAt: '2026-09-23 11:05:00',
    state: 1,
    balance: 15.0,
    points: 300,
    creationTime: '2026-09-01 09:00:00'
  }
]

export function getMemberListApi(params: MemberQueryRequest): Promise<PagedResult<MemberListItem>> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    let list = [...mockMembers]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(m => m.account.toLowerCase().includes(kw) || (m.nickname && m.nickname.toLowerCase().includes(kw)))
    }
    if (params.level) {
      list = list.filter(m => m.level === params.level)
    }
    if (params.memberType) {
      list = list.filter(m => m.memberType === params.memberType)
    }
    if (params.state !== undefined && params.state !== null) {
      list = list.filter(m => m.state === params.state)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      items: list.slice(start, start + pageSize)
    })
  }

  return get<PagedResult<MemberListItem>>('/admin/members', params as Record<string, unknown>)
}

export function adjustMemberAccountApi(userId: string, data: AdjustAccountRequest): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const item = mockMembers.find(m => m.userId === userId || m.id === userId)
    if (item) {
      if (data.assetType === 'Balance') {
        item.balance = Math.max(0, +(item.balance + data.amount).toFixed(2))
      } else {
        item.points = Math.max(0, item.points + Math.floor(data.amount))
      }
    }
    return Promise.resolve()
  }

  return post<void>(`/admin/members/${userId}/account/adjust`, data)
}

export function setSuperMemberApi(data: SetSuperRequest): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const item = mockMembers.find(m => m.userId === data.userId || m.id === data.userId)
    if (item) {
      item.isSuper = true
      item.superExpiresAt = data.expiresAt
      item.memberType = 'SVip'
      item.level = 'svip'
    }
    return Promise.resolve()
  }

  return put<void>('/admin/members/super', data)
}

export function setNormalMemberApi(userId: string): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const item = mockMembers.find(m => m.userId === userId || m.id === userId)
    if (item) {
      item.isSuper = false
      item.superExpiresAt = undefined
      item.memberType = 'Normal'
      item.level = 'normal'
    }
    return Promise.resolve()
  }

  return del<void>(`/admin/members/super/${userId}`)
}

export function adjustMemberGrowthApi(data: { memberId: string; deltaExp: number; reason: string }): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const item = mockMembers.find(m => m.id === data.memberId || m.userId === data.memberId)
    if (item) {
      item.experience = Math.max(0, item.experience + data.deltaExp)
      item.growthLevel = Math.floor(item.experience / 100) + 1
    }
    return Promise.resolve()
  }

  return post<void>(`/admin/members/${data.memberId}/account/adjust`, {
    assetType: 'Balance',
    amount: data.deltaExp,
    remark: data.reason
  })
}

