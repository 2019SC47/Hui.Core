import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export interface CreativeAssetQuery {
  category?: string
  licenseType?: string
  status?: number
  keyword?: string
  pageIndex?: number
  pageSize?: number
}

export interface CreativeAssetListItem {
  id: string
  ownerUserId: string
  ownerUsername: string
  ownerName: string
  category: string
  title: string
  visibility: string
  licenseType: string
  status: number
  downloadCount: number
  versionCount: number
  createdAt: string
  updatedAt?: string | null
}

export interface CreativeAssetVersion {
  id: string
  assetId: string
  versionNumber: number
  storageFileId: string
  fileName: string
  fileSize: number
  contentType?: string | null
  downloadUrl: string
  changeLog?: string | null
  createdAt: string
}

export interface CreativeAssetAuditLog {
  id: string
  action: string
  operatorUserId: string
  operatorName: string
  reason: string
  createdAt: string
}

export interface CreativeAssetDetail {
  id: string
  ownerUserId: string
  ownerUsername: string
  ownerName: string
  category: string
  title: string
  description?: string | null
  tags?: string | null
  visibility: string
  licenseType: string
  status: number
  downloadCount: number
  createdAt: string
  updatedAt?: string | null
  versions: CreativeAssetVersion[]
  auditLogs: CreativeAssetAuditLog[]
}

export interface ChangeCreativeAssetStatusInput {
  status: number
  reason: string
}

export function getCreativeAssetsApi(params: CreativeAssetQuery): Promise<PagedResult<CreativeAssetListItem>> {
  return get<PagedResult<CreativeAssetListItem>>('/admin/creative-assets', params as Record<string, unknown>)
}

export function getCreativeAssetDetailApi(id: string): Promise<CreativeAssetDetail> {
  return get<CreativeAssetDetail>(`/admin/creative-assets/${id}`)
}

export function changeCreativeAssetStatusApi(id: string, data: ChangeCreativeAssetStatusInput): Promise<void> {
  return post<void>(`/admin/creative-assets/${id}/status`, data)
}

/**
 * 治理取证走管理端下载。公开端点会拦截下架和私有素材，且会增加下载次数。
 */
export function downloadCreativeAssetVersionApi(assetId: string, versionId: string): Promise<Blob> {
  return get<Blob>(`/admin/creative-assets/${assetId}/versions/${versionId}/download`, undefined, { responseType: 'blob' })
}
