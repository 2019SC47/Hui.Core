import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  CreateMallAfterSaleInput,
  CreateMallOrderInput,
  MallAddressDto,
  MallAfterSaleDto,
  MallAfterSaleDetailDto,
  MallAfterSaleQuery,
  MallCartDto,
  MallCategoryDto,
  MallCountryDto,
  MallDeliveryCompanyDto,
  MallIpDto,
  MallOrderDetailDto,
  MallOrderDto,
  MallOrderPreviewDto,
  MallOrderQuery,
  MallProductDetailDto,
  MallProductDto,
  MallProductQuery,
  MallRegionDto,
  PreviewMallOrderInput,
  SaveMallAddressInput,
  ToggleMallFavoriteDto,
} from '@/types/mall';

/** 对齐 Core/modules/Mall 用户端 Controller（/api/v1/mall）。全部用户端端点已接入 */

export async function getCategories(): Promise<MallCategoryDto[]> {
  return await http.get<MallCategoryDto[], MallCategoryDto[]>('/v1/mall/categories');
}

export async function getIps(): Promise<MallIpDto[]> {
  return await http.get<MallIpDto[], MallIpDto[]>('/v1/mall/ips');
}

export async function getProducts(query: MallProductQuery): Promise<PageResult<MallProductDto>> {
  return await http.get<PageResult<MallProductDto>, PageResult<MallProductDto>>('/v1/mall/products', {
    params: query,
  });
}

export async function getProduct(id: string): Promise<MallProductDetailDto> {
  return await http.get<MallProductDetailDto, MallProductDetailDto>(`/v1/mall/products/${id}`);
}

export async function getCart(): Promise<MallCartDto[]> {
  return await http.get<MallCartDto[], MallCartDto[]>('/v1/mall/cart');
}

/** Core SaveCart 语义：同 Sku 以本次提交数量覆盖 */
export async function saveCart(skuId: string, quantity: number): Promise<void> {
  await http.post<void, void>('/v1/mall/cart', { skuId, quantity });
}

export async function removeCart(skuId: string): Promise<void> {
  await http.delete<void, void>(`/v1/mall/cart/${skuId}`);
}

export async function toggleFavorite(productId: string): Promise<ToggleMallFavoriteDto> {
  return await http.post<ToggleMallFavoriteDto, ToggleMallFavoriteDto>(
    `/v1/mall/products/${productId}/favorite`,
  );
}

export async function getFavorites(pageIndex: number, pageSize: number): Promise<PageResult<MallProductDto>> {
  return await http.get<PageResult<MallProductDto>, PageResult<MallProductDto>>('/v1/mall/favorites', {
    params: { pageIndex, pageSize },
  });
}

export async function getCountries(): Promise<MallCountryDto[]> {
  return await http.get<MallCountryDto[], MallCountryDto[]>('/v1/mall/countries');
}

/** 启用中的承运商。跟踪地址模板用 {trackingNo} 表示运单号。 */
export async function getDeliveryCompanies(): Promise<MallDeliveryCompanyDto[]> {
  return await http.get<MallDeliveryCompanyDto[], MallDeliveryCompanyDto[]>('/v1/mall/delivery-companies');
}

/** parentId 为空时返回该国省级区域 */
export async function getRegions(countryId?: string, parentId?: string): Promise<MallRegionDto[]> {
  return await http.get<MallRegionDto[], MallRegionDto[]>('/v1/mall/regions', {
    params: { countryId, parentId },
  });
}

export async function getAddresses(): Promise<MallAddressDto[]> {
  return await http.get<MallAddressDto[], MallAddressDto[]>('/v1/mall/addresses');
}

/** id 为空新建，否则整体更新 */
export async function saveAddress(input: SaveMallAddressInput): Promise<string> {
  return await http.post<SaveMallAddressInput, string>('/v1/mall/addresses/save', input);
}

export async function deleteAddress(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/mall/addresses/${id}`);
}

export async function previewOrder(input: PreviewMallOrderInput): Promise<MallOrderPreviewDto> {
  return await http.post<PreviewMallOrderInput, MallOrderPreviewDto>('/v1/mall/orders/preview', input);
}

export async function createOrder(input: CreateMallOrderInput): Promise<string> {
  return await http.post<CreateMallOrderInput, string>('/v1/mall/orders', input);
}

export async function getOrders(query: MallOrderQuery): Promise<PageResult<MallOrderDto>> {
  return await http.get<PageResult<MallOrderDto>, PageResult<MallOrderDto>>('/v1/mall/orders', {
    params: query,
  });
}

export async function getOrder(id: string): Promise<MallOrderDetailDto> {
  return await http.get<MallOrderDetailDto, MallOrderDetailDto>(`/v1/mall/orders/${id}`);
}

export async function cancelOrder(id: string): Promise<void> {
  await http.post<void, void>(`/v1/mall/orders/${id}/cancel`);
}

export async function completeOrder(id: string): Promise<void> {
  await http.post<void, void>(`/v1/mall/orders/${id}/complete`);
}

/** 支付阶段（全额/定金/尾款）由服务端按订单预售状态推导 */
export async function payBalance(id: string): Promise<void> {
  await http.post<void, void>(`/v1/mall/orders/${id}/pay-balance`);
}

export async function paySimulated(id: string): Promise<void> {
  await http.post<void, void>(`/v1/mall/orders/${id}/pay-simulated`);
}

export async function getAfterSales(query: MallAfterSaleQuery): Promise<PageResult<MallAfterSaleDto>> {
  return await http.get<PageResult<MallAfterSaleDto>, PageResult<MallAfterSaleDto>>('/v1/mall/after-sales', {
    params: query,
  });
}

export async function getAfterSale(id: string): Promise<MallAfterSaleDetailDto> {
  return await http.get<MallAfterSaleDetailDto, MallAfterSaleDetailDto>(`/v1/mall/after-sales/${id}`);
}

export async function createAfterSale(orderId: string, input: CreateMallAfterSaleInput): Promise<string> {
  return await http.post<CreateMallAfterSaleInput, string>(`/v1/mall/orders/${orderId}/after-sales`, input);
}

export async function cancelAfterSale(id: string): Promise<void> {
  await http.post<void, void>(`/v1/mall/after-sales/${id}/cancel`);
}
