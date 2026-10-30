import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  AddMallCartInput,
  CreateMallAfterSaleInput,
  CreateMallOrderInput,
  MallAfterSaleDetailDto,
  MallAfterSaleDto,
  MallAfterSaleQueryInput,
  MallAddressDto,
  MallCartItemDto,
  MallCategoryDto,
  MallCountryDto,
  MallDeliveryCompanyDto,
  MallIpDto,
  MallRegionDto,
  MallOrderDetailDto,
  MallOrderDto,
  MallOrderPreviewDto,
  MallOrderQueryInput,
  MallProductDetailDto,
  MallProductDto,
  MallProductQueryInput,
  PreviewMallOrderInput,
  SaveMallAddressInput,
} from '@/types/shop';

/** 对齐 Core/modules/Mall 用户端 Controller（/api/v1/mall）；写接口需登录 */

export async function getCategories(): Promise<MallCategoryDto[]> {
  return await http.get<MallCategoryDto[], MallCategoryDto[]>('/v1/mall/categories');
}

export async function getIps(): Promise<MallIpDto[]> {
  return await http.get<MallIpDto[], MallIpDto[]>('/v1/mall/ips');
}

/** 国家字典（公开）；服务端只回 Enabled，按 Sort→Name 排序 */
export async function getCountries(): Promise<MallCountryDto[]> {
  return await http.get<MallCountryDto[], MallCountryDto[]>('/v1/mall/countries');
}

/** 启用中的承运商。跟踪地址模板用 {trackingNo} 表示运单号。 */
export async function getDeliveryCompanies(): Promise<MallDeliveryCompanyDto[]> {
  return await http.get<MallDeliveryCompanyDto[], MallDeliveryCompanyDto[]>('/v1/mall/delivery-companies');
}

/**
 * 行政区划字典（公开）；不传 parentId 服务端按 ParentId==null 返回省级。
 * countryId / parentId 为空即省略该查询参数，服务端只回 Enabled、按 Sort→Name。
 */
export async function getRegions(countryId?: string, parentId?: string): Promise<MallRegionDto[]> {
  return await http.get<MallRegionDto[], MallRegionDto[]>('/v1/mall/regions', {
    params: { countryId, parentId },
  });
}

/** 只出在售；可选筛选参数不传即省略 */
export async function getProducts(input: MallProductQueryInput): Promise<PageResult<MallProductDto>> {
  return await http.get<PageResult<MallProductDto>, PageResult<MallProductDto>>('/v1/mall/products', {
    params: input,
  });
}

/** 非在售 Core 直接 404 */
export async function getProduct(id: string): Promise<MallProductDetailDto> {
  return await http.get<MallProductDetailDto, MallProductDetailDto>(`/v1/mall/products/${id}`);
}

/** 购物车为数组非分页 */
export async function getCart(): Promise<MallCartItemDto[]> {
  return await http.get<MallCartItemDto[], MallCartItemDto[]>('/v1/mall/cart');
}

export async function addToCart(input: AddMallCartInput): Promise<void> {
  await http.post<void, void>('/v1/mall/cart', input);
}

/** 删除按 skuId，不是行 id */
export async function removeFromCart(skuId: string): Promise<void> {
  await http.delete<void, void>(`/v1/mall/cart/${skuId}`);
}

export async function toggleFavorite(id: string): Promise<{ active: boolean }> {
  return await http.post<{ active: boolean }, { active: boolean }>(
    `/v1/mall/products/${id}/favorite`,
  );
}

