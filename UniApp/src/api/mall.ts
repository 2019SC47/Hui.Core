import { API_PATHS } from '@/config';
import { del, get, post } from '@/utils/request';
import type { PageResult } from '@/api/types';

/** 商品销售方式：0 普通现货、1 预售（定金 + 尾款）。 */
export const SALE_TYPE = {
  normal: 0,
  preorder: 1,
} as const;

export const SALE_TYPE_TEXT: Record<number, string> = {
  [SALE_TYPE.normal]: '现货',
  [SALE_TYPE.preorder]: '预售',
};

/** 订单状态：0 待付款、1 待付尾款、2 待发货、3 已发货（待收货）、4 已完成、5 已取消、6 已退款。 */
export const ORDER_STATUS = {
  pendingPayment: 0,
  pendingFinal: 1,
  pendingShipment: 2,
  shipped: 3,
  completed: 4,
  cancelled: 5,
  refunded: 6,
} as const;

export const ORDER_STATUS_TEXT: Record<number, string> = {
  [ORDER_STATUS.pendingPayment]: '待付款',
  [ORDER_STATUS.pendingFinal]: '待付尾款',
  [ORDER_STATUS.pendingShipment]: '待发货',
  [ORDER_STATUS.shipped]: '待收货',
  [ORDER_STATUS.completed]: '已完成',
  [ORDER_STATUS.cancelled]: '已取消',
  [ORDER_STATUS.refunded]: '已退款',
};

/**
 * 售后类型：0 仅退款、1 退货退款。服务端按订单状态推导（已发货/已完成 → 退货退款），
 * 申请接口不收 type，客户端只展示。
 */
export const AFTER_SALE_TYPE = {
  refund: 0,
  returnRefund: 1,
} as const;

/** 售后状态：0 待处理、1 已通过、2 已拒绝、3 已退款、4 已取消；只有待处理可取消。 */
export const AFTER_SALE_STATUS = {
  pending: 0,
  approved: 1,
  rejected: 2,
  refunded: 3,
  canceled: 4,
} as const;

/** 预售阶段：3 与服务端语义等同 2（都是待付尾款），文案统一在「尾款进行中」。 */
export const PREORDER_STATUS_TEXT: Record<number, string> = {
  0: '',
  1: '待付定金',
  2: '尾款进行中',
  3: '尾款进行中',
  4: '尾款已完成',
};

export interface MallCategory {
  id: string;
  parentId: string | null;
  name: string;
  icon: string | null;
  sort: number;
}

export interface MallIp {
  id: string;
  name: string;
  cover: string | null;
  description: string | null;
}

/** 列表 / 收藏里的商品行；会员价、折扣率一律用服务端返回值。 */
export interface MallProduct {
  id: string;
  categoryId: string;
  categoryName: string;
  ipId: string | null;
  ipName: string | null;
  name: string;
  subtitle: string | null;
  cover: string | null;
  saleType: number;
  minPrice: number;
  minMemberPrice: number;
  memberDiscountRate: number;
  minDepositAmount: number | null;
  soldCount: number;
  isRecommend: boolean;
  isNew: boolean;
  /** 匿名访问恒 false，未登录时不能当作「未收藏」展示状态。 */
  favorited: boolean;
}

/**
 * SKU 规格。specValuesJson 是 JSON 字符串（如 {"颜色":"黑"}），使用前必须 JSON.parse；
 * 预售的 memberPrice 是折后总价且不低于定金，尾款看 finalAmount / finalPayStart / finalPayEnd。
 */
export interface MallSku {
  id: string;
  skuName: string;
  specValuesJson: string | null;
  price: number;
  memberPrice: number;
  memberDiscountRate: number;
  originalPrice: number | null;
  availableStock: number;
  soldCount: number;
  depositAmount: number | null;
  finalAmount: number | null;
  finalPayStart: string | null;
  finalPayEnd: string | null;
}

export interface MallProductDetail extends MallProduct {
  detailContent: string | null;
  /** 只含启用 SKU，按 sort 升序。 */
  skus: MallSku[];
}

export interface MallProductQuery {
  pageIndex: number;
  pageSize: number;
  categoryId?: string;
  ipId?: string;
  keyword?: string;
  recommend?: boolean;
}

/** price 是原价口径，memberPrice 才是会员应付；saleType 用于分开结算。 */
export interface MallCartItem {
  id: string;
  productId: string;
  skuId: string;
  productName: string;
  skuName: string;
  cover: string | null;
  price: number;
  memberPrice: number;
  memberDiscountRate: number;
  quantity: number;
  availableStock: number;
  saleType: number;
  depositAmount: number | null;
}

