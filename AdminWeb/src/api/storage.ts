import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

// Mock 数据源
let mockFiles: StorageFileItem[] = [
  {
    id: 'sf-1',
    fileName: 'architecture_diagram_2026.png',
    physicalName: '20260925_001_pems_arch.png',
    extension: '.png',
    contentType: 'image/png',
    sizeBytes: 1542800,
    hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    ftpServerCode: 'FTP_NODE_01',
    ftpPath: '/uploads/2026/09/25/',
    createdAt: '2026-09-25 10:00:00',
    relationCount: 2
  },
  {
    id: 'sf-2',
    fileName: 'avatar_admin.jpg',
    physicalName: '20260925_002_admin_head.jpg',
    extension: '.jpg',
    contentType: 'image/jpeg',
    sizeBytes: 84200,
    hash: 'ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb',
    ftpServerCode: 'FTP_NODE_01',
    ftpPath: '/uploads/avatars/',
    createdAt: '2026-09-24 16:30:00',
    relationCount: 1
  }
]

let mockRelations: FileRelationItem[] = [
  {
    id: 'rel-1',
    businessType: 'BlogCover',
    businessId: 'bp-1',
    storageFileId: 'sf-1',
    fileName: 'architecture_diagram_2026.png',
    sizeBytes: 1542800,
    createdAt: '2026-09-25 10:05:00'
  },
  {
    id: 'rel-2',
    businessType: 'Avatar',
    businessId: '018f0000-0000-7000-8000-000000000001',
    storageFileId: 'sf-2',
    fileName: 'avatar_admin.jpg',
    sizeBytes: 84200,
    createdAt: '2026-09-24 16:35:00'
  }
]

// 接口方法
export async function getStorageFilesApi(params: StorageFileQuery): Promise<PagedResult<StorageFileItem>> {
  if (isMock) {
    let list = [...mockFiles]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(f => f.fileName.toLowerCase().includes(kw) || f.hash.toLowerCase().includes(kw))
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
  return get<PagedResult<StorageFileItem>>('/admin/storage/files', params as Record<string, unknown>)
}

export async function deleteStorageFileApi(id: string): Promise<void> {
  if (isMock) {
    const file = mockFiles.find(f => f.id === id)
    if (file && file.relationCount && file.relationCount > 0) {
      return Promise.reject(new Error('该物理文件仍有业务记录引用，无法直接物理清除'))
    }
    mockFiles = mockFiles.filter(f => f.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/storage/files/${id}`)
}

export async function getFileRelationsApi(params: FileRelationQuery): Promise<PagedResult<FileRelationItem>> {
  if (isMock) {
    let list = [...mockRelations]
    if (params.businessType) {
      list = list.filter(r => r.businessType === params.businessType)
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
  return get<PagedResult<FileRelationItem>>('/admin/storage/relations', params as Record<string, unknown>)
}

export async function deleteFileRelationApi(id: string): Promise<void> {
  if (isMock) {
    mockRelations = mockRelations.filter(r => r.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/storage/relations/${id}`)
}
