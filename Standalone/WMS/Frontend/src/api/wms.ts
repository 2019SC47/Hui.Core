import { get, post, put, type PageResult } from './client'
import type { TokenResult } from '../auth'

export interface WmsWarehouseOption {
  id: string
  code: string
  name: string
  enabled: boolean
}

export interface WmsLocation {
  id: string
  warehouseId: string
  warehouseCode: string
  warehouseName: string
  zoneCode: string
  code: string
  name: string
  capacity: number | null
  enabled: boolean
  revision: number
  updatedAt: string | null
}

export interface SaveWmsLocationInput {
  id?: string | null
  expectedRevision?: number | null
  warehouseId: string
  zoneCode: string
  code: string
  name: string
  capacity?: number | null
  enabled: boolean
}

export interface WmsLocationOption {
  id: string
  zoneCode: string
  code: string
  name: string
  capacity: number | null
}

export interface WmsPutawayDraft {
  id: string
  targetLocationId: string
  targetLocationCode: string
  targetLocationName: string
  quantity: number
  note: string | null
  revision: number
  updatedAt: string | null
}

export interface WmsPutawayTask {
  id: string
  receiptId: string
  receiptNo: string
  receiptDate: string
  warehouseId: string
  warehouseCode: string
  warehouseName: string
  lineNo: number
  materialId: string
  materialCode: string
  materialName: string
  materialSpecification: string | null
  acceptedQty: number
  stockedQty: number
  pendingQty: number
  status: string
}

export interface WmsPutawayTaskDetail extends WmsPutawayTask {
  suggestedLocations: WmsLocationOption[]
  draft: WmsPutawayDraft | null
}

export interface WmsLocationZone {
  zoneCode: string
  locationCount: number
}

export interface WmsLoginOrg {
  employeeId: string
  orgId: string
  orgName: string
  topDeptId: string
  topDeptName: string
  deptId: string
  deptName: string
}

export interface WmsPrepareLoginResult {
  loginTicket: string
  expiresAt: string
  organizations: WmsLoginOrg[]
}

export function prepareInternalAuthApi(account: string, password: string): Promise<WmsPrepareLoginResult> {
  return post<WmsPrepareLoginResult>('/internal/auth/prepare', { account, password })
}

export function internalLoginApi(loginTicket: string, orgId: string): Promise<TokenResult> {
  return post<TokenResult>('/internal/auth/login', { loginTicket, orgId })
}

export function getWarehouseOptionsApi(keyword?: string): Promise<WmsWarehouseOption[]> {
  return get<WmsWarehouseOption[]>('/admin/wms/warehouses', { keyword: keyword || undefined })
}

export function getLocationZonesApi(warehouseId: string): Promise<WmsLocationZone[]> {
  return get<WmsLocationZone[]>('/admin/wms/locations/zones', { warehouseId })
}

export function getLocationsApi(params: {
  warehouseId?: string
  zoneCode?: string
  keyword?: string
  enabled?: boolean
  pageIndex: number
  pageSize: number
}): Promise<PageResult<WmsLocation>> {
  return get<PageResult<WmsLocation>>('/admin/wms/locations', params)
}

export function saveLocationApi(input: SaveWmsLocationInput): Promise<WmsLocation> {
  return post<WmsLocation>('/admin/wms/locations/save', input)
}

export function getPutawayTasksApi(params: {
  warehouseId?: string
  keyword?: string
  pageIndex: number
  pageSize: number
}): Promise<PageResult<WmsPutawayTask>> {
  return get<PageResult<WmsPutawayTask>>('/admin/wms/putaway-tasks', { ...params, status: 'PENDING' })
}

export function getPutawayTaskApi(id: string): Promise<WmsPutawayTaskDetail> {
  return get<WmsPutawayTaskDetail>(`/admin/wms/putaway-tasks/${id}`)
}