/** 行政区划字典行，与服务端 MallRegionDto 对齐；level 1 省 / 2 市 / 3 区县。 */
export interface MallRegion {
  id: string;
  countryId: string;
  parentId: string | null;
  code: string;
  name: string;
  level: number;
  sort: number;
  enabled: boolean;
}

/** 国家字典行，与服务端 MallCountryDto 对齐。 */
export interface MallCountry {
  id: string;
  code: string;
  name: string;
  phoneCode: string | null;
  sort: number;
  enabled: boolean;
}

/**
 * 收货地址。服务端以行政区划为准回名称，regionId 只在当初按区划保存时下发；
 * 老数据可能只有文本没有 regionId，编辑回填时据此判断能否选中级联。
 */
export interface MallAddress {
  id: string;
  receiverName: string;
  phone: string;
  countryId: string | null;
  country: string | null;
  provinceRegionId: string | null;
  cityRegionId: string | null;
  districtRegionId: string | null;
  province: string;
  city: string;
  district: string | null;
  detail: string;
  postalCode: string | null;
  isDefault: boolean;
}

/**
 * 保存入参：区划 id 与文本同时送，服务端优先用 region 解析出的名称，文本只在 region 缺失时兜底。
 * 两端字段留同一口径，避免「只送 id」或「只送文本」造成界面与服务端口径分叉。
 */
export interface SaveMallAddressInput {
  id?: string | null;
  receiverName: string;
  phone: string;
  countryId?: string | null;
  provinceRegionId?: string | null;
  cityRegionId?: string | null;
  districtRegionId?: string | null;
  province?: string | null;
  city?: string | null;
  district?: string | null;
  detail: string;
  postalCode?: string;
  isDefault: boolean;
}

export interface MallOrderItem {
  productId: string;
  skuId: string;
  productName: string;
  skuName: string;
  cover: string | null;
  specJson: string | null;
  originalUnitPrice: number;
  payUnitPrice: number;
  discountAmount: number;
  /** 展示口径等于 payUnitPrice。 */
  unitPrice: number;
  depositAmount: number | null;
  finalAmount: number | null;
  quantity: number;
  totalAmount: number;
}

export interface OrderDelivery {
  deliveryCompanyId: string | null;
  company: string;
  trackingNo: string;
  shippedAt: string;
}

/** GET /api/v1/mall/delivery-companies；只回启用中的承运商 */
export interface MallDeliveryCompany {
  id: string;
  code: string;
  name: string;
  website: string | null;
  trackingUrlTemplate: string | null;
  sort: number;
  enabled: boolean;
}

/**
 * payableAmount 是当前阶段待付：普通单等于 totalAmount；预售定金阶段是定金合计，
 * 付完定金后是尾款合计。expireAt 待付款时为创建+30分钟；预售付完定金后 Core 把它
 * 改写为尾款截止时间（不是 null），尾款超期由服务端 Job 取消，前端不本地改状态。
 */
export interface MallOrder {
  id: string;
  orderNo: string;
  originalAmount: number;
  memberDiscountAmount: number;
  memberLevel: 'normal' | 'super';
  memberDiscountRate: number;
  totalAmount: number;
  payableAmount: number;
  paidAmount: number;
  /** 已退金额；可退口径 = paidAmount - refundedAmount，由服务端计算。 */
  refundedAmount: number;
  orderStatus: number;
  paymentStatus: number;
  preorderStatus: number;
  expireAt: string | null;
  /** 订单级预售尾款窗口（多 SKU 为交集，无交集服务端要求拆单）；非预售为 null，ISO UTC。 */
  finalPayStartAt: string | null;
  finalPayEndAt: string | null;
  createdAt: string;
  shippedAt: string | null;
  /** 该单最新一条售后的类型 / 状态，无售后为 null。 */
  afterSaleType: number | null;
  afterSaleStatus: number | null;
  /** 该单最新一条售后的 id，无售后为 null；列表与详情都回填，历史售后也能直接进详情。 */
  afterSaleId: string | null;
  items: MallOrderItem[];
}

export interface MallOrderDetail extends MallOrder {
  receiverName: string;
  receiverPhone: string;
  /** 服务端拼好的完整地址串，客户端不再拼接省市区。 */
  receiverAddress: string;
  remark: string | null;
  delivery: OrderDelivery | null;
}

/** 下单只传 skuId 与数量，价格由服务端按下单时刻快照计算。 */
export interface CreateOrderInput {
  addressId: string;
  remark?: string | null;
  items: Array<{ skuId: string; quantity: number }>;
}

