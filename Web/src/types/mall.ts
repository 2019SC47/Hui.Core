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
  /** 0=现货 1=预售 */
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

export interface MallAddressDto {
  id: string;
  receiverName: string;
  phone: string;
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
  createdAt: string;
  shippedAt: string | null;
  items: MallOrderItemDto[];
}

/** 对齐 Core MallDeliveryDto：承运公司名与运单号只在这个嵌套对象里给出 */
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

export interface MallOrderDetailDto extends MallOrderDto {
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  remark: string | null;
  delivery: MallDeliveryDto | null;
}

export interface ToggleMallFavoriteDto {
  favorited: boolean;
  favoriteCount: number;
}

export interface CreateMallAfterSaleInput {
  reason: string;
}

export interface MallAfterSaleQuery extends PageRequest {
  status?: number;
}

export interface MallRefundDto {
  id: string;
  provider: string;
  amount: number;
  transactionNo: string | null;
  refundedAt: string;
}

export interface MallAfterSaleDto {
  id: string;
  afterSaleNo: string;
  orderId: string;
  orderNo: string;
  userId: string;
  type: number; // 1: 仅退款, 2: 退货退款
  status: number; // 0: 待审核, 1: 审核通过待处理, 2: 已退款, 3: 已拒绝, 4: 已取消
  reason: string;
  refundAmount: number;
  adminRemark: string | null;
  createdAt: string;
  handledAt: string | null;
  refundedAt: string | null;
  canceledAt: string | null;
}

export interface MallAfterSaleDetailDto extends MallAfterSaleDto {
  refunds: MallRefundDto[];
}

