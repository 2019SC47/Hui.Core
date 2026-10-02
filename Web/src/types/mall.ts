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
  items: MallOrderItemDto[];
}

export interface ToggleMallFavoriteDto {
  favorited: boolean;
  favoriteCount: number;
}
