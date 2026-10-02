import { get, post, del } from '@/utils/request'
import type { PagedResult } from '@/types/api'

// 类目相关
export interface MallCategoryItem {
  id: string
  parentId?: string | null
  name: string
  icon?: string | null
  sort: number
  enabled?: boolean
  children?: MallCategoryItem[]
}

export interface SaveMallCategoryInput {
  id?: string
  parentId?: string | null
  name: string
  icon?: string | null
  sort: number
  enabled?: boolean
}

// IP 专区相关
export interface MallIpItem {
  id: string
  name: string
  cover?: string | null
  description?: string | null
  sort?: number
  enabled?: boolean
}

export interface SaveMallIpInput {
  id?: string
  name: string
  cover?: string | null
  description?: string | null
  sort: number
  enabled?: boolean
}

// 商品与 SKU
export interface MallSkuItem {
  id: string
  productId?: string
  skuName: string
  specValuesJson?: string | null
  price: number
  memberPrice?: number
  memberDiscountRate?: number
  originalPrice?: number | null
  availableStock?: number
  stock?: number
  soldCount?: number
  depositAmount?: number | null
  finalAmount?: number | null
  finalPayStart?: string | null
  finalPayEnd?: string | null
  enabled?: boolean
  sort?: number
}

export interface SaveMallSkuInput {
  id?: string
  productId: string
  skuName: string
  specValuesJson?: string | null
  price: number
  originalPrice?: number | null
  stock: number
  depositAmount?: number | null
  finalAmount?: number | null
  finalPayStart?: string | null
  finalPayEnd?: string | null
  enabled: boolean
  sort: number
}

export interface MallProductItem {
  id: string
  categoryId: string
  categoryName?: string
  ipId?: string | null
  ipName?: string | null
  name: string
  subtitle?: string | null
  cover?: string | null
  saleType: number // 1: 现货, 2: 预售
  status?: number // 1: 上架, 0: 下架
  minPrice: number
  minMemberPrice: number
  memberDiscountRate: number
  minDepositAmount?: number | null
  soldCount: number
  isRecommend: boolean
  isNew: boolean
  sort?: number
}

export interface MallProductDetail extends MallProductItem {
  detailContent?: string | null
  skus: MallSkuItem[]
}

export interface MallProductQueryParams {
  categoryId?: string
  ipId?: string
  status?: number
  keyword?: string
  pageIndex?: number
  pageSize?: number
}

export interface SaveMallProductInput {
  id?: string
  categoryId: string
  ipId?: string | null
  name: string
  subtitle?: string | null
  cover?: string | null
  detailContent?: string | null
  saleType: number
  status: number
  isRecommend: boolean
  isNew: boolean
  sort: number
}

// 订单履约
export interface MallOrderItemProduct {
  productId: string
  skuId: string
  productName: string
  skuName: string
  cover?: string | null
  specJson?: string | null
  originalUnitPrice: number
  payUnitPrice: number
  discountAmount: number
  unitPrice: number
  depositAmount?: number | null
  finalAmount?: number | null
  quantity: number
  totalAmount: number
}

export interface MallDeliveryInfo {
  company: string
  trackingNo: string
  shippedAt: string
}

export interface MallOrderItem {
  id: string
  orderNo: string
  originalAmount: number
  memberDiscountAmount: number
  memberLevel: string
  memberDiscountRate: number
  totalAmount: number
  payableAmount: number
  paidAmount: number
  orderStatus: number // 10: 待支付, 20: 待发货, 30: 已发货, 40: 已完成, 90: 已取消
  paymentStatus: number // 0: 未支付, 1: 定金已付, 2: 已全额支付, 9: 已退款
  preorderStatus: number
  expireAt?: string | null
  finalPayStartAt?: string | null
  finalPayEndAt?: string | null
  createdAt: string
  shippedAt?: string | null
  items: MallOrderItemProduct[]
}

export interface MallOrderDetail extends MallOrderItem {
  receiverName: string
  receiverPhone: string
  receiverAddress: string
  remark?: string | null
  delivery?: MallDeliveryInfo | null
}

export interface MallOrderQueryParams {
  orderNo?: string
  userId?: string
  orderStatus?: number
  paymentStatus?: number
  pageIndex?: number
  pageSize?: number
}

export interface ConfirmPaymentInput {
  stage?: string
  provider: string
  transactionNo?: string
  amount: number
}

export interface ShipOrderInput {
  company: string
  trackingNo: string
}


