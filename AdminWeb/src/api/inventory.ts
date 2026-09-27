import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

export interface InventoryItem {
  id: string
  materialCode: string
  name: string
  spec: string
  unit: string
  category: 'raw' | 'device' | 'consumable' | 'spare'
  quantity: number
  minSafetyStock: number
  warehouseCode: string
  locationCode: string
  stockStatus: 'normal' | 'warning' | 'critical'
  updatedAt: string
}

export interface InventoryQueryRequest extends PagedRequest {
  category?: string
  stockStatus?: string
  keyword?: string
}

export interface InventorySaveInput {
  id?: string | null
  materialCode: string
  name: string
  spec: string
  unit: string
  category: 'raw' | 'device' | 'consumable' | 'spare'
  quantity: number
  minSafetyStock: number
  warehouseCode: string
  locationCode: string
}

export async function getInventoriesApi(params: InventoryQueryRequest): Promise<PagedResult<InventoryItem>> {
  return get<PagedResult<InventoryItem>>('/admin/erp/inventories', params as Record<string, unknown>)
}

export async function saveInventoryApi(data: InventorySaveInput): Promise<string> {
  return post<string>('/admin/erp/inventories/save', data)
}

export async function deleteInventoryApi(id: string): Promise<void> {
  return del<void>(`/admin/erp/inventories/${id}`)
}
