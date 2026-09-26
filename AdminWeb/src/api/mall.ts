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

// ====================== MOCK 桩数据 ======================
let mockCategories: MallCategoryItem[] = [
  { id: 'cat-001', parentId: null, name: '手办模型', icon: 'ele-Goods', sort: 1, enabled: true },
  { id: 'cat-002', parentId: null, name: '数码周边', icon: 'ele-Monitor', sort: 2, enabled: true },
  { id: 'cat-003', parentId: null, name: '服饰潮玩', icon: 'ele-Shop', sort: 3, enabled: true },
  { id: 'cat-004', parentId: null, name: '图书画集', icon: 'ele-Collection', sort: 4, enabled: true }
]

let mockIps: MallIpItem[] = [
  {
    id: 'ip-001',
    name: 'Aster 幻境纪元',
    cover: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=300&q=80',
    description: '核心科幻世界观旗舰 IP 系列',
    sort: 1,
    enabled: true
  },
  {
    id: 'ip-002',
    name: 'Hui 灵域日常',
    cover: 'https://images.unsplash.com/photo-1563089145-599997674d42?w=300&q=80',
    description: '轻松幽默的二次元萌系衍生企划',
    sort: 2,
    enabled: true
  }
]

let mockSkus: MallSkuItem[] = [
  {
    id: 'sku-001-1',
    productId: 'prod-001',
    skuName: '标准典藏版 [高约24cm]',
    specValuesJson: '{"尺寸":"24cm","涂装":"典藏珠光"}',
    price: 699,
    memberPrice: 629.1,
    memberDiscountRate: 0.9,
    originalPrice: 799,
    availableStock: 50,
    stock: 50,
    soldCount: 38,
    depositAmount: 100,
    finalAmount: 599,
    enabled: true,
    sort: 1
  },
  {
    id: 'sku-001-2',
    productId: 'prod-001',
    skuName: '豪华限定版 [含声光地台]',
    specValuesJson: '{"尺寸":"24cm+声光地台","涂装":"限定金属"}',
    price: 999,
    memberPrice: 899.1,
    memberDiscountRate: 0.9,
    originalPrice: 1199,
    availableStock: 15,
    stock: 15,
    soldCount: 65,
    depositAmount: 200,
    finalAmount: 799,
    enabled: true,
    sort: 2
  },
  {
    id: 'sku-002-1',
    productId: 'prod-002',
    skuName: 'Aster 机械朋克机械键盘 [红轴]',
    specValuesJson: '{"轴体":"定制红轴","配列":"87键RGB"}',
    price: 399,
    memberPrice: 359.1,
    memberDiscountRate: 0.9,
    originalPrice: 459,
    availableStock: 120,
    stock: 120,
    soldCount: 210,
    enabled: true,
    sort: 1
  }
]

let mockProducts: MallProductDetail[] = [
  {
    id: 'prod-001',
    categoryId: 'cat-001',
    categoryName: '手办模型',
    ipId: 'ip-001',
    ipName: 'Aster 幻境纪元',
    name: 'Aster 初号战斗姬 1/7 涂装完成品手办',
    subtitle: '星际巡航特装版，精密还原重力粒子护盾，限量发售',
    cover: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=400&q=80',
    detailContent: '<p>采用高精度进口PVC与ABS材质，附赠特制透明地台与专属编号收藏卡。</p>',
    saleType: 1, // 现货
    status: 1, // 上架
    minPrice: 699,
    minMemberPrice: 629.1,
    memberDiscountRate: 0.9,
    minDepositAmount: 100,
    soldCount: 103,
    isRecommend: true,
    isNew: true,
    sort: 1,
    skus: mockSkus.filter(s => s.productId === 'prod-001')
  },
  {
    id: 'prod-002',
    categoryId: 'cat-002',
    categoryName: '数码周边',
    ipId: 'ip-001',
    ipName: 'Aster 幻境纪元',
    name: 'Aster 联名定制款 87键机械键盘',
    subtitle: '双模无线连接，PBT五面热升华键帽，全键热插拔',
    cover: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=400&q=80',
    detailContent: '<p>客制化手感调校，内置高密度消音棉与硅胶底垫。</p>',
    saleType: 1,
    status: 1,
    minPrice: 399,
    minMemberPrice: 359.1,
    memberDiscountRate: 0.9,
    soldCount: 210,
    isRecommend: false,
    isNew: true,
    sort: 2,
    skus: mockSkus.filter(s => s.productId === 'prod-002')
  }
]

