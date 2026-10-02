import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'
import type { MasterOption } from '@/api/procurement'

/** 客户下拉候选（/admin/erp/customers），销售订单与销售合同共用 */
export async function loadCustomerOptions(): Promise<MasterOption[]> {
  const result = await get<PagedResult<MasterOption>>('/admin/erp/customers', { enabled: true, pageIndex: 1, pageSize: 500 })
  return result.items.map(item => ({ ...item }))
}

/** 计量单位候选（/admin/erp/uoms），销售订单行回显基础计量 */
export interface UomOption {
  id: string
  code: string
  name: string
}

export async function loadUomOptions(): Promise<UomOption[]> {
  const result = await get<UomOption[]>('/admin/erp/uoms', { enabled: true })
  return (result || []).map(item => ({ ...item }))
}

// ---------------- 销售订单 ----------------

export interface ErpSalesQuery {
  pageIndex: number
  pageSize: number
  customerId?: string
  warehouseId?: string
  status?: string
}

/** 物料候选带基础计量：销售订单行 uomId 必须等于物料 baseUomId（Core 强校验） */
export interface SalesMaterialOption extends MasterOption {
  baseUomId?: string | null
}

export async function loadSalesMaterialOptions(): Promise<SalesMaterialOption[]> {
  const result = await get<PagedResult<SalesMaterialOption>>('/admin/erp/materials', { enabled: true, pageIndex: 1, pageSize: 500 })
  return result.items.map(item => ({ ...item }))
}

export interface ErpSalesOrderLineInput {
  materialId: string
  uomId: string
  quantity: number
  unitPrice: number
}

export interface CreateErpSalesOrderInput {
  customerId: string
  projectId?: string | null
  orderDate: string
  items: ErpSalesOrderLineInput[]
}

export interface ErpSalesOrderLine {
  id: string
  lineNo: number
  materialId: string
  uomId: string
  quantity: number
  deliveredQty: number
  unitPrice: number
}

export interface ErpSalesOrderRow {
  id: string
  orderNo: string
  customerId: string
  projectId?: string | null
  orderDate: string
  status: string
  revision: number
  createdAt: string
  items?: ErpSalesOrderLine[]
}

export function getSalesOrdersApi(query: ErpSalesQuery): Promise<PagedResult<ErpSalesOrderRow>> {
  return get('/admin/erp/sales-orders', query as unknown as Record<string, unknown>)
}

export function getSalesOrderApi(id: string): Promise<ErpSalesOrderRow> {
  return get(`/admin/erp/sales-orders/${id}`)
}

export function createSalesOrderApi(input: CreateErpSalesOrderInput): Promise<string> {
  return post('/admin/erp/sales-orders/save', input)
}

// ---------------- 发货单 ----------------

export interface ErpDeliveryLineInput {
  salesOrderItemId: string
  quantity: number
}

export interface CreateErpDeliveryInput {
  salesOrderId: string
  warehouseId: string
  items: ErpDeliveryLineInput[]
}

export interface ErpDeliveryLine {
  id: string
  lineNo: number
  salesOrderItemId: string
  materialId: string
  quantity: number
}

export interface ErpDeliveryRow {
  id: string
  deliveryNo: string
  salesOrderId: string
  warehouseId: string
  status: string
  revision: number
  createdAt: string
  postedAt?: string | null
  items?: ErpDeliveryLine[]
}

export function getDeliveriesApi(query: ErpSalesQuery): Promise<PagedResult<ErpDeliveryRow>> {
  return get('/admin/erp/deliveries', query as unknown as Record<string, unknown>)
}

export function getDeliveryApi(id: string): Promise<ErpDeliveryRow> {
  return get(`/admin/erp/deliveries/${id}`)
}

export function createDeliveryApi(input: CreateErpDeliveryInput): Promise<string> {
  return post('/admin/erp/deliveries/save', input)
}

export function postDeliveryApi(id: string, input: { commandId: string; expectedRevision: number }): Promise<void> {
  return post(`/admin/erp/deliveries/${id}/post`, input)
}
