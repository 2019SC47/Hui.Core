import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

let mockResources: I18nResourceItem[] = [
  {
    id: 'i18n-1',
    systemCode: 'Admin',
    resourceKey: 'common.login.title',
    language: 'zh-CN',
    value: '企业智能综合管理平台',
    updatedAt: '2026-09-25 10:00:00'
  },
  {
    id: 'i18n-2',
    systemCode: 'Admin',
    resourceKey: 'common.login.title',
    language: 'en-US',
    value: 'Enterprise Integrated Management Platform',
    updatedAt: '2026-09-25 10:00:00'
  },
  {
    id: 'i18n-3',
    systemCode: 'Admin',
    resourceKey: 'menu.system.org',
    language: 'zh-CN',
    value: '组织架构',
    updatedAt: '2026-09-25 10:00:00'
  },
  {
    id: 'i18n-4',
    systemCode: 'Admin',
    resourceKey: 'menu.system.org',
    language: 'en-US',
    value: 'Organization',
    updatedAt: '2026-09-25 10:00:00'
  },
  {
    id: 'i18n-5',
    systemCode: 'Web',
    resourceKey: 'nav.chat',
    language: 'zh-CN',
    value: '即时聊天',
    updatedAt: '2026-09-25 11:30:00'
  },
  {
    id: 'i18n-6',
    systemCode: 'Web',
    resourceKey: 'nav.chat',
    language: 'en-US',
    value: 'Real-time Chat',
    updatedAt: '2026-09-25 11:30:00'
  }
]

export async function getI18nListApi(params: I18nQueryRequest): Promise<PagedResult<I18nResourceItem>> {
  if (isMock) {
    let list = [...mockResources]
    if (params.systemCode) {
      list = list.filter(r => r.systemCode === params.systemCode)
    }
    if (params.language) {
      list = list.filter(r => r.language === params.language)
    }
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(r => r.resourceKey.toLowerCase().includes(kw) || r.value.toLowerCase().includes(kw))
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
  return get<PagedResult<I18nResourceItem>>('/admin/system/i18n', params as Record<string, unknown>)
}

export async function saveI18nApi(data: I18nSaveInput): Promise<string> {
  if (isMock) {
    if (data.id) {
      const idx = mockResources.findIndex(r => r.id === data.id)
      if (idx !== -1) {
        mockResources[idx] = {
          ...mockResources[idx],
          systemCode: data.systemCode,
          resourceKey: data.resourceKey,
          language: data.language,
          value: data.value,
          updatedAt: new Date().toISOString()
        }
        return Promise.resolve(data.id)
      }
    }
    const newId = `i18n-${Date.now()}`
    mockResources.push({
      id: newId,
      systemCode: data.systemCode,
      resourceKey: data.resourceKey,
      language: data.language,
      value: data.value,
      updatedAt: new Date().toISOString()
    })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/system/i18n/save', data)
}

export async function deleteI18nApi(id: string): Promise<void> {
  if (isMock) {
    mockResources = mockResources.filter(r => r.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/system/i18n/${id}`)
}
