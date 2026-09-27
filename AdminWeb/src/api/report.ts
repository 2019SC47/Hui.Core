import { get, put } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export const ReportStatuses = {
  Pending: 0,
  Resolved: 1,
  Rejected: 2
} as const

export interface ReportItem {
  id: string
  reporterUserId: string
  targetType: string
  targetId: string
  reason: string
  status: number
  result?: string | null
  handledBy?: string | null
  handledAt?: string | null
  createdAt: string
}

export interface ReportQueryRequest {
  targetType?: string
  status?: number
  reporterUserId?: string
  pageIndex?: number
  pageSize?: number
}

export interface ReportHandleInput {
  status: number
  result?: string | null
}

export async function getReportsApi(params: ReportQueryRequest): Promise<PagedResult<ReportItem>> {
  return get<PagedResult<ReportItem>>('/admin/system/reports', params as Record<string, unknown>)
}

export async function handleReportApi(id: string, data: ReportHandleInput): Promise<void> {
  return put<void>(`/admin/system/reports/${id}/handle`, data)
}
