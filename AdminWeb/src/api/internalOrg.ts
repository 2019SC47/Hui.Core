import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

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


// 接口方法
export async function getDepartmentsApi(orgId: string): Promise<DepartmentItem[]> {
  return get<DepartmentItem[]>(`/admin/system/departments?orgId=${orgId}`)
}

export async function saveDepartmentApi(data: DepartmentSaveInput): Promise<string> {
  return post<string>('/admin/system/departments/save', data)
}

export async function deleteDepartmentApi(id: string): Promise<void> {
  return del<void>(`/admin/system/departments/${id}`)
}

export async function getEmployeesApi(params: EmployeeQueryRequest): Promise<PagedResult<EmployeeItem>> {
  return get<PagedResult<EmployeeItem>>('/admin/system/employees', params as Record<string, unknown>)
}

export async function saveEmployeeApi(data: EmployeeSaveInput): Promise<string> {
  return post<string>('/admin/system/employees/save', data)
}

export async function deleteEmployeeApi(id: string): Promise<void> {
  return del<void>(`/admin/system/employees/${id}`)
}

// -------------------------------------------------------------
// 3. 组织架构 API (/api/v1/admin/system/orgs)
// -------------------------------------------------------------

export async function getOrgsApi(): Promise<OrgItem[]> {
  return get<OrgItem[]>('/admin/system/orgs')
}

export async function saveOrgApi(data: OrgSaveInput): Promise<string> {
  return post<string>('/admin/system/orgs/save', data)
}

export async function deleteOrgApi(id: string): Promise<void> {
  return del<void>(`/admin/system/orgs/${id}`)
}