let mockOrders: MallOrderDetail[] = [
  {
    id: 'ord-001',
    orderNo: 'ORD202609261001',
    originalAmount: 699,
    memberDiscountAmount: 69.9,
    memberLevel: 'svip',
    memberDiscountRate: 0.9,
    totalAmount: 629.1,
    payableAmount: 629.1,
    paidAmount: 629.1,
    orderStatus: 20, // 待发货
    paymentStatus: 2, // 已全额支付
    preorderStatus: 0,
    createdAt: '2026-09-26 11:20:00',
    receiverName: '李思源',
    receiverPhone: '13800138000',
    receiverAddress: '上海市浦东新区张江高科园区微电子港8号楼302室',
    remark: '请包装好，避免盒损，谢谢！',
    items: [
      {
        productId: 'prod-001',
        skuId: 'sku-001-1',
        productName: 'Aster 初号战斗姬 1/7 涂装完成品手办',
        skuName: '标准典藏版 [高约24cm]',
        cover: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=200&q=80',
        originalUnitPrice: 699,
        payUnitPrice: 629.1,
        discountAmount: 69.9,
        unitPrice: 629.1,
        quantity: 1,
        totalAmount: 629.1
      }
    ]
  },
  {
    id: 'ord-002',
    orderNo: 'ORD202609261002',
    originalAmount: 399,
    memberDiscountAmount: 0,
    memberLevel: 'normal',
    memberDiscountRate: 1.0,
    totalAmount: 399,
    payableAmount: 399,
    paidAmount: 399,
    orderStatus: 30, // 已发货
    paymentStatus: 2,
    preorderStatus: 0,
    createdAt: '2026-09-25 15:45:00',
    shippedAt: '2026-09-26 09:30:00',
    receiverName: '周逸轩',
    receiverPhone: '13911223344',
    receiverAddress: '北京市海淀区中关村南大街1号',
    delivery: {
      company: '顺丰速运',
      trackingNo: 'SF140889212039',
      shippedAt: '2026-09-26 09:30:00'
    },
    items: [
      {
        productId: 'prod-002',
        skuId: 'sku-002-1',
        productName: 'Aster 联名定制款 87键机械键盘',
        skuName: 'Aster 机械朋克机械键盘 [红轴]',
        cover: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=200&q=80',
        originalUnitPrice: 399,
        payUnitPrice: 399,
        discountAmount: 0,
        unitPrice: 399,
        quantity: 1,
        totalAmount: 399
      }
    ]
  },
  {
    id: 'ord-003',
    orderNo: 'ORD202609261003',
    originalAmount: 999,
    memberDiscountAmount: 99.9,
    memberLevel: 'vip',
    memberDiscountRate: 0.9,
    totalAmount: 899.1,
    payableAmount: 899.1,
    paidAmount: 0,
    orderStatus: 10, // 待支付
    paymentStatus: 0, // 未支付
    preorderStatus: 0,
    createdAt: '2026-09-26 14:00:00',
    receiverName: '陈子涵',
    receiverPhone: '13766554433',
    receiverAddress: '广州市天河区天河路208号粤海天河城',
    items: [
      {
        productId: 'prod-001',
        skuId: 'sku-001-2',
        productName: 'Aster 初号战斗姬 1/7 涂装完成品手办',
        skuName: '豪华限定版 [含声光地台]',
        cover: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=200&q=80',
        originalUnitPrice: 999,
        payUnitPrice: 899.1,
        discountAmount: 99.9,
        unitPrice: 899.1,
        quantity: 1,
        totalAmount: 899.1
      }
    ]
  }
]

// ====================== API 接口实现 ======================

// 类目
export function getMallCategoriesApi(): Promise<MallCategoryItem[]> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    return Promise.resolve([...mockCategories])
  }
  return get<MallCategoryItem[]>('/admin/mall/categories')
}

export function saveMallCategoryApi(data: SaveMallCategoryInput): Promise<string> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    if (data.id) {
      const idx = mockCategories.findIndex(c => c.id === data.id)
      if (idx >= 0) {
        mockCategories[idx] = { ...mockCategories[idx], ...data }
      }
      return Promise.resolve(data.id)
    }
    const newId = 'cat-' + Date.now()
    mockCategories.push({ ...data, id: newId })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/mall/categories/save', data)
}

export function deleteMallCategoryApi(id: string): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    mockCategories = mockCategories.filter(c => c.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/mall/categories/${id}`)
}

// IP 专区
export function getMallIpsApi(): Promise<MallIpItem[]> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    return Promise.resolve([...mockIps])
  }
  return get<MallIpItem[]>('/admin/mall/ips')
}

export function saveMallIpApi(data: SaveMallIpInput): Promise<string> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    if (data.id) {
      const idx = mockIps.findIndex(i => i.id === data.id)
      if (idx >= 0) {
        mockIps[idx] = { ...mockIps[idx], ...data }
      }
      return Promise.resolve(data.id)
    }
    const newId = 'ip-' + Date.now()
    mockIps.push({ ...data, id: newId })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/mall/ips/save', data)
}

export function deleteMallIpApi(id: string): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    mockIps = mockIps.filter(i => i.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/mall/ips/${id}`)
}

// 商品与 SKU
export function getMallProductsApi(params: MallProductQueryParams): Promise<PagedResult<MallProductItem>> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    let list = [...mockProducts]
    if (params.categoryId) {
      list = list.filter(p => p.categoryId === params.categoryId)
    }
    if (params.ipId) {
      list = list.filter(p => p.ipId === params.ipId)
    }
    if (params.status !== undefined && params.status !== null) {
      list = list.filter(p => p.status === params.status)
    }
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(p => p.name.toLowerCase().includes(kw) || (p.subtitle && p.subtitle.toLowerCase().includes(kw)))
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      items: list.slice(start, start + pageSize)
    })
  }
  return get<PagedResult<MallProductItem>>('/admin/mall/products', params as Record<string, unknown>)
}

