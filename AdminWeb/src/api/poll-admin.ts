import request from '@/utils/request'
import type { PagedResult } from '@/types/api'

/**
 * 投票治理走 v2 管理端点，与 v1 的 baseURL 不同，统一用绝对路径。
 * 对齐 PollAdminController（api/v2/admin/polls）。
 */
const BASE = '/api/v2/admin/polls'

export interface PollAdminListItem {
  id: string
  creatorUserId: string
  title: string
  status: string
  choiceMode: string
  allowChange: boolean
  totalBallots: number
  totalChoices: number
  revision: number
  resultRevision: number
  endsAt?: string | null
  createdAt: string
}

export interface PollOptionItem {
  id: string
  optionNo: number
  text: string
  description?: string | null
  enabled: boolean
  sort: number
}

export interface PollItem {
  id: string
  creatorUserId: string
  title: string
  description?: string | null
  status: string
  choiceMode: string
  minChoices: number
  maxChoices: number
  allowChange: boolean
  anonymousMode: string
  resultPolicy: string
  voterPolicy: string
  startsAt?: string | null
  endsAt?: string | null
  closedAt?: string | null
  revision: number
  resultRevision: number
  createdAt: string
  updatedAt?: string | null
  options: PollOptionItem[]
}

export interface PollBindingItem {
  pollId: string
  targetType: string
  targetId: string
  bindRole: string
}

export interface PollAuditItem {
  id: string
  pollId: string
  ballotId?: string | null
  action: string
  reason: string
  operatorUserId: string
  beforeStatus?: string | null
  afterStatus?: string | null
  createdAt?: string | null
}

export interface PollAdminDetail {
  poll: PollItem
  totalBallots: number
  totalChoices: number
  bindings: PollBindingItem[]
  recentAudits: PollAuditItem[]
}

export interface PollAdminQuery {
  pageIndex: number
  pageSize: number
  keyword?: string
  status?: string
  creatorUserId?: string
}

export interface PollGovernanceInput {
  expectedRevision: number
  reason: string
}

export interface PollRecountInput {
  reason: string
}

export async function getPollAdminPageApi(query: PollAdminQuery): Promise<PagedResult<PollAdminListItem>> {
  return await request.get(BASE, {
    baseURL: '',
    params: { ...query, keyword: query.keyword?.trim() || undefined, creatorUserId: query.creatorUserId || undefined }
  }) as unknown as PagedResult<PollAdminListItem>
}

export async function getPollAdminDetailApi(id: string): Promise<PollAdminDetail> {
  return await request.get(`${BASE}/${id}`, { baseURL: '' }) as unknown as PollAdminDetail
}

export async function closePollAdminApi(id: string, input: PollGovernanceInput): Promise<void> {
  await request.post(`${BASE}/${id}/close`, input, { baseURL: '' })
}

export async function recountPollAdminApi(id: string, input: PollRecountInput): Promise<void> {
  await request.post(`${BASE}/${id}/recount`, input, { baseURL: '' })
}
