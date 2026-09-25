import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

// -------------------------------------------------------------
// 1. 定时任务模型 (/api/v1/admin/jobs)
// -------------------------------------------------------------
export interface JobItem {
  id: string
  code: string
  name: string
  jobClass: string
  cron: string
  args?: string
  enabled: boolean
  lastRunAt?: string
  nextRunAt?: string
}

export interface JobQueryRequest extends PagedRequest {
  keyword?: string
  enabled?: boolean
}

export interface JobSaveInput {
  id?: string | null
  code: string
  name: string
  jobClass: string
  cron: string
  args?: string
  enabled: boolean
}

// -------------------------------------------------------------
// 2. 运行日志模型 (/api/v1/admin/jobs/logs)
// -------------------------------------------------------------
export interface JobLogItem {
  id: string
  jobId: string
  jobCode?: string
  jobName?: string
  fireId: string
  startedAt: string
  finishedAt: string
  durationMs: number
  success: boolean
  message?: string
}

export interface JobLogQueryRequest extends PagedRequest {
  jobId?: string
  success?: boolean
}

// Mock 数据源
let mockJobs: JobItem[] = [
  {
    id: 'job-1',
    code: 'CLEAN_EXPIRED_TOKENS',
    name: '清理过期 Refresh Token',
    jobClass: 'Hui.Core.Jobs.CleanExpiredTokensJob',
    cron: '0 0 2 * * ?',
    args: '{"retentionDays":7}',
    enabled: true,
    lastRunAt: '2026-09-25 02:00:00',
    nextRunAt: '2026-09-26 02:00:00'
  },
  {
    id: 'job-2',
    code: 'METRICS_SYNC',
    name: '系统运行指标同步统计',
    jobClass: 'Hui.Core.Jobs.MetricsSyncJob',
    cron: '0 0/10 * * * ?',
    args: '',
    enabled: true,
    lastRunAt: '2026-09-25 14:50:00',
    nextRunAt: '2026-09-25 15:00:00'
  },
  {
    id: 'job-3',
    code: 'TEMP_FILE_CLEAN',
    name: '临时文件与导出缓存归档',
    jobClass: 'Hui.Core.Jobs.TempFileCleanJob',
    cron: '0 30 3 * * ?',
    args: '{"directory":"/temp/export"}',
    enabled: false,
    lastRunAt: '2026-09-24 03:30:00',
    nextRunAt: '2026-09-25 03:30:00'
  }
]

let mockJobLogs: JobLogItem[] = [
  {
    id: 'jl-1',
    jobId: 'job-1',
    jobCode: 'CLEAN_EXPIRED_TOKENS',
    jobName: '清理过期 Refresh Token',
    fireId: 'fire_20260925_020000',
    startedAt: '2026-09-25 02:00:00',
    finishedAt: '2026-09-25 02:00:00',
    durationMs: 145,
    success: true,
    message: '扫描完成，共清理 24 条过期刷新令牌。'
  },
  {
    id: 'jl-2',
    jobId: 'job-2',
    jobCode: 'METRICS_SYNC',
    jobName: '系统运行指标同步统计',
    fireId: 'fire_20260925_145000',
    startedAt: '2026-09-25 14:50:00',
    finishedAt: '2026-09-25 14:50:00',
    durationMs: 38,
    success: true,
    message: '同步成功：活跃会话与缓存命中率已更新。'
  },
  {
    id: 'jl-3',
    jobId: 'job-3',
    jobCode: 'TEMP_FILE_CLEAN',
    jobName: '临时文件与导出缓存归档',
    fireId: 'fire_20260924_033000',
    startedAt: '2026-09-24 03:30:00',
    finishedAt: '2026-09-24 03:30:03',
    durationMs: 3120,
    success: false,
    message: 'IOException: The file is locked by another process (tmp_20260924_export.zip).'
  }
]

// 接口方法
export async function getJobsApi(params: JobQueryRequest): Promise<PagedResult<JobItem>> {
  if (isMock) {
    let list = [...mockJobs]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(j => j.name.toLowerCase().includes(kw) || j.code.toLowerCase().includes(kw))
    }
    if (params.enabled !== undefined && params.enabled !== null) {
      list = list.filter(j => j.enabled === params.enabled)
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
  return get<PagedResult<JobItem>>('/admin/jobs', params as Record<string, unknown>)
}

export async function saveJobApi(data: JobSaveInput): Promise<string> {
  if (isMock) {
    if (data.id) {
      const idx = mockJobs.findIndex(j => j.id === data.id)
      if (idx !== -1) {
        mockJobs[idx] = { ...mockJobs[idx], ...data } as JobItem
        return Promise.resolve(data.id)
      }
    }
    const newId = `job-${Date.now()}`
    mockJobs.push({
      ...data,
      id: newId,
      lastRunAt: undefined,
      nextRunAt: '根据Cron计算中...'
    })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/jobs/save', data)
}

export async function deleteJobApi(id: string): Promise<void> {
  if (isMock) {
    mockJobs = mockJobs.filter(j => j.id !== id)
    mockJobLogs = mockJobLogs.filter(l => l.jobId !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/jobs/${id}`)
}

export async function runJobApi(id: string): Promise<void> {
  if (isMock) {
    const job = mockJobs.find(j => j.id === id)
    if (job) {
      const now = new Date().toLocaleString()
      job.lastRunAt = now
      mockJobLogs.unshift({
        id: `jl-${Date.now()}`,
        jobId: job.id,
        jobCode: job.code,
        jobName: job.name,
        fireId: `fire_manual_${Date.now()}`,
        startedAt: now,
        finishedAt: now,
        durationMs: Math.floor(Math.random() * 60) + 20,
        success: true,
        message: '手动触发立即执行完成。'
      })
    }
    return new Promise(resolve => setTimeout(resolve, 300))
  }
  return post<void>(`/admin/jobs/${id}/run`)
}

export async function getJobLogsApi(params: JobLogQueryRequest): Promise<PagedResult<JobLogItem>> {
  if (isMock) {
    let list = [...mockJobLogs]
    if (params.jobId) {
      list = list.filter(l => l.jobId === params.jobId)
    }
    if (params.success !== undefined && params.success !== null) {
      list = list.filter(l => l.success === params.success)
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
  return get<PagedResult<JobLogItem>>('/admin/jobs/logs', params as Record<string, unknown>)
}