// ====================== API 接口实现 ======================

// 类目
export function getMallCategoriesApi(): Promise<MallCategoryItem[]> {
  return get<MallCategoryItem[]>('/admin/mall/categories')
}

export function saveMallCategoryApi(data: SaveMallCategoryInput): Promise<string> {
  return post<string>('/admin/mall/categories/save', data)
}

export function deleteMallCategoryApi(id: string): Promise<void> {
  return del<void>(`/admin/mall/categories/${id}`)
}

// IP 专区
export function getMallIpsApi(): Promise<MallIpItem[]> {
  return get<MallIpItem[]>('/admin/mall/ips')
}

export function saveMallIpApi(data: SaveMallIpInput): Promise<string> {
  return post<string>('/admin/mall/ips/save', data)
}

export function deleteMallIpApi(id: string): Promise<void> {
  return del<void>(`/admin/mall/ips/${id}`)
}

// 商品与 SKU
export function getMallProductsApi(params: MallProductQueryParams): Promise<PagedResult<MallProductItem>> {
  return get<PagedResult<MallProductItem>>('/admin/mall/products', params as unknown as Record<string, unknown>)
}

export function getMallProductDetailApi(id: string): Promise<MallProductDetail> {
  return get<MallProductDetail>(`/admin/mall/products/${id}`)
}

export function saveMallProductApi(data: SaveMallProductInput): Promise<string> {
  return post<string>('/admin/mall/products/save', data)
}

export function deleteMallProductApi(id: string): Promise<void> {
  return del<void>(`/admin/mall/products/${id}`)
}

// SKU
export function saveMallSkuApi(data: SaveMallSkuInput): Promise<string> {
  return post<string>('/admin/mall/skus/save', data)
}

export function deleteMallSkuApi(id: string): Promise<void> {
  return del<void>(`/admin/mall/skus/${id}`)
}

// 订单
export function getMallOrdersApi(params: MallOrderQueryParams): Promise<PagedResult<MallOrderItem>> {
  return get<PagedResult<MallOrderItem>>('/admin/mall/orders', params as unknown as Record<string, unknown>)
}

export function getMallOrderDetailApi(id: string): Promise<MallOrderDetail> {
  return get<MallOrderDetail>(`/admin/mall/orders/${id}`)
}

export function confirmMallOrderPaymentApi(id: string, data: ConfirmPaymentInput): Promise<void> {
  return post<void>(`/admin/mall/orders/${id}/payments/confirm`, data)
}

export function shipMallOrderApi(id: string, data: ShipOrderInput): Promise<void> {
  return post<void>(`/admin/mall/orders/${id}/ship`, data)
}

// 售后
export interface MallAfterSaleQuery {
  pageIndex: number
  pageSize: number
  orderNo?: string
  type?: number | null
  status?: number | null
}

export interface MallAfterSaleItem {
  id: string
  afterSaleNo: string
  orderId: string
  orderNo: string
  userId: string
  type: number
  status: number
  reason: string
  refundAmount: number
  adminRemark?: string | null
  createdAt: string
  handledAt?: string | null
  refundedAt?: string | null
  canceledAt?: string | null
}

export interface MallRefundItem {
  id: string
  provider: string
  amount: number
  transactionNo?: string | null
  refundedAt: string
}

export interface MallAfterSaleDetail extends MallAfterSaleItem {
  refunds: MallRefundItem[]
}

export interface HandleAfterSaleInput {
  remark?: string
}

export function getMallAfterSalesApi(params: MallAfterSaleQuery): Promise<PagedResult<MallAfterSaleItem>> {
  return get<PagedResult<MallAfterSaleItem>>('/admin/mall/after-sales', params as unknown as Record<string, unknown>)
}

export function getMallAfterSaleDetailApi(id: string): Promise<MallAfterSaleDetail> {
  return get<MallAfterSaleDetail>(`/admin/mall/after-sales/${id}`)
}

export function approveMallAfterSaleApi(id: string, data: HandleAfterSaleInput): Promise<void> {
  return post<void>(`/admin/mall/after-sales/${id}/approve`, data)
}

export function rejectMallAfterSaleApi(id: string, data: HandleAfterSaleInput): Promise<void> {
  return post<void>(`/admin/mall/after-sales/${id}/reject`, data)
}

export function refundMallAfterSaleApi(id: string, data: HandleAfterSaleInput): Promise<void> {
  return post<void>(`/admin/mall/after-sales/${id}/refund`, data)
}
