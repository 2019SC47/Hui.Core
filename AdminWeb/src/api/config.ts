import { get, post, del } from '@/utils/request'

export interface ConfigItem {
  id: string
  configKey: string
  configValue?: string | null
  groupCode?: string | null
  description?: string | null
  isPublic: boolean
  enabled: boolean
}

export interface ConfigSaveInput {
  id?: string | null
  configKey: string
  configValue?: string | null
  groupCode?: string | null
  description?: string | null
  isPublic: boolean
  enabled: boolean
}

export async function getConfigsApi(groupCode?: string): Promise<ConfigItem[]> {
  const url = groupCode ? `/admin/system/configs?groupCode=${encodeURIComponent(groupCode)}` : '/admin/system/configs'
  return get<ConfigItem[]>(url)
}

export async function saveConfigApi(data: ConfigSaveInput): Promise<string> {
  return post<string>('/admin/system/configs/save', data)
}

export async function deleteConfigApi(id: string): Promise<void> {
  return del<void>(`/admin/system/configs/${id}`)
}
