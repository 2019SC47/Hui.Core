import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

// -------------------------------------------------------------
// 1. 物理文件模型 (/api/v1/admin/storage/files)
// -------------------------------------------------------------
export interface StorageFileItem {
  id: string
  fileName: string
  physicalName: string
  extension: string
  contentType: string
  sizeBytes: number
  hash: string
  ftpServerCode: string
  ftpPath: string
  createdAt: string
  relationCount?: number
}

export interface StorageFileQuery extends PagedRequest {
  keyword?: string
  ftpServerCode?: string
}

// -------------------------------------------------------------
// 2. 业务文件关联模型 (/api/v1/admin/storage/relations)
// -------------------------------------------------------------
export interface FileRelationItem {
  id: string
  businessType: string // 如: Avatar, BlogCover, ChatAttachment, SpaceImage
  businessId: string
  storageFileId: string
  fileName: string
  sizeBytes: number
  createdAt: string
}

export interface FileRelationQuery extends PagedRequest {
  businessType?: string
  businessId?: string
}


export interface RegisterPhysicalFileInput {
  originalName: string
  storedName: string
  extension?: string
  contentType?: string
  fileSize: number
  fileHash?: string
  ftpServerCode: string
  ftpPath: string
  isPublic: boolean
}

export interface AttachFileInput {
  fileId: string
  bizType: string
  bizId: string
  bizSubId?: string | null
  displayName?: string
  sort?: number
}

// 接口方法
export async function getStorageFilesApi(params: StorageFileQuery): Promise<PagedResult<StorageFileItem>> {
  return get<PagedResult<StorageFileItem>>('/admin/storage/files', params as Record<string, unknown>)
}

export async function registerStorageFileApi(input: RegisterPhysicalFileInput): Promise<string> {
  return post<string>('/admin/storage/files/register', input)
}

export async function deleteStorageFileApi(id: string): Promise<void> {
  return del<void>(`/admin/storage/files/${id}`)
}

export async function getFileRelationsApi(params: FileRelationQuery): Promise<PagedResult<FileRelationItem>> {
  return get<PagedResult<FileRelationItem>>('/admin/storage/relations', params as Record<string, unknown>)
}

export async function attachFileRelationApi(input: AttachFileInput): Promise<string> {
  return post<string>('/admin/storage/relations/attach', input)
}

export async function deleteFileRelationApi(id: string): Promise<void> {
  return del<void>(`/admin/storage/relations/${id}`)
}
