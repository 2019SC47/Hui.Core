import { get, post } from '@/utils/request'
import type { PagedResult, PagedRequest } from '@/types/api'

// 契约对齐 Core/modules/WMS：WmsAdminController + WmsAdminDtos.cs（wms.manage）
// 首片仅库位维护与待上架查询，管理端没有执行上架端点，不要扩展路径。

export interface WmsWarehouseOption {
  id: string
  code: string
  name: string
  enabled: boolean
}

export interface WmsLocationZone {
  zoneCode: string
  locationCount: number
}

export interface WmsLocationQuery extends PagedRequest {
  warehouseId?: string
  zoneCode?: string
  keyword?: string
  enabled?: boolean
}

export interface WmsAvailableLocationQuery extends PagedRequest {
  warehouseId: string
  zoneCode?: string
  keyword?: string
}

export interface WmsLocation {
  id: string
  warehouseId: string
  warehouseCode: string
  warehouseName: string
  zoneCode: string
  code: string
  name: string
  capacity?: number | null
  enabled: boolean
  revision: number
  updatedAt?: string | null
}

export interface SaveWmsLocationInput {
  id?: string | null
  expectedRevision?: number
  warehouseId: string
  zoneCode: string
  code: string
  name: string
  capacity?: number | null
  enabled: boolean
}

export interface WmsPutawayTaskQuery extends PagedRequest {
  warehouseId?: string
  keyword?: string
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
  materialSpecification?: string | null
  acceptedQty: number
  stockedQty: number
  pendingQty: number
  status: string
}

export interface WmsLocationOption {
  id: string
  zoneCode: string
  code: string
  name: string
  capacity?: number | null
}

export interface WmsPutawayDraft {
  id: string
  targetLocationId: string
  targetLocationCode: string
  targetLocationName: string
  quantity: number
  note?: string | null
  revision: number
  updatedAt?: string | null
}

export interface WmsPutawayTaskDetail extends WmsPutawayTask {
  suggestedLocations: WmsLocationOption[]
  draft?: WmsPutawayDraft | null
}

export function getWmsWarehouseOptionsApi(keyword?: string): Promise<WmsWarehouseOption[]> {
  return get('/admin/wms/warehouses', keyword ? { keyword } : undefined)
}

export function getWmsLocationZonesApi(warehouseId: string): Promise<WmsLocationZone[]> {
  return get('/admin/wms/locations/zones', { warehouseId })
}

export function getWmsLocationsApi(query: WmsLocationQuery): Promise<PagedResult<WmsLocation>> {
  return get('/admin/wms/locations', query as unknown as Record<string, unknown>)
}

export function getWmsLocationApi(id: string): Promise<WmsLocation> {
  return get(`/admin/wms/locations/${id}`)
}

export function getWmsAvailableLocationsApi(query: WmsAvailableLocationQuery): Promise<PagedResult<WmsLocation>> {
  return get('/admin/wms/locations/available', query as unknown as Record<string, unknown>)
}

export function saveWmsLocationApi(input: SaveWmsLocationInput): Promise<WmsLocation> {
  return post('/admin/wms/locations/save', input)
}

export function getWmsPutawayTasksApi(query: WmsPutawayTaskQuery): Promise<PagedResult<WmsPutawayTask>> {
  return get('/admin/wms/putaway-tasks', query as unknown as Record<string, unknown>)
}

export function getWmsPutawayTaskApi(id: string): Promise<WmsPutawayTaskDetail> {
  return get(`/admin/wms/putaway-tasks/${id}`)
}
