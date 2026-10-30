import http from './http'

// 字段与 Core PartnerPurchaseOrderDtos.cs 一一对应，不额外扩大白名单
export interface PartnerPurchaseOrderListDto {
  id: string
  orderNo: string
  supplierName: string
  status: string
  revision: number
  currencyId: string
  currencyCode: string
  orderDate: string
  expectedDate?: string
  approvedAt?: string
}

export interface PartnerPurchaseOrderItemDto {
  id: string
  lineNo: number
  materialId: string
  materialName: string
  specification?: string
  uomId: string
  uomName: string
  orderedQty: number
  receivedQty: number
  unitPrice: number
  taxRate: number
  expectedDate?: string
}

export interface PartnerPurchaseOrderDetailDto extends PartnerPurchaseOrderListDto {
  items: PartnerPurchaseOrderItemDto[]
}

export interface PartnerPurchaseOrderQueryInput {
  pageIndex: number
  pageSize: number
  keyword?: string
  status?: string
}

export interface PartnerPageResult<T> {
  items: T[]
  totalCount: number
  pageIndex: number
  pageSize: number
}

// 服务端只公开这三种已批准履约状态的订单，筛选不能超出该白名单
export const PURCHASE_ORDER_VISIBLE_STATUSES = ['OPEN', 'PARTIALLY_RECEIVED', 'RECEIVED'] as const

export function getPurchaseOrdersApi(input: PartnerPurchaseOrderQueryInput): Promise<PartnerPageResult<PartnerPurchaseOrderListDto>> {
  return http.get('/api/v1/partner/supplier/purchase-orders', { params: input })
}

export function getPurchaseOrderDetailApi(id: string): Promise<PartnerPurchaseOrderDetailDto> {
  return http.get(`/api/v1/partner/supplier/purchase-orders/${id}`)
}
