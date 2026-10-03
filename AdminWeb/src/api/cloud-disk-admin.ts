import { get, put, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

// -------------------------------------------------------------
// 云盘治理 (/api/v1/admin/cloud-disk)
// 对齐 Core CloudDiskAdminController / CloudDiskAdminDtos
// -------------------------------------------------------------

/** 文件审计条目 (CloudDiskAdminFileDto) */
export interface CloudDiskAdminFileItem {
  id: string
  userId: string
  userAccount: string
  fileName: string
  fileSize: number
  extension: string
  contentType?: string | null
  downloadCount: number
  shareCount: number
  /** 存在未过期分享 */
  isPublic: boolean
  deletedAt?: string | null
  createdAt: string
}

export interface CloudDiskAdminFileQuery extends PagedRequest {
  userId?: string
  extension?: string
  /** 仅保留 >= 该字节数的文件 */
  minSizeBytes?: number
  includeDeleted?: boolean
}

/** 分享台账条目 (CloudDiskAdminShareDto) */
export interface CloudDiskAdminShareItem {
  id: string
  userId: string
  userAccount: string
  fileId: string
  fileName: string
  entryType: string
  token: string
  expireAt?: string | null
  accessCount: number
  /** expired / active */
  status: string
  createdAt: string
}

export interface CloudDiskAdminShareQuery extends PagedRequest {
  userId?: string
  isExpired?: boolean
}

/** 用户配额 (CloudDiskUserQuotaDto) */
export interface CloudDiskUserQuota {
  userId: string
  /** 生效配额（含默认回退），单位为字节 */
  totalQuotaBytes: number
  usedBytes: number
  remainingBytes: number
  /** 是否为用户级覆盖配额（false 表示走系统默认） */
  isOverride: boolean
  remark?: string | null
}

export interface SetCloudDiskUserQuotaInput {
  totalQuotaBytes: number
  remark?: string | null
}

export function getCloudDiskFilesApi(params: CloudDiskAdminFileQuery): Promise<PagedResult<CloudDiskAdminFileItem>> {
  return get<PagedResult<CloudDiskAdminFileItem>>('/admin/cloud-disk/files', params as unknown as Record<string, unknown>)
}

/** 管理端下载文件内容（需登录，返回二进制流） */
export function downloadCloudDiskFileApi(id: string): Promise<Blob> {
  return get<Blob>(`/admin/cloud-disk/files/${id}/content`, undefined, { responseType: 'blob' })
}

export function deleteCloudDiskFileApi(id: string): Promise<void> {
  return del<void>(`/admin/cloud-disk/files/${id}`)
}

export function getCloudDiskSharesApi(params: CloudDiskAdminShareQuery): Promise<PagedResult<CloudDiskAdminShareItem>> {
  return get<PagedResult<CloudDiskAdminShareItem>>('/admin/cloud-disk/shares', params as unknown as Record<string, unknown>)
}

export function revokeCloudDiskShareApi(id: string): Promise<void> {
  return del<void>(`/admin/cloud-disk/shares/${id}`)
}

export function getCloudDiskUserQuotaApi(userId: string): Promise<CloudDiskUserQuota> {
  return get<CloudDiskUserQuota>(`/admin/cloud-disk/users/${userId}/quota`)
}

export function setCloudDiskUserQuotaApi(userId: string, input: SetCloudDiskUserQuotaInput): Promise<CloudDiskUserQuota> {
  return put<CloudDiskUserQuota>(`/admin/cloud-disk/users/${userId}/quota`, input)
}

/** 清除用户级覆盖配额，回退到系统默认 */
export function clearCloudDiskUserQuotaApi(userId: string): Promise<CloudDiskUserQuota> {
  return del<CloudDiskUserQuota>(`/admin/cloud-disk/users/${userId}/quota`)
}