import { get, post } from './client'

export interface PagedResult<T> {
  items: T[]
  totalCount: number
  pageIndex?: number
  pageSize?: number
}

export interface MyProfile {
  id: string
  employeeNo: string
  name: string
  deptName?: string | null
  jobTitle?: string | null
  state: number
  joinedAt?: string | null
  leftAt?: string | null
  mobile?: string | null
  email?: string | null
  currentAssignment?: MyAssignment | null
  assignmentCount: number
  contractCount: number
}

export interface MyAssignment {
  id: string
  deptName: string
  jobTitle?: string | null
  effectiveFrom: string
  effectiveTo?: string | null
  status: string
}

export interface MyContractAttachment {
  fileId: string
  fileName: string
  fileSize: number
}

export interface MyContract {
  id: string
  contractNo: string
  contractType: string
  startDate: string
  endDate?: string | null
  signedDate?: string | null
  status: string
  attachments: MyContractAttachment[]
}

export interface Employee {
  id: string
  userId: string
  employeeNo: string
  name: string
  deptId: string
  deptName?: string | null
  jobTitle?: string | null
  state: number
  joinedAt?: string | null
  leftAt?: string | null
}

export interface Assignment {
  id: string
  employeeId: string
  deptId: string
  deptName: string
  jobTitle?: string | null
  effectiveFrom: string
  effectiveTo?: string | null
  changeReason?: string | null
  status: string
  revision: number
  createdByName?: string | null
  createdAt: string
}

export interface Contract {
  id: string
  employeeId: string
  employeeNo: string
  employeeName: string
  contractNo: string
  contractType: string
  startDate: string
  endDate?: string | null
  signedDate?: string | null
  status: string
  revision: number
  attachmentCount: number
  attachments: MyContractAttachment[]
  createdByName?: string | null
  createdAt: string
}

export interface Department {
  id: string
  code: string
  name: string
}

export interface CommandResult {
  id: string
  revision: number
  status?: string | null
  replayed: boolean
}

export function getMyProfileApi() {
  return get<MyProfile>('/hrm/me/profile')
}

export function getMyAssignmentsApi(params: { pageIndex: number; pageSize: number }) {
  return get<PagedResult<MyAssignment>>('/hrm/me/assignments', params)
}

export function getMyContractsApi(params: { pageIndex: number; pageSize: number }) {
  return get<PagedResult<MyContract>>('/hrm/me/contracts', params)
}

export function getEmployeesApi(params: { pageIndex: number; pageSize: number; keyword?: string; deptId?: string; state?: number }) {
  return get<PagedResult<Employee>>('/admin/hrm/employees', params)
}

export function getDepartmentsApi() {
  return get<Department[]>('/admin/hrm/departments')
}

export function getAssignmentsApi(employeeId: string, params: { pageIndex: number; pageSize: number }) {
  return get<PagedResult<Assignment>>(`/admin/hrm/employees/${employeeId}/assignments`, params)
}

export function getContractsApi(employeeId: string, params: { pageIndex: number; pageSize: number }) {
  return get<PagedResult<Contract>>(`/admin/hrm/employees/${employeeId}/contracts`, params)
}

export function saveAssignmentApi(input: Record<string, unknown>) {
  return post<CommandResult>('/admin/hrm/assignments/save', input)
}

export function activateAssignmentApi(id: string, input: { commandId: string; expectedRevision: number }) {
  return post<CommandResult>(`/admin/hrm/assignments/${id}/activate`, input)
}

export function saveContractApi(input: Record<string, unknown>) {
  return post<CommandResult>('/admin/hrm/contracts/save', input)
}

export function activateContractApi(id: string, input: { commandId: string; expectedRevision: number }) {
  return post<CommandResult>(`/admin/hrm/contracts/${id}/activate`, input)
}

export function terminateContractApi(id: string, input: { commandId: string; expectedRevision: number }) {
  return post<CommandResult>(`/admin/hrm/contracts/${id}/terminate`, input)
}