/** 试算入参行：与下单 Items 同形状，重复 skuId 由服务端合并累加数量。 */
export interface PreviewOrderItem {
  skuId: string;
  quantity: number;
}

/**
 * 试算行：单价、金额、数量全部是服务端结果，客户端不参与定价。
 * availableStock 是 Stock - LockedStock 的时点余量，preview 不锁库存。
 * 预售行 payUnitPrice 是折后总价、depositAmount 是单件定金、finalAmount 是单件尾款。
 */
export interface MallOrderPreviewItem {
  productId: string;
  skuId: string;
  productName: string;
  skuName: string;
  cover: string | null;
  specJson: string | null;
  originalUnitPrice: number;
  payUnitPrice: number;
  discountAmount: number;
  depositAmount: number | null;
  finalAmount: number | null;
  quantity: number;
  availableStock: number;
  totalAmount: number;
}

/**
 * 试算结果：memberDiscountRate 来自服务端配置，界面只能显示响应值不能写死折扣；
 * 预售 payableAmount 只含定金合计，尾款窗口是多行时间的交集（服务端已算好）。
 */
export interface MallOrderPreview {
  memberLevel: 'normal' | 'super';
  memberDiscountRate: number;
  originalAmount: number;
  memberDiscountAmount: number;
  totalAmount: number;
  payableAmount: number;
  saleType: number;
  finalPayStartAt: string | null;
  finalPayEndAt: string | null;
  items: MallOrderPreviewItem[];
}

export function listCategories(): Promise<MallCategory[]> {
  return get<MallCategory[]>(API_PATHS.shop.categories);
}

export function listIps(): Promise<MallIp[]> {
  return get<MallIp[]>(API_PATHS.shop.ips);
}

/** 国家字典：只回启用项，按 sort → name 排序。 */
export function listCountries(): Promise<MallCountry[]> {
  return get<MallCountry[]>(API_PATHS.shop.countries);
}

/**
 * 行政区划字典：不传 parentId 时服务端按 ParentId == null 返回该国家的顶级（省级）；
 * 取市 / 区县传 parentId。countryId 可选过滤，与 parentId 各自独立生效。
 */
export function listRegions(query: { countryId?: string; parentId?: string }): Promise<MallRegion[]> {
  return get<MallRegion[]>(API_PATHS.shop.regions, { ...query });
}

/** 只返回在售商品，排序固定 sort desc → isRecommend desc → createdAt desc。 */
export function listProducts(query: MallProductQuery): Promise<PageResult<MallProduct>> {
  return get<PageResult<MallProduct>>(API_PATHS.shop.products, { ...query });
}

/** 非在售商品返回 404。 */
export function getProduct(id: string): Promise<MallProductDetail> {
  return get<MallProductDetail>(API_PATHS.shop.product(id));
}

export function toggleFavorite(productId: string): Promise<{ active: boolean }> {
  return post<{ active: boolean }>(API_PATHS.shop.favorite(productId));
}

/** 收藏列表只含仍在售商品，favorited 恒 true。 */
export function listFavorites(query: { pageIndex: number; pageSize: number }): Promise<PageResult<MallProduct>> {
  return get<PageResult<MallProduct>>(API_PATHS.shop.favorites, { ...query });
}

export function getCart(): Promise<MallCartItem[]> {
  return get<MallCartItem[]>(API_PATHS.shop.cart);
}

/** (user, sku) upsert，quantity 是绝对数量（覆盖写），超库存报「商品库存不足。」。 */
export function addToCart(skuId: string, quantity: number): Promise<void> {
  return post<void>(API_PATHS.shop.cart, { skuId, quantity });
}

/** 路径参数是 skuId，不是购物车行 id。 */
export function removeCartItem(skuId: string): Promise<void> {
  return del<void>(API_PATHS.shop.cartItem(skuId));
}

/** 默认地址排最前。 */
export function listAddresses(): Promise<MallAddress[]> {
  return get<MallAddress[]>(API_PATHS.shop.addresses);
}

/** 返回新地址（或更新后的）主键；设默认没有独立接口，整行带 isDefault 重提交。 */
export function saveAddress(input: SaveMallAddressInput): Promise<string> {
  return post<string>(API_PATHS.shop.saveAddress, { ...input });
}

export function deleteAddress(id: string): Promise<void> {
  return del<void>(API_PATHS.shop.address(id));
}

/**
 * 服务端试算：不落单、不锁库存，只返回金额与行集合。
 * items 为空服务端按 MinLength 拒绝，调用方应在本地拦住不发请求。
 */