/** 只含仍在售商品，favorited 恒 true */
export async function getFavorites(
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<MallProductDto>> {
  return await http.get<PageResult<MallProductDto>, PageResult<MallProductDto>>(
    '/v1/mall/favorites',
    { params: { pageIndex, pageSize } },
  );
}

/** 默认地址排在最前 */
export async function getAddresses(): Promise<MallAddressDto[]> {
  return await http.get<MallAddressDto[], MallAddressDto[]>('/v1/mall/addresses');
}

/** 返回裸 guid 字符串；id 为空即新增 */
export async function saveAddress(input: SaveMallAddressInput): Promise<string> {
  return await http.post<string, string>('/v1/mall/addresses/save', input);
}

export async function deleteAddress(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/mall/addresses/${id}`);
}

/**
 * POST /v1/mall/orders/preview；确认订单页金额、库存余量与预售尾款窗口的唯一来源。
 * 入参与下单 Items 同形状（只有 skuId/quantity，不带地址与备注），重复 skuId 由 Core 合并累加。
 * Core 的 Items 是 [MinLength(1)]，空集合不发这个请求。
 */
export async function previewOrder(items: AddMallCartInput[]): Promise<MallOrderPreviewDto> {
  if (items.length === 0) {
    return Promise.reject(new Error('没有可试算的商品。'));
  }
  const input: PreviewMallOrderInput = { items };
  return await http.post<MallOrderPreviewDto, MallOrderPreviewDto>('/v1/mall/orders/preview', input);
}

/** 返回裸 guid（订单 id）；成功后订单快照以详情为准 */
export async function createOrder(input: CreateMallOrderInput): Promise<string> {
  return await http.post<string, string>('/v1/mall/orders', input);
}

/** status 为 0-5 单值，不筛选传 undefined 即省略 */
export async function getOrders(input: MallOrderQueryInput): Promise<PageResult<MallOrderDto>> {
  return await http.get<PageResult<MallOrderDto>, PageResult<MallOrderDto>>('/v1/mall/orders', {
    params: input,
  });
}

/** 非本人 Core 404 */
export async function getOrder(id: string): Promise<MallOrderDetailDto> {
  return await http.get<MallOrderDetailDto, MallOrderDetailDto>(`/v1/mall/orders/${id}`);
}

/** cancel / complete / pay-balance / pay-simulated 都是 ApiResponse<object?>（200，data 为 null）；状态不满足时服务端返回 403 + 业务文案 */
export async function cancelOrder(id: string): Promise<void> {
  await http.post<void, void>(`/v1/mall/orders/${id}/cancel`);
}

export async function completeOrder(id: string): Promise<void> {
  await http.post<void, void>(`/v1/mall/orders/${id}/complete`);
}

export async function payWithBalance(id: string): Promise<void> {
  await http.post<void, void>(`/v1/mall/orders/${id}/pay-balance`);
}

/**
 * 模拟支付：Core 的 MallService.PaySimulatedAsync 写一条 Provider="simulated" 的支付流水，
 * 全额与尾款阶段把订单推到待发货、定金阶段推到待付尾款；不扣余额也不接真实渠道，
 * 是除余额之外唯一的支付出口（Web / Electron 提供同一选项）。
 */
export async function paySimulated(id: string): Promise<void> {
  await http.post<void, void>(`/v1/mall/orders/${id}/pay-simulated`);
}

/** status 为售后状态单值，不筛选传 undefined 即省略；结果按 createdAt 倒序 */
export async function getAfterSales(
  input: MallAfterSaleQueryInput,
): Promise<PageResult<MallAfterSaleDto>> {
  return await http.get<PageResult<MallAfterSaleDto>, PageResult<MallAfterSaleDto>>(
    '/v1/mall/after-sales',
    { params: input },
  );
}

/** 不存在或非本人订单的售后单 Core 返回 404 problem+json，由拦截器给出可读文案 */
export async function getAfterSale(id: string): Promise<MallAfterSaleDetailDto> {
  return await http.get<MallAfterSaleDetailDto, MallAfterSaleDetailDto>(`/v1/mall/after-sales/${id}`);
}

/** 返回裸 guid（新建售后单 id）；退款金额与售后类型由服务端按订单快照推导，客户端只传原因 */
export async function createAfterSale(orderId: string, input: CreateMallAfterSaleInput): Promise<string> {
  return await http.post<string, string>(`/v1/mall/orders/${orderId}/after-sales`, input);
}

/** 仅待处理（status=0）可取消，条件更新未命中时 Core 抛「当前售后状态不能取消。」 */
export async function cancelAfterSale(id: string): Promise<void> {
  await http.post<void, void>(`/v1/mall/after-sales/${id}/cancel`);
}
