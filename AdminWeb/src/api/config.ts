import { get, post, del } from '@/utils/request'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

let mockConfigs: ConfigItem[] = [
  {
    id: 'cfg-1',
    configKey: 'site.title',
    configValue: 'Aster 智能企业协同系统',
    groupCode: 'System',
    description: '站点公共全称与浏览器标题',
    isPublic: true,
    enabled: true
  },
  {
    id: 'cfg-2',
    configKey: 'site.copyright',
    configValue: 'Copyright © 2026 Aster Team. All rights reserved.',
    groupCode: 'System',
    description: '页面底部版权信息',
    isPublic: true,
    enabled: true
  },
  {
    id: 'cfg-3',
    configKey: 'security.password.min_length',
    configValue: '6',
    groupCode: 'Security',
    description: '密码最小字符长度要求',
    isPublic: false,
    enabled: true
  },
  {
    id: 'cfg-4',
    configKey: 'security.login.max_retry',
    configValue: '5',
    groupCode: 'Security',
    description: '登录失败重试最大锁定阈值',
    isPublic: false,
    enabled: true
  },
  {
    id: 'cfg-5',
    configKey: 'storage.max_upload_size_mb',
    configValue: '100',
    groupCode: 'Storage',
    description: '单文件最大允许上传体积 (MB)',
    isPublic: true,
    enabled: true
  },
  {
    id: 'cfg-6',
    configKey: 'community.board.audit_mode',
    configValue: 'post_audit',
    groupCode: 'Community',
    description: '论坛帖子审核策略 (pre_audit: 先审后发, post_audit: 先发后审)',
    isPublic: false,
    enabled: true
  }
]

export async function getConfigsApi(groupCode?: string): Promise<ConfigItem[]> {
  if (isMock) {
    let list = [...mockConfigs]
    if (groupCode) {
      list = list.filter(c => c.groupCode === groupCode)
    }
    return Promise.resolve(JSON.parse(JSON.stringify(list)))
  }
  const url = groupCode ? `/admin/system/configs?groupCode=${encodeURIComponent(groupCode)}` : '/admin/system/configs'
  return get<ConfigItem[]>(url)
}

export async function saveConfigApi(data: ConfigSaveInput): Promise<string> {
  if (isMock) {
    if (data.id) {
      const idx = mockConfigs.findIndex(c => c.id === data.id)
      if (idx !== -1) {
        mockConfigs[idx] = { ...mockConfigs[idx], ...data } as ConfigItem
        return Promise.resolve(data.id)
      }
    }
    const newId = `cfg-${Date.now()}`
    mockConfigs.push({
      ...data,
      id: newId
    } as ConfigItem)
    return Promise.resolve(newId)
  }
  return post<string>('/admin/system/configs/save', data)
}

export async function deleteConfigApi(id: string): Promise<void> {
  if (isMock) {
    mockConfigs = mockConfigs.filter(c => c.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/system/configs/${id}`)
}
