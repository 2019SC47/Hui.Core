import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  AddMallCartInput,
  CreateMallOrderInput,
  MallAddressDto,
  MallCartItemDto,
  MallCategoryDto,
  MallIpDto,
  MallOrderDetailDto,
  MallOrderDto,
  MallOrderQueryInput,
  MallProductDetailDto,
  MallProductDto,
  MallProductQueryInput,
  SaveMallAddressInput,
} from '@/types/shop';

/** 对齐 Core/modules/Mall 用户端 Controller（/api/v1/mall）；写接口需登录 */

export async function getCategories(): Promise<MallCategoryDto[]> {
  return await http.get<MallCategoryDto[], MallCategoryDto[]>('/v1/mall/categories');
}

export async function getIps(): Promise<MallIpDto[]> {
  return await http.get<MallIpDto[], MallIpDto[]>('/v1/mall/ips');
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

/** cancel / complete / pay-balance 成功全部 204 */
export async function cancelOrder(id: string): Promise<void> {
  await http.post<void, void>(`/v1/mall/orders/${id}/cancel`);
}

export async function completeOrder(id: string): Promise<void> {
  await http.post<void, void>(`/v1/mall/orders/${id}/complete`);
}

export async function payWithBalance(id: string): Promise<void> {
  await http.post<void, void>(`/v1/mall/orders/${id}/pay-balance`);
}
