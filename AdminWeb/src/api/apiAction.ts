import { get, post } from '@/utils/request'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

let mockApiActions: ApiActionItem[] = [
  {
    id: 'act-1',
    name: '获取当前用户菜单树',
    controller: 'MenuController',
    action: 'GetMyTreeAsync',
    httpMethod: 'GET',
    url: '/api/v1/admin/system/menus/my-tree',
    authType: 'Authorize',
    permissionCode: 'System.Menu.View',
    enabled: true
  },
  {
    id: 'act-2',
    name: '保存部门信息',
    controller: 'DepartmentController',
    action: 'SaveAsync',
    httpMethod: 'POST',
    url: '/api/v1/admin/system/departments/save',
    authType: 'Authorize',
    permissionCode: 'System.Department.Manage',
    enabled: true
  },
  {
    id: 'act-3',
    name: '获取员工花名册',
    controller: 'EmployeeController',
    action: 'GetListAsync',
    httpMethod: 'GET',
    url: '/api/v1/admin/system/employees',
    authType: 'Authorize',
    permissionCode: 'System.Employee.View',
    enabled: true
  },
  {
    id: 'act-4',
    name: '内部员工登录准备',
    controller: 'InternalAuthController',
    action: 'PrepareAsync',
    httpMethod: 'POST',
    url: '/api/v1/internal/auth/prepare',
    authType: 'AllowAnonymous',
    permissionCode: null,
    enabled: true
  },
  {
    id: 'act-5',
    name: '内部选定组织换票',
    controller: 'InternalAuthController',
    action: 'LoginAsync',
    httpMethod: 'POST',
    url: '/api/v1/internal/auth/login',
    authType: 'AllowAnonymous',
    permissionCode: null,
    enabled: true
  },
  {
    id: 'act-6',
    name: '查询物理存储文件池',
    controller: 'StorageAdminController',
    action: 'GetFilesAsync',
    httpMethod: 'GET',
    url: '/api/v1/admin/storage/files',
    authType: 'Authorize',
    permissionCode: 'Storage.File.View',
    enabled: true
  },
  {
    id: 'act-7',
    name: '定时任务调度执行',
    controller: 'JobAdminController',
    action: 'RunJobAsync',
    httpMethod: 'POST',
    url: '/api/v1/admin/jobs/{id}/run',
    authType: 'Authorize',
    permissionCode: 'Ops.Job.Execute',
    enabled: true
  }
]

export async function getApiActionsApi(): Promise<ApiActionItem[]> {
  if (isMock) {
    return Promise.resolve(JSON.parse(JSON.stringify(mockApiActions)))
  }
  return get<ApiActionItem[]>('/admin/system/api-actions')
}

export async function saveApiActionApi(data: ApiActionSaveInput): Promise<void> {
  if (isMock) {
    const idx = mockApiActions.findIndex(a => a.id === data.id)
    if (idx !== -1) {
      mockApiActions[idx] = {
        ...mockApiActions[idx],
        name: data.name ?? mockApiActions[idx].name,
        permissionCode: data.permissionCode,
        enabled: data.enabled
      }
    }
    return Promise.resolve()
  }
  return post<void>('/admin/system/api-actions/save', data)
}
