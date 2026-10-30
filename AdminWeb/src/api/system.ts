import request, { get, post, del } from '@/utils/request'
import type { AxiosResponse } from 'axios'
import type { PagedRequest, PagedResult, MenuItem } from '@/types/api'

export type { MenuItem }

// -------------------------------------------------------------
// 1. 用户管理 (/api/v1/admin/system/users)
// -------------------------------------------------------------
export interface UserListItem {
  id: string
  account: string
  loginName: string
  name: string
  nickname?: string
  state: number
  avatar?: string
  lastLoginAt?: string
  remark?: string
  roleNames?: string[]
  orgNames?: string[]
}

export interface UserQueryRequest extends PagedRequest {
  keyword?: string
  state?: number
}

export interface UserOrgRelation {
  orgId: string
  isPrimary: boolean
}

export interface UserDetail extends UserListItem {
  nameEn?: string
  gender?: number
  birthday?: string
  bio?: string
  language?: string
  roleIds: string[]
  orgs: UserOrgRelation[]
}

export interface UserSaveInput {
  id?: string | null
  account: string
  loginName: string
  password?: string
  state: number
  name: string
  nickname?: string
  nameEn?: string
  avatar?: string
  gender?: number
  birthday?: string
  bio?: string
  language?: string
  remark?: string
  roleIds: string[]
  orgs: UserOrgRelation[]
}

export interface ResetPasswordInput {
  userId: string
  newPassword: string
}

export function getUsersApi(params: UserQueryRequest): Promise<PagedResult<UserListItem>> {
  return get<PagedResult<UserListItem>>('/admin/system/users', params as Record<string, unknown>)
}

export function getUserDetailApi(id: string): Promise<UserDetail> {
  return get<UserDetail>(`/admin/system/users/${id}`)
}

export function saveUserApi(data: UserSaveInput): Promise<string> {
  return post<string>('/admin/system/users/save', data)
}

export function deleteUserApi(id: string): Promise<void> {
  return del<void>(`/admin/system/users/${id}`)
}

export function resetUserPasswordApi(data: ResetPasswordInput): Promise<void> {
  return post<void>(`/admin/system/users/${data.userId}/reset-password`, { newPassword: data.newPassword })
}

// -------------------------------------------------------------
// 1.1 用户所见即所得导出（POST /admin/system/users/export，xlsx 文件流）
// -------------------------------------------------------------
export interface UserExportLeafColumn {
  columnId: 'account' | 'loginName' | 'name' | 'state' | 'lastLoginAt' | 'remark' | 'org' | 'role'
  title: string
  width?: number
  formatId?: 'dateTimeMinute' | 'dateTimeSecond' | 'date'
}

export interface UserExportGroup {
  title: string
  children: UserExportLeafColumn[]
}

export interface UserExportLayout {
  schemaVersion: 1
  timeZone: string
  columns: Array<UserExportLeafColumn | UserExportGroup>
}

export interface UserExportRequest {
  filters: {
    keyword?: string
    state?: number
  }
  layout: UserExportLayout
}

/** 成功返回 xlsx 文件流（含 Content-Disposition 文件名）；失败响应体为 JSON 包络，由请求层统一解析文案 */
export async function exportUsersApi(data: UserExportRequest, signal?: AbortSignal): Promise<AxiosResponse<Blob>> {
  return request.post<Blob>('/admin/system/users/export', data, { responseType: 'blob', timeout: 60000, signal })
}

export interface UserExportSchemaColumn {
  id: string
  name: string
  dataType: string
  allowedFormats?: string[]
}

export function getUserExportSchemaApi(): Promise<UserExportSchemaColumn[]> {
  return get<UserExportSchemaColumn[]>('/admin/system/users/export-schema')
}

export interface BatchUserInput {
  ids: string[]
}

export interface BatchUserResult {
  requestedCount: number
  successCount: number
  unchangedCount: number
  missingCount: number
  missingIds: string[]
}

export function batchEnableUsersApi(input: BatchUserInput): Promise<BatchUserResult> {
  return post<BatchUserResult>('/admin/system/users/batch-enable', input)
}

export function batchDeleteUsersApi(input: BatchUserInput): Promise<BatchUserResult> {
  return post<BatchUserResult>('/admin/system/users/batch-delete', input)
}

// -------------------------------------------------------------
// 2. 组织管理 (/api/v1/admin/system/orgs)
// -------------------------------------------------------------
export interface OrgItem {
  id: string
  parentId?: string | null
  code: string
  name: string
  type: string
  sort: number
  enabled: boolean
  remark?: string
  children?: OrgItem[]
}

export interface InternalLoginOrgItem {
  id: string
  code: string
  name: string
  isPrimary: boolean
}

export interface SwitchOrgResult {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
}

export interface OrgSaveInput {
  id?: string | null
  parentId?: string | null
  code: string
  name: string
  type: string
  sort: number
  enabled: boolean
  remark?: string
}

export async function getOrgsApi(): Promise<OrgItem[]> {
  return get<OrgItem[]>('/admin/system/orgs')
}

export async function getMyOrgsApi(): Promise<InternalLoginOrgItem[]> {
  return get<InternalLoginOrgItem[]>('/admin/system/orgs/mine')
}

export async function switchOrgApi(orgId: string): Promise<SwitchOrgResult> {
  return post<SwitchOrgResult>('/admin/system/orgs/switch', { orgId })
}

export async function saveOrgApi(data: OrgSaveInput): Promise<string> {
  return post<string>('/admin/system/orgs/save', data)
}

export async function deleteOrgApi(id: string): Promise<void> {
  return del<void>(`/admin/system/orgs/${id}`)
}

