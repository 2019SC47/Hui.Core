import { del, get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

/** 项目主数据。列表按当前登录组织隔离，筛选与 Core ErpMasterQuery 一致。 */
export interface ErpProjectQuery {
  pageIndex: number
  pageSize: number
  keyword?: string
  enabled?: boolean
}

export interface ErpProjectDto {
  id: string
  projectNo: string
  name: string
  managerUserId?: string | null
  startDate?: string | null
  endDate?: string | null
  enabled: boolean
  description?: string | null
}

export interface SaveErpProjectInput {
  id?: string | null
  projectNo: string
  name: string
  managerUserId?: string | null
  startDate?: string | null
  endDate?: string | null
  enabled: boolean
  description?: string | null
}

export function getErpProjectsApi(query: ErpProjectQuery) {
  return get<PagedResult<ErpProjectDto>>('/admin/erp/projects', query as unknown as Record<string, unknown>)
}

export function saveErpProjectApi(input: SaveErpProjectInput) {
  return post<string>('/admin/erp/projects/save', input)
}

export function enableErpProjectApi(id: string) {
  return post<unknown>(`/admin/erp/projects/${id}/enable`)
}

export function disableErpProjectApi(id: string) {
  return post<unknown>(`/admin/erp/projects/${id}/disable`)
}

export function deleteErpProjectApi(id: string) {
  return del<unknown>(`/admin/erp/projects/${id}`)
}

/** 计量单位全组织共用，列表不分页，只按启用状态筛选。 */
export interface ErpUomDto {
  id: string
  code: string
  name: string
  precisionDigits: number
  enabled: boolean
}

export interface SaveErpUomInput {
  id?: string | null
  code: string
  name: string
  precisionDigits: number
  enabled: boolean
}

export function getErpUomsApi(enabled?: boolean) {
  const query = enabled === undefined ? undefined : { enabled }
  return get<ErpUomDto[]>('/admin/erp/uoms', query)
}

export function saveErpUomApi(input: SaveErpUomInput) {
  return post<string>('/admin/erp/uoms/save', input)
}

export function deleteErpUomApi(id: string) {
  return del<unknown>(`/admin/erp/uoms/${id}`)
}

/** 币种全组织共用。没有删除接口，停用通过保存把 enabled 改为 false。 */
export interface ErpCurrencyDto {
  id: string
  code: string
  name: string
  decimalDigits: number
  enabled: boolean
}

export interface SaveErpCurrencyInput {
  id?: string | null
  code: string
  name: string
  decimalDigits: number
  enabled: boolean
}

export function getErpCurrenciesApi(enabled?: boolean) {
  const query = enabled === undefined ? undefined : { enabled }
  return get<ErpCurrencyDto[]>('/admin/erp/currencies', query)
}

export function saveErpCurrencyApi(input: SaveErpCurrencyInput) {
  return post<string>('/admin/erp/currencies/save', input)
}

/** 物料分类按当前组织隔离。tree 接口实际返回带 parentId 的扁平列表。 */
export interface ErpMaterialCategoryDto {
  id: string
  parentId?: string | null
  code: string
  name: string
  sort: number
  enabled: boolean
}

export interface SaveErpMaterialCategoryInput {
  id?: string | null
  parentId?: string | null
  code: string
  name: string
  sort: number
  enabled: boolean
}

export function getErpMaterialCategoriesApi(enabled?: boolean) {
  const query = enabled === undefined ? undefined : { enabled }
  return get<ErpMaterialCategoryDto[]>('/admin/erp/material-categories/tree', query)
}

export function saveErpMaterialCategoryApi(input: SaveErpMaterialCategoryInput) {
  return post<string>('/admin/erp/material-categories/save', input)
}

export function deleteErpMaterialCategoryApi(id: string) {
  return del<unknown>(`/admin/erp/material-categories/${id}`)
}

/** 物料按当前组织分页。没有删除接口，停用走 enable / disable。 */
export interface ErpMaterialQuery {
  pageIndex: number
  pageSize: number
  keyword?: string
  enabled?: boolean
  categoryId?: string
}

export interface ErpMaterialDto {
  id: string
  code: string
  name: string
  specification?: string | null
  model?: string | null
  categoryId?: string | null
  baseUomId: string
  stockManaged: boolean
  safetyStock: number
  enabled: boolean
}

export interface SaveErpMaterialInput {
  id?: string | null
  code: string
  name: string
  specification?: string | null
  model?: string | null
  categoryId?: string | null
  baseUomId: string
  stockManaged: boolean
  safetyStock: number
  enabled: boolean
}

export function getErpMaterialsApi(query: ErpMaterialQuery) {
  return get<PagedResult<ErpMaterialDto>>('/admin/erp/materials', query as unknown as Record<string, unknown>)
}

export function saveErpMaterialApi(input: SaveErpMaterialInput) {
  return post<string>('/admin/erp/materials/save', input)
}

export function enableErpMaterialApi(id: string) {
  return post<unknown>(`/admin/erp/materials/${id}/enable`)
}

export function disableErpMaterialApi(id: string) {
  return post<unknown>(`/admin/erp/materials/${id}/disable`)
}

/** 仓库按当前组织分页。没有单独的启用/停用接口，停用通过保存完成。 */
export interface ErpWarehouseQuery {
  pageIndex: number
  pageSize: number
  keyword?: string
  enabled?: boolean
}

export interface ErpWarehouseDto {
  id: string
  code: string
  name: string
  managerUserId?: string | null
  address?: string | null
  enabled: boolean
}

export interface SaveErpWarehouseInput {
  id?: string | null
  code: string
  name: string
  managerUserId?: string | null
  address?: string | null
  enabled: boolean
}

export function getErpWarehousesApi(query: ErpWarehouseQuery) {
  return get<PagedResult<ErpWarehouseDto>>('/admin/erp/warehouses', query as unknown as Record<string, unknown>)
}

export function saveErpWarehouseApi(input: SaveErpWarehouseInput) {
  return post<string>('/admin/erp/warehouses/save', input)
}

export function deleteErpWarehouseApi(id: string) {
  return del<unknown>(`/admin/erp/warehouses/${id}`)
}
