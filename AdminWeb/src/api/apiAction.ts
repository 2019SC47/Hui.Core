import { get, post } from '@/utils/request'

export interface ApiActionItem {
  id: string
  name: string
  controller: string
  action: string
  httpMethod: string
  url: string
  authType: string
  roleCode?: string | null
  permissionCode?: string | null
  enabled: boolean
}

export interface ApiActionSaveInput {
  id: string
  name?: string
  permissionCode?: string | null
  enabled: boolean
}

export async function getApiActionsApi(): Promise<ApiActionItem[]> {
  return get<ApiActionItem[]>('/admin/system/api-actions')
}

export async function saveApiActionApi(data: ApiActionSaveInput): Promise<void> {
  return post<void>('/admin/system/api-actions/save', data)
}