export function getMallProductDetailApi(id: string): Promise<MallProductDetail> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const item = mockProducts.find(p => p.id === id)
    if (!item) return Promise.reject(new Error('商品不存在'))
    item.skus = mockSkus.filter(s => s.productId === id)
    return Promise.resolve({ ...item })
  }
  return get<MallProductDetail>(`/admin/mall/products/${id}`)
}

export function saveMallProductApi(data: SaveMallProductInput): Promise<string> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const cat = mockCategories.find(c => c.id === data.categoryId)
    const ip = mockIps.find(i => i.id === data.ipId)
    if (data.id) {
      const idx = mockProducts.findIndex(p => p.id === data.id)
      if (idx >= 0) {
        mockProducts[idx] = {
          ...mockProducts[idx],
          ...data,
          categoryName: cat?.name || mockProducts[idx].categoryName,
          ipName: ip?.name || mockProducts[idx].ipName
        }
      }
      return Promise.resolve(data.id)
    }
    const newId = 'prod-' + Date.now()
    const newProd: MallProductDetail = {
      ...data,
      id: newId,
      categoryName: cat?.name || '默认分类',
      ipName: ip?.name || '',
      minPrice: 0,
      minMemberPrice: 0,
      memberDiscountRate: 1,
      soldCount: 0,
      skus: []
    }
    mockProducts.unshift(newProd)
    return Promise.resolve(newId)
  }
  return post<string>('/admin/mall/products/save', data)
}

export function deleteMallProductApi(id: string): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    mockProducts = mockProducts.filter(p => p.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/mall/products/${id}`)
}

// SKU
export function saveMallSkuApi(data: SaveMallSkuInput): Promise<string> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    if (data.id) {
      const idx = mockSkus.findIndex(s => s.id === data.id)
      if (idx >= 0) {
        mockSkus[idx] = { ...mockSkus[idx], ...data, availableStock: data.stock }
      }
      return Promise.resolve(data.id)
    }
    const newId = 'sku-' + Date.now()
    const newSku: MallSkuItem = {
      ...data,
      id: newId,
      availableStock: data.stock,
      soldCount: 0,
      memberPrice: +(data.price * 0.9).toFixed(2),
      memberDiscountRate: 0.9
    }
    mockSkus.push(newSku)
    // 更新 product 最低售价
    const prod = mockProducts.find(p => p.id === data.productId)
    if (prod) {
      prod.minPrice = Math.min(...mockSkus.filter(s => s.productId === prod.id).map(s => s.price))
      prod.minMemberPrice = +(prod.minPrice * 0.9).toFixed(2)
    }
    return Promise.resolve(newId)
  }
  return post<string>('/admin/mall/skus/save', data)
}

export function deleteMallSkuApi(id: string): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    mockSkus = mockSkus.filter(s => s.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/mall/skus/${id}`)
}

// 订单
export function getMallOrdersApi(params: MallOrderQueryParams): Promise<PagedResult<MallOrderItem>> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    let list = [...mockOrders]
    if (params.orderNo) {
      const kw = params.orderNo.toLowerCase()
      list = list.filter(o => o.orderNo.toLowerCase().includes(kw))
    }
    if (params.orderStatus !== undefined && params.orderStatus !== null) {
      list = list.filter(o => o.orderStatus === params.orderStatus)
    }
    if (params.paymentStatus !== undefined && params.paymentStatus !== null) {
      list = list.filter(o => o.paymentStatus === params.paymentStatus)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      items: list.slice(start, start + pageSize)
    })
  }
  return get<PagedResult<MallOrderItem>>('/admin/mall/orders', params as Record<string, unknown>)
}

export function getMallOrderDetailApi(id: string): Promise<MallOrderDetail> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const item = mockOrders.find(o => o.id === id)
    if (!item) return Promise.reject(new Error('订单不存在'))
    return Promise.resolve({ ...item })
  }
  return get<MallOrderDetail>(`/admin/mall/orders/${id}`)
}

export function confirmMallOrderPaymentApi(id: string, data: ConfirmPaymentInput): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const item = mockOrders.find(o => o.id === id)
    if (item) {
      item.paymentStatus = 2
      item.orderStatus = 20 // 待发货
      item.paidAmount = data.amount
    }
    return Promise.resolve()
  }
  return post<void>(`/admin/mall/orders/${id}/payments/confirm`, data)
}

export function shipMallOrderApi(id: string, data: ShipOrderInput): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const item = mockOrders.find(o => o.id === id)
    if (item) {
      item.orderStatus = 30 // 已发货
      item.shippedAt = new Date().toISOString().replace('T', ' ').substring(0, 19)
      item.delivery = {
        company: data.company,
        trackingNo: data.trackingNo,
        shippedAt: item.shippedAt
      }
    }
    return Promise.resolve()
  }
  return post<void>(`/admin/mall/orders/${id}/ship`, data)
}
