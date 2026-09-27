import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

export interface I18nResourceItem {
  id: string
  systemCode: string
  resourceKey: string
  language: string
  value: string
  updatedAt: string
}

export interface I18nQueryRequest extends PagedRequest {
  systemCode?: string
  language?: string
  keyword?: string
}

export interface I18nSaveInput {
  id?: string | null
  systemCode: string
  resourceKey: string
  language: string
  value: string
}

export async function getI18nListApi(params: I18nQueryRequest): Promise<PagedResult<I18nResourceItem>> {
  return get<PagedResult<I18nResourceItem>>('/admin/system/i18n', params as Record<string, unknown>)
}

export async function saveI18nApi(data: I18nSaveInput): Promise<string> {
  return post<string>('/admin/system/i18n/save', data)
}

export async function deleteI18nApi(id: string): Promise<void> {
  return del<void>(`/admin/system/i18n/${id}`)
}