// -------------------------------------------------------------
// 3. 角色管理 (/api/v1/admin/system/roles)
// -------------------------------------------------------------
export interface RoleItem {
  id: string
  code: string
  name: string
  description?: string
  enabled: boolean
  fixedRoleIds: string[]
  permCodes: string[]
}

export interface FixedRoleItem {
  id: string
  code: string
  name: string
  description?: string
}

export interface RoleSaveInput {
  id?: string | null
  code: string
  name: string
  description?: string
  enabled: boolean
  fixedRoleIds: string[]
  permCodes: string[]
}

export async function getRolesApi(): Promise<RoleItem[]> {
  return get<RoleItem[]>('/admin/system/roles')
}

export async function getFixedRolesApi(): Promise<FixedRoleItem[]> {
  return get<FixedRoleItem[]>('/admin/system/roles/fixed')
}

export async function saveRoleApi(data: RoleSaveInput): Promise<string> {
  return post<string>('/admin/system/roles/save', data)
}

export async function deleteRoleApi(id: string): Promise<void> {
  return del<void>(`/admin/system/roles/${id}`)
}

// -------------------------------------------------------------
// 4. 字典管理 (/api/v1/admin/system/dicts)
// -------------------------------------------------------------
export interface DictTypeItem {
  id: string
  code: string
  name: string
  description?: string
  sort: number
  enabled: boolean
}

export interface DictItem {
  id: string
  typeId: string
  key: string
  value: string
  description?: string
  sort: number
  enabled: boolean
}

export async function getDictTypesApi(): Promise<DictTypeItem[]> {
  return get<DictTypeItem[]>('/admin/system/dicts/types')
}

export async function saveDictTypeApi(data: Partial<DictTypeItem>): Promise<string> {
  return post<string>('/admin/system/dicts/type/save', data)
}

export async function deleteDictTypeApi(id: string): Promise<void> {
  return del<void>(`/admin/system/dicts/type/${id}`)
}

export async function getDictItemsApi(typeId: string): Promise<DictItem[]> {
  return get<DictItem[]>(`/admin/system/dicts/items?typeId=${typeId}`)
}

export async function saveDictItemApi(data: Partial<DictItem>): Promise<string> {
  return post<string>('/admin/system/dicts/item/save', data)
}

export async function deleteDictItemApi(id: string): Promise<void> {
  return del<void>(`/admin/system/dicts/item/${id}`)
}

// -------------------------------------------------------------
// 5. 菜单与权限动作 (/api/v1/admin/system/menus)
// -------------------------------------------------------------
export interface MenuSystemItem {
  code: string
  name: string
}

export interface MenuButtonItem {
  id: string
  menuId: string
  name: string
  code: string
  sort: number
  enabled: boolean
}

export interface MenuActionItem {
  id: string
  menuId: string
  name: string
  code: string
  sort: number
  enabled: boolean
}

export function getMenuSystemsApi(): Promise<MenuSystemItem[]> {
  return get<MenuSystemItem[]>('/admin/system/menus/systems')
}

export function getSystemMenusApi(systemCode: string, businessSystemCode: string): Promise<MenuItem[]> {
  return get<MenuItem[]>('/admin/system/menus/tree', { systemCode, businessSystemCode })
}

export function saveSystemMenuApi(data: Partial<MenuItem>): Promise<string> {
  return post<string>('/admin/system/menus/save', data)
}

export function deleteSystemMenuApi(id: string): Promise<void> {
  return del<void>(`/admin/system/menus/${id}`)
}

export function getMenuButtonsApi(menuId: string): Promise<MenuButtonItem[]> {
  return get<MenuButtonItem[]>(`/admin/system/menus/${menuId}/buttons`)
}

export function saveMenuButtonApi(data: Partial<MenuButtonItem>): Promise<string> {
  return post<string>('/admin/system/menus/buttons/save', data)
}

export function deleteMenuButtonApi(id: string): Promise<void> {
  return del<void>(`/admin/system/menus/buttons/${id}`)
}

export function getMenuActionsApi(menuId: string): Promise<MenuActionItem[]> {
  return get<MenuActionItem[]>('/admin/system/menus/actions', { menuId })
}

export function saveMenuActionApi(data: Partial<MenuActionItem>): Promise<string> {
  return post<string>('/admin/system/menus/actions/save', data)
}

export function deleteMenuActionApi(id: string): Promise<void> {
  return del<void>(`/admin/system/menus/actions/${id}`)
}

export interface PermissionCatalogItem {
  code: string
  name: string
  businessSystemCode: string
  menuCode: string | null
  kind: 'page' | 'action'
  children: PermissionCatalogItem[]
}

export interface PermissionCatalogGroup {
  businessSystemCode: string
  businessSystemName: string
  items: PermissionCatalogItem[]
}

export function getPermissionCatalogApi(): Promise<PermissionCatalogGroup[]> {
  return get<PermissionCatalogGroup[]>('/admin/system/menus/permission-catalog')
}

// -------------------------------------------------------------
// 6. API 动作 (/api/v1/admin/system/api-actions)
// -------------------------------------------------------------
export interface ApiActionItem {
  id: string
  name: string
  controller: string
  action: string
  httpMethod: string
  url: string
  authType: string
  roleCode?: string
  permissionCode?: string
  enabled: boolean
}

export async function getApiActionsApi(): Promise<ApiActionItem[]> {
  return get<ApiActionItem[]>('/admin/system/api-actions')
}

export async function saveApiActionApi(data: {
  id: string
  name: string
  permissionCode: string
  enabled: boolean
}): Promise<void> {
  return post<void>('/admin/system/api-actions/save', data)
}
