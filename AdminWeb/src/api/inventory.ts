import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

let mockInventories: InventoryItem[] = [
  {
    id: 'inv-1',
    materialCode: 'MAT-STL-001',
    name: 'EH36 高强度高韧性船舶船体特厚钢板',
    spec: '30mm * 2500mm * 12000mm',
    unit: '吨',
    category: 'raw',
    quantity: 128.5,
    minSafetyStock: 30,
    warehouseCode: 'WH-01-A (主料场)',
    locationCode: 'LOC-A-12',
    stockStatus: 'normal',
    updatedAt: '2026-09-25 09:30:00'
  },
  {
    id: 'inv-2',
    materialCode: 'MAT-PIP-002',
    name: '钛合金耐腐蚀高压海水管路主接头',
    spec: 'DN150 PN25 TA2',
    unit: '件',
    category: 'spare',
    quantity: 6,
    minSafetyStock: 10,
    warehouseCode: 'WH-02-B (备件库)',
    locationCode: 'LOC-B-05',
    stockStatus: 'warning',
    updatedAt: '2026-09-24 16:00:00'
  },
  {
    id: 'inv-3',
    materialCode: 'DEV-LSR-003',
    name: '工业级数控三维光纤激光切割工作站',
    spec: '12000W 交换工作台',
    unit: '台',
    category: 'device',
    quantity: 2,
    minSafetyStock: 1,
    warehouseCode: 'WH-03-C (重装区)',
    locationCode: 'LOC-C-01',
    stockStatus: 'normal',
    updatedAt: '2026-09-25 11:20:00'
  },
  {
    id: 'inv-4',
    materialCode: 'MAT-WLD-004',
    name: '低合金高强钢超低氢碱性焊条',
    spec: 'CHE557 4.0mm',
    unit: '箱',
    category: 'consumable',
    quantity: 3,
    minSafetyStock: 15,
    warehouseCode: 'WH-01-A (主料场)',
    locationCode: 'LOC-A-03',
    stockStatus: 'critical',
    updatedAt: '2026-09-25 14:00:00'
  }
]

export async function getInventoriesApi(params: InventoryQueryRequest): Promise<PagedResult<InventoryItem>> {
  if (isMock) {
    let list = [...mockInventories]
    if (params.category) list = list.filter(i => i.category === params.category)
    if (params.stockStatus) list = list.filter(i => i.stockStatus === params.stockStatus)
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(i => i.name.toLowerCase().includes(kw) || i.materialCode.toLowerCase().includes(kw) || i.spec.toLowerCase().includes(kw))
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
  return get<PagedResult<InventoryItem>>('/admin/erp/inventories', params as Record<string, unknown>)
}

export async function saveInventoryApi(data: InventorySaveInput): Promise<string> {
  if (isMock) {
    if (data.id) {
      const idx = mockInventories.findIndex(i => i.id === data.id)
      if (idx !== -1) {
        const stockStatus = data.quantity <= data.minSafetyStock * 0.5 ? 'critical' : data.quantity < data.minSafetyStock ? 'warning' : 'normal'
        mockInventories[idx] = {
          ...mockInventories[idx],
          materialCode: data.materialCode,
          name: data.name,
          spec: data.spec,
          unit: data.unit,
          category: data.category,
          quantity: data.quantity,
          minSafetyStock: data.minSafetyStock,
          warehouseCode: data.warehouseCode,
          locationCode: data.locationCode,
          id: data.id,
          stockStatus,
          updatedAt: new Date().toISOString()
        }
        return Promise.resolve(data.id)
      }
    }
    const newId = `inv-${Date.now()}`
    const stockStatus = data.quantity <= data.minSafetyStock * 0.5 ? 'critical' : data.quantity < data.minSafetyStock ? 'warning' : 'normal'
    mockInventories.push({
      id: newId,
      materialCode: data.materialCode,
      name: data.name,
      spec: data.spec,
      unit: data.unit,
      category: data.category,
      quantity: data.quantity,
      minSafetyStock: data.minSafetyStock,
      warehouseCode: data.warehouseCode,
      locationCode: data.locationCode,
      stockStatus,
      updatedAt: new Date().toISOString()
    })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/erp/inventories/save', data)
}

export async function deleteInventoryApi(id: string): Promise<void> {
  if (isMock) {
    mockInventories = mockInventories.filter(i => i.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/erp/inventories/${id}`)
}
