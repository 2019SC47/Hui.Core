import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export interface ModAdminQuery {
  gameId?: string
  authorId?: string
  status?: number
  category?: string
  keyword?: string
  pageIndex?: number
  pageSize?: number
}

export interface ModAdminItem {
  id: string
  gameId: string
  gameName: string
  authorId: string
  authorName: string
  modIdentifier: string
  title: string
  cover?: string | null
  category: string
  license: string
  apiVersion: number
  status: number // 0: 草稿, 1: 已发布, 2: 已下架
  downloadCount: number
  subscriptionCount: number
  createdAt: string
  updatedAt?: string | null
}

export interface ModAdminVersion {
  id: string
  modId: string
  versionStr: string
  versionCode: number
  gameVersionRange?: string | null
  storageFileId: string
  fileName: string
  fileSize: number
  changelog?: string | null
  status: number
  downloadUrl: string
  createdAt: string
}

export interface ModAdminAudit {
  id: string
  modId: string
  operatorUserId: string
  operatorName: string
  action: string
  reason: string
  createdAt: string
}

export interface ModAdminDetail extends ModAdminItem {
  summary?: string | null
  description?: string | null
  tags?: string | null
  versions: ModAdminVersion[]
  audits: ModAdminAudit[]
}

export interface ChangeModStatusInput {
  status: number
  reason: string
}

export const modCategoryOptions = [
  { value: 'gameplay', label: '玩法扩展' },
  { value: 'visual', label: '图形美化' },
  { value: 'audio', label: '音乐音效' },
  { value: 'translation', label: '语言汉化' },
  { value: 'tool', label: '辅助工具' },
  { value: 'item', label: '物品装备' },
  { value: 'other', label: '其他综合' }
]

export function modStatusLabel(status?: number): string {
  switch (status) {
    case 0:
      return '草稿'
    case 1:
      return '正常运营'
    case 2:
      return '已下架/隐藏'
    default:
      return '—'
  }
}

export function modCategoryLabel(cat?: string): string {
  const found = modCategoryOptions.find(c => c.value === cat)
  return found ? found.label : (cat || '—')
}

export function getModListApi(params: ModAdminQuery): Promise<PagedResult<ModAdminItem>> {
  return get<PagedResult<ModAdminItem>>('/admin/mods', params as Record<string, unknown>)
}

export function getModDetailApi(id: string): Promise<ModAdminDetail> {
  return get<ModAdminDetail>(`/admin/mods/${id}`)
}

export function changeModStatusApi(id: string, data: ChangeModStatusInput): Promise<void> {
  return post<void>(`/admin/mods/${id}/status`, data)
}

export function downloadModVersionApi(id: string, versionId: string): Promise<Blob> {
  return get<Blob>(`/admin/mods/${id}/versions/${versionId}/download`, undefined, { responseType: 'blob' })
}
