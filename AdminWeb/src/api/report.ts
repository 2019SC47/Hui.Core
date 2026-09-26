import { get, put } from '@/utils/request'
import type { PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

let mockReports: ReportItem[] = [
  {
    id: 'rp-1',
    reporterUserId: '018f0000-0000-7000-8000-000000000002',
    targetType: 'forum',
    targetId: '018f0000-0000-7000-8000-000000000201',
    reason: '主题正文包含恶意引流广告与外部博彩链接',
    status: ReportStatuses.Pending,
    result: null,
    handledBy: null,
    handledAt: null,
    createdAt: '2026-09-26 09:12:00'
  },
  {
    id: 'rp-2',
    reporterUserId: '018f0000-0000-7000-8000-000000000002',
    targetType: 'blog',
    targetId: '018f0000-0000-7000-8000-000000000202',
    reason: '文章大段抄袭他人原创内容',
    status: ReportStatuses.Resolved,
    result: '已核实，文章下架并扣除作者信誉分',
    handledBy: '018f0000-0000-7000-8000-000000000001',
    handledAt: '2026-09-25 20:30:00',
    createdAt: '2026-09-25 18:05:00'
  },
  {
    id: 'rp-3',
    reporterUserId: '018f0000-0000-7000-8000-000000000003',
    targetType: 'space',
    targetId: '018f0000-0000-7000-8000-000000000203',
    reason: '动态评论存在人身攻击',
    status: ReportStatuses.Rejected,
    result: '经复核属正常观点表达，不予处理',
    handledBy: '018f0000-0000-7000-8000-000000000001',
    handledAt: '2026-09-25 11:20:00',
    createdAt: '2026-09-25 09:40:00'
  }
]

export async function getReportsApi(params: ReportQueryRequest): Promise<PagedResult<ReportItem>> {
  if (isMock) {
    let list = [...mockReports]
    if (params.targetType) {
      list = list.filter(r => r.targetType === params.targetType)
    }
    if (params.status !== undefined && params.status !== null) {
      list = list.filter(r => r.status === params.status)
    }
    if (params.reporterUserId) {
      list = list.filter(r => r.reporterUserId === params.reporterUserId)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      items: list.slice(start, start + pageSize)
    })
  }
  return get<PagedResult<ReportItem>>('/admin/system/reports', params as Record<string, unknown>)
}

export async function handleReportApi(id: string, data: ReportHandleInput): Promise<void> {
  if (isMock) {
    const idx = mockReports.findIndex(r => r.id === id)
    if (idx !== -1) {
      mockReports[idx] = {
        ...mockReports[idx],
        status: data.status,
        result: data.result ?? null,
        handledAt: new Date().toISOString()
      }
    }
    return Promise.resolve()
  }
  return put<void>(`/admin/system/reports/${id}/handle`, data)
}
