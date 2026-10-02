import { get, post, del } from '@/utils/request'
import type { PagedResult, PagedRequest } from '@/types/api'

// ---------------- 公告管理 ----------------

export type NoticeTargetType = 'ALL' | 'DEPARTMENT' | 'USER'

export interface NoticeTargetInput {
  targetType: NoticeTargetType
  targetId?: string | null
}

export interface OaNotice {
  id: string
  title: string
  noticeType: string
  status: number
  isTop: boolean
  publishAt?: string | null
  expireAt?: string | null
  readCount: number
  createdAt: string
}

export interface OaNoticeDetail extends OaNotice {
  content: string
  targets: NoticeTargetInput[]
}

export interface OaNoticeQuery extends PagedRequest {
  keyword?: string
  status?: number | null
  noticeType?: string
}

export interface SaveOaNoticeInput {
  id?: string | null
  title: string
  content: string
  noticeType: string
  isTop: boolean
  expireAt?: string | null
  targets: NoticeTargetInput[]
}

export function getNoticesApi(query: OaNoticeQuery): Promise<PagedResult<OaNotice>> {
  return get('/admin/oa/notices', { ...query, keyword: query.keyword?.trim() || undefined })
}

export function getNoticeApi(id: string): Promise<OaNoticeDetail> {
  return get(`/admin/oa/notices/${id}`)
}

export function saveNoticeApi(input: SaveOaNoticeInput): Promise<string> {
  return post('/admin/oa/notices/save', input)
}

export function publishNoticeApi(id: string): Promise<void> {
  return post(`/admin/oa/notices/${id}/publish`)
}

export function offlineNoticeApi(id: string): Promise<void> {
  return post(`/admin/oa/notices/${id}/offline`)
}

export function deleteNoticeApi(id: string): Promise<void> {
  return del(`/admin/oa/notices/${id}`)
}

// ---------------- 行政单据（请假/出差/报销） ----------------

export interface OaRequestQuery extends PagedRequest {
  keyword?: string
  status?: number | null
  from?: string | null
  to?: string | null
}

export interface OaLeaveRow {
  id: string
  requestNo: string
  leaveType: string
  startAt: string
  endAt: string
  durationHours: number
  reason: string
  status: number
  createdAt: string
  approvedAt?: string | null
  applicantUserId: string
  applicantName: string
}

export interface OaTripRow {
  id: string
  requestNo: string
  destination: string
  startAt: string
  endAt: string
  reason: string
  estimatedAmount: number
  status: number
  createdAt: string
  approvedAt?: string | null
  applicantUserId: string
  applicantName: string
}

export interface OaExpenseItem {
  id: string
  expenseDate: string
  expenseType: string
  amount: number
  description?: string | null
}

export interface OaExpenseRow {
  id: string
  requestNo: string
  expenseType: string
  totalAmount: number
  reason: string
  status: number
  createdAt: string
  approvedAt?: string | null
  applicantUserId: string
  applicantName: string
  items: OaExpenseItem[]
}

export function getOaLeavesApi(query: OaRequestQuery): Promise<PagedResult<OaLeaveRow>> {
  return get('/admin/oa/leaves', { ...query, keyword: query.keyword?.trim() || undefined })
}

export function getOaTripsApi(query: OaRequestQuery): Promise<PagedResult<OaTripRow>> {
  return get('/admin/oa/trips', { ...query, keyword: query.keyword?.trim() || undefined })
}

export function getOaExpensesApi(query: OaRequestQuery): Promise<PagedResult<OaExpenseRow>> {
  return get('/admin/oa/expenses', { ...query, keyword: query.keyword?.trim() || undefined })
}

// ---------------- 会议室 ----------------

export interface OaMeetingRoom {
  id: string
  name: string
  location: string
  capacity: number
  equipment?: string | null
  description?: string | null
  enabled: boolean
  sort: number
}

export interface SaveOaMeetingRoomInput {
  id?: string | null
  name: string
  location: string
  capacity: number
  equipment?: string | null
  description?: string | null
  enabled: boolean
  sort: number
}

export function getMeetingRoomsApi(): Promise<OaMeetingRoom[]> {
  return get('/admin/oa/meeting-rooms')
}

export function saveMeetingRoomApi(input: SaveOaMeetingRoomInput): Promise<string> {
  return post('/admin/oa/meeting-rooms/save', input)
}

export function deleteMeetingRoomApi(id: string): Promise<void> {
  return del(`/admin/oa/meeting-rooms/${id}`)
}
