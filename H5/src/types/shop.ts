/** 与 Core /api/v1/mall 用户端 Controller 一一对应；字段均为 JSON camelCase */

/** 售卖类型：0 普通、1 预售 */
export type MallSaleType = 0 | 1;

/** GET /v1/mall/categories 分类树（扁平，parentId 组织层级），匿名可读 */
export interface MallCategoryDto {
  id: string;
  parentId: string | null;
  name: string;
  icon: string | null;
  sort: number;
}

/** GET /v1/mall/ips IP / 系列专区 */
export interface MallIpDto {
  id: string;
  name: string;
  cover: string | null;
  description: string | null;
}

/** GET /v1/mall/products 查询参数；可选参数不筛选时必须省略 */
export interface MallProductQueryInput {
  pageIndex?: number;
  pageSize?: number;
  categoryId?: string;
  ipId?: string;
  keyword?: string;
  recommend?: boolean;
}

/** 列表项 DTO；只出在售，排序由 Core 固定，favorited 匿名恒 false */
export interface MallProductDto {
  id: string;
  categoryId: string;
  categoryName: string;
  ipId: string | null;
  ipName: string | null;
  name: string;
  subtitle: string | null;
  cover: string | null;
  saleType: MallSaleType;
  minPrice: number;
  minMemberPrice: number;
  /** 默认 1，超级会员 0.95；展示口径全部以 Core 返回值为准 */
  memberDiscountRate: number;
  minDepositAmount: number | null;
  soldCount: number;
  isRecommend: boolean;
  isNew: boolean;
  favorited: boolean;
}

/** 商品启用 SKU，按 sort 升序；预售 SKU 的 memberPrice 为折后总价且 ≥ 定金 */
export interface MallSkuDto {
  id: string;
  skuName: string;
  /** JSON 字符串，需 JSON.parse，如 {"颜色":"黑","内存":"256G"} */
  specValuesJson: string | null;
  price: number;
  memberPrice: number;
  memberDiscountRate: number;
  /** 划线原价，可为空 */
  originalPrice: number | null;
  availableStock: number;
  soldCount: number;
  depositAmount: number | null;
  finalAmount: number | null;
  finalPayStart: string | null;
  finalPayEnd: string | null;
}

/** GET /v1/mall/products/{id} 详情；非在售 Core 直接 404 */
export interface MallProductDetailDto extends MallProductDto {
  detailContent: string | null;
  skus: MallSkuDto[];
}

/** 购物车行；quantity 为绝对值，POST cart 为 (user,sku) upsert */
export interface MallCartItemDto {
  id: string;
  productId: string;
  skuId: string;
  productName: string;
  skuName: string;
  cover: string | null;
  /** 原价 */
  price: number;
  memberPrice: number;
  memberDiscountRate: number;
  quantity: number;
  availableStock: number;
  saleType: MallSaleType;
  depositAmount: number | null;
}

/** 收货地址；列表默认地址排在最前；regionId 为空表示历史数据只存了文本名 */
export interface MallAddressDto {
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
 * POST /v1/mall/addresses/save；id 为空新增、有值整行覆盖（含设默认）。
 * 带 countryId + 三级 *RegionId 时服务端以 region 名为准；只有文本名则走文本兜底。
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
  postalCode?: string | null;
  isDefault: boolean;
}

/** 国家字典（公开，无需登录）；GET /v1/mall/countries 只回 Enabled，按 Sort→Name */
export interface MallCountryDto {
  id: string;
  code: string;
  name: string;
  phoneCode: string | null;
  sort: number;
  enabled: boolean;
}

/** 行政区划字典（公开）；GET /v1/mall/regions?countryId=&parentId=，level 1 省 2 市 3 区 */
export interface MallRegionDto {
  id: string;
  countryId: string;
  parentId: string | null;
  code: string;
  name: string;
  level: number;
  sort: number;
  enabled: boolean;
}

export interface AddMallCartInput {
  skuId: string;
  quantity: number;
}

/** POST /v1/mall/orders；只传 skuId/quantity，价格全部由 Core 结算 */
export interface CreateMallOrderInput {
  addressId: string;
  remark?: string | null;
  items: AddMallCartInput[];
}

/** POST /v1/mall/orders/preview；与下单 Items 同形状，不带地址与备注 */
export interface PreviewMallOrderInput {
  items: AddMallCartInput[];
}

/** 订单商品行快照；unitPrice 恒等于 payUnitPrice */
export interface MallOrderItemDto {
  productId: string;
  skuId: string;
  productName: string;
  skuName: string;
  cover: string | null;
  specJson: string | null;
  originalUnitPrice: number;
  payUnitPrice: number;
  discountAmount: number;
  unitPrice: number;
  depositAmount: number | null;
  finalAmount: number | null;
  quantity: number;
  totalAmount: number;
}

/**
 * 订单主状态 orderStatus：0 待付款 / 1 待付尾款 / 2 待发货 / 3 已发货 / 4 已完成 / 5 已取消 / 6 已退款
 * paymentStatus：0 未付 / 1 部分 / 2 已付 / 3 已退款；preorderStatus：0 无 / 1 待付定金 / 2 待付尾款 / 3 等同 2 / 4 完成
 */
