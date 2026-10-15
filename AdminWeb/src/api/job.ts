import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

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
  syncStatus: 'PENDING' | 'SYNCED' | 'FAILED'
  syncError?: string
  syncedAt?: string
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


// 接口方法
export async function getJobsApi(params: JobQueryRequest): Promise<PagedResult<JobItem>> {
  return get<PagedResult<JobItem>>('/admin/jobs', params as Record<string, unknown>)
}

export async function saveJobApi(data: JobSaveInput): Promise<string> {
  return post<string>('/admin/jobs/save', data)
}

export async function deleteJobApi(id: string): Promise<void> {
  return del<void>(`/admin/jobs/${id}`)
}

export async function runJobApi(id: string): Promise<void> {
  return post<void>(`/admin/jobs/${id}/run`)
}

export async function syncJobApi(id: string): Promise<void> {
  return post<void>(`/admin/jobs/${id}/sync`)
}

export async function getJobLogsApi(params: JobLogQueryRequest): Promise<PagedResult<JobLogItem>> {
  return get<PagedResult<JobLogItem>>('/admin/jobs/logs', params as Record<string, unknown>)
}
