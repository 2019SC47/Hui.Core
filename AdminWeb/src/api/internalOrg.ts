import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

// -------------------------------------------------------------
// 0. 组织架构管理 (/api/v1/admin/system/orgs)
// -------------------------------------------------------------
export interface OrgItem {
  id: string
  parentId?: string | null
  code: string
  name: string
  type?: string
  sort: number
  enabled: boolean
  remark?: string
  children?: OrgItem[]
}

export interface OrgSaveInput {
  id?: string | null
  parentId?: string | null
  code: string
  name: string
  type?: string
  sort: number
  enabled: boolean
  remark?: string
}

// -------------------------------------------------------------
// 1. 部门管理 (/api/v1/admin/system/departments)
// -------------------------------------------------------------
export interface DepartmentItem {
  id: string
  orgId: string
  parentId?: string | null
  code: string
  name: string
  sort: number
  enabled: boolean
  createdAt: string
  children?: DepartmentItem[]
}

export interface DepartmentSaveInput {
  id?: string | null
  orgId: string
  parentId?: string | null
  code: string
  name: string
  sort: number
  enabled: boolean
}

// -------------------------------------------------------------
// 2. 员工管理 (/api/v1/admin/system/employees)
// -------------------------------------------------------------
export interface EmployeeItem {
  id: string
  userId: string
  account?: string
  orgId: string
  orgName?: string
  topDeptId?: string
  deptId: string
  deptName?: string
  employeeNo: string
  name: string
  jobTitle?: string
  mobile?: string
  email?: string
  state: number // 1: 在职, 0: 离职/禁用
  joinedAt?: string
  leftAt?: string
  createdAt: string
}

export interface EmployeeQueryRequest extends PagedRequest {
  orgId?: string
  deptId?: string
  keyword?: string
  state?: number
}

export interface EmployeeSaveInput {
  id?: string | null
  userId?: string
  createAccount?: boolean
  account?: string
  password?: string
  orgId: string
  deptId: string
  employeeNo: string
  name: string
  jobTitle?: string
  mobile?: string
  email?: string
  state: number
  joinedAt?: string
}

// Mock 数据源
let mockDepartments: DepartmentItem[] = [
  {
    id: 'dept-1',
    orgId: 'org-1',
    parentId: null,
    code: 'TECH',
    name: '技术研发中心',
    sort: 10,
    enabled: true,
    createdAt: '2026-09-24 10:00:00',
    children: [
      {
        id: 'dept-1-1',
        orgId: 'org-1',
        parentId: 'dept-1',
        code: 'FRONT',
        name: '前端工程组',
        sort: 1,
        enabled: true,
        createdAt: '2026-09-24 10:00:00'
      },
      {
        id: 'dept-1-2',
        orgId: 'org-1',
        parentId: 'dept-1',
        code: 'BACK',
        name: '后端架构组',
        sort: 2,
        enabled: true,
        createdAt: '2026-09-24 10:00:00'
      }
    ]
  },
  {
    id: 'dept-2',
    orgId: 'org-1',
    parentId: null,
    code: 'OPS_DEPT',
    name: '运维保障中心',
    sort: 20,
    enabled: true,
    createdAt: '2026-09-24 10:00:00'
  }
]

let mockEmployees: EmployeeItem[] = [
  {
    id: 'emp-101',
    userId: '018f0000-0000-7000-8000-000000000001',
    account: 'admin',
    orgId: 'org-1',
    orgName: 'PEMS 集团总公司',
    deptId: 'dept-1',
    deptName: '技术研发中心',
    employeeNo: 'EMP0001',
    name: '系统管理员',
    jobTitle: '技术架构总监',
    mobile: '13800138000',
    email: 'admin@pems.local',
    state: 1,
    joinedAt: '2026-01-01',
    createdAt: '2026-01-01 09:00:00'
  },
  {
    id: 'emp-102',
    userId: '018f0000-0000-7000-8000-000000000002',
    account: 'user',
    orgId: 'org-1',
    orgName: 'PEMS 集团总公司',
    deptId: 'dept-1-1',
    deptName: '前端工程组',
    employeeNo: 'EMP0002',
    name: '开发测试员',
    jobTitle: '高级前端工程师',
    mobile: '13900139000',
    email: 'user@pems.local',
    state: 1,
    joinedAt: '2026-03-15',
    createdAt: '2026-03-15 09:00:00'
  }
]

