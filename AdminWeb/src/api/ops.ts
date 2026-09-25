import { get, post, del } from '@/utils/request'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

let mockJobs: JobItem[] = [
  {
    id: 'job-1',
    name: '清理过期 Refresh Token',
    group: 'Security',
    jobClass: 'Hui.Core.Jobs.CleanExpiredTokensJob',
    cron: '0 0 2 * * ?',
    status: 'running',
    lastRunTime: '2026-09-25 02:00:00',
    nextRunTime: '2026-09-26 02:00:00',
    description: '每天凌晨2点定时扫描并物理删除已过期的用户刷新令牌',
    totalRunCount: 142
  },
  {
    id: 'job-2',
    name: '系统运行指标同步统计',
    group: 'System',
    jobClass: 'Hui.Core.Jobs.MetricsSyncJob',
    cron: '0 0/10 * * * ?',
    status: 'running',
    lastRunTime: '2026-09-25 13:30:00',
    nextRunTime: '2026-09-25 13:40:00',
    description: '每10分钟聚合计算活跃会话与缓存命中率',
    totalRunCount: 5280
  },
  {
    id: 'job-3',
    name: '临时文件与导出缓存归档',
    group: 'Maintenance',
    jobClass: 'Hui.Core.Jobs.TempFileCleanJob',
    cron: '0 30 3 * * ?',
    status: 'paused',
    lastRunTime: '2026-09-24 03:30:00',
    nextRunTime: '2026-09-25 03:30:00',
    description: '清理系统运行期间超过24小时未下载的临时文件',
    totalRunCount: 88
  }
]

let mockJobLogs: JobLogItem[] = [
  {
    id: 'log-1',
    jobId: 'job-1',
    jobName: '清理过期 Refresh Token',
    jobGroup: 'Security',
    triggerType: 'Cron',
    status: 'success',
    executionDurationMs: 145,
    startTime: '2026-09-25 02:00:00',
    endTime: '2026-09-25 02:00:00',
    traceId: '01920000-0000-7000-8000-000000001001'
  },
  {
    id: 'log-2',
    jobId: 'job-2',
    jobName: '系统运行指标同步统计',
    jobGroup: 'System',
    triggerType: 'Cron',
    status: 'success',
    executionDurationMs: 38,
    startTime: '2026-09-25 13:30:00',
    endTime: '2026-09-25 13:30:00',
    traceId: '01920000-0000-7000-8000-000000001002'
  },
  {
    id: 'log-3',
    jobId: 'job-2',
    jobName: '系统运行指标同步统计',
    jobGroup: 'System',
    triggerType: 'Cron',
    status: 'success',
    executionDurationMs: 42,
    startTime: '2026-09-25 13:20:00',
    endTime: '2026-09-25 13:20:00',
    traceId: '01920000-0000-7000-8000-000000001003'
  },
  {
    id: 'log-4',
    jobId: 'job-3',
    jobName: '临时文件与导出缓存归档',
    jobGroup: 'Maintenance',
    triggerType: 'Manual',
    status: 'failed',
    executionDurationMs: 3120,
    startTime: '2026-09-24 03:30:00',
    endTime: '2026-09-24 03:30:03',
    exceptionMessage: 'System.IO.IOException: The file is locked by another process (tmp_20260924_export.zip).',
    traceId: '01920000-0000-7000-8000-000000001004'
  }
]

export async function getJobsApi(): Promise<JobItem[]> {
  if (isMock) {
    return Promise.resolve([...mockJobs])
  }
  return get<JobItem[]>('/admin/ops/jobs')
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
      status: 'running',
      nextRunTime: '计算中...',
      totalRunCount: 0
    })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/ops/jobs/save', data)
}

export async function toggleJobStatusApi(id: string, status: 'running' | 'paused'): Promise<void> {
  if (isMock) {
    const item = mockJobs.find(j => j.id === id)
    if (item) item.status = status
    return Promise.resolve()
  }
  return post<void>(`/admin/ops/jobs/${id}/status`, { status })
}

export async function triggerJobApi(id: string): Promise<void> {
  if (isMock) {
    const job = mockJobs.find(j => j.id === id)
    if (job) {
      job.lastRunTime = new Date().toLocaleString()
      job.totalRunCount = (job.totalRunCount || 0) + 1
      mockJobLogs.unshift({
        id: `log-${Date.now()}`,
        jobId: job.id,
        jobName: job.name,
        jobGroup: job.group,
        triggerType: 'Manual',
        status: 'success',
        executionDurationMs: Math.floor(Math.random() * 80) + 20,
        startTime: job.lastRunTime,
        endTime: job.lastRunTime,
        traceId: `trace-${Date.now()}`
      })
    }
    return new Promise(resolve => setTimeout(resolve, 300))
  }
  return post<void>(`/admin/ops/jobs/${id}/trigger`)
}

export async function deleteJobApi(id: string): Promise<void> {
  if (isMock) {
    mockJobs = mockJobs.filter(j => j.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/ops/jobs/${id}`)
}

export async function getJobLogsApi(jobId?: string): Promise<JobLogItem[]> {
  if (isMock) {
    if (jobId) {
      return Promise.resolve(mockJobLogs.filter(l => l.jobId === jobId))
    }
    return Promise.resolve([...mockJobLogs])
  }
  return get<JobLogItem[]>(`/admin/ops/jobs/logs${jobId ? `?jobId=${jobId}` : ''}`)
}
