import type { PageRequest } from '@/types/api';

/** 对齐 Core/modules/Mall 用户端 DTO（/api/v1/mall） */

export interface MallProductQuery extends PageRequest {
  categoryId?: string;
  ipId?: string;
  keyword?: string;
  recommend?: boolean;
}

export interface MallCategoryDto {
  id: string;
  parentId: string | null;
  name: string;
  icon: string | null;
  sort: number;
}

export interface MallIpDto {
  id: string;
  name: string;
  cover: string | null;
  description: string | null;
}

export interface MallProductDto {
  id: string;
  categoryId: string;
  categoryName: string;
  ipId: string | null;
  ipName: string | null;
  name: string;
  subtitle: string | null;
  cover: string | null;
  /** 0=现货 1=预售（Core MallSaleTypes） */
  saleType: number;
  minPrice: number;
  minMemberPrice: number;
  memberDiscountRate: number;
  minDepositAmount: number | null;
  soldCount: number;
  isRecommend: boolean;
  isNew: boolean;
  favorited: boolean;
}

export interface MallSkuDto {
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

export interface MallProductDetailDto extends MallProductDto {
  detailContent: string | null;
  skus: MallSkuDto[];
}

export interface MallCartDto {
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

export interface MallCountryDto {
  id: string;
  code: string;
  name: string;
  phoneCode: string | null;
  sort: number;
  enabled: boolean;
}

export interface MallRegionDto {
  id: string;
  countryId: string;
  parentId: string | null;
  code: string;
  name: string;
  /** 1=省 2=市 3=区（Core 按层级返回） */
  level: number;
  sort: number;
  enabled: boolean;
}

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

export interface CreateMallOrderItemInput {
  skuId: string;
  quantity: number;
}

export interface PreviewMallOrderInput {
  items: CreateMallOrderItemInput[];
}

export interface CreateMallOrderInput extends PreviewMallOrderInput {
  addressId: string;
  remark?: string | null;
}

export interface MallOrderPreviewItemDto {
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

export interface MallOrderPreviewDto {
  memberLevel: string;
  memberDiscountRate: number;
  originalAmount: number;
  memberDiscountAmount: number;
  totalAmount: number;
  payableAmount: number;
  /** 0=现货 1=预售 */
  saleType: number;
  finalPayStartAt: string | null;
  finalPayEndAt: string | null;
  items: MallOrderPreviewItemDto[];
}

export interface MallOrderQuery extends PageRequest {
  status?: number;
}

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

export interface MallDeliveryDto {
  deliveryCompanyId: string | null;
  company: string;
  trackingNo: string;
  shippedAt: string;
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

/** 对齐 Core MallOrderStatuses：0 待付款 1 待尾款 2 待发货 3 已发货 4 已完成 5 已取消 6 已退款 */
export const MallOrderStatuses = {
  PendingPayment: 0,
  PendingFinalPayment: 1,
  PendingShipment: 2,
  Shipped: 3,
  Completed: 4,
  Canceled: 5,
  Refunded: 6,
} as const;

export interface MallOrderDto {
  id: string;
  orderNo: string;
  originalAmount: number;
  memberDiscountAmount: number;
  memberLevel: string;
  memberDiscountRate: number;
  totalAmount: number;
  payableAmount: number;
  paidAmount: number;
  refundedAmount: number;
  orderStatus: number;
  paymentStatus: number;
  preorderStatus: number;
  expireAt: string | null;
  finalPayStartAt: string | null;
  finalPayEndAt: string | null;
  createdAt: string;
  shippedAt: string | null;
  afterSaleType: number | null;
  afterSaleId: string | null;
  afterSaleStatus: number | null;
  items: MallOrderItemDto[];
}

export interface MallOrderDetailDto extends MallOrderDto {
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  remark: string | null;
  delivery: MallDeliveryDto | null;
}

export interface MallAfterSaleQuery extends PageRequest {
  status?: number;
}

export interface CreateMallAfterSaleInput {
  reason: string;
}

/** 对齐 Core MallAfterSaleStatuses：0 待处理 1 已同意 2 已拒绝 3 已退款 4 已撤销 */
export const MallAfterSaleStatuses = {
  Pending: 0,
  Approved: 1,
  Rejected: 2,
  Refunded: 3,
  Canceled: 4,
} as const;

/** 0=仅退款 1=退货退款（服务端按订单是否已发货自动定） */
export const MallAfterSaleTypes = {
  Refund: 0,
  ReturnRefund: 1,
} as const;

export interface MallAfterSaleDto {
  id: string;
  afterSaleNo: string;
  orderId: string;
  orderNo: string;
  orderStatus: number;
  userId: string;
  type: number;
  status: number;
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

export interface MallRefundDto {
  id: string;
  provider: string;
  amount: number;
  transactionNo: string | null;
  refundedAt: string;
}

export interface MallAfterSaleDetailDto extends MallAfterSaleDto {
  refunds: MallRefundDto[];
}

export interface ToggleMallFavoriteDto {
  active: boolean;
}