export function previewOrder(items: PreviewOrderItem[]): Promise<MallOrderPreview> {
  return post<MallOrderPreview>(API_PATHS.shop.previewOrder, { items });
}

/** 返回订单 id；普通与预售混单会被服务端拒绝「普通商品和预售商品请分开下单。」。 */
export function createOrder(input: CreateOrderInput): Promise<string> {
  return post<string>(API_PATHS.shop.orders, { ...input });
}

/** status 是单值 0-5，不筛选时省略参数。 */
export function listOrders(query: {
  pageIndex: number;
  pageSize: number;
  status?: number;
}): Promise<PageResult<MallOrder>> {
  return get<PageResult<MallOrder>>(API_PATHS.shop.orders, { ...query });
}

export function getOrder(id: string): Promise<MallOrderDetail> {
  return get<MallOrderDetail>(API_PATHS.shop.order(id));
}

/** 启用中的承运商。跟踪地址模板用 {trackingNo} 表示运单号。 */
export function getDeliveryCompanies(): Promise<MallDeliveryCompany[]> {
  return get<MallDeliveryCompany[]>(API_PATHS.shop.deliveryCompanies);
}

/** 以下三个动作成功都是 200 + ApiResponse（data 为 null）；状态不满足时服务端返回业务错误文案。 */

export function cancelOrder(id: string): Promise<void> {
  return post<void>(API_PATHS.shop.cancelOrder(id));
}

export function completeOrder(id: string): Promise<void> {
  return post<void>(API_PATHS.shop.completeOrder(id));
}

export function payWithBalance(id: string): Promise<void> {
  return post<void>(API_PATHS.shop.payOrder(id));
}

/**
 * 模拟支付：Core 的 MallService.PaySimulatedAsync 记一条 Provider="simulated" 的支付流水并把订单推到待发货，
 * 不扣余额也不接真实渠道，是除余额外唯一的支付出口（Web / Electron 已提供同一选项）。
 */
export function paySimulated(id: string): Promise<void> {
  return post<void>(API_PATHS.shop.paySimulatedOrder(id));
}

/** 售后单行；type / status 见 AFTER_SALE_TYPE / AFTER_SALE_STATUS。 */
export interface MallAfterSale {
  id: string;
  afterSaleNo: string;
  orderId: string;
  orderNo: string;
  /** 售后单所属订单的当前状态，由服务端 MallAfterSaleDto.OrderStatus 内联。 */
  orderStatus: number;
  userId: string;
  type: number;
  status: number;
  reason: string;
  refundAmount: number;
  /**
   * 商品摘要由服务端 FillAfterSaleItemsAsync 从订单项内联：订单项缺失时名称与封面为 null，
   * 数量与条数为 0。列表接口不再下发订单项明细，前端不要按订单号反查补齐。
   */
  firstItemName: string | null;
  firstItemCover: string | null;
  itemCount: number;
  totalQuantity: number;
  adminRemark: string | null;
  createdAt: string;
  handledAt: string | null;
  refundedAt: string | null;
  canceledAt: string | null;
}

/** 单笔退款流水；provider 是退款渠道。 */
export interface MallRefund {
  id: string;
  provider: string;
  amount: number;
  transactionNo: string | null;
  refundedAt: string;
}

export interface MallAfterSaleDetail extends MallAfterSale {
  /** 退款流水按 refundedAt 正序。 */
  refunds: MallRefund[];
}

export interface MallAfterSaleQuery {
  pageIndex: number;
  pageSize: number;
  status?: number;
}

/** status 是单值 0-4，不筛选时省略参数。 */
export function listAfterSales(query: MallAfterSaleQuery): Promise<PageResult<MallAfterSale>> {
  return get<PageResult<MallAfterSale>>(API_PATHS.shop.afterSales, { ...query });
}

/** 不存在或不属于当前用户时服务端返回 404。 */
export function getAfterSale(id: string): Promise<MallAfterSaleDetail> {
  return get<MallAfterSaleDetail>(API_PATHS.shop.afterSaleItem(id));
}

/** 可退金额与售后类型由服务端按订单推导，body 只有 reason；data 是售后单 id 字符串。 */
export function createAfterSale(orderId: string, reason: string): Promise<string> {
  return post<string>(API_PATHS.shop.orderAfterSale(orderId), { reason });
}

/** 仅待处理可取消；状态不符时服务端返回业务错误文案。 */
export function cancelAfterSale(id: string): Promise<void> {
  return post<void>(API_PATHS.shop.afterSaleCancel(id));
}
