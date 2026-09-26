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

// Mock 数据源
let mockLogs: OperationLogItem[] = [
  {
    id: '018f0000-0000-7000-8000-000000000101',
    userId: '018f0000-0000-7000-8000-000000000001',
    userName: '系统管理员',
    userAccount: 'admin',
    module: 'System:User',
    action: 'SaveUser',
    httpMethod: 'POST',
    requestUrl: '/api/v1/admin/system/users/save',
    clientIp: '192.168.1.108',
    durationMs: 42,
    success: true,
    traceId: 'trace-889123-abc1',
    creationTime: '2026-09-25 17:15:22'
  },
  {
    id: '018f0000-0000-7000-8000-000000000102',
    userId: '018f0000-0000-7000-8000-000000000001',
    userName: '系统管理员',
    userAccount: 'admin',
    module: 'Workflow:Designer',
    action: 'PublishModel',
    httpMethod: 'POST',
    requestUrl: '/api/v1/admin/workflow/models/publish',
    clientIp: '192.168.1.108',
    durationMs: 88,
    success: true,
    traceId: 'trace-889123-abc2',
    creationTime: '2026-09-25 17:18:10'
  },
  {
    id: '018f0000-0000-7000-8000-000000000103',
    userId: '018f0000-0000-7000-8000-000000000002',
    userName: '普通技术人员',
    userAccount: 'user',
    module: 'Storage:File',
    action: 'UploadFtpFile',
    httpMethod: 'POST',
    requestUrl: '/api/v1/storage/files',
    clientIp: '10.0.4.15',
    durationMs: 310,
    success: true,
    traceId: 'trace-889123-abc3',
    creationTime: '2026-09-25 16:45:00'
  },
  {
    id: '018f0000-0000-7000-8000-000000000104',
    userId: '018f0000-0000-7000-8000-000000000002',
    userName: '普通技术人员',
    userAccount: 'user',
    module: 'System:Blacklist',
    action: 'AddBlacklist',
    httpMethod: 'POST',
    requestUrl: '/api/v1/admin/system/blacklist',
    clientIp: '10.0.4.15',
    durationMs: 15,
    success: false,
    errorMessage: '403 Forbidden: 当前用户无此权限编码 [system.blacklist.manage]',
    traceId: 'trace-889123-abc4',
    creationTime: '2026-09-25 16:20:15'
  }
]

export function getOperationLogsApi(params: OperationLogQueryRequest): Promise<PagedResult<OperationLogItem>> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    let list = [...mockLogs]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(l => (l.action && l.action.toLowerCase().includes(kw)) || (l.module && l.module.toLowerCase().includes(kw)) || (l.userName && l.userName.toLowerCase().includes(kw)))
    }
    if (params.module) {
      list = list.filter(l => l.module && l.module.includes(params.module!))
    }
    if (params.httpMethod) {
      list = list.filter(l => l.httpMethod === params.httpMethod)
    }
    if (params.success !== undefined && params.success !== null) {
      list = list.filter(l => l.success === params.success)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      items: list.slice(start, start + pageSize)
    })
  }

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