export interface MallOrderDto {
  id: string;
  /** 'M' + UTC 时间 + hex */
  orderNo: string;
  originalAmount: number;
  memberDiscountAmount: number;
  memberLevel: 'normal' | 'super';
  memberDiscountRate: number;
  /** 折后合计 */
  totalAmount: number;
  /** 当前阶段待付：普通=totalAmount；预售定金阶段=定金合计；付完定金=尾款合计 */
  payableAmount: number;
  paidAmount: number;
  /** 已退金额；Core 售后申请的可退金额 = paidAmount - refundedAmount，前端不自行推算部分退款 */
  refundedAmount: number;
  orderStatus: number;
  paymentStatus: number;
  preorderStatus: number;
  /** ISO UTC；预售单付定金后 Core 将其改写为尾款截止时间，由超时 Job 关闭 */
  expireAt: string | null;
  /**
   * 订单级尾款窗口（Core 049 收口：多 SKU 预售取时间窗交集，无交集服务端要求拆单）。
   * 非预售订单为 null。
   */
  finalPayStartAt: string | null;
  finalPayEndAt: string | null;
  createdAt: string;
  shippedAt: string | null;
  /** 该单最新一条售后的类型，无售后为 null；仅用于展示与入口判断，服务端不接受客户端传 type */
  afterSaleType: MallAfterSaleType | null;
  /** 该单最新一条售后的 id，无售后为 null；列表与详情都回填，已取消 / 驳回 / 退款的历史记录同样能进售后详情 */
  afterSaleId: string | null;
  /** 该单最新一条售后的状态，无售后为 null */
  afterSaleStatus: MallAfterSaleStatus | null;
  items: MallOrderItemDto[];
}

/** GET /v1/mall/orders/{id}；receiver* 为 Core 拼好的展示串，非本人 404 */
export interface MallOrderDetailDto extends MallOrderDto {
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  remark: string | null;
  delivery: {
    deliveryCompanyId: string | null;
    company: string;
    trackingNo: string;
    shippedAt: string;
  } | null;
}

/** GET /v1/mall/delivery-companies；只回启用中的承运商 */
export interface MallDeliveryCompanyDto {
  id: string;
  code: string;
  name: string;
  website: string | null;
  trackingUrlTemplate: string | null;
  sort: number;
  enabled: boolean;
}

/** GET /v1/mall/orders 查询参数；status 为订单主状态单值，不筛选必须省略 */
export interface MallOrderQueryInput {
  pageIndex?: number;
  pageSize?: number;
  status?: number;
}

/**
 * POST /v1/mall/orders/preview 试算行；同 skuId 的重复行已被 Core 合并累加。
 * availableStock 是 Stock - LockedStock 的余量提示，试算本身不锁库存。
 */
export interface MallOrderPreviewItemDto {
  productId: string;
  skuId: string;
  productName: string;
  skuName: string;
  cover: string | null;
  specJson: string | null;
  originalUnitPrice: number;
  /** 会员折后单价，预售时为折后总价 */
  payUnitPrice: number;
  discountAmount: number;
  depositAmount: number | null;
  finalAmount: number | null;
  quantity: number;
  availableStock: number;
  totalAmount: number;
}

/**
 * POST /v1/mall/orders/preview 试算结果，确认订单页金额的唯一来源。
 * memberLevel / memberDiscountRate 由 Core 按 SConfig 与会员有效期判定，客户端不得写死折扣。
 * 预售时 payableAmount 只含定金合计；尾款窗口是多行时间的交集，非预售为 null。
 */
export interface MallOrderPreviewDto {
  memberLevel: 'normal' | 'super';
  memberDiscountRate: number;
  originalAmount: number;
  memberDiscountAmount: number;
  totalAmount: number;
  payableAmount: number;
  saleType: MallSaleType;
  finalPayStartAt: string | null;
  finalPayEndAt: string | null;
  items: MallOrderPreviewItemDto[];
}

/** 售后类型：0 仅退款、1 退货退款（由订单状态推导，客户端只展示） */
export type MallAfterSaleType = 0 | 1;

/** 售后状态：0 待处理、1 已通过、2 已拒绝、3 已退款、4 已取消 */
export type MallAfterSaleStatus = 0 | 1 | 2 | 3 | 4;

/** GET /v1/mall/after-sales 查询参数；status 不筛选时必须整体省略 */
export interface MallAfterSaleQueryInput {
  pageIndex?: number;
  pageSize?: number;
  status?: MallAfterSaleStatus;
}

/** POST /v1/mall/orders/{id}/after-sales；只提交原因，金额与类型都由服务端按订单快照推导 */
export interface CreateMallAfterSaleInput {
  reason: string;
}

/**
 * GET /v1/mall/after-sales 列表项。
 * refundAmount 由 Core 按 paidAmount - refundedAmount 落库，申请后不随订单再变；adminRemark 仅管理员处理后有值。
 * orderStatus 与商品摘要四字段由 MallService.FillAfterSaleItemsAsync 从订单项内联：
 * 订单项缺失时 firstItemName / firstItemCover 为 null、itemCount / totalQuantity 为 0，
 * 列表接口不下发订单项明细，前端不要按订单号反查补齐。
 */
export interface MallAfterSaleDto {
  id: string;
  /** 'A' + UTC 时间 + hex 前缀 */
  afterSaleNo: string;
  orderId: string;
  orderNo: string;
  /** 售后单所属订单的当前状态，口径同 MallOrderDto.orderStatus */
  orderStatus: number;
  userId: string;
  type: MallAfterSaleType;
  status: MallAfterSaleStatus;
  reason: string;
  refundAmount: number;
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

/** GET /v1/mall/after-sales/{id}；refunds 按 refundedAt 正序，未退款时为空数组 */
export interface MallAfterSaleDetailDto extends MallAfterSaleDto {
  refunds: MallRefundDto[];
}

/** 退款流水：一笔支付对应一条，provider 为原支付渠道标识 */
export interface MallRefundDto {
  id: string;
  provider: string;
  amount: number;
  transactionNo: string | null;
  refundedAt: string;
}
