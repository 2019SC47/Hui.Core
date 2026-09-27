import { get } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export interface OperationLogItem {
  id: string
  userId?: string
  userName?: string
  userAccount?: string
  employeeId?: string
  orgId?: string
  module?: string
  action?: string
  httpMethod?: string
  method?: string
  requestUrl?: string
  path?: string
  clientIp?: string
  ip?: string
  userAgent?: string
  statusCode?: number
  durationMs: number
  success: boolean
  errorMessage?: string
  traceId?: string
  creationTime?: string
  createdAt?: string
}

export interface OperationLogQueryRequest {
  keyword?: string
  module?: string
  httpMethod?: string
  success?: boolean
  startDate?: string
  endDate?: string
  pageIndex?: number
  pageSize?: number
}


export function getOperationLogsApi(params: OperationLogQueryRequest): Promise<PagedResult<OperationLogItem>> {

  return get<PagedResult<OperationLogItem>>('/admin/system/operation-logs', {
    keyword: params.keyword,
    method: params.httpMethod,
    success: params.success,
    startAt: params.startDate,
    endAt: params.endDate,
    pageIndex: params.pageIndex,
    pageSize: params.pageSize
  } as Record<string, unknown>)
}