// 接口方法
export async function getDepartmentsApi(orgId: string): Promise<DepartmentItem[]> {
  if (isMock) {
    return Promise.resolve(JSON.parse(JSON.stringify(mockDepartments.filter(d => d.orgId === orgId))))
  }
  return get<DepartmentItem[]>(`/admin/system/departments?orgId=${orgId}`)
}

export async function saveDepartmentApi(data: DepartmentSaveInput): Promise<string> {
  if (isMock) {
    if (data.id) {
      return Promise.resolve(data.id)
    }
    const newId = `dept-${Date.now()}`
    return Promise.resolve(newId)
  }
  return post<string>('/admin/system/departments/save', data)
}

export async function deleteDepartmentApi(id: string): Promise<void> {
  if (isMock) {
    return Promise.resolve()
  }
  return del<void>(`/admin/system/departments/${id}`)
}

export async function getEmployeesApi(params: EmployeeQueryRequest): Promise<PagedResult<EmployeeItem>> {
  if (isMock) {
    let list = [...mockEmployees]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(e => e.name.toLowerCase().includes(kw) || e.employeeNo.toLowerCase().includes(kw) || e.mobile?.includes(kw))
    }
    if (params.state !== undefined && params.state !== null) {
      list = list.filter(e => e.state === params.state)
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
  return get<PagedResult<EmployeeItem>>('/admin/system/employees', params as Record<string, unknown>)
}

export async function saveEmployeeApi(data: EmployeeSaveInput): Promise<string> {
  if (isMock) {
    if (data.id) {
      const idx = mockEmployees.findIndex(e => e.id === data.id)
      if (idx !== -1) {
        mockEmployees[idx] = { ...mockEmployees[idx], ...data } as EmployeeItem
        return Promise.resolve(data.id)
      }
    }
    const newId = `emp-${Date.now()}`
    mockEmployees.push({
      ...data,
      id: newId,
      userId: data.userId || `u-${Date.now()}`,
      orgName: 'PEMS 集团总公司',
      deptName: '技术研发中心',
      createdAt: new Date().toISOString()
    })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/system/employees/save', data)
}

export async function deleteEmployeeApi(id: string): Promise<void> {
  if (isMock) {
    mockEmployees = mockEmployees.filter(e => e.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/system/employees/${id}`)
}

// -------------------------------------------------------------
// 3. 组织架构 API (/api/v1/admin/system/orgs)
// -------------------------------------------------------------
let mockOrgs: OrgItem[] = [
  {
    id: 'org-1',
    parentId: null,
    code: 'HQ',
    name: 'PEMS 集团总公司',
    type: '总公司',
    sort: 1,
    enabled: true,
    remark: '平台最高运营与决策管理实体',
    children: [
      {
        id: 'org-2',
        parentId: 'org-1',
        code: 'BRANCH_SH',
        name: '上海技术创新研发中心',
        type: '研发中心',
        sort: 1,
        enabled: true,
        remark: '华东区域核心研发团队'
      },
      {
        id: 'org-3',
        parentId: 'org-1',
        code: 'BRANCH_SZ',
        name: '深圳数字智能运营事业群',
        type: '事业群',
        sort: 2,
        enabled: true,
        remark: '华南区域业务与数字出海运营'
      }
    ]
  }
]

export async function getOrgsApi(): Promise<OrgItem[]> {
  if (isMock) {
    return Promise.resolve(JSON.parse(JSON.stringify(mockOrgs)))
  }
  return get<OrgItem[]>('/admin/system/orgs')
}

export async function saveOrgApi(data: OrgSaveInput): Promise<string> {
  if (isMock) {
    if (data.id) {
      return Promise.resolve(data.id)
    }
    const newId = `org-${Date.now()}`
    const newOrg: OrgItem = {
      ...data,
      id: newId
    }
    if (data.parentId) {
      const parent = mockOrgs.find(o => o.id === data.parentId)
      if (parent) {
        parent.children = parent.children || []
        parent.children.push(newOrg)
      } else {
        mockOrgs.push(newOrg)
      }
    } else {
      mockOrgs.push(newOrg)
    }
    return Promise.resolve(newId)
  }
  return post<string>('/admin/system/orgs/save', data)
}

export async function deleteOrgApi(id: string): Promise<void> {
  if (isMock) {
    mockOrgs = mockOrgs.filter(o => o.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/system/orgs/${id}`)
}

