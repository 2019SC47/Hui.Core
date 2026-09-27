import { get, post, del } from '@/utils/request'

export interface JobItem {
  id: string
  name: string
  group: string
  jobClass: string
  cron: string
  status: 'running' | 'paused' | 'completed'
  lastRunTime?: string
  nextRunTime?: string
  description?: string
  totalRunCount?: number
}

export interface JobSaveInput {
  id?: string | null
  name: string
  group: string
  jobClass: string
  cron: string
  description?: string
}

export interface JobLogItem {
  id: string
  jobId: string
  jobName: string
  jobGroup: string
  triggerType: string // Cron / Simple
  status: 'success' | 'failed'
  executionDurationMs: number
  startTime: string
  endTime: string
  exceptionMessage?: string
  traceId?: string
}

export async function getJobsApi(): Promise<JobItem[]> {
  return get<JobItem[]>('/admin/ops/jobs')
}

export async function saveJobApi(data: JobSaveInput): Promise<string> {
  return post<string>('/admin/ops/jobs/save', data)
}

export async function toggleJobStatusApi(id: string, status: 'running' | 'paused'): Promise<void> {
  return post<void>(`/admin/ops/jobs/${id}/status`, { status })
}

export async function triggerJobApi(id: string): Promise<void> {
  return post<void>(`/admin/ops/jobs/${id}/trigger`)
}

export async function deleteJobApi(id: string): Promise<void> {
  return del<void>(`/admin/ops/jobs/${id}`)
}

export async function getJobLogsApi(jobId?: string): Promise<JobLogItem[]> {
  return get<JobLogItem[]>(`/admin/ops/jobs/logs${jobId ? `?jobId=${jobId}` : ''}`)
}
