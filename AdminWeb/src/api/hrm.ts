import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export interface HrmEmployeeQuery {
  pageIndex: number
  pageSize: number
  keyword?: string
  deptId?: string
  state?: number
}

export interface HrmEmployeeDto {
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

export interface HrmAssignmentDto {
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
  createdBy: string
  createdByName?: string | null
  createdAt: string
  updatedAt?: string | null
}

export interface HrmEmployeeDetailDto extends HrmEmployeeDto {
  mobile?: string | null
  email?: string | null
  currentAssignment?: HrmAssignmentDto | null
  assignmentCount: number
  contractCount: number
}

export interface HrmContractAttachmentDto {
  fileId: string
  fileName: string
  fileSize: number
  sortOrder: number
}

export interface HrmContractDto {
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
  attachments: HrmContractAttachmentDto[]
  createdBy: string
  createdByName?: string | null
  createdAt: string
  updatedAt?: string | null
}

export interface HrmDepartmentDto {
  id: string
  code: string
  name: string
  parentId?: string | null
}

export interface HrmCommandResult {
  id: string
  revision: number
  status?: string | null
  replayed: boolean
}

export interface SaveHrmAssignmentInput {
  id?: string | null
  commandId: string
  expectedRevision: number
  employeeId: string
  deptId: string
  jobTitle?: string | null
  effectiveFrom: string
  effectiveTo?: string | null
  changeReason?: string | null
}

export interface SaveHrmContractInput {
  id?: string | null
  commandId: string
  expectedRevision: number
  employeeId: string
  contractNo: string
  contractType?: string | null
  startDate: string
  endDate?: string | null
  signedDate?: string | null
}

export function getHrmEmployeesApi(query: HrmEmployeeQuery) {
  return get<PagedResult<HrmEmployeeDto>>('/admin/hrm/employees', query as unknown as Record<string, unknown>)
}

export function getHrmEmployeeApi(id: string) {
  return get<HrmEmployeeDetailDto>(`/admin/hrm/employees/${id}`)
}

export function getHrmDepartmentsApi() {
  return get<HrmDepartmentDto[]>('/admin/hrm/departments')
}

export function getHrmAssignmentsApi(employeeId: string, query: { pageIndex: number; pageSize: number; status?: string }) {
  return get<PagedResult<HrmAssignmentDto>>(`/admin/hrm/employees/${employeeId}/assignments`, query as unknown as Record<string, unknown>)
}

export function saveHrmAssignmentApi(input: SaveHrmAssignmentInput) {
  return post<HrmCommandResult>('/admin/hrm/assignments/save', input)
}

export function activateHrmAssignmentApi(id: string, input: { commandId: string; expectedRevision: number }) {
  return post<HrmCommandResult>(`/admin/hrm/assignments/${id}/activate`, input)
}

export function getHrmContractsApi(employeeId: string, query: { pageIndex: number; pageSize: number; keyword?: string; status?: string }) {
  return get<PagedResult<HrmContractDto>>(`/admin/hrm/employees/${employeeId}/contracts`, query as unknown as Record<string, unknown>)
}

export function getHrmContractApi(id: string) {
  return get<HrmContractDto>(`/admin/hrm/contracts/${id}`)
}

export function saveHrmContractApi(input: SaveHrmContractInput) {
  return post<HrmCommandResult>('/admin/hrm/contracts/save', input)
}

export function activateHrmContractApi(id: string, input: { commandId: string; expectedRevision: number }) {
  return post<HrmCommandResult>(`/admin/hrm/contracts/${id}/activate`, input)
}

export function terminateHrmContractApi(id: string, input: { commandId: string; expectedRevision: number }) {
  return post<HrmCommandResult>(`/admin/hrm/contracts/${id}/terminate`, input)
}
